use std::{
    sync::{
        Arc,
        atomic::{AtomicI64, Ordering},
    },
    time::{SystemTime, UNIX_EPOCH},
};

use axum::{
    Json,
    extract::{Path, State},
    http::StatusCode,
    response::{IntoResponse, Response},
};
use serde::{Deserialize, Serialize};
use tokio::sync::RwLock;
use tokio_postgres::Client;

use crate::{api::AppState, auth::AuthSession, catalog::Product};

const MAX_ORDER_ITEMS: usize = 50;
const MAX_QUANTITY: i64 = 99;
const PROCESSING_STATUS: &str = "processing";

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

#[derive(Debug, Serialize)]
pub struct OrderListResponse {
    orders: Vec<Order>,
    total: usize,
}

#[derive(Debug, thiserror::Error)]
pub enum OrderError {
    #[error("{0}")]
    Validation(String),
    #[error(transparent)]
    Storage(#[from] tokio_postgres::Error),
    #[error(transparent)]
    Serialization(#[from] serde_json::Error),
}

#[derive(Debug)]
pub enum OrderApiError {
    Unauthorized,
    NotFound,
    BadRequest(String),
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
            Self::Internal => (
                StatusCode::INTERNAL_SERVER_ERROR,
                "Orders are temporarily unavailable.".to_string(),
            ),
        };

        (status, Json(ErrorBody { error })).into_response()
    }
}

impl From<OrderError> for OrderApiError {
    fn from(error: OrderError) -> Self {
        match error {
            OrderError::Validation(message) => Self::BadRequest(message),
            other => {
                tracing::error!(%other, "order storage failed");
                Self::Internal
            }
        }
    }
}

#[derive(Clone)]
pub struct OrderStore {
    kind: StoreKind,
}

#[derive(Clone)]
enum StoreKind {
    Database(Arc<Client>),
    Memory(Arc<MemoryOrders>),
}

#[derive(Default)]
struct MemoryOrders {
    orders: RwLock<Vec<StoredOrder>>,
    next_id: AtomicI64,
}

struct StoredOrder {
    user_id: i64,
    order: Order,
}

impl OrderStore {
    pub fn from_database(client: Arc<Client>) -> Self {
        Self {
            kind: StoreKind::Database(client),
        }
    }

    pub fn in_memory() -> Self {
        Self {
            kind: StoreKind::Memory(Arc::new(MemoryOrders::default())),
        }
    }

    pub fn is_persistent(&self) -> bool {
        matches!(self.kind, StoreKind::Database(_))
    }

    async fn next_id(&self) -> Result<i64, OrderError> {
        match &self.kind {
            StoreKind::Database(client) => {
                let row = client
                    .query_one(
                        "SELECT nextval(pg_get_serial_sequence('orders', 'id'))",
                        &[],
                    )
                    .await?;
                Ok(row.get(0))
            }
            StoreKind::Memory(orders) => Ok(orders.next_id.fetch_add(1, Ordering::Relaxed) + 1),
        }
    }

    pub async fn create(
        &self,
        user_id: i64,
        request: CreateOrderRequest,
        products: &[Product],
    ) -> Result<Order, OrderError> {
        let id = self.next_id().await?;
        let order = build_order(id, &request, products)?;
        self.insert(user_id, &order).await?;
        Ok(order)
    }

    async fn insert(&self, user_id: i64, order: &Order) -> Result<(), OrderError> {
        match &self.kind {
            StoreKind::Database(client) => {
                let payload = serde_json::to_string(order)?;
                client
                    .execute(
                        "INSERT INTO orders (
                            id, order_number, user_id, customer_email, status,
                            placed_at, total_cents, payload
                         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)",
                        &[
                            &order.id,
                            &order.number,
                            &user_id,
                            &order.customer.email,
                            &order.status,
                            &order.placed_at,
                            &to_cents(order.total),
                            &payload,
                        ],
                    )
                    .await?;
            }
            StoreKind::Memory(orders) => {
                orders.orders.write().await.push(StoredOrder {
                    user_id,
                    order: order.clone(),
                });
            }
        }

        Ok(())
    }

    pub async fn list(&self, user_id: i64) -> Result<Vec<Order>, OrderError> {
        match &self.kind {
            StoreKind::Database(client) => {
                let rows = client
                    .query(
                        "SELECT payload
                         FROM orders
                         WHERE user_id = $1
                         ORDER BY placed_at DESC, id DESC",
                        &[&user_id],
                    )
                    .await?;

                let mut orders = Vec::with_capacity(rows.len());
                for row in rows {
                    let payload: String = row.try_get(0)?;
                    orders.push(serde_json::from_str(&payload)?);
                }
                Ok(orders)
            }
            StoreKind::Memory(orders) => {
                let mut result: Vec<Order> = orders
                    .orders
                    .read()
                    .await
                    .iter()
                    .filter(|stored| stored.user_id == user_id)
                    .map(|stored| stored.order.clone())
                    .collect();
                result.sort_by(|a, b| b.placed_at.cmp(&a.placed_at).then_with(|| b.id.cmp(&a.id)));
                Ok(result)
            }
        }
    }

    pub async fn find(&self, user_id: i64, id: i64) -> Result<Option<Order>, OrderError> {
        match &self.kind {
            StoreKind::Database(client) => {
                let row = client
                    .query_opt(
                        "SELECT payload
                         FROM orders
                         WHERE id = $1 AND user_id = $2",
                        &[&id, &user_id],
                    )
                    .await?;

                match row {
                    Some(row) => {
                        let payload: String = row.try_get(0)?;
                        Ok(Some(serde_json::from_str(&payload)?))
                    }
                    None => Ok(None),
                }
            }
            StoreKind::Memory(orders) => Ok(orders
                .orders
                .read()
                .await
                .iter()
                .find(|stored| stored.user_id == user_id && stored.order.id == id)
                .map(|stored| stored.order.clone())),
        }
    }
}

fn build_order(
    id: i64,
    request: &CreateOrderRequest,
    products: &[Product],
) -> Result<Order, OrderError> {
    let customer = validate_customer(&request.customer)?;
    let shipping = validate_shipping(&request.shipping)?;

    if request.items.is_empty() {
        return Err(OrderError::Validation(
            "Add at least one product to your bag before placing an order.".to_string(),
        ));
    }
    if request.items.len() > MAX_ORDER_ITEMS {
        return Err(OrderError::Validation(format!(
            "An order can contain at most {MAX_ORDER_ITEMS} lines."
        )));
    }

    let mut quantities: Vec<(String, i64)> = Vec::new();
    for item in &request.items {
        let product_id = item.product_id.trim();
        if product_id.is_empty() {
            return Err(OrderError::Validation(
                "Every order line needs a product.".to_string(),
            ));
        }
        if item.quantity < 1 || item.quantity > MAX_QUANTITY {
            return Err(OrderError::Validation(format!(
                "Choose a quantity between 1 and {MAX_QUANTITY}."
            )));
        }

        if let Some((_, quantity)) = quantities
            .iter_mut()
            .find(|(existing_id, _)| existing_id == product_id)
        {
            *quantity += item.quantity;
            if *quantity > MAX_QUANTITY {
                return Err(OrderError::Validation(format!(
                    "Choose a quantity between 1 and {MAX_QUANTITY} per product."
                )));
            }
        } else {
            quantities.push((product_id.to_string(), item.quantity));
        }
    }

    let mut items = Vec::with_capacity(quantities.len());
    let mut total_cents = 0_i64;
    let mut currency: Option<String> = None;

    for (product_id, quantity) in quantities {
        let product = products
            .iter()
            .find(|product| product.id == product_id)
            .ok_or_else(|| {
                OrderError::Validation(format!(
                    "The product '{product_id}' is no longer in the catalog."
                ))
            })?;

        if let Some(stock) = product.stock
            && quantity > stock.max(0)
        {
            return Err(OrderError::Validation(format!(
                "Only {} of {} are available.",
                stock.max(0),
                product.name
            )));
        }

        let unit_cents = price_in_cents(product.price).ok_or_else(|| {
            OrderError::Validation(format!("{} does not have a valid price.", product.name))
        })?;
        let line_cents = unit_cents
            .checked_mul(quantity)
            .ok_or_else(|| OrderError::Validation("The order total is too large.".to_string()))?;
        total_cents = total_cents
            .checked_add(line_cents)
            .ok_or_else(|| OrderError::Validation("The order total is too large.".to_string()))?;

        let product_currency = if product.currency.trim().is_empty() {
            "USD".to_string()
        } else {
            product.currency.trim().to_uppercase()
        };
        match &currency {
            Some(existing) if !existing.eq_ignore_ascii_case(&product_currency) => {
                return Err(OrderError::Validation(
                    "An order can only contain products in one currency.".to_string(),
                ));
            }
            None => currency = Some(product_currency.clone()),
            _ => {}
        }

        items.push(OrderItem {
            product_id: product.id.clone(),
            name: product.name.clone(),
            unit_price: from_cents(unit_cents),
            quantity,
            line_total: from_cents(line_cents),
            currency: product_currency,
        });
    }

    Ok(Order {
        id,
        number: order_number(id),
        status: PROCESSING_STATUS.to_string(),
        customer,
        shipping,
        items,
        subtotal: from_cents(total_cents),
        total: from_cents(total_cents),
        currency: currency.unwrap_or_else(|| "USD".to_string()),
        placed_at: unix_timestamp(),
    })
}

fn validate_customer(customer: &OrderCustomer) -> Result<OrderCustomer, OrderError> {
    let name = customer.name.trim();
    let email = crate::auth::normalize_email(&customer.email);

    if name.is_empty() || name.chars().count() > 100 {
        return Err(OrderError::Validation(
            "Enter a name between 1 and 100 characters.".to_string(),
        ));
    }
    if crate::auth::validate_email(&email).is_err() {
        return Err(OrderError::Validation(
            "Enter a valid email address.".to_string(),
        ));
    }

    Ok(OrderCustomer {
        name: name.to_string(),
        email,
    })
}

fn validate_shipping(shipping: &ShippingAddress) -> Result<ShippingAddress, OrderError> {
    let address = required_field(&shipping.address, "street address", 200)?;
    let city = required_field(&shipping.city, "city", 100)?;
    let postal_code = required_field(&shipping.postal_code, "postal code", 32)?;
    let country = required_field(&shipping.country, "country", 80)?;

    Ok(ShippingAddress {
        address,
        city,
        postal_code,
        country,
    })
}

fn required_field(value: &str, name: &str, max_length: usize) -> Result<String, OrderError> {
    let value = value.trim();
    if value.is_empty() || value.chars().count() > max_length {
        return Err(OrderError::Validation(format!(
            "Enter a {name} between 1 and {max_length} characters."
        )));
    }
    Ok(value.to_string())
}

fn order_number(id: i64) -> String {
    format!("ACME-{id:06}")
}

fn price_in_cents(price: f64) -> Option<i64> {
    if price.is_finite() && price >= 0.0 {
        Some((price * 100.0).round() as i64)
    } else {
        None
    }
}

fn to_cents(amount: f64) -> i64 {
    price_in_cents(amount).unwrap_or_default()
}

fn from_cents(cents: i64) -> f64 {
    cents as f64 / 100.0
}

fn unix_timestamp() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_secs() as i64)
        .unwrap_or_default()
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
    let products = state.products().await;
    let order = state.orders.create(user.id, request, &products).await?;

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
    let orders = state.orders.list(user.id).await?;
    let total = orders.len();

    Ok(Json(OrderListResponse { orders, total }))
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
    state
        .orders
        .find(user.id, id)
        .await?
        .map(Json)
        .ok_or(OrderApiError::NotFound)
}

/// Creates the tables the Orders API needs when the postgres service is present.
pub async fn ensure_schema(client: &Client) -> Result<(), tokio_postgres::Error> {
    client
        .batch_execute(
            "CREATE TABLE IF NOT EXISTS orders (
                id BIGSERIAL PRIMARY KEY,
                order_number TEXT NOT NULL UNIQUE,
                user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                customer_email TEXT NOT NULL,
                status TEXT NOT NULL,
                placed_at BIGINT NOT NULL,
                total_cents BIGINT NOT NULL,
                payload TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS orders_user_placed_idx
                ON orders (user_id, placed_at DESC);",
        )
        .await
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::catalog::sample_products;

    fn request(product_id: &str, quantity: i64) -> CreateOrderRequest {
        CreateOrderRequest {
            items: vec![OrderItemInput {
                product_id: product_id.to_string(),
                quantity,
            }],
            customer: OrderCustomer {
                name: "Ferris Mueller".to_string(),
                email: "Ferris@Example.com".to_string(),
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
    fn builds_an_order_from_catalog_prices() {
        let products = sample_products();
        let product = &products[0];
        let order =
            build_order(42, &request(&product.id, 2), &products).expect("order should build");

        assert_eq!(order.number, "ACME-000042");
        assert_eq!(order.status, PROCESSING_STATUS);
        assert_eq!(order.customer.email, "ferris@example.com");
        assert_eq!(order.items.len(), 1);
        assert_eq!(order.items[0].quantity, 2);
        assert_eq!(order.items[0].unit_price, product.price);
        assert_eq!(order.total, product.price * 2.0);
        assert_eq!(order.currency, "USD");
    }

    #[test]
    fn merges_duplicate_product_lines() {
        let products = sample_products();
        let product = &products[0];
        let mut request = request(&product.id, 1);
        request.items.push(OrderItemInput {
            product_id: product.id.clone(),
            quantity: 2,
        });

        let order = build_order(1, &request, &products).expect("order should build");
        assert_eq!(order.items.len(), 1);
        assert_eq!(order.items[0].quantity, 3);
    }

    #[test]
    fn rejects_unknown_products_and_unavailable_stock() {
        let products = sample_products();
        let missing = build_order(1, &request("not-a-product", 1), &products);
        assert!(matches!(missing, Err(OrderError::Validation(_))));

        let mut unavailable = products[0].clone();
        unavailable.stock = Some(0);
        let unavailable_products = vec![unavailable];
        let result = build_order(
            1,
            &request(&unavailable_products[0].id, 1),
            &unavailable_products,
        );
        assert!(matches!(result, Err(OrderError::Validation(_))));
    }

    #[test]
    fn rejects_invalid_quantities_and_shipping_details() {
        let products = sample_products();
        let product = &products[0];

        assert!(matches!(
            build_order(1, &request(&product.id, 0), &products),
            Err(OrderError::Validation(_))
        ));

        let mut invalid_shipping = request(&product.id, 1);
        invalid_shipping.shipping.city = "   ".to_string();
        assert!(matches!(
            build_order(1, &invalid_shipping, &products),
            Err(OrderError::Validation(_))
        ));
    }

    #[tokio::test]
    async fn stores_and_lists_orders_per_user() {
        let store = OrderStore::in_memory();
        let products = sample_products();
        let product = &products[0];

        let first = store
            .create(7, request(&product.id, 1), &products)
            .await
            .expect("order should be stored");
        let second = store
            .create(8, request(&product.id, 2), &products)
            .await
            .expect("order should be stored");

        assert_eq!(first.id, 1);
        assert_eq!(second.id, 2);

        let orders = store.list(7).await.expect("orders should list");
        assert_eq!(orders.len(), 1);
        assert_eq!(orders[0].id, first.id);
        assert!(store.find(8, first.id).await.expect("lookup").is_none());
        assert_eq!(
            store
                .find(7, first.id)
                .await
                .expect("lookup")
                .map(|order| order.number),
            Some(first.number)
        );
    }
}
