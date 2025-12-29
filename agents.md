# Project Plan: High-Performance Viz Stack POC
**Stack:** Rust (Axum) + HTMX + Alpine.js + ECharts
**Goal:** Establish a reusable, production-grade pattern for org-wide data visualization that separates Analyst logic (Data) from Engineering logic (Performance/Interaction).

## 1. Architecture Overview

* **The Data Contract (Analyst Side):** A flat, "Tidy" JSON structure (Array of Objects).
* **The Backend (Rust/Axum):** Serves static assets and acts as a high-speed JSON pump.
* **The "Glue" (HTMX):** Handles network requests and event dispatching (no page reloads).
* **The State Manager (Alpine.js):** Encapsulates the ECharts instance, handles client-side interactivity (toggles, sizing), and consumes data events.
* **The Renderer (Apache ECharts):** Canvas-based rendering for high-performance plotting (50k+ points).

---

## 2. Implementation Phases

### Phase 1: The Rust Foundation (Backend)
**Objective:** Set up a high-speed HTTP server capable of serving static HTML and serialized JSON data.

- [ ] **Initialize Project:** `cargo new viz-demo`
- [ ] **Dependencies:** Add `axum`, `tokio`, `serde`, `serde_json`, `tower-http`.
- [ ] **The "Tidy" Struct:** Define a Rust struct that mirrors a standard R dataframe row.
    ```rust
    #[derive(Serialize)]
    struct DataPoint {
        date: String,
        category: String,
        value: f64,
    }
    ```
- [ ] **Data Endpoint:** Create `GET /api/chart-data`.
    - *Task:* Generate 10,000 dummy points to prove performance.
    - *Output:* `Json<Vec<DataPoint>>` wrapped in a standardized response envelope.
- [ ] **Static Serving:** Configure `tower_http::services::ServeDir` to serve an `./assets` folder.

### Phase 2: The "Glue" Architecture (Frontend Skeleton)
**Objective:** Create the HTML structure without writing "Spaghetti JS".

- [ ] **Base HTML:** Create `assets/index.html`.
- [ ] **CDN Imports:** Import ECharts (minified), Alpine.js, and HTMX.
- [ ] **Layout:** Create a responsive grid layout (CSS Grid or Tailwind) to test chart resizing behavior.
- [ ] **HTMX Trigger:** Implement a button that requests `/api/chart-data` but uses `hx-swap="none"` and broadcasts an event (e.g., `hx-on::after-request`).

### Phase 3: The Reactive Component (Alpine.js)
**Objective:** Build a reusable `chartComponent` that isolates ECharts logic from the DOM.

- [ ] **Component Definition:** Create `assets/js/chart-component.js`.
- [ ] **Lifecycle Hooks:**
    - `init()`: Initialize `echarts.init(this.$el)`.
    - `destroy()`: Ensure `chart.dispose()` is called to prevent memory leaks.
- [ ] **Resize Observer:** Implement a `ResizeObserver` within `init()` to trigger `chart.resize()` automatically.
- [ ] **Data Receiver:** Create a function `updateData(payload)` that parses the JSON from HTMX and executes `chart.setOption({ dataset: { source: payload } })`.
- [ ] **Client Interaction:** Add a simple client-side toggle (e.g., "Log Scale" or "Switch Series Type") that calls `chart.setOption` *without* a server roundtrip.

### Phase 4: Integration & "The Analyst Hand-off"
**Objective:** Verify the workflow where the backend data changes, but the frontend config remains stable.

- [ ] **The "Analyst" Simulation:**
    - Create a second Rust endpoint `/api/chart-data/variant-b` with a different distribution/shape.
    - Verify the frontend adapts simply by feeding the new data into the existing `dataset` slot.
- [ ] **Loading States:** Use HTMX `hx-indicator` to show a spinner over the chart div while Rust is serializing the data.

---

## 3. Success Criteria (The "Production Grade" Checklist)

1.  **Performance:** Can render 50k points in under 1 second (Server serialization + Network + Canvas Render).
2.  **Resilience:** Resizing the browser window effectively resizes the chart without a refresh.
3.  **Cleanliness:** `index.html` should contain **zero** inline JavaScript logic (only declarative Alpine `x-data` and HTMX attributes).
4.  **Separation:** Changing the chart color scheme should require editing JS; changing the data values should require editing Rust (or the database).

## 4. Future / Production Extensions (Post-Demo)
-   **Database:** Connect Axum to `sqlx` (Postgres) to stream real data.
-   **R Integration:** Create an R script that exports Parquet files, which the Rust server reads and serves (decoupling the Analyst from the API).
