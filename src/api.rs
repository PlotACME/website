use axum::extract::{Path, Query, State};
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use axum::routing::get;
use axum::{Json, Router};
use serde_json::json;

use crate::catalog::{Catalog, ProductQuery};

#[derive(Clone)]
pub struct AppState {
    pub catalog: Catalog,
}

#[derive(Debug)]
pub struct ApiError {
    status: StatusCode,
    message: String,
}

impl ApiError {
    fn not_found(message: impl Into<String>) -> Self {
        Self {
            status: StatusCode::NOT_FOUND,
            message: message.into(),
        }
    }
}

impl From<anyhow::Error> for ApiError {
    fn from(error: anyhow::Error) -> Self {
        tracing::error!(%error, "api request failed");
        Self {
            status: StatusCode::INTERNAL_SERVER_ERROR,
            message: "The product catalog is temporarily unavailable.".to_string(),
        }
    }
}

impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        (
            self.status,
            Json(json!({
                "error": self.message,
            })),
        )
            .into_response()
    }
}

pub fn router(state: AppState) -> Router {
    Router::new()
        .route("/api/health", get(health))
        .route("/api/products", get(list_products))
        .route("/api/products/{slug}", get(get_product))
        .route("/api/categories", get(list_categories))
        .with_state(state)
}

async fn health() -> Json<serde_json::Value> {
    Json(json!({
        "status": "ok",
        "service": "Product Catalog",
    }))
}

async fn list_products(
    State(state): State<AppState>,
    Query(query): Query<ProductQuery>,
) -> Result<Json<crate::catalog::ProductListResponse>, ApiError> {
    Ok(Json(state.catalog.list(&query).await?))
}

async fn get_product(
    State(state): State<AppState>,
    Path(slug): Path<String>,
) -> Result<Json<crate::catalog::Product>, ApiError> {
    state
        .catalog
        .get(&slug)
        .await?
        .map(Json)
        .ok_or_else(|| ApiError::not_found("Product not found."))
}

async fn list_categories(
    State(state): State<AppState>,
) -> Result<Json<Vec<crate::catalog::Category>>, ApiError> {
    Ok(Json(state.catalog.categories().await?))
}
