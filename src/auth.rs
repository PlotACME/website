use std::{
    collections::HashMap,
    fmt,
    sync::{
        Arc,
        atomic::{AtomicI64, Ordering},
    },
};

use axum::{
    Json,
    http::StatusCode,
    response::{IntoResponse, Response},
};
use axum_login::{AuthUser, AuthnBackend, UserId};
use password_auth::{generate_hash, verify_password};
use serde::{Deserialize, Serialize};
use tokio::sync::RwLock;
use tokio_postgres::{Client, error::SqlState};

const MIN_PASSWORD_LENGTH: usize = 8;

/// The authenticated person represented by the model's `User` data object.
#[derive(Clone, Serialize)]
pub struct User {
    pub id: i64,
    pub email: String,
    pub name: String,
    #[serde(skip)]
    password_hash: String,
}

impl fmt::Debug for User {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("User")
            .field("id", &self.id)
            .field("email", &self.email)
            .field("name", &self.name)
            .finish_non_exhaustive()
    }
}

impl AuthUser for User {
    type Id = i64;

    fn id(&self) -> Self::Id {
        self.id
    }

    fn session_auth_hash(&self) -> &[u8] {
        self.password_hash.as_bytes()
    }
}

#[derive(Debug, Clone, Deserialize)]
pub struct Credentials {
    #[serde(alias = "username", alias = "user")]
    pub email: String,
    pub password: String,
}

#[derive(Debug, Clone, Deserialize)]
pub struct Registration {
    #[serde(alias = "username", alias = "user")]
    pub email: String,
    #[serde(default, alias = "displayName", alias = "display_name")]
    pub name: Option<String>,
    pub password: String,
}

#[derive(Debug, Serialize)]
pub struct SessionResponse {
    pub user: Option<User>,
}

#[derive(Debug, thiserror::Error)]
pub enum AuthError {
    #[error("the database could not complete the authentication request: {0}")]
    Database(#[from] tokio_postgres::Error),
    #[error("an account with this email address already exists")]
    EmailTaken,
}

impl AuthError {
    fn is_unique_violation(&self) -> bool {
        matches!(
            self,
            Self::Database(error)
                if error.code() == Some(&SqlState::UNIQUE_VIOLATION)
        )
    }
}

#[derive(Clone)]
enum StoreKind {
    Database(Arc<Client>),
    Memory(Arc<MemoryUsers>),
}

#[derive(Default)]
struct MemoryUsers {
    users: RwLock<HashMap<i64, User>>,
    next_id: AtomicI64,
}

/// Persists the model's `User` data object in Postgres, with an in-memory
/// fallback so the site can still be previewed without the database service.
#[derive(Clone)]
pub struct UserStore {
    kind: StoreKind,
}

impl UserStore {
    pub fn from_database(client: Arc<Client>) -> Self {
        Self {
            kind: StoreKind::Database(client),
        }
    }

    pub fn in_memory() -> Self {
        Self {
            kind: StoreKind::Memory(Arc::new(MemoryUsers::default())),
        }
    }

    pub fn is_persistent(&self) -> bool {
        matches!(self.kind, StoreKind::Database(_))
    }

    pub async fn create_user(
        &self,
        email: &str,
        name: &str,
        password_hash: String,
    ) -> Result<User, AuthError> {
        let email = normalize_email(email);
        let name = normalize_name(name);

        match &self.kind {
            StoreKind::Database(client) => {
                let row = client
                    .query_one(
                        "INSERT INTO users (email, name, password_hash)
                         VALUES ($1, $2, $3)
                         RETURNING id, email, name, password_hash",
                        &[&email, &name, &password_hash],
                    )
                    .await
                    .map_err(|error| {
                        let error = AuthError::Database(error);
                        if error.is_unique_violation() {
                            AuthError::EmailTaken
                        } else {
                            error
                        }
                    })?;

                Ok(user_from_row(&row))
            }
            StoreKind::Memory(users) => {
                if users
                    .users
                    .read()
                    .await
                    .values()
                    .any(|user| user.email.eq_ignore_ascii_case(&email))
                {
                    return Err(AuthError::EmailTaken);
                }

                let id = users.next_id.fetch_add(1, Ordering::Relaxed) + 1;
                let user = User {
                    id,
                    email,
                    name,
                    password_hash,
                };
                users.users.write().await.insert(id, user.clone());
                Ok(user)
            }
        }
    }

    pub async fn find_by_email(&self, email: &str) -> Result<Option<User>, AuthError> {
        let email = normalize_email(email);

        match &self.kind {
            StoreKind::Database(client) => {
                let row = client
                    .query_opt(
                        "SELECT id, email, name, password_hash
                         FROM users
                         WHERE LOWER(email) = LOWER($1)",
                        &[&email],
                    )
                    .await?;
                Ok(row.as_ref().map(user_from_row))
            }
            StoreKind::Memory(users) => Ok(users
                .users
                .read()
                .await
                .values()
                .find(|user| user.email.eq_ignore_ascii_case(&email))
                .cloned()),
        }
    }

    pub async fn find_by_id(&self, id: i64) -> Result<Option<User>, AuthError> {
        match &self.kind {
            StoreKind::Database(client) => {
                let row = client
                    .query_opt(
                        "SELECT id, email, name, password_hash FROM users WHERE id = $1",
                        &[&id],
                    )
                    .await?;
                Ok(row.as_ref().map(user_from_row))
            }
            StoreKind::Memory(users) => Ok(users.users.read().await.get(&id).cloned()),
        }
    }
}

fn user_from_row(row: &tokio_postgres::Row) -> User {
    User {
        id: row.get("id"),
        email: row.get("email"),
        name: row.get("name"),
        password_hash: row.get("password_hash"),
    }
}

/// The axum-login backend that realizes the Authentication application function.
#[derive(Clone)]
pub struct AuthBackend {
    store: UserStore,
}

impl AuthBackend {
    pub fn new(store: UserStore) -> Self {
        Self { store }
    }

    pub fn store(&self) -> &UserStore {
        &self.store
    }
}

impl AuthnBackend for AuthBackend {
    type User = User;
    type Credentials = Credentials;
    type Error = AuthError;

    async fn authenticate(
        &self,
        credentials: Self::Credentials,
    ) -> Result<Option<Self::User>, Self::Error> {
        let Some(user) = self.store.find_by_email(&credentials.email).await? else {
            return Ok(None);
        };

        let password = credentials.password;
        let password_hash = user.password_hash.clone();
        let valid =
            tokio::task::spawn_blocking(move || verify_password(password, &password_hash).is_ok())
                .await
                .unwrap_or(false);

        Ok(valid.then_some(user))
    }

    async fn get_user(&self, user_id: &UserId<Self>) -> Result<Option<Self::User>, Self::Error> {
        self.store.find_by_id(*user_id).await
    }
}

pub type AuthSession = axum_login::AuthSession<AuthBackend>;

#[derive(Debug)]
pub enum AuthApiError {
    BadRequest(String),
    Unauthorized(String),
    Conflict(String),
    Internal,
}

#[derive(Debug, Serialize)]
struct ErrorBody {
    error: String,
}

impl IntoResponse for AuthApiError {
    fn into_response(self) -> Response {
        let (status, error) = match self {
            Self::BadRequest(error) => (StatusCode::BAD_REQUEST, error),
            Self::Unauthorized(error) => (StatusCode::UNAUTHORIZED, error),
            Self::Conflict(error) => (StatusCode::CONFLICT, error),
            Self::Internal => (
                StatusCode::INTERNAL_SERVER_ERROR,
                "Authentication is temporarily unavailable.".to_string(),
            ),
        };

        (status, Json(ErrorBody { error })).into_response()
    }
}

impl From<AuthError> for AuthApiError {
    fn from(error: AuthError) -> Self {
        tracing::error!(%error, "authentication backend failed");
        match error {
            AuthError::EmailTaken => {
                Self::Conflict("An account with this email address already exists.".to_string())
            }
            AuthError::Database(_) => Self::Internal,
        }
    }
}

pub async fn session(auth_session: AuthSession) -> Json<SessionResponse> {
    Json(SessionResponse {
        user: auth_session.user().await,
    })
}

pub async fn login(
    auth_session: AuthSession,
    Json(credentials): Json<Credentials>,
) -> Result<Json<SessionResponse>, AuthApiError> {
    let credentials = normalize_credentials(credentials)?;

    let user = auth_session
        .authenticate(credentials)
        .await
        .map_err(|error| {
            tracing::error!(%error, "could not authenticate user");
            AuthApiError::Internal
        })?
        .ok_or_else(|| {
            AuthApiError::Unauthorized("The email or password is incorrect.".to_string())
        })?;

    auth_session.login(&user).await.map_err(|error| {
        tracing::error!(%error, "could not start a user session");
        AuthApiError::Internal
    })?;

    Ok(Json(SessionResponse { user: Some(user) }))
}

pub async fn register(
    auth_session: AuthSession,
    Json(registration): Json<Registration>,
) -> Result<(StatusCode, Json<SessionResponse>), AuthApiError> {
    let email = normalize_email(&registration.email);
    let name = registration
        .name
        .as_deref()
        .map(normalize_name)
        .filter(|name| !name.is_empty())
        .unwrap_or_else(|| default_name_for_email(&email));
    let password = registration.password;

    validate_email(&email).map_err(|error| AuthApiError::BadRequest(error.to_string()))?;
    validate_name(&name).map_err(|error| AuthApiError::BadRequest(error.to_string()))?;
    validate_password(&password).map_err(|error| AuthApiError::BadRequest(error.to_string()))?;

    let password_hash = tokio::task::spawn_blocking(move || generate_hash(password))
        .await
        .map_err(|error| {
            tracing::error!(%error, "could not hash a user password");
            AuthApiError::Internal
        })?;

    let user = auth_session
        .backend()
        .store()
        .create_user(&email, &name, password_hash)
        .await?;

    auth_session.login(&user).await.map_err(|error| {
        tracing::error!(%error, "could not start a user session");
        AuthApiError::Internal
    })?;

    Ok((
        StatusCode::CREATED,
        Json(SessionResponse { user: Some(user) }),
    ))
}

pub async fn logout(auth_session: AuthSession) -> Result<Json<SessionResponse>, AuthApiError> {
    auth_session.logout().await.map_err(|error| {
        tracing::error!(%error, "could not end the user session");
        AuthApiError::Internal
    })?;

    Ok(Json(SessionResponse { user: None }))
}

pub fn normalize_email(email: &str) -> String {
    email.trim().to_lowercase()
}

fn normalize_name(name: &str) -> String {
    name.trim().to_string()
}

fn normalize_credentials(credentials: Credentials) -> Result<Credentials, AuthApiError> {
    let email = normalize_email(&credentials.email);
    if email.is_empty() || credentials.password.is_empty() {
        return Err(AuthApiError::BadRequest(
            "Enter your email address and password.".to_string(),
        ));
    }

    Ok(Credentials {
        email,
        password: credentials.password,
    })
}

fn default_name_for_email(email: &str) -> String {
    let local = email.split('@').next().unwrap_or_default();
    if local.is_empty() {
        return "ACME customer".to_string();
    }

    local
        .split(['.', '_', '-'])
        .filter(|part| !part.is_empty())
        .map(|part| {
            let mut characters = part.chars();
            match characters.next() {
                Some(first) => first.to_uppercase().collect::<String>() + characters.as_str(),
                None => String::new(),
            }
        })
        .collect::<Vec<_>>()
        .join(" ")
}

pub fn validate_email(email: &str) -> Result<(), &'static str> {
    let email = email.trim();
    let mut parts = email.split('@');
    let local = parts.next().unwrap_or_default();
    let domain = parts.next().unwrap_or_default();

    if local.is_empty() || domain.is_empty() || parts.next().is_some() {
        return Err("Enter a valid email address.");
    }

    Ok(())
}

fn validate_name(name: &str) -> Result<(), &'static str> {
    if name.is_empty() || name.chars().count() > 80 {
        return Err("Enter a name between 1 and 80 characters.");
    }

    Ok(())
}

pub fn validate_password(password: &str) -> Result<(), &'static str> {
    if password.chars().count() < MIN_PASSWORD_LENGTH {
        return Err("Use a password with at least 8 characters.");
    }

    Ok(())
}

/// Creates the tables Authentication needs when the postgres service is present.
pub async fn ensure_schema(client: &Client) -> Result<(), tokio_postgres::Error> {
    client
        .batch_execute(
            "CREATE TABLE IF NOT EXISTS users (
                id BIGSERIAL PRIMARY KEY,
                email TEXT NOT NULL,
                name TEXT NOT NULL,
                password_hash TEXT NOT NULL,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );
            CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_key
                ON users (LOWER(email));",
        )
        .await
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn normalizes_email_addresses() {
        assert_eq!(
            normalize_email("  Ferris@Example.COM "),
            "ferris@example.com"
        );
    }

    #[test]
    fn validates_registration_fields() {
        assert!(validate_email("ferris@example.com").is_ok());
        assert!(validate_email("ferris").is_err());
        assert!(validate_email("ferris@@example.com").is_err());
        assert!(validate_password("hunter42").is_ok());
        assert!(validate_password("short").is_err());
    }

    #[test]
    fn derives_a_friendly_name_from_an_email() {
        assert_eq!(
            default_name_for_email("ferris.mueller@example.com"),
            "Ferris Mueller"
        );
    }

    #[tokio::test]
    async fn authenticates_a_user_with_the_stored_password() {
        let store = UserStore::in_memory();
        let hash = generate_hash("hunter42");
        let user = store
            .create_user("Ferris@Example.com", "Ferris", hash)
            .await
            .expect("user should be created");

        assert_eq!(user.email, "ferris@example.com");

        let backend = AuthBackend::new(store);
        let authenticated = backend
            .authenticate(Credentials {
                email: "ferris@example.com".to_string(),
                password: "hunter42".to_string(),
            })
            .await
            .expect("authentication should succeed");

        assert_eq!(authenticated.map(|user| user.id), Some(user.id));

        let rejected = backend
            .authenticate(Credentials {
                email: "ferris@example.com".to_string(),
                password: "not-the-password".to_string(),
            })
            .await
            .expect("authentication should complete");
        assert!(rejected.is_none());
    }

    #[tokio::test]
    async fn rejects_duplicate_email_addresses() {
        let store = UserStore::in_memory();
        let hash = generate_hash("hunter42");
        store
            .create_user("ferris@example.com", "Ferris", hash.clone())
            .await
            .expect("user should be created");

        let duplicate = store
            .create_user("FERRIS@example.com", "Another Ferris", hash)
            .await;

        assert!(matches!(duplicate, Err(AuthError::EmailTaken)));
    }
}
