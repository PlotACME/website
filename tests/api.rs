use axum::body::Body;
use axum::http::{Request, StatusCode};
use http_body_util::BodyExt;
use serde_json::Value;
use tower::ServiceExt;

use acme_website::api::AppState;
use acme_website::catalog::{Catalog, seed_products};
use acme_website::app;

fn test_app() -> axum::Router {
    app(
        AppState {
            catalog: Catalog::Memory(seed_products()),
        },
        "tests/fixtures/static",
    )
}

async fn json_response(response: axum::response::Response) -> (StatusCode, Value) {
    let status = response.status();
    let bytes = response.into_body().collect().await.unwrap().to_bytes();
    let value = serde_json::from_slice(&bytes).unwrap();
    (status, value)
}

#[tokio::test]
async fn health_reports_the_catalog_service() {
    let response = test_app()
        .oneshot(Request::get("/api/health").body(Body::empty()).unwrap())
        .await
        .unwrap();

    let (status, body) = json_response(response).await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["status"], "ok");
    assert_eq!(body["service"], "Product Catalog");
}

#[tokio::test]
async fn products_are_searchable_and_paginated() {
    let response = test_app()
        .oneshot(
            Request::get("/api/products?q=drone&pageSize=5")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();

    let (status, body) = json_response(response).await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["total"], 1);
    assert_eq!(body["page"], 1);
    assert_eq!(body["pageSize"], 5);
    assert_eq!(body["totalPages"], 1);
    assert_eq!(body["products"][0]["slug"], "nomad-compact-drone");
    assert!(body["products"][0]["features"].as_array().unwrap().len() >= 3);
}

#[tokio::test]
async fn products_can_be_filtered_by_category_and_price() {
    let response = test_app()
        .oneshot(
            Request::get("/api/products?category=everyday-goods&minPrice=3000&maxPrice=5000")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();

    let (status, body) = json_response(response).await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["total"], 3);
    let products = body["products"].as_array().unwrap();
    assert!(products.iter().all(|product| {
        let price = product["priceCents"].as_i64().unwrap();
        product["categorySlug"] == "everyday-goods" && (3000..=5000).contains(&price)
    }));
}

#[tokio::test]
async fn a_single_product_is_available_by_slug() {
    let response = test_app()
        .oneshot(
            Request::get("/api/products/alpine-ceramic-mug")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();

    let (status, body) = json_response(response).await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["name"], "Alpine Ceramic Mug");
    assert_eq!(body["category"], "Everyday Goods");
}

#[tokio::test]
async fn an_unknown_product_returns_not_found() {
    let response = test_app()
        .oneshot(
            Request::get("/api/products/does-not-exist")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();

    let (status, body) = json_response(response).await;
    assert_eq!(status, StatusCode::NOT_FOUND);
    assert_eq!(body["error"], "Product not found.");
}

#[tokio::test]
async fn client_side_routes_fall_back_to_the_spa_shell() {
    let response = test_app()
        .oneshot(
            Request::get("/products/alpine-ceramic-mug")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();

    assert_eq!(response.status(), StatusCode::OK);
    let bytes = response.into_body().collect().await.unwrap().to_bytes();
    let body = String::from_utf8(bytes.to_vec()).unwrap();
    assert!(body.contains("ACME test shell"));
}

#[tokio::test]
async fn categories_cover_the_whole_catalog() {
    let response = test_app()
        .oneshot(
            Request::get("/api/categories")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();

    let (status, body) = json_response(response).await;
    assert_eq!(status, StatusCode::OK);
    let categories = body.as_array().unwrap();
    assert_eq!(categories.len(), 3);
    let names: Vec<_> = categories
        .iter()
        .map(|category| category["name"].as_str().unwrap())
        .collect();
    assert_eq!(
        names,
        vec!["Everyday Goods", "Vehicles & Gadgets", "Explosives & Weapons"]
    );
    let total: i64 = categories
        .iter()
        .map(|category| category["count"].as_i64().unwrap())
        .sum();
    assert_eq!(total, 18);
}
