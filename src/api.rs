use std::{
    env,
    sync::Arc,
    time::{Duration, Instant},
};

use axum::{
    Json, Router,
    extract::{Path, Query, State},
    http::StatusCode,
    routing::{get, post},
};
use axum_login::AuthManagerLayerBuilder;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use tokio::sync::RwLock;
use tower_http::{
    compression::CompressionLayer,
    services::{ServeDir, ServeFile},
    trace::TraceLayer,
};
use tower_sessions::{MemoryStore, SessionManagerLayer, cookie::SameSite};

use crate::{
    auth,
    catalog::{
        CatalogResponse, Product, categories_for, filter_and_sort, parse_catalog, sample_products,
    },
};

const CATALOG_CACHE_SECONDS: u64 = 60;

#[derive(Clone)]
pub struct AppState {
    client: reqwest::Client,
    products_api_url: Option<String>,
    db: Option<Arc<tokio_postgres::Client>>,
    auth: auth::AuthBackend,
    pub(crate) orders: crate::orders::OrderStore,
    catalog: Arc<RwLock<Option<CachedCatalog>>>,
}

#[derive(Clone)]
struct CachedCatalog {
    products: Vec<Product>,
    source: String,
    fetched_at: Instant,
}

#[derive(Clone)]
struct CatalogSnapshot {
    products: Vec<Product>,
    source: String,
}

#[derive(Debug, Deserialize)]
pub struct CatalogQuery {
    q: Option<String>,
    category: Option<String>,
    sort: Option<String>,
}

#[derive(Debug, Serialize)]
struct ApiError {
    error: String,
}

impl AppState {
    pub fn new(
        client: reqwest::Client,
        products_api_url: Option<String>,
        db: Option<Arc<tokio_postgres::Client>>,
    ) -> Self {
        let user_store = match &db {
            Some(db) => auth::UserStore::from_database(db.clone()),
            None => {
                tracing::warn!(
                    "DATABASE_URL is not set; authentication users are stored in memory"
                );
                auth::UserStore::in_memory()
            }
        };

        let order_store = match &db {
            Some(db) => crate::orders::OrderStore::from_database(db.clone()),
            None => {
                tracing::warn!("DATABASE_URL is not set; orders are stored in memory");
                crate::orders::OrderStore::in_memory()
            }
        };

        Self {
            client,
            products_api_url,
            db,
            auth: auth::AuthBackend::new(user_store),
            orders: order_store,
            catalog: Arc::new(RwLock::new(None)),
        }
    }

    pub(crate) async fn products(&self) -> Vec<Product> {
        self.catalog().await.products
    }

    async fn catalog(&self) -> CatalogSnapshot {
        if let Some(cached) = self.catalog.read().await.as_ref()
            && cached.fetched_at.elapsed() < Duration::from_secs(CATALOG_CACHE_SECONDS)
        {
            return CatalogSnapshot {
                products: cached.products.clone(),
                source: cached.source.clone(),
            };
        }

        let snapshot = match self.fetch_products_api().await {
            Ok(products) if !products.is_empty() => {
                if let Some(db) = &self.db {
                    cache_products(db, &products).await;
                }
                CatalogSnapshot {
                    products,
                    source: "products-api".to_string(),
                }
            }
            Ok(_) => self.fallback_catalog().await,
            Err(error) => {
                tracing::warn!(%error, "Products API unavailable; using cached catalog");
                self.fallback_catalog().await
            }
        };

        *self.catalog.write().await = Some(CachedCatalog {
            products: snapshot.products.clone(),
            source: snapshot.source.clone(),
            fetched_at: Instant::now(),
        });

        snapshot
    }

    async fn fetch_products_api(&self) -> Result<Vec<Product>, reqwest::Error> {
        let Some(base) = &self.products_api_url else {
            return Ok(Vec::new());
        };

        let url = if base.ends_with("/products") {
            base.clone()
        } else {
            format!("{}/products", base.trim_end_matches('/'))
        };

        let response = self
            .client
            .get(url)
            .header("accept", "application/json")
            .send()
            .await?
            .error_for_status()?;
        let payload: Value = response.json().await?;
        Ok(parse_catalog(&payload))
    }

    async fn fallback_catalog(&self) -> CatalogSnapshot {
        if let Some(db) = &self.db
            && let Ok(Some(products)) = load_cached_products(db).await
            && !products.is_empty()
        {
            return CatalogSnapshot {
                products,
                source: "cache".to_string(),
            };
        }

        CatalogSnapshot {
            products: sample_products(),
            source: "sample".to_string(),
        }
    }
}

pub async fn connect_database(url: &str) -> Option<Arc<tokio_postgres::Client>> {
    let (client, connection) = match tokio_postgres::connect(url, tokio_postgres::NoTls).await {
        Ok(connection) => connection,
        Err(error) => {
            tracing::warn!(%error, "could not connect to postgres; continuing without catalog cache");
            return None;
        }
    };

    tokio::spawn(async move {
        if let Err(error) = connection.await {
            tracing::error!(%error, "postgres connection closed");
        }
    });

    if let Err(error) = client
        .batch_execute(
            "CREATE TABLE IF NOT EXISTS product_catalog_cache (
                key TEXT PRIMARY KEY,
                payload TEXT NOT NULL,
                updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            )",
        )
        .await
    {
        tracing::warn!(%error, "could not create product catalog cache table");
        return None;
    }

    if let Err(error) = auth::ensure_schema(&client).await {
        tracing::warn!(%error, "could not create the users table");
        return None;
    }

    if let Err(error) = crate::orders::ensure_schema(&client).await {
        tracing::warn!(%error, "could not create the orders table");
        return None;
    }

    Some(Arc::new(client))
}

async fn cache_products(db: &tokio_postgres::Client, products: &[Product]) {
    let Ok(payload) = serde_json::to_string(products) else {
        return;
    };

    if let Err(error) = db
        .execute(
            "INSERT INTO product_catalog_cache (key, payload, updated_at)
             VALUES ('products', $1, NOW())
             ON CONFLICT (key) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()",
            &[&payload],
        )
        .await
    {
        tracing::warn!(%error, "could not cache product catalog");
    }
}

async fn load_cached_products(
    db: &tokio_postgres::Client,
) -> Result<Option<Vec<Product>>, tokio_postgres::Error> {
    let row = db
        .query_opt(
            "SELECT payload FROM product_catalog_cache WHERE key = 'products'",
            &[],
        )
        .await?;

    Ok(row
        .and_then(|row| row.try_get::<_, String>(0).ok())
        .and_then(|payload| serde_json::from_str(&payload).ok()))
}

async fn list_products(
    State(state): State<AppState>,
    Query(query): Query<CatalogQuery>,
) -> Json<CatalogResponse> {
    let snapshot = state.catalog().await;
    let products = filter_and_sort(
        &snapshot.products,
        query.q.as_deref(),
        query.category.as_deref(),
        query.sort.as_deref(),
    );

    Json(CatalogResponse {
        total: products.len(),
        categories: categories_for(&snapshot.products),
        products,
        source: snapshot.source,
    })
}

async fn get_product(
    State(state): State<AppState>,
    Path(id): Path<String>,
) -> Result<Json<Product>, (StatusCode, Json<ApiError>)> {
    let snapshot = state.catalog().await;
    snapshot
        .products
        .into_iter()
        .find(|product| product.id == id)
        .map(Json)
        .ok_or_else(|| {
            (
                StatusCode::NOT_FOUND,
                Json(ApiError {
                    error: format!("No product found with id '{id}'"),
                }),
            )
        })
}

async fn health(State(state): State<AppState>) -> Json<Value> {
    Json(serde_json::json!({
        "status": "ok",
        "productsApi": state.products_api_url.is_some(),
        "catalogCache": state.db.is_some(),
        "userStore": if state.auth.store().is_persistent() { "postgres" } else { "memory" },
        "orderStore": if state.orders.is_persistent() { "postgres" } else { "memory" }
    }))
}

async fn api_not_found(Path(path): Path<String>) -> (StatusCode, Json<ApiError>) {
    (
        StatusCode::NOT_FOUND,
        Json(ApiError {
            error: format!("No API route found at '/api/{path}'"),
        }),
    )
}

pub fn router(state: AppState) -> Router {
    let static_dir = env::var("WEB_DIST").unwrap_or_else(|_| "web/dist".to_string());
    let index_file = format!("{static_dir}/index.html");
    let static_files = ServeDir::new(static_dir).fallback(ServeFile::new(index_file));

    let secure_cookie = env::var("SESSION_COOKIE_SECURE")
        .map(|value| {
            matches!(
                value.trim().to_ascii_lowercase().as_str(),
                "1" | "true" | "yes"
            )
        })
        .unwrap_or(false);
    let session_layer = SessionManagerLayer::new(MemoryStore::default())
        .with_secure(secure_cookie)
        .with_same_site(SameSite::Lax)
        .with_http_only(true);
    let auth_layer = AuthManagerLayerBuilder::new(state.auth.clone(), session_layer).build();

    Router::new()
        .route("/api/health", get(health))
        .route("/api/products", get(list_products))
        .route("/api/products/{id}", get(get_product))
        .route(
            "/api/orders",
            get(crate::orders::list_orders).post(crate::orders::create_order),
        )
        .route("/api/orders/{id}", get(crate::orders::get_order))
        .route("/api/auth/session", get(auth::session))
        .route("/api/auth/login", post(auth::login))
        .route("/api/auth/register", post(auth::register))
        .route("/api/auth/logout", post(auth::logout))
        .route("/api/{*path}", get(api_not_found))
        .fallback_service(static_files)
        .layer(auth_layer)
        .layer(CompressionLayer::new())
        .layer(TraceLayer::new_for_http())
        .with_state(state)
}
