use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};

const PREFERRED_CATEGORIES: [&str; 3] = [
    "Everyday Goods",
    "Vehicles & Gadgets",
    "Explosives & Weapons",
];

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Product {
    pub id: String,
    pub name: String,
    #[serde(default)]
    pub description: String,
    #[serde(default = "default_category")]
    pub category: String,
    pub price: f64,
    #[serde(default = "default_currency")]
    pub currency: String,
    #[serde(default)]
    pub image_url: Option<String>,
    #[serde(default)]
    pub stock: Option<i64>,
    #[serde(default)]
    pub rating: Option<f64>,
}

fn default_category() -> String {
    "Everyday Goods".to_string()
}

fn default_currency() -> String {
    "USD".to_string()
}

#[derive(Debug, Clone, Serialize)]
pub struct CatalogResponse {
    pub products: Vec<Product>,
    pub categories: Vec<String>,
    pub total: usize,
    pub source: String,
}

pub fn sample_products() -> Vec<Product> {
    serde_json::from_str(include_str!("../data/sample_products.json"))
        .expect("sample catalog must be valid JSON")
}

/// Read products from either a bare array or the common list envelopes used by REST APIs.
pub fn parse_catalog(value: &Value) -> Vec<Product> {
    let items = if let Some(items) = value.as_array() {
        items.as_slice()
    } else if let Some(object) = value.as_object() {
        const LIST_KEYS: [&str; 4] = ["products", "items", "data", "results"];
        let Some(items) = LIST_KEYS
            .iter()
            .find_map(|key| object.get(*key).and_then(Value::as_array))
        else {
            return Vec::new();
        };
        items.as_slice()
    } else {
        return Vec::new();
    };

    items.iter().filter_map(normalize_product).collect()
}

pub fn normalize_product(value: &Value) -> Option<Product> {
    let object = value.as_object()?;
    let id = first_string(object, &["id", "productId", "product_id", "sku"])?;
    let name = first_string(object, &["name", "title", "productName", "product_name"])?;
    let price = first_number(object, &["price", "amount", "unitPrice", "unit_price"])?;

    let description = first_string(object, &["description", "summary", "details"])
        .unwrap_or_else(|| format!("{name} from the ACME product catalog."));
    let category = first_string(object, &["category", "categoryName", "category_name"])
        .or_else(|| {
            object
                .get("category")
                .and_then(Value::as_object)
                .and_then(|category| first_string(category, &["name", "title"]))
        })
        .unwrap_or_else(default_category);
    let currency = first_string(object, &["currency", "currencyCode", "currency_code"])
        .unwrap_or_else(default_currency)
        .to_uppercase();
    let image_url = first_string(
        object,
        &[
            "imageUrl",
            "image_url",
            "image",
            "thumbnail",
            "thumbnailUrl",
        ],
    )
    .or_else(|| {
        object
            .get("images")
            .and_then(Value::as_array)
            .and_then(|images| images.first())
            .and_then(|image| {
                image.as_str().map(str::to_string).or_else(|| {
                    image
                        .as_object()
                        .and_then(|image| first_string(image, &["url", "src"]))
                })
            })
    });
    let stock = first_integer(object, &["stock", "inventory", "quantity", "stockCount"]);
    let rating = first_number(object, &["rating", "averageRating", "average_rating"]);

    Some(Product {
        id,
        name,
        description,
        category,
        price,
        currency,
        image_url,
        stock,
        rating,
    })
}

pub fn filter_and_sort(
    products: &[Product],
    query: Option<&str>,
    category: Option<&str>,
    sort: Option<&str>,
) -> Vec<Product> {
    let query = query.map(str::trim).filter(|query| !query.is_empty());
    let category = category
        .map(str::trim)
        .filter(|category| !category.is_empty());

    let mut filtered: Vec<Product> = products
        .iter()
        .filter(|product| {
            category.is_none_or(|category| {
                product.category.eq_ignore_ascii_case(category)
                    || ((category.eq_ignore_ascii_case("all")
                        || category.eq_ignore_ascii_case("all products"))
                        && !product.category.is_empty())
            })
        })
        .filter(|product| {
            query.is_none_or(|query| {
                let haystack = format!(
                    "{} {} {}",
                    product.name, product.description, product.category
                );
                haystack.to_lowercase().contains(&query.to_lowercase())
            })
        })
        .cloned()
        .collect();

    match sort.unwrap_or("featured") {
        "price-asc" => filtered.sort_by(|a, b| {
            a.price
                .partial_cmp(&b.price)
                .unwrap_or(std::cmp::Ordering::Equal)
        }),
        "price-desc" => filtered.sort_by(|a, b| {
            b.price
                .partial_cmp(&a.price)
                .unwrap_or(std::cmp::Ordering::Equal)
        }),
        "name-asc" => filtered.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase())),
        "rating-desc" => filtered.sort_by(|a, b| {
            b.rating
                .unwrap_or_default()
                .partial_cmp(&a.rating.unwrap_or_default())
                .unwrap_or(std::cmp::Ordering::Equal)
        }),
        _ => filtered.sort_by(|a, b| {
            b.rating
                .unwrap_or_default()
                .partial_cmp(&a.rating.unwrap_or_default())
                .unwrap_or(std::cmp::Ordering::Equal)
                .then_with(|| a.name.cmp(&b.name))
        }),
    }

    filtered
}

pub fn categories_for(products: &[Product]) -> Vec<String> {
    let mut categories: Vec<String> = products
        .iter()
        .map(|product| product.category.clone())
        .filter(|category| !category.is_empty())
        .collect::<std::collections::BTreeSet<_>>()
        .into_iter()
        .collect();

    categories.sort_by_key(|category| {
        PREFERRED_CATEGORIES
            .iter()
            .position(|preferred| preferred.eq_ignore_ascii_case(category))
            .unwrap_or(PREFERRED_CATEGORIES.len())
    });
    categories
}

fn first_string(object: &Map<String, Value>, keys: &[&str]) -> Option<String> {
    keys.iter().find_map(|key| {
        object
            .get(*key)
            .and_then(Value::as_str)
            .map(str::trim)
            .filter(|value| !value.is_empty())
            .map(str::to_string)
    })
}

fn first_number(object: &Map<String, Value>, keys: &[&str]) -> Option<f64> {
    keys.iter().find_map(|key| {
        object.get(*key).and_then(|value| {
            value.as_f64().or_else(|| {
                value
                    .as_str()
                    .and_then(|value| value.replace(['$', ','], "").parse::<f64>().ok())
            })
        })
    })
}

fn first_integer(object: &Map<String, Value>, keys: &[&str]) -> Option<i64> {
    keys.iter().find_map(|key| {
        object.get(*key).and_then(|value| {
            value.as_i64().or_else(|| {
                value
                    .as_str()
                    .and_then(|value| value.replace(',', "").parse::<i64>().ok())
            })
        })
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sample_catalog_is_usable() {
        let products = sample_products();
        assert!(products.len() >= 6);
        assert!(products.iter().all(|product| product.price > 0.0));
        let categories = categories_for(&products);
        assert_eq!(categories, PREFERRED_CATEGORIES.to_vec());
    }

    #[test]
    fn normalizes_camel_case_products() {
        let product = normalize_product(&serde_json::json!({
            "productId": "p-1",
            "title": "Desk Tray",
            "description": "A tray.",
            "categoryName": "Everyday Goods",
            "amount": "36.00",
            "currencyCode": "usd",
            "thumbnailUrl": "/products/tray.svg",
            "stockCount": "12",
            "averageRating": 4.7
        }))
        .expect("product should normalize");

        assert_eq!(product.id, "p-1");
        assert_eq!(product.name, "Desk Tray");
        assert_eq!(product.price, 36.0);
        assert_eq!(product.currency, "USD");
        assert_eq!(product.stock, Some(12));
        assert_eq!(product.category, "Everyday Goods");
    }

    #[test]
    fn parses_wrapped_catalog_payloads() {
        let products = parse_catalog(&serde_json::json!({
            "data": [
                { "id": "a", "name": "Alpha", "price": 10 },
                { "id": "b", "name": "Beta", "description": "Second", "category": "Vehicles & Gadgets", "price": 20 }
            ]
        }));

        assert_eq!(products.len(), 2);
        assert_eq!(products[1].category, "Vehicles & Gadgets");
    }

    #[test]
    fn filters_and_sorts_products() {
        let products = sample_products();
        let filtered = filter_and_sort(
            &products,
            Some("mug"),
            Some("Everyday Goods"),
            Some("price-asc"),
        );
        assert_eq!(filtered.len(), 1);
        assert_eq!(filtered[0].name, "Stoneware Mug");

        let by_price = filter_and_sort(&products, None, None, Some("price-desc"));
        assert!(by_price[0].price >= by_price[1].price);

        let all = filter_and_sort(&products, None, Some("All"), None);
        assert_eq!(all.len(), products.len());

        let all_products = filter_and_sort(&products, None, Some("All products"), None);
        assert_eq!(all_products.len(), products.len());
    }
}
