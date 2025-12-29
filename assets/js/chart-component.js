document.addEventListener('alpine:init', () => {
    Alpine.data('chartComponent', () => ({
        chart: null,
        // chartData removed to avoid reactivity overhead
        chartType: 'line', // 'line', 'scatter', 'bar'
        isLogScale: false,
        themeColors: ['#004b8d', '#00a9ce', '#fdb813', '#e53e3e', '#38a169', '#805ad5'],
        resizeTimeout: null,
        currentView: 'default', // 'default', 'summary', 'detail'

        init() {
            this.$nextTick(() => {
                if (this.$refs.chart) {
                    this.chart = echarts.init(this.$refs.chart);
                    this.setupBaseOptions();
                    this.setupClickHandlers();

                    new ResizeObserver(() => {
                        if (this.resizeTimeout) clearTimeout(this.resizeTimeout);
                        this.resizeTimeout = setTimeout(() => {
                            if (this.chart) {
                                this.chart.resize();
                            }
                        }, 100);
                    }).observe(this.$refs.chart);
                }
            });
        },

        destroy() {
            if (this.chart) {
                this.chart.dispose();
            }
        },

        setupBaseOptions() {
            const option = {
                // Enable subtle animations for smaller datasets (drilldown)
                animation: true,
                animationDuration: 500,
                animationDurationUpdate: 500,
                animationEasing: 'cubicOut',
                color: this.themeColors,
                tooltip: {
                    trigger: 'axis',
                    axisPointer: { type: 'cross' },
                    backgroundColor: 'rgba(255, 255, 255, 0.95)',
                    borderColor: '#ccc',
                    textStyle: { color: '#333' },
                    confine: true
                },
                grid: {
                    left: '5%',
                    right: '5%',
                    bottom: '10%',
                    top: '15%',
                    containLabel: true
                },
                legend: {
                    top: '5%',
                    left: 'center',
                    textStyle: { fontWeight: 'bold' }
                },
                xAxis: {}, 
                yAxis: {},
                dataZoom: [
                    { type: 'inside' },
                    { type: 'slider', bottom: 10 }
                ],
                series: [],
                dataset: { source: [] }
            };
            this.chart.setOption(option);
        },

        setupClickHandlers() {
            this.chart.on('click', (params) => {
                if (this.chartType === 'bar' && this.currentView === 'summary') {
                    const category = params.name;
                    this.performDrilldown(category);
                }
            });
        },

        performDrilldown(category) {
            console.log("Drilling down into:", category);
            const spinner = document.getElementById('chart-spinner');
            if(spinner) spinner.classList.add('htmx-request');

            fetch(`/api/chart-data/detail/${encodeURIComponent(category)}`)
                .then(response => {
                    if (!response.ok) throw new Error('Network response was not ok');
                    return response.json();
                })
                .then(data => {
                    if(spinner) spinner.classList.remove('htmx-request');
                    this.handleDataLoad({
                        rawData: data,
                        type: 'line',
                        view: 'detail'
                    });
                })
                .catch(error => {
                    console.error("Drilldown failed:", error);
                    if(spinner) spinner.classList.remove('htmx-request');
                });
        },

        resetToSummary() {
            const btn = document.querySelector('button[data-action="load-summary"]');
            if (btn) btn.click();
        },

        handleDataLoad(detail) {
            let rawData = detail.rawData || detail; 
            let type = detail.type || 'line';
            let view = detail.view || 'default';

            let data = [];
            if (typeof rawData === 'string') {
                try {
                    data = JSON.parse(rawData);
                } catch (e) {
                    console.error("Failed to parse chart data:", e);
                    return;
                }
            } else {
                data = rawData;
            }

            this.chartType = type;
            this.currentView = view;
            this.updateData(data, type);
        },

        updateData(data, type) {
            // Performance: Do not store massive datasets in Alpine reactive state.
            // ECharts manages its own data.
            
            // For 50k+ points, we disable animation to prevent stutter.
            // For drilldown/summary (typically < 10k), we keep it enabled for smoothness.
            const useAnimation = data.length < 10000;

            let option = {
                color: this.themeColors, // FIX: Restore colors because notMerge wipes them
                animation: useAnimation,
                dataset: {
                    source: data
                },
                yAxis: {
                    type: this.isLogScale ? 'log' : 'value',
                    name: type === 'scatter' ? 'Y Value' : 'Value',
                    splitLine: { lineStyle: { type: 'dashed' } }
                },
                // Default toolbox for convenience
                toolbox: {
                    feature: {
                        saveAsImage: { show: true }
                    }
                }
            };

            if (type === 'scatter') {
                option.xAxis = {
                    type: 'value',
                    name: 'X Value',
                    splitLine: { show: false }
                };
                option.tooltip = {
                    trigger: 'item',
                    formatter: (params) => `<b>${params.value.category}</b><br/>X: ${params.value.x.toFixed(2)}<br/>Y: ${params.value.y.toFixed(2)}`
                };
                option.series = [{
                    type: 'scatter',
                    large: true,
                    largeThreshold: 2000,
                    symbolSize: (data) => data.size,
                    encode: { x: 'x', y: 'y', tooltip: ['category', 'x', 'y', 'size'] },
                    itemStyle: { opacity: 0.6 }
                }];
            } else if (type === 'bar') {
                option.xAxis = {
                    type: 'category',
                    axisLabel: { interval: 0, rotate: 30 }
                };
                option.tooltip = { trigger: 'item' };
                option.series = [{
                    type: 'bar',
                    encode: { x: 'category', y: 'value' },
                    itemStyle: { borderRadius: [4, 4, 0, 0] },
                    label: { show: true, position: 'top' }
                }];
                option.dataZoom = [{ show: false }, { show: false }];

            } else if (type === 'demographics') {
                // Stacked Bar Chart for Demographics
                // We need to pivot the data or create series for each group
                const groups = [...new Set(data.map(item => item.group))];
                
                option.xAxis = {
                    type: 'category',
                    axisLabel: { interval: 0, rotate: 30 }
                };
                option.tooltip = { trigger: 'axis', axisPointer: { type: 'shadow' } };
                option.legend = { show: true, data: groups };
                
                // Create a series for each group
                option.series = groups.map(group => ({
                    name: group,
                    type: 'bar',
                    stack: 'total',
                    label: { show: true },
                    emphasis: { focus: 'series' },
                    // Use dataset transformation or simple filtering
                    // For simplicity with ECharts dataset, we can define encode if structure was pivoted.
                    // Since it's flat {group, category, value}, we need a transform or filter.
                    // Let's filter the data for this series.
                    data: data.filter(d => d.group === group).map(d => ({
                        name: d.category, // x-axis value
                        value: d.value
                    }))
                }));
                
                // IMPORTANT: When providing 'data' directly in series, we don't need 'dataset.source'.
                // However, to keep consistency, we can leave dataset but series.data takes precedence.
                // Or better, use dataset with transform:
                /* 
                   option.dataset = [
                       { source: data },
                       ...groups.map(g => ({
                           transform: { type: 'filter', config: { dimension: 'group', value: g } }
                       }))
                   ];
                   option.series = groups.map((g, idx) => ({
                       type: 'bar', stack: 'total', datasetIndex: idx + 1, encode: { x: 'category', y: 'value' }
                   }));
                */
               // Let's use the transformation approach for a robust "ECharts way"
               option.dataset = [
                   { source: data },
                   ...groups.map(g => ({
                       transform: { type: 'filter', config: { dimension: 'group', value: g } }
                   }))
               ];
               option.series = groups.map((g, idx) => ({
                   name: g,
                   type: 'bar',
                   stack: 'total',
                   datasetIndex: idx + 1, // 0 is source, 1+ are transforms
                   encode: { x: 'category', y: 'value' },
                   label: { show: false }, // Too cluttered if all show
                   emphasis: { focus: 'series' }
               }));
               option.dataZoom = [{ show: false }, { show: false }];

            } else if (type === 'multi-line') {
                // Bookings vs Releases
                option.xAxis = {
                    type: 'time',
                    boundaryGap: false
                };
                option.tooltip = { trigger: 'axis' };
                option.legend = { show: true };
                option.series = [
                    {
                        name: 'Bookings',
                        type: 'line',
                        symbol: 'none',
                        smooth: true,
                        color: '#004b8d', // Blue
                        encode: { x: 'timestamp', y: 'bookings' }
                    },
                    {
                        name: 'Releases',
                        type: 'line',
                        symbol: 'none',
                        smooth: true,
                        color: '#fdb813', // Yellow
                        encode: { x: 'timestamp', y: 'releases' }
                    }
                ];
            } else {
                // Line Chart
                option.xAxis = {
                    type: 'time',
                    boundaryGap: false
                };
                option.tooltip = { trigger: 'axis' };
                option.series = [{
                    type: 'line',
                    symbol: 'none',
                    sampling: 'lttb', 
                    large: true,
                    encode: { x: 'timestamp', y: 'value' },
                    areaStyle: { opacity: 0.1 },
                    smooth: false,
                    // Only enable morphing for small datasets (summary/drilldown context)
                    universalTransition: useAnimation 
                }];
            }

            // Use notMerge: true to replace the old series layout entirely
            this.chart.setOption(option, { notMerge: true });
        },


        toggleLogScale() {
            this.isLogScale = !this.isLogScale;
            this.chart.setOption({
                yAxis: {
                    type: this.isLogScale ? 'log' : 'value'
                }
            });
        }
    }));
});