use std::{sync::Arc, time::Duration};

use axum::{
    Json,
    extract::{Path, State},
    http::StatusCode,
    response::{IntoResponse, Response},
};
use serde::{Deserialize, Serialize, de::DeserializeOwned};
use tokio::sync::RwLock;

use crate::{api::AppState, auth::AuthSession};

const MAX_ORDER_ITEMS: usize = 50;
const MAX_QUANTITY: i64 = 99;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct OrderItemInput {
    pub product_id: String,
    pub quantity: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct OrderCustomer {
    pub name: String,
    pub email: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ShippingAddress {
    pub address: String,
    pub city: String,
    pub postal_code: String,
    pub country: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CreateOrderRequest {
    pub items: Vec<OrderItemInput>,
    pub customer: OrderCustomer,
    pub shipping: ShippingAddress,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct OrderItem {
    pub product_id: String,
    pub name: String,
    pub unit_price: f64,
    pub quantity: i64,
    pub line_total: f64,
    pub currency: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Order {
    pub id: i64,
    pub number: String,
    pub status: String,
    pub customer: OrderCustomer,
    pub shipping: ShippingAddress,
    pub items: Vec<OrderItem>,
    pub subtotal: f64,
    pub total: f64,
    pub currency: String,
    pub placed_at: i64,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct OrderListResponse {
    pub orders: Vec<Order>,
    pub total: usize,
}

#[derive(Debug)]
pub enum OrderApiError {
    Unauthorized,
    NotFound,
    BadRequest(String),
    Unavailable,
    Internal,
}

#[derive(Debug, Serialize)]
struct ErrorBody {
    error: String,
}

impl IntoResponse for OrderApiError {
    fn into_response(self) -> Response {
        let (status, error) = match self {
            Self::Unauthorized => (
                StatusCode::UNAUTHORIZED,
                "Sign in to place and manage your orders.".to_string(),
            ),
            Self::NotFound => (StatusCode::NOT_FOUND, "Order not found.".to_string()),
            Self::BadRequest(error) => (StatusCode::BAD_REQUEST, error),
            Self::Unavailable => (
                StatusCode::SERVICE_UNAVAILABLE,
                "Orders are temporarily unavailable.".to_string(),
            ),
            Self::Internal => (
                StatusCode::INTERNAL_SERVER_ERROR,
                "Orders are temporarily unavailable.".to_string(),
            ),
        };

        (status, Json(ErrorBody { error })).into_response()
    }
}

#[derive(Debug, Deserialize)]
struct ApiErrorBody {
    error: String,
}

#[derive(Serialize)]
struct LoginRequest<'a> {
    username: &'a str,
    password: &'a str,
}

#[derive(Deserialize)]
struct LoginResponse {
    token: String,
}

/// Client for the ACME-ERP Orders API.
#[derive(Clone)]
pub struct OrdersClient {
    http: reqwest::Client,
    base_url: Option<String>,
    username: String,
    password: String,
    token: Arc<RwLock<Option<String>>>,
}

impl OrdersClient {
    pub fn new(
        http: reqwest::Client,
        base_url: Option<String>,
        username: String,
        password: String,
    ) -> Self {
        let base_url = base_url
            .map(|value| value.trim().trim_end_matches('/').to_string())
            .filter(|value| !value.is_empty());

        if base_url.is_none() {
            tracing::warn!("ORDERS_API_URL is not set; order endpoints are disabled");
        }

        Self {
            http,
            base_url,
            username,
            password,
            token: Arc::new(RwLock::new(None)),
        }
    }

    pub fn is_configured(&self) -> bool {
        self.base_url.is_some()
    }

    pub async fn create(
        &self,
        user: &crate::auth::User,
        mut request: CreateOrderRequest,
    ) -> Result<Order, OrderApiError> {
        request.customer.email = user.email.clone();
        if request.customer.name.trim().is_empty() {
            request.customer.name = user.name.clone();
        }
        validate_request(&request)?;

        let payload = serde_json::to_value(&request).map_err(|error| {
            tracing::error!(%error, "could not serialize order");
            OrderApiError::Internal
        })?;
        let url = self.url("/api/orders")?;
        let response = self
            .send(reqwest::Method::POST, &url, Some(&payload))
            .await?;
        parse_response(response).await
    }

    pub async fn list(&self, user: &crate::auth::User) -> Result<OrderListResponse, OrderApiError> {
        let base = self.url("/api/orders")?;
        let mut url = reqwest::Url::parse(&base).map_err(|error| {
            tracing::error!(%error, "invalid ORDERS_API_URL");
            OrderApiError::Unavailable
        })?;
        url.query_pairs_mut()
            .append_pair("customerEmail", &user.email);

        let response = self.send(reqwest::Method::GET, url.as_str(), None).await?;
        parse_response(response).await
    }

    pub async fn get(&self, user: &crate::auth::User, id: i64) -> Result<Order, OrderApiError> {
        let url = self.url(&format!("/api/orders/{id}"))?;
        let response = self.send(reqwest::Method::GET, &url, None).await?;
        let order: Order = parse_response(response).await?;
        if !order.customer.email.eq_ignore_ascii_case(&user.email) {
            return Err(OrderApiError::NotFound);
        }
        Ok(order)
    }

    fn url(&self, path: &str) -> Result<String, OrderApiError> {
        let Some(base) = self.base_url.as_deref() else {
            return Err(OrderApiError::Unavailable);
        };
        Ok(format!("{base}{path}"))
    }

    async fn token(&self) -> Result<String, OrderApiError> {
        if let Some(token) = self.token.read().await.clone() {
            return Ok(token);
        }

        let url = self.url("/api/auth/login")?;
        let response = self
            .http
            .post(url)
            .timeout(Duration::from_secs(8))
            .json(&LoginRequest {
                username: &self.username,
                password: &self.password,
            })
            .send()
            .await
            .map_err(|error| {
                tracing::warn!(%error, "orders api login failed");
                OrderApiError::Unavailable
            })?;

        if !response.status().is_success() {
            let status = response.status();
            tracing::error!(%status, "orders api rejected the service credentials");
            return Err(OrderApiError::Unavailable);
        }

        let login: LoginResponse = response.json().await.map_err(|error| {
            tracing::error!(%error, "orders api returned an invalid login response");
            OrderApiError::Unavailable
        })?;

        *self.token.write().await = Some(login.token.clone());
        Ok(login.token)
    }

    async fn send(
        &self,
        method: reqwest::Method,
        url: &str,
        body: Option<&serde_json::Value>,
    ) -> Result<reqwest::Response, OrderApiError> {
        let token = self.token().await?;
        let response = self
            .request(method.clone(), url, &token, body)
            .send()
            .await
            .map_err(|error| {
                tracing::warn!(%error, "orders api request failed");
                OrderApiError::Unavailable
            })?;

        if response.status() == StatusCode::UNAUTHORIZED {
            *self.token.write().await = None;
            let token = self.token().await?;
            return self
                .request(method, url, &token, body)
                .send()
                .await
                .map_err(|error| {
                    tracing::warn!(%error, "orders api request failed");
                    OrderApiError::Unavailable
                });
        }

        Ok(response)
    }

    fn request(
        &self,
        method: reqwest::Method,
        url: &str,
        token: &str,
        body: Option<&serde_json::Value>,
    ) -> reqwest::RequestBuilder {
        let mut request = self.http.request(method, url).bearer_auth(token);
        if let Some(body) = body {
            request = request.json(body);
        }
        request
    }
}

fn validate_request(request: &CreateOrderRequest) -> Result<(), OrderApiError> {
    if request.customer.name.trim().is_empty() {
        return Err(OrderApiError::BadRequest("Enter your name.".to_string()));
    }
    if request.customer.email.trim().is_empty() {
        return Err(OrderApiError::BadRequest(
            "Enter your email address.".to_string(),
        ));
    }
    if request.shipping.address.trim().is_empty() {
        return Err(OrderApiError::BadRequest(
            "Enter a street address.".to_string(),
        ));
    }
    if request.shipping.city.trim().is_empty() {
        return Err(OrderApiError::BadRequest("Enter a city.".to_string()));
    }
    if request.shipping.postal_code.trim().is_empty() {
        return Err(OrderApiError::BadRequest(
            "Enter a postal code.".to_string(),
        ));
    }
    if request.shipping.country.trim().is_empty() {
        return Err(OrderApiError::BadRequest("Enter a country.".to_string()));
    }
    if request.items.is_empty() {
        return Err(OrderApiError::BadRequest(
            "Add at least one product to the order.".to_string(),
        ));
    }
    if request.items.len() > MAX_ORDER_ITEMS {
        return Err(OrderApiError::BadRequest(
            "Orders can contain at most 50 items.".to_string(),
        ));
    }
    for item in &request.items {
        if item.product_id.trim().is_empty() {
            return Err(OrderApiError::BadRequest(
                "Every order item needs a product.".to_string(),
            ));
        }
        if item.quantity < 1 || item.quantity > MAX_QUANTITY {
            return Err(OrderApiError::BadRequest(
                "Every order item needs a quantity between 1 and 99.".to_string(),
            ));
        }
    }
    Ok(())
}

async fn parse_response<T: DeserializeOwned>(
    response: reqwest::Response,
) -> Result<T, OrderApiError> {
    let status = response.status();
    if status.is_success() {
        return response.json::<T>().await.map_err(|error| {
            tracing::error!(%error, "orders api returned an invalid payload");
            OrderApiError::Unavailable
        });
    }

    match status {
        StatusCode::NOT_FOUND => Err(OrderApiError::NotFound),
        StatusCode::BAD_REQUEST | StatusCode::CONFLICT => {
            let message = response
                .json::<ApiErrorBody>()
                .await
                .map(|body| body.error)
                .unwrap_or_else(|_| "The order could not be captured.".to_string());
            tracing::warn!(%status, %message, "orders api rejected the request");
            Err(OrderApiError::BadRequest(message))
        }
        StatusCode::UNAUTHORIZED | StatusCode::FORBIDDEN => {
            tracing::error!(%status, "orders api rejected the service credentials");
            Err(OrderApiError::Unavailable)
        }
        _ => {
            tracing::error!(%status, "orders api request failed");
            Err(OrderApiError::Unavailable)
        }
    }
}

pub async fn create_order(
    State(state): State<AppState>,
    auth_session: AuthSession,
    Json(request): Json<CreateOrderRequest>,
) -> Result<(StatusCode, Json<Order>), OrderApiError> {
    let user = auth_session
        .user()
        .await
        .ok_or(OrderApiError::Unauthorized)?;
    let order = state.orders.create(&user, request).await?;

    Ok((StatusCode::CREATED, Json(order)))
}

pub async fn list_orders(
    State(state): State<AppState>,
    auth_session: AuthSession,
) -> Result<Json<OrderListResponse>, OrderApiError> {
    let user = auth_session
        .user()
        .await
        .ok_or(OrderApiError::Unauthorized)?;
    state.orders.list(&user).await.map(Json)
}

pub async fn get_order(
    State(state): State<AppState>,
    auth_session: AuthSession,
    Path(id): Path<i64>,
) -> Result<Json<Order>, OrderApiError> {
    let user = auth_session
        .user()
        .await
        .ok_or(OrderApiError::Unauthorized)?;
    state.orders.get(&user, id).await.map(Json)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample_request() -> CreateOrderRequest {
        CreateOrderRequest {
            items: vec![OrderItemInput {
                product_id: "acme-tote-01".to_string(),
                quantity: 2,
            }],
            customer: OrderCustomer {
                name: "Ada Lovelace".to_string(),
                email: "ada@example.com".to_string(),
            },
            shipping: ShippingAddress {
                address: "1 ACME Way".to_string(),
                city: "Springfield".to_string(),
                postal_code: "12345".to_string(),
                country: "United States".to_string(),
            },
        }
    }

    #[test]
    fn serializes_payload_for_orders_api() {
        let value = serde_json::to_value(sample_request()).expect("request should serialize");

        assert_eq!(value["customer"]["name"], "Ada Lovelace");
        assert_eq!(value["customer"]["email"], "ada@example.com");
        assert_eq!(value["shipping"]["postal_code"], "12345");
        assert_eq!(value["items"][0]["product_id"], "acme-tote-01");
        assert_eq!(value["items"][0]["quantity"], 2);
    }

    #[test]
    fn deserializes_order_from_orders_api() {
        let order: Order = serde_json::from_value(serde_json::json!({
            "id": 1,
            "number": "ORD-20261213-0001",
            "status": "processing",
            "customer": { "name": "Ada Lovelace", "email": "ada@example.com" },
            "shipping": {
                "address": "1 ACME Way",
                "city": "Springfield",
                "postal_code": "12345",
                "country": "United States"
            },
            "items": [{
                "product_id": "acme-tote-01",
                "name": "Everyday Tote",
                "unit_price": 48.0,
                "quantity": 2,
                "line_total": 96.0,
                "currency": "USD"
            }],
            "subtotal": 96.0,
            "total": 96.0,
            "currency": "USD",
            "placed_at": 1797174216
        }))
        .expect("order should deserialize");

        assert_eq!(order.id, 1);
        assert_eq!(order.number, "ORD-20261213-0001");
        assert_eq!(order.items[0].line_total, 96.0);
        assert_eq!(order.shipping.postal_code, "12345");
    }

    #[test]
    fn rejects_incomplete_shipping() {
        let mut request = sample_request();
        request.shipping.city.clear();

        match validate_request(&request) {
            Err(OrderApiError::BadRequest(message)) => assert_eq!(message, "Enter a city."),
            other => panic!("expected a bad request, got {other:?}"),
        }
    }
}
