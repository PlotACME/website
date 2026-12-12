use std::cmp::Ordering;
use std::time::Duration;

use serde::{Deserialize, Serialize};
use sqlx::postgres::PgPoolOptions;
use sqlx::{PgPool, Postgres, QueryBuilder};
use tracing::{info, warn};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Product {
    pub id: i64,
    pub slug: String,
    pub name: String,
    pub description: String,
    pub category: String,
    pub category_slug: String,
    pub price_cents: i64,
    pub currency: String,
    pub rating: f64,
    pub review_count: i32,
    pub stock: i32,
    pub featured: bool,
    pub badge: Option<String>,
    pub features: Vec<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Category {
    pub slug: String,
    pub name: String,
    pub description: String,
    pub count: i64,
}

#[derive(Debug, Clone, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct ProductQuery {
    pub q: Option<String>,
    pub category: Option<String>,
    pub min_price: Option<i64>,
    pub max_price: Option<i64>,
    pub sort: Option<String>,
    pub page: Option<u32>,
    pub page_size: Option<u32>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProductListResponse {
    pub products: Vec<Product>,
    pub total: i64,
    pub page: u32,
    pub page_size: u32,
    pub total_pages: u32,
}

#[derive(Debug, Clone, Copy)]
pub struct CategoryMeta {
    pub slug: &'static str,
    pub name: &'static str,
    pub description: &'static str,
}

pub const CATEGORIES: [CategoryMeta; 3] = [
    CategoryMeta {
        slug: "everyday-goods",
        name: "Everyday Goods",
        description: "Considered objects for the home, the desk, and the everyday.",
    },
    CategoryMeta {
        slug: "vehicles-gadgets",
        name: "Vehicles & Gadgets",
        description: "Practical technology for the road, the trail, and the workshop.",
    },
    CategoryMeta {
        slug: "explosives-weapons",
        name: "Explosives & Weapons",
        description: "Specialist field equipment, selected and stored responsibly.",
    },
];

fn normalized_pagination(query: &ProductQuery) -> (u32, u32) {
    let page = query.page.unwrap_or(1).max(1);
    let page_size = query.page_size.unwrap_or(12).clamp(1, 48);
    (page, page_size)
}

fn total_pages(total: i64, page_size: u32) -> u32 {
    if total <= 0 {
        0
    } else {
        ((total as u64).div_ceil(page_size as u64)) as u32
    }
}

fn compare_products(a: &Product, b: &Product, sort: &str) -> Ordering {
    match sort {
        "price-asc" => a.price_cents.cmp(&b.price_cents),
        "price-desc" => b.price_cents.cmp(&a.price_cents),
        "rating-desc" => b
            .rating
            .partial_cmp(&a.rating)
            .unwrap_or(Ordering::Equal),
        "name-asc" => a.name.to_lowercase().cmp(&b.name.to_lowercase()),
        _ => b
            .featured
            .cmp(&a.featured)
            .then_with(|| b.rating.partial_cmp(&a.rating).unwrap_or(Ordering::Equal))
            .then_with(|| a.price_cents.cmp(&b.price_cents)),
    }
}

fn product_matches(product: &Product, query: &ProductQuery) -> bool {
    if let Some(term) = query.q.as_deref().map(str::trim).filter(|v| !v.is_empty()) {
        let term = term.to_lowercase();
        let haystack = format!(
            "{} {} {}",
            product.name, product.description, product.category
        )
        .to_lowercase();
        if !haystack.contains(&term) {
            return false;
        }
    }

    if let Some(category) = query
        .category
        .as_deref()
        .map(str::trim)
        .filter(|v| !v.is_empty())
    {
        if product.category_slug != category && product.category != category {
            return false;
        }
    }

    if let Some(min) = query.min_price {
        if product.price_cents < min {
            return false;
        }
    }
    if let Some(max) = query.max_price {
        if product.price_cents > max {
            return false;
        }
    }

    true
}

#[derive(Debug, sqlx::FromRow)]
struct ProductRow {
    id: i64,
    slug: String,
    name: String,
    description: String,
    category: String,
    category_slug: String,
    price_cents: i64,
    currency: String,
    rating: f64,
    review_count: i32,
    stock: i32,
    featured: bool,
    badge: Option<String>,
    features: sqlx::types::Json<Vec<String>>,
}

impl From<ProductRow> for Product {
    fn from(row: ProductRow) -> Self {
        Self {
            id: row.id,
            slug: row.slug,
            name: row.name,
            description: row.description,
            category: row.category,
            category_slug: row.category_slug,
            price_cents: row.price_cents,
            currency: row.currency,
            rating: row.rating,
            review_count: row.review_count,
            stock: row.stock,
            featured: row.featured,
            badge: row.badge,
            features: row.features.0,
        }
    }
}

const PRODUCT_COLUMNS: &str = "id, slug, name, description, category, category_slug, \
     price_cents, currency, rating, review_count, stock, featured, badge, features";

#[derive(Debug, Clone)]
pub enum Catalog {
    Memory(Vec<Product>),
    Postgres(PgPool),
}

impl Catalog {
    pub async fn from_env() -> anyhow::Result<Self> {
        let Some(database_url) = std::env::var("DATABASE_URL")
            .ok()
            .filter(|value| !value.trim().is_empty())
        else {
            info!("DATABASE_URL is not set; using the in-memory product catalog");
            return Ok(Self::Memory(seed_products()));
        };

        match Self::postgres(&database_url).await {
            Ok(catalog) => Ok(catalog),
            Err(error) => {
                warn!(%error, "could not connect to postgres; using the in-memory product catalog");
                Ok(Self::Memory(seed_products()))
            }
        }
    }

    async fn postgres(database_url: &str) -> anyhow::Result<Self> {
        let pool = PgPoolOptions::new()
            .max_connections(5)
            .acquire_timeout(Duration::from_secs(5))
            .connect(database_url)
            .await?;

        sqlx::raw_sql(include_str!("../migrations/0001_init.sql"))
            .execute(&pool)
            .await?;

        let count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM products")
            .fetch_one(&pool)
            .await?;

        if count == 0 {
            for product in seed_products() {
                sqlx::query(
                    "INSERT INTO products \
                     (slug, name, description, category, category_slug, price_cents, currency, \
                      rating, review_count, stock, featured, badge, features) \
                     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13) \
                     ON CONFLICT (slug) DO NOTHING",
                )
                .bind(&product.slug)
                .bind(&product.name)
                .bind(&product.description)
                .bind(&product.category)
                .bind(&product.category_slug)
                .bind(product.price_cents)
                .bind(&product.currency)
                .bind(product.rating)
                .bind(product.review_count)
                .bind(product.stock)
                .bind(product.featured)
                .bind(&product.badge)
                .bind(sqlx::types::Json(product.features))
                .execute(&pool)
                .await?;
            }
            info!("seeded the postgres product catalog");
        }

        info!("using the postgres product catalog");
        Ok(Self::Postgres(pool))
    }

    pub async fn list(&self, query: &ProductQuery) -> anyhow::Result<ProductListResponse> {
        let (page, page_size) = normalized_pagination(query);
        let sort = query.sort.as_deref().unwrap_or("featured");

        match self {
            Self::Memory(products) => {
                let mut filtered: Vec<Product> = products
                    .iter()
                    .filter(|product| product_matches(product, query))
                    .cloned()
                    .collect();
                filtered.sort_by(|a, b| compare_products(a, b, sort));
                let total = filtered.len() as i64;
                let start = ((page - 1) as usize).saturating_mul(page_size as usize);
                let products = filtered
                    .into_iter()
                    .skip(start)
                    .take(page_size as usize)
                    .collect();

                Ok(ProductListResponse {
                    products,
                    total,
                    page,
                    page_size,
                    total_pages: total_pages(total, page_size),
                })
            }
            Self::Postgres(pool) => {
                let offset = ((page - 1) as i64) * i64::from(page_size);

                let mut count_builder: QueryBuilder<Postgres> =
                    QueryBuilder::new("SELECT COUNT(*) FROM products WHERE 1 = 1");
                push_filters(&mut count_builder, query);
                let total: i64 = count_builder.build_query_scalar().fetch_one(pool).await?;

                let mut list_builder: QueryBuilder<Postgres> =
                    QueryBuilder::new(format!("SELECT {PRODUCT_COLUMNS} FROM products WHERE 1 = 1"));
                push_filters(&mut list_builder, query);
                match sort {
                    "price-asc" => {
                        list_builder.push(" ORDER BY price_cents ASC, name ASC");
                    }
                    "price-desc" => {
                        list_builder.push(" ORDER BY price_cents DESC, name ASC");
                    }
                    "rating-desc" => {
                        list_builder.push(" ORDER BY rating DESC, review_count DESC, name ASC");
                    }
                    "name-asc" => {
                        list_builder.push(" ORDER BY lower(name) ASC");
                    }
                    _ => {
                        list_builder.push(
                            " ORDER BY featured DESC, rating DESC, price_cents ASC, name ASC",
                        );
                    }
                }
                list_builder
                    .push(" LIMIT ")
                    .push_bind(i64::from(page_size))
                    .push(" OFFSET ")
                    .push_bind(offset);

                let rows: Vec<ProductRow> = list_builder.build_query_as().fetch_all(pool).await?;

                Ok(ProductListResponse {
                    products: rows.into_iter().map(Product::from).collect(),
                    total,
                    page,
                    page_size,
                    total_pages: total_pages(total, page_size),
                })
            }
        }
    }

    pub async fn get(&self, slug: &str) -> anyhow::Result<Option<Product>> {
        match self {
            Self::Memory(products) => Ok(products.iter().find(|product| product.slug == slug).cloned()),
            Self::Postgres(pool) => {
                let row: Option<ProductRow> = sqlx::query_as(&format!(
                    "SELECT {PRODUCT_COLUMNS} FROM products WHERE slug = $1"
                ))
                .bind(slug)
                .fetch_optional(pool)
                .await?;
                Ok(row.map(Product::from))
            }
        }
    }

    pub async fn categories(&self) -> anyhow::Result<Vec<Category>> {
        let counts = match self {
            Self::Memory(products) => CATEGORIES
                .iter()
                .map(|category| {
                    let count = products
                        .iter()
                        .filter(|product| product.category_slug == category.slug)
                        .count() as i64;
                    (category.slug.to_string(), count)
                })
                .collect::<Vec<_>>(),
            Self::Postgres(pool) => {
                let rows: Vec<(String, i64)> = sqlx::query_as(
                    "SELECT category_slug, COUNT(*) FROM products GROUP BY category_slug",
                )
                .fetch_all(pool)
                .await?;
                rows
            }
        };

        Ok(CATEGORIES
            .iter()
            .map(|category| Category {
                slug: category.slug.to_string(),
                name: category.name.to_string(),
                description: category.description.to_string(),
                count: counts
                    .iter()
                    .find(|(slug, _)| slug == category.slug)
                    .map(|(_, count)| *count)
                    .unwrap_or(0),
            })
            .collect())
    }
}

fn push_filters(builder: &mut QueryBuilder<Postgres>, query: &ProductQuery) {
    if let Some(term) = query.q.as_deref().map(str::trim).filter(|v| !v.is_empty()) {
        let pattern = format!("%{term}%");
        builder
            .push(" AND (name ILIKE ")
            .push_bind(pattern.clone())
            .push(" OR description ILIKE ")
            .push_bind(pattern.clone())
            .push(" OR category ILIKE ")
            .push_bind(pattern)
            .push(")");
    }

    if let Some(category) = query
        .category
        .as_deref()
        .map(str::trim)
        .filter(|v| !v.is_empty())
    {
        builder
            .push(" AND (category_slug = ")
            .push_bind(category.to_string())
            .push(" OR category = ")
            .push_bind(category.to_string())
            .push(")");
    }

    if let Some(min) = query.min_price {
        builder.push(" AND price_cents >= ").push_bind(min);
    }
    if let Some(max) = query.max_price {
        builder.push(" AND price_cents <= ").push_bind(max);
    }
}

#[allow(clippy::too_many_arguments)]
fn product(
    id: i64,
    slug: &str,
    name: &str,
    description: &str,
    category: &str,
    category_slug: &str,
    price_cents: i64,
    rating: f64,
    review_count: i32,
    stock: i32,
    featured: bool,
    badge: Option<&str>,
    features: &[&str],
) -> Product {
    Product {
        id,
        slug: slug.to_string(),
        name: name.to_string(),
        description: description.to_string(),
        category: category.to_string(),
        category_slug: category_slug.to_string(),
        price_cents,
        currency: "USD".to_string(),
        rating,
        review_count,
        stock,
        featured,
        badge: badge.map(str::to_string),
        features: features.iter().map(|value| value.to_string()).collect(),
    }
}

pub fn seed_products() -> Vec<Product> {
    vec![
        product(
            1,
            "alpine-ceramic-mug",
            "Alpine Ceramic Mug",
            "A quietly confident mug with a satin glaze and a generous handle. Fired for everyday use, sized for a proper morning coffee.",
            "Everyday Goods",
            "everyday-goods",
            1800,
            4.8,
            126,
            42,
            true,
            Some("Bestseller"),
            &[
                "Stoneware ceramic with a satin glaze",
                "Dishwasher and microwave safe",
                "360 ml capacity",
            ],
        ),
        product(
            2,
            "linen-throw-blanket",
            "Linen Throw Blanket",
            "Washed European linen with a soft, lived-in hand. Light enough for summer evenings and warm enough for the sofa.",
            "Everyday Goods",
            "everyday-goods",
            6400,
            4.7,
            84,
            18,
            true,
            None,
            &[
                "100% European linen",
                "Pre-washed for softness",
                "130 x 180 cm",
            ],
        ),
        product(
            3,
            "cedar-desk-organizer",
            "Cedar Desk Organizer",
            "A modular tray carved from solid cedar. Keeps the essentials close without adding visual noise to the desk.",
            "Everyday Goods",
            "everyday-goods",
            3950,
            4.6,
            53,
            27,
            false,
            None,
            &[
                "Solid cedar with natural oil finish",
                "Three configurable compartments",
                "Felt-lined base",
            ],
        ),
        product(
            4,
            "everyday-canvas-tote",
            "Everyday Canvas Tote",
            "A heavyweight cotton tote with reinforced handles and a clean, unprinted face. Built to carry more than the weekly shop.",
            "Everyday Goods",
            "everyday-goods",
            2800,
            4.5,
            211,
            63,
            false,
            Some("Everyday pick"),
            &[
                "18 oz heavyweight cotton canvas",
                "Reinforced shoulder straps",
                "Interior key loop",
            ],
        ),
        product(
            5,
            "stoneware-serving-bowl",
            "Stoneware Serving Bowl",
            "A wide, low bowl for shared tables. The reactive glaze makes every piece slightly different.",
            "Everyday Goods",
            "everyday-goods",
            4200,
            4.9,
            67,
            21,
            false,
            None,
            &[
                "High-fired stoneware",
                "Reactive matte glaze",
                "Oven safe to 220 C",
            ],
        ),
        product(
            6,
            "recycled-glass-carafe",
            "Recycled Glass Carafe",
            "A balanced carafe made from recycled glass, with a narrow neck and a wide base. For water, wine, or flowers.",
            "Everyday Goods",
            "everyday-goods",
            3400,
            4.4,
            39,
            35,
            false,
            None,
            &[
                "100% recycled glass",
                "1 litre capacity",
                "Hand wash recommended",
            ],
        ),
        product(
            7,
            "nomad-compact-drone",
            "Nomad Compact Drone",
            "A foldable travel drone with a stabilised camera and quiet propellers. Fits in a jacket pocket, ready for the next detour.",
            "Vehicles & Gadgets",
            "vehicles-gadgets",
            34900,
            4.7,
            94,
            12,
            true,
            Some("New"),
            &[
                "4K stabilised camera",
                "32 minute flight time",
                "Folds to 14 cm",
            ],
        ),
        product(
            8,
            "trail-gps-handheld",
            "Trail GPS Handheld",
            "A rugged GPS with an always-on display and offline topo maps. Designed to keep working when the signal does not.",
            "Vehicles & Gadgets",
            "vehicles-gadgets",
            18900,
            4.8,
            76,
            16,
            true,
            None,
            &[
                "Offline topographical maps",
                "IP67 water and dust resistance",
                "18 hour battery life",
            ],
        ),
        product(
            9,
            "usb-c-travel-hub",
            "USB-C Travel Hub",
            "A compact aluminium hub that turns one port into a full travel desk. HDMI, USB-C, USB-A, and a card reader.",
            "Vehicles & Gadgets",
            "vehicles-gadgets",
            7900,
            4.5,
            183,
            54,
            false,
            Some("Bestseller"),
            &[
                "4K HDMI output",
                "100 W pass-through charging",
                "Machined aluminium body",
            ],
        ),
        product(
            10,
            "roadside-jump-starter",
            "Roadside Jump Starter",
            "A pocket-sized jump starter with reverse-polarity protection and a built-in torch. A calm answer to a dead battery.",
            "Vehicles & Gadgets",
            "vehicles-gadgets",
            12900,
            4.6,
            102,
            29,
            false,
            None,
            &[
                "12 V petrol and diesel compatible",
                "Reverse-polarity protection",
                "USB-C recharging",
            ],
        ),
        product(
            11,
            "magnetic-bike-light-set",
            "Magnetic Bike Light Set",
            "A front and rear light pair with magnetic mounts and a daylight flash mode. Tool-free to fit and easy to pocket.",
            "Vehicles & Gadgets",
            "vehicles-gadgets",
            4400,
            4.4,
            58,
            44,
            false,
            None,
            &[
                "USB-C rechargeable",
                "IPX6 weather resistant",
                "Up to 20 hours runtime",
            ],
        ),
        product(
            12,
            "all-weather-action-camera",
            "All-Weather Action Camera",
            "A waterproof action camera with a wide lens and simple controls. Made for mud, rain, and the occasional unplanned river crossing.",
            "Vehicles & Gadgets",
            "vehicles-gadgets",
            26900,
            4.7,
            88,
            13,
            false,
            None,
            &[
                "Waterproof to 10 m without a case",
                "4K 60 fps video",
                "Magnetic quick-release mount",
            ],
        ),
        product(
            13,
            "signal-flare-kit",
            "Signal Flare Kit",
            "A compact, sealed signal kit for remote travel and group outings. Includes hand-held flares and a waterproof instruction card.",
            "Explosives & Weapons",
            "explosives-weapons",
            5900,
            4.6,
            31,
            24,
            true,
            Some("Field pick"),
            &[
                "Sealed weather-resistant case",
                "Includes three hand-held flares",
                "Five year shelf life",
            ],
        ),
        product(
            14,
            "precision-camp-axe",
            "Precision Camp Axe",
            "A compact camp axe with a forged head and a balanced hickory handle. For splitting kindling and clearing small branches.",
            "Explosives & Weapons",
            "explosives-weapons",
            8900,
            4.8,
            64,
            17,
            true,
            None,
            &[
                "Forged carbon steel head",
                "Hickory handle with linseed finish",
                "Includes a leather blade cover",
            ],
        ),
        product(
            15,
            "tactical-storage-case",
            "Tactical Storage Case",
            "A rigid, stackable case with pick-and-pluck foam. Keeps specialist equipment organised, dry, and ready to transport.",
            "Explosives & Weapons",
            "explosives-weapons",
            7400,
            4.5,
            47,
            33,
            false,
            None,
            &[
                "Impact-resistant polypropylene shell",
                "Pick-and-pluck foam insert",
                "Pressure equalisation valve",
            ],
        ),
        product(
            16,
            "airsoft-training-rifle",
            "Airsoft Training Rifle",
            "A balanced airsoft training rifle with adjustable sights and a quiet gearbox. For supervised training and range practice.",
            "Explosives & Weapons",
            "explosives-weapons",
            21900,
            4.3,
            22,
            8,
            false,
            Some("Restricted"),
            &[
                "Adjustable rear sight",
                "Safe semi-automatic operation",
                "Requires adult supervision",
            ],
        ),
        product(
            17,
            "range-safety-glasses",
            "Range Safety Glasses",
            "Low-profile safety glasses with clear, anti-fog lenses and a secure wrap fit. Essential kit for any range day.",
            "Explosives & Weapons",
            "explosives-weapons",
            3600,
            4.7,
            115,
            71,
            false,
            None,
            &[
                "ANSI Z87.1 rated lenses",
                "Anti-fog and anti-scratch coating",
                "Interchangeable nose bridge",
            ],
        ),
        product(
            18,
            "field-cleaning-kit",
            "Field Cleaning Kit",
            "A compact maintenance roll with brushes, patches, and a folding cleaning rod. Everything needed to keep field equipment in order.",
            "Explosives & Weapons",
            "explosives-weapons",
            4900,
            4.4,
            36,
            26,
            false,
            None,
            &[
                "Canvas roll with individual pockets",
                "Brass brushes and cotton patches",
                "Folding aluminium rod",
            ],
        ),
    ]
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn searches_name_description_and_category() {
        let catalog = Catalog::Memory(seed_products());

        let query = ProductQuery {
            q: Some("drone".to_string()),
            ..ProductQuery::default()
        };
        let response = tokio::runtime::Runtime::new()
            .unwrap()
            .block_on(catalog.list(&query))
            .unwrap();

        assert_eq!(response.total, 1);
        assert_eq!(response.products[0].slug, "nomad-compact-drone");
    }

    #[test]
    fn filters_by_category_and_price() {
        let catalog = Catalog::Memory(seed_products());

        let query = ProductQuery {
            category: Some("everyday-goods".to_string()),
            min_price: Some(3000),
            max_price: Some(5000),
            ..ProductQuery::default()
        };
        let response = tokio::runtime::Runtime::new()
            .unwrap()
            .block_on(catalog.list(&query))
            .unwrap();

        assert_eq!(response.total, 3);
        assert!(response
            .products
            .iter()
            .all(|product| product.category_slug == "everyday-goods"));
        assert!(response
            .products
            .iter()
            .all(|product| (3000..=5000).contains(&product.price_cents)));
    }

    #[test]
    fn sorts_prices_and_paginates() {
        let catalog = Catalog::Memory(seed_products());

        let query = ProductQuery {
            sort: Some("price-asc".to_string()),
            page: Some(2),
            page_size: Some(5),
            ..ProductQuery::default()
        };
        let response = tokio::runtime::Runtime::new()
            .unwrap()
            .block_on(catalog.list(&query))
            .unwrap();

        assert_eq!(response.total, 18);
        assert_eq!(response.page, 2);
        assert_eq!(response.page_size, 5);
        assert_eq!(response.total_pages, 4);
        assert_eq!(response.products.len(), 5);
        assert_eq!(response.products[0].slug, "stoneware-serving-bowl");
    }

    #[test]
    fn category_counts_cover_all_categories() {
        let catalog = Catalog::Memory(seed_products());
        let categories = tokio::runtime::Runtime::new()
            .unwrap()
            .block_on(catalog.categories())
            .unwrap();

        assert_eq!(categories.len(), 3);
        assert_eq!(categories.iter().map(|category| category.count).sum::<i64>(), 18);
    }
}
