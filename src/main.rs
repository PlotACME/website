mod api;
mod auth;
mod catalog;
mod orders;

use std::{env, time::Duration};

use anyhow::Context;
use tokio::net::TcpListener;
use tracing_subscriber::{layer::SubscriberExt, util::SubscriberInitExt};

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    tracing_subscriber::registry()
        .with(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| "acme_website=info,tower_http=info".into()),
        )
        .with(tracing_subscriber::fmt::layer())
        .init();

    let host = env::var("HOST").unwrap_or_else(|_| "0.0.0.0".to_string());
    let port = env::var("PORT")
        .unwrap_or_else(|_| "3000".to_string())
        .parse::<u16>()
        .context("PORT must be a valid TCP port")?;

    let products_api_url = env::var("PRODUCTS_API_URL")
        .ok()
        .map(|value| value.trim().to_string())
        .filter(|value| !value.is_empty());
    let orders_api_url = env::var("ORDERS_API_URL")
        .ok()
        .map(|value| value.trim().to_string())
        .filter(|value| !value.is_empty());
    let orders_api_username =
        env::var("ORDERS_API_USERNAME").unwrap_or_else(|_| "manager".to_string());
    let orders_api_password =
        env::var("ORDERS_API_PASSWORD").unwrap_or_else(|_| "acme123".to_string());
    let database_url = env::var("DATABASE_URL")
        .ok()
        .map(|value| value.trim().to_string())
        .filter(|value| !value.is_empty());

    let db = match database_url {
        Some(url) => api::connect_database(&url).await,
        None => None,
    };

    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(8))
        .user_agent("acme-website/0.1")
        .build()
        .context("could not build the HTTP client")?;

    let state = api::AppState::new(
        client,
        products_api_url,
        db,
        orders_api_url,
        orders_api_username,
        orders_api_password,
    );
    let app = api::router(state);
    let listener = TcpListener::bind((host.as_str(), port))
        .await
        .with_context(|| format!("could not bind to {host}:{port}"))?;

    tracing::info!("ACME Product Browser listening on http://{host}:{port}");
    axum::serve(listener, app)
        .await
        .context("HTTP server stopped unexpectedly")
}
