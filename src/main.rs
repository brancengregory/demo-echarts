use axum::{
    routing::get,
    Json, Router,
};
use serde::Serialize;
use tokio::net::TcpListener;
use rand::Rng;
use chrono::{NaiveDate, Duration};
use tower_http::services::ServeDir;

#[derive(Serialize, Clone)]
struct DataPoint {
    timestamp: i64,
    category: String,
    value: f64,
}

#[derive(Serialize, Clone)]
struct ScatterPoint {
    x: f64,
    y: f64,
    category: String,
    size: f64,
}

// Function to generate 10,000 dummy data points
fn generate_chart_data() -> Vec<DataPoint> {
    let mut rng = rand::thread_rng();
    let start_date = NaiveDate::from_ymd_opt(2023, 1, 1).unwrap().and_hms_opt(0, 0, 0).unwrap();
    let categories = vec!["Category A", "Category B", "Category C"];
    let mut data = Vec::with_capacity(50_000);

    for i in 0..50_000 {
        let date = start_date + Duration::days(i / categories.len() as i64);
        let category = categories[rng.gen_range(0..categories.len())];
        let value = rng.gen_range(0.0..1000.0);

        data.push(DataPoint {
            timestamp: date.timestamp_millis(),
            category: category.to_string(),
            value,
        });
    }
    data
}

// Function to generate a different set of dummy data points
fn generate_chart_data_variant_b() -> Vec<DataPoint> {
    let mut rng = rand::thread_rng();
    let start_date = NaiveDate::from_ymd_opt(2023, 1, 1).unwrap().and_hms_opt(0, 0, 0).unwrap();
    let categories = vec!["Category X", "Category Y"];
    let mut data = Vec::with_capacity(50_000);

    for i in 0..50_000 {
        let date = start_date + Duration::days(i / categories.len() as i64);
        let category = categories[rng.gen_range(0..categories.len())];
        let value = rng.gen_range(500.0..1500.0) * (i as f64 / 10_000.0).sin().abs(); // Different shape

        data.push(DataPoint {
            timestamp: date.timestamp_millis(),
            category: category.to_string(),
            value,
        });
    }
    data
}

#[derive(Serialize, Clone)]
struct SummaryPoint {
    category: String,
    value: f64,
}

#[derive(Serialize, Clone)]
struct DemographicPoint {
    group: String, // e.g., "Male", "Female"
    category: String, // e.g., "White", "Black", "Hispanic", "Native American"
    value: f64,
}

#[derive(Serialize, Clone)]
struct BookingReleasePoint {
    timestamp: i64,
    bookings: i32,
    releases: i32,
}

// Function to generate summary data for the drilldown entry point
fn generate_summary_data() -> Vec<SummaryPoint> {
    vec![
        SummaryPoint { category: "Category A".to_string(), value: 45000.0 },
        SummaryPoint { category: "Category B".to_string(), value: 32000.0 },
        SummaryPoint { category: "Category C".to_string(), value: 58000.0 },
        SummaryPoint { category: "Category D".to_string(), value: 12000.0 },
        SummaryPoint { category: "Category E".to_string(), value: 29000.0 },
    ]
}

fn generate_demographics_data() -> Vec<DemographicPoint> {
    vec![
        DemographicPoint { group: "Male".to_string(), category: "White".to_string(), value: 450.0 },
        DemographicPoint { group: "Male".to_string(), category: "Black".to_string(), value: 380.0 },
        DemographicPoint { group: "Male".to_string(), category: "Hispanic".to_string(), value: 120.0 },
        DemographicPoint { group: "Male".to_string(), category: "Native American".to_string(), value: 90.0 },
        DemographicPoint { group: "Female".to_string(), category: "White".to_string(), value: 150.0 },
        DemographicPoint { group: "Female".to_string(), category: "Black".to_string(), value: 110.0 },
        DemographicPoint { group: "Female".to_string(), category: "Hispanic".to_string(), value: 40.0 },
        DemographicPoint { group: "Female".to_string(), category: "Native American".to_string(), value: 30.0 },
    ]
}

fn generate_booking_release_data() -> Vec<BookingReleasePoint> {
    let mut rng = rand::thread_rng();
    let start_date = NaiveDate::from_ymd_opt(2023, 1, 1).unwrap().and_hms_opt(0, 0, 0).unwrap();
    let mut data = Vec::with_capacity(365);

    for i in 0..365 {
        let date = start_date + Duration::days(i);
        // Add some noise and trend
        let base_bookings = 50.0 + (i as f64 / 10.0).sin() * 10.0;
        let base_releases = 48.0 + (i as f64 / 12.0).cos() * 10.0;
        
        data.push(BookingReleasePoint {
            timestamp: date.timestamp_millis(),
            bookings: (base_bookings + rng.gen_range(-5.0..10.0)) as i32,
            releases: (base_releases + rng.gen_range(-5.0..10.0)) as i32,
        });
    }
    data
}

// Function to generate detailed time-series for a specific category
fn generate_category_detail(category: String) -> Vec<DataPoint> {
    let mut rng = rand::thread_rng();
    let start_date = NaiveDate::from_ymd_opt(2023, 1, 1).unwrap().and_hms_opt(0, 0, 0).unwrap();
    let count = 5_000; // Detail view has fewer points but is specific
    let mut data = Vec::with_capacity(count);

    for i in 0..count {
        let date = start_date + Duration::days(i as i64);
        let value = rng.gen_range(10.0..100.0); 
        
        data.push(DataPoint {
            timestamp: date.timestamp_millis(),
            category: category.clone(),
            value,
        });
    }
    data
}

fn generate_scatter_data() -> Vec<ScatterPoint> {
    let mut rng = rand::thread_rng();
    let categories = vec!["Group A", "Group B", "Group C", "Group D"];
    let mut data = Vec::with_capacity(2_000); // 2k points for scatter is visually dense enough

    for _ in 0..2_000 {
        let category = categories[rng.gen_range(0..categories.len())].to_string();
        let x = rng.gen_range(0.0..100.0);
        let y = rng.gen_range(0.0..100.0) + (if category == "Group A" { 20.0 } else { 0.0 });
        let size = rng.gen_range(5.0..20.0);

        data.push(ScatterPoint {
            x,
            y,
            category,
            size,
        });
    }
    data
}


async fn chart_data_handler() -> Json<Vec<DataPoint>> {
    let data = generate_chart_data();
    Json(data)
}

async fn chart_data_variant_b_handler() -> Json<Vec<DataPoint>> {
    let data = generate_chart_data_variant_b();
    Json(data)
}

async fn chart_data_scatter_handler() -> Json<Vec<ScatterPoint>> {
    let data = generate_scatter_data();
    Json(data)
}

async fn chart_data_summary_handler() -> Json<Vec<SummaryPoint>> {
    Json(generate_summary_data())
}

async fn chart_data_demographics_handler() -> Json<Vec<DemographicPoint>> {
    Json(generate_demographics_data())
}

async fn chart_data_bookings_releases_handler() -> Json<Vec<BookingReleasePoint>> {
    Json(generate_booking_release_data())
}

async fn chart_data_detail_handler(axum::extract::Path(category): axum::extract::Path<String>) -> Json<Vec<DataPoint>> {
    Json(generate_category_detail(category))
}


#[tokio::main]
async fn main() {
    let app = Router::new()
        .route("/api/chart-data", get(chart_data_handler))
        .route("/api/chart-data/variant-b", get(chart_data_variant_b_handler))
        .route("/api/chart-data/scatter", get(chart_data_scatter_handler))
        .route("/api/chart-data/summary", get(chart_data_summary_handler))
        .route("/api/chart-data/demographics", get(chart_data_demographics_handler))
        .route("/api/chart-data/bookings-releases", get(chart_data_bookings_releases_handler))
        .route("/api/chart-data/detail/:category", get(chart_data_detail_handler))
        .nest_service("/", ServeDir::new("assets"));

    let listener = TcpListener::bind("0.0.0.0:3000").await.unwrap();
    println!("Listening on {}", listener.local_addr().unwrap());
    axum::serve(listener, app).await.unwrap();
}