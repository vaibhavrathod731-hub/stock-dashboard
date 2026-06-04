/* ─── StockPulse Frontend ─── */

let priceChart = null;
let currentSymbol = null;
let currentPeriod = "1mo";
let watchlistData = [];
let refreshTimer = null;

// ── CLOCK ──
function updateClock() {
  const now = new Date();
  document.getElementById("clock").textContent = now.toLocaleTimeString("en-US", {
    hour: "2-digit", minute: "2-digit", second: "2-digit",
    timeZone: "America/New_York"
  }) + " ET";
}
setInterval(updateClock, 1000);
updateClock();

// ── FORMAT HELPERS ──
const fmt = {
  price: v => v != null ? "$" + Number(v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "—",
  pct: v => v != null ? (v >= 0 ? "+" : "") + Number(v).toFixed(2) + "%" : "—",
  change: v => v != null ? (v >= 0 ? "+" : "") + Number(v).toFixed(2) : "—",
  large: v => {
    if (!v) return "—";
    if (v >= 1e12) return "$" + (v / 1e12).toFixed(2) + "T";
    if (v >= 1e9) return "$" + (v / 1e9).toFixed(2) + "B";
    if (v >= 1e6) return "$" + (v / 1e6).toFixed(2) + "M";
    return "$" + Number(v).toLocaleString();
  },
  vol: v => {
    if (!v) return "—";
    if (v >= 1e9) return (v / 1e9).toFixed(1) + "B";
    if (v >= 1e6) return (v / 1e6).toFixed(1) + "M";
    if (v >= 1e3) return (v / 1e3).toFixed(1) + "K";
    return v.toString();
  }
};

// ── COLOR HELPERS ──
function upDownClass(v) { return Number(v) >= 0 ? "up" : "down"; }
function upDownColor(v) { return Number(v) >= 0 ? "#00ff88" : "#ff3b5c"; }

// ── MARKET INDICES ──
async function loadIndices() {
  try {
    const res = await fetch("/api/market_summary");
    const data = await res.json();
    const idMap = { "^GSPC": "idx-sp500", "^DJI": "idx-dji", "^IXIC": "idx-ixic", "^RUT": "idx-rut" };
    data.forEach(d => {
      const el = document.getElementById(idMap[d.symbol]);
      if (!el) return;
      el.classList.remove("skeleton");
      el.querySelector(".idx-price").textContent = fmt.price(d.price);
      const chEl = el.querySelector(".idx-change");
      chEl.textContent = fmt.pct(d.change_pct);
      chEl.className = "idx-change " + upDownClass(d.change_pct);
    });
    // Build scrolling ticker
    const tickerText = data.map(d =>
      `${d.name}: ${fmt.price(d.price)} ${fmt.pct(d.change_pct)}`
    ).join("   ·   ");
    document.getElementById("ticker-inner").textContent = tickerText + "   " + tickerText;
  } catch(e) { console.warn("Indices error:", e); }
}

// ── WATCHLIST ──
async function loadWatchlist() {
  try {
    const res = await fetch("/api/watchlist");
    watchlistData = await res.json();
    renderWatchlist();
  } catch(e) { console.warn("Watchlist error:", e); }
}

function renderWatchlist() {
  const container = document.getElementById("watchlist");
  container.innerHTML = "";
  watchlistData.forEach(stock => {
    const div = document.createElement("div");
    div.className = "watch-item" + (stock.symbol === currentSymbol ? " active" : "");
    div.dataset.symbol = stock.symbol;

    // Sparkline from chart data
    const sparkSvg = buildSparkline(stock.chart || []);

    div.innerHTML = `
      <div class="wi-left">
        <div class="wi-symbol">${stock.symbol}</div>
        <div class="wi-name">${stock.name || ""}</div>
      </div>
      ${sparkSvg}
      <div class="wi-right">
        <div class="wi-price">${fmt.price(stock.price)}</div>
        <div class="wi-change ${upDownClass(stock.change_pct)}">${fmt.pct(stock.change_pct)}</div>
      </div>
    `;
    div.addEventListener("click", () => selectStock(stock.symbol));
    container.appendChild(div);
  });

  // Auto-select first if none selected
  if (!currentSymbol && watchlistData.length > 0) {
    selectStock(watchlistData[0].symbol);
  }
}

function buildSparkline(data) {
  if (!data || data.length < 2) return `<svg class="wi-spark" viewBox="0 0 60 30"></svg>`;
  const prices = data.map(d => d.price);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const range = max - min || 1;
  const pts = prices.map((p, i) => {
    const x = (i / (prices.length - 1)) * 58 + 1;
    const y = 28 - ((p - min) / range) * 26 + 1;
    return `${x},${y}`;
  }).join(" ");
  const isUp = prices[prices.length - 1] >= prices[0];
  const color = isUp ? "#00ff88" : "#ff3b5c";
  return `<svg class="wi-spark" viewBox="0 0 60 30" xmlns="http://www.w3.org/2000/svg">
    <polyline points="${pts}" fill="none" stroke="${color}" stroke-width="1.5" stroke-linejoin="round"/>
  </svg>`;
}

// ── SELECT STOCK ──
async function selectStock(symbol) {
  currentSymbol = symbol;

  // Highlight watchlist
  document.querySelectorAll(".watch-item").forEach(el => {
    el.classList.toggle("active", el.dataset.symbol === symbol);
  });

  // Update header placeholder
  document.getElementById("chart-symbol").textContent = symbol;
  document.getElementById("chart-name").textContent = "Loading...";
  document.getElementById("chart-price").textContent = "—";
  document.getElementById("chart-change").textContent = "—";

  // Fetch stock + history in parallel
  const [stockRes, histRes] = await Promise.all([
    fetch(`/api/stock/${symbol}`),
    fetch(`/api/history/${symbol}?period=${currentPeriod}`)
  ]);
  const stock = await stockRes.json();
  const hist = await histRes.json();

  updateChartHeader(stock);
  updateStats(stock);
  renderChart(hist, stock);
}

function updateChartHeader(stock) {
  document.getElementById("chart-symbol").textContent = stock.symbol;
  document.getElementById("chart-name").textContent = stock.name || "";
  const priceEl = document.getElementById("chart-price");
  priceEl.textContent = fmt.price(stock.price);
  const changeEl = document.getElementById("chart-change");
  changeEl.textContent = `${fmt.change(stock.change)} (${fmt.pct(stock.change_pct)})`;
  changeEl.className = "chart-change " + upDownClass(stock.change_pct);
}

function updateStats(stock) {
  document.getElementById("stat-high").textContent = fmt.price(stock.week_high);
  document.getElementById("stat-low").textContent = fmt.price(stock.week_low);
  document.getElementById("stat-vol").textContent = fmt.vol(stock.volume);
  document.getElementById("stat-avgvol").textContent = fmt.vol(stock.avg_volume);
  document.getElementById("stat-cap").textContent = fmt.large(stock.market_cap);
  document.getElementById("stat-pe").textContent = stock.pe_ratio !== "N/A" ? Number(stock.pe_ratio).toFixed(2) : "N/A";
}

// ── CHART ──
function renderChart(histData, stock) {
  const canvas = document.getElementById("priceChart");
  const ctx = canvas.getContext("2d");

  const labels = histData.map(d => d.date);
  const prices = histData.map(d => d.close);
  const isUp = prices.length > 1 && prices[prices.length - 1] >= prices[0];
  const lineColor = isUp ? "#00ff88" : "#ff3b5c";
  const gradId = isUp ? "gradUp" : "gradDown";

  if (priceChart) { priceChart.destroy(); priceChart = null; }

  // Gradient fill
  const gradient = ctx.createLinearGradient(0, 0, 0, canvas.offsetHeight || 300);
  gradient.addColorStop(0, isUp ? "rgba(0,255,136,0.25)" : "rgba(255,59,92,0.25)");
  gradient.addColorStop(1, "rgba(0,0,0,0)");

  priceChart = new Chart(ctx, {
    type: "line",
    data: {
      labels,
      datasets: [{
        data: prices,
        borderColor: lineColor,
        borderWidth: 2,
        backgroundColor: gradient,
        fill: true,
        tension: 0.3,
        pointRadius: 0,
        pointHoverRadius: 6,
        pointHoverBackgroundColor: lineColor,
        pointHoverBorderColor: "#fff",
        pointHoverBorderWidth: 2,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: "index", intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: "#0d1117",
          borderColor: "#1e2d3d",
          borderWidth: 1,
          titleColor: "#768799",
          bodyColor: "#cdd9e5",
          titleFont: { family: "'Space Mono', monospace", size: 10 },
          bodyFont: { family: "'Space Mono', monospace", size: 13 },
          callbacks: {
            title: items => items[0].label,
            label: item => fmt.price(item.raw)
          }
        }
      },
      scales: {
        x: {
          grid: { color: "rgba(30,45,61,0.5)", drawTicks: false },
          ticks: {
            color: "#4a5a6a", font: { family: "'Space Mono', monospace", size: 9 },
            maxTicksLimit: 8,
            maxRotation: 0,
          },
          border: { color: "#1e2d3d" }
        },
        y: {
          position: "right",
          grid: { color: "rgba(30,45,61,0.5)", drawTicks: false },
          ticks: {
            color: "#768799", font: { family: "'Space Mono', monospace", size: 10 },
            callback: v => "$" + Number(v).toLocaleString(),
          },
          border: { color: "#1e2d3d" }
        }
      }
    }
  });
}

// ── PERIOD SELECTOR ──
document.querySelectorAll(".period-btn").forEach(btn => {
  btn.addEventListener("click", async () => {
    document.querySelectorAll(".period-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    currentPeriod = btn.dataset.period;
    if (currentSymbol) {
      const [stockRes, histRes] = await Promise.all([
        fetch(`/api/stock/${currentSymbol}`),
        fetch(`/api/history/${currentSymbol}?period=${currentPeriod}`)
      ]);
      const stock = await stockRes.json();
      const hist = await histRes.json();
      renderChart(hist, stock);
    }
  });
});

// ── SEARCH ──
let searchTimeout = null;
const searchInput = document.getElementById("search-input");
const searchResults = document.getElementById("search-results");

searchInput.addEventListener("input", () => {
  clearTimeout(searchTimeout);
  const q = searchInput.value.trim();
  if (!q) { searchResults.classList.remove("open"); return; }
  searchTimeout = setTimeout(async () => {
    const res = await fetch(`/api/search?q=${encodeURIComponent(q.toUpperCase())}`);
    const data = await res.json();
    if (!data.length) { searchResults.classList.remove("open"); return; }
    searchResults.innerHTML = data.map(d => `
      <div class="search-result-item" data-symbol="${d.symbol}">
        <span class="search-result-sym">${d.symbol}</span>
        <span class="search-result-name">${d.name}</span>
      </div>
    `).join("");
    searchResults.classList.add("open");
    searchResults.querySelectorAll(".search-result-item").forEach(el => {
      el.addEventListener("click", () => {
        const sym = el.dataset.symbol;
        searchInput.value = "";
        searchResults.classList.remove("open");
        // Add to watchlist if not present
        if (!watchlistData.find(s => s.symbol === sym)) {
          fetch(`/api/stock/${sym}`).then(r => r.json()).then(stock => {
            if (!stock.error) { watchlistData.push(stock); renderWatchlist(); }
          });
        }
        selectStock(sym);
      });
    });
  }, 300);
});

document.addEventListener("click", e => {
  if (!e.target.closest(".search-box")) searchResults.classList.remove("open");
});

// ── AUTO REFRESH (every 60s) ──
async function autoRefresh() {
  if (!currentSymbol) return;
  try {
    const res = await fetch(`/api/stock/${currentSymbol}`);
    const stock = await res.json();
    if (!stock.error) {
      updateChartHeader(stock);
      updateStats(stock);
      // Refresh watchlist prices
      const idx = watchlistData.findIndex(s => s.symbol === currentSymbol);
      if (idx !== -1) { watchlistData[idx] = { ...watchlistData[idx], ...stock }; renderWatchlist(); }
    }
  } catch(e) {}
}

setInterval(autoRefresh, 60000);

// ── INIT ──
(async function init() {
  await Promise.all([loadIndices(), loadWatchlist()]);
  setInterval(loadIndices, 120000);
})();
