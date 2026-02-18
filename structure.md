# Architecture Guide: High-Performance Data Visualization Stack
**Stack:** Rust (Axum) + HTMX + Alpine.js + Apache ECharts

This document outlines the architectural pattern for building high-performance, interactive data visualization applications. It decouples data processing (Rust) from interaction logic (Alpine) and rendering (ECharts), using HTMX as the network transport layer.

---

## 1. Core Philosophy
*   **Backend (Rust):** Acts as a high-speed JSON pump and static file server. It does **not** render HTML fragments for charts.
*   **Transport (HTMX):** Handles user interactions (clicks) and network requests declaratively. It fetches JSON data and dispatches client-side events instead of swapping HTML.
*   **State (Alpine.js):** Manages the lifecycle of the visualization component, listens for data events, and bridges the gap between the DOM and the Canvas.
*   **Renderer (ECharts):** Handles the heavy lifting of rendering 50k+ data points on an HTML5 Canvas.

---

## 2. Directory Structure

```text
/project-root
├── Cargo.toml          # Rust dependencies (axum, tokio, serde, tower-http)
├── src
│   └── main.rs         # API Routes, Struct Definitions, Data Generation
└── assets
    ├── index.html      # UI Layout, HTMX triggers, Alpine x-data scope
    ├── js
    │   └── chart.js    # Alpine component logic, ECharts config
    └── css             # (Optional) Styles
```

---

## 3. Implementation Instructions

### A. The Backend (Rust/Axum)
**Goal:** Serve static assets and serialized JSON data with minimal overhead.

1.  **Data Structures:**
    *   Use `serde::Serialize`.
    *   **Optimization:** Use `i64` timestamps (milliseconds) instead of ISO Strings for time-series data. It drastically reduces payload size and parsing time.
    *   Define specific structs for different chart types (e.g., `TimeSeriesPoint`, `CategoryPoint`).

2.  **Routing:**
    *   Use `axum::Router`.
    *   Serve `assets/` using `tower_http::services::ServeDir`.
    *   Create distinct endpoints for different data cuts (e.g., `/api/summary`, `/api/detail/:id`).

### B. The Transport Layer (HTMX)
**Goal:** Trigger data fetches without writing `fetch()` boilerplate, but **do not** render the response directly.

1.  **The Event Bridge Pattern:**
    *   Use `hx-get="/api/data"`.
    *   Use `hx-swap="none"` (Critical: prevents HTMX from trying to put JSON into the DOM).
    *   Use `hx-on::after-request` to broadcast the data.

**Example:**
```html
<button hx-get="/api/chart-data" 
        hx-trigger="click" 
        hx-swap="none" 
        hx-indicator="#loading-spinner"
        hx-on::after-request="window.dispatchEvent(new CustomEvent('data-loaded', { detail: event.detail.xhr.response }))">
    Load Data
</button>
```

### C. The Component Layer (Alpine.js)
**Goal:** encapsulate ECharts logic and react to events.

1.  **Initialization:**
    *   Use `x-data="chartComponent"` on the container.
    *   Initialize ECharts in `init()` using `this.$nextTick()` and `x-ref`.
    *   Implement a `ResizeObserver` to handle responsiveness.

2.  **State Management (Performance Critical):**
    *   **Anti-Pattern:** Do `chartData: []` in Alpine.
    *   **Best Practice:** Do **not** store large datasets (10k+ items) in Alpine's reactive proxy. Pass the raw data directly to ECharts. Alpine's reactivity overhead will freeze the browser on large arrays.

3.  **Updating the Chart:**
    *   Listen for the window event: `@data-loaded.window="handleData($event.detail)"`.
    *   Parse the JSON.
    *   Call `chart.setOption`.

**Component Skeleton:**
```javascript
document.addEventListener('alpine:init', () => {
    Alpine.data('chartComponent', () => ({
        chart: null,
        // chartData: [], // <-- DO NOT DO THIS for large data
        
        init() {
            this.$nextTick(() => {
                this.chart = echarts.init(this.$refs.chart);
                // Setup ResizeObserver...
            });
        },

        handleData(payload) {
            const data = JSON.parse(payload);
            this.updateChart(data);
        },

        updateChart(data) {
            // Determine animation settings based on data size
            const useAnimation = data.length < 10000;
            
            this.chart.setOption({
                animation: useAnimation,
                dataset: { source: data },
                series: [ ... ]
            }, { notMerge: true }); // notMerge ensures clean state switches
        }
    }));
});
```

### D. The Renderer (ECharts)
**Goal:** Visual fidelity and performance.

1.  **Large Datasets (>10k points):**
    *   `animation: false`
    *   `series.large: true`
    *   `series.sampling: 'lttb'` (Largest-Triangle-Three-Buckets)
    *   `series.symbol: 'none'`

2.  **Drilldowns:**
    *   Use ECharts event listeners (`chart.on('click', ...)`) for interactions within the canvas.
    *   Since HTMX cannot easily bind to canvas elements, use `fetch()` inside the Alpine component for drilldown requests, then manually trigger the update logic.

3.  **Styling:**
    *   Define a robust color palette array.
    *   Re-apply the color palette in `setOption` if using `{ notMerge: true }`.

---

## 4. Performance Checklist
1.  [ ] **Timestamps:** Are you sending `i64` timestamps instead of strings?
2.  [ ] **Reactivity:** Did you remove the data array from Alpine's `x-data` return object?
3.  [ ] **Animation:** Is animation disabled for large datasets?
4.  [ ] **Sampling:** Is `lttb` sampling enabled for high-density line charts?
5.  [ ] **Debounce:** Is the resize observer debounced/throttled?
