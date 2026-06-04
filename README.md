# 📈 StockPulse — Real-Time Stock Market Dashboard

A sleek, real-time stock market dashboard built with Python (Flask) and vanilla JS. Fetches live data via `yfinance`.

![Python](https://img.shields.io/badge/Python-3.10+-blue?style=flat-square)
![Flask](https://img.shields.io/badge/Flask-3.0-green?style=flat-square)
![License](https://img.shields.io/badge/License-MIT-yellow?style=flat-square)

## ✨ Features

- 📊 **Live price charts** — 1D, 1M, 3M, 6M, 1Y, 5Y views with Chart.js
- 👁 **Watchlist** — 8 default stocks with mini sparklines
- 🔍 **Search** — Type any ticker symbol to add it
- 📉 **Market indices** — S&P 500, Dow Jones, NASDAQ, Russell 2000
- 📋 **Stats panel** — 52W High/Low, Volume, Market Cap, P/E Ratio
- ⚡ **Auto-refresh** — Prices update every 60 seconds
- 🖥 **Responsive** — Works on desktop and mobile

## 🚀 Quick Start

```bash
# 1. Clone the repo
git clone https://github.com/YOUR_USERNAME/stock-dashboard.git
cd stock-dashboard

# 2. Create a virtual environment
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate

# 3. Install dependencies
pip install -r requirements.txt

# 4. Run the app
python app.py
```

Open http://localhost:5000 in your browser.

## 🌐 Deploy to Render (Free)

1. Push this repo to GitHub
2. Go to [render.com](https://render.com) → New → Web Service
3. Connect your GitHub repo
4. Set:
   - **Build Command**: `pip install -r requirements.txt`
   - **Start Command**: `gunicorn app:app`
   - **Environment**: Python 3

Done! Your dashboard will be live at `https://your-app.onrender.com`.

## 🐳 Docker

```bash
docker build -t stock-dashboard .
docker run -p 5000:5000 stock-dashboard
```

## 🗂 Project Structure

```
stock-dashboard/
├── app.py              # Flask backend + API routes
├── requirements.txt    # Python dependencies
├── Procfile            # For Heroku/Render deployment
├── Dockerfile          # Container support
├── .gitignore
├── templates/
│   └── index.html      # Main HTML template
└── static/
    ├── css/
    │   └── style.css   # All styles
    └── js/
        └── app.js      # Frontend logic + Chart.js
```

## 📡 API Endpoints

| Endpoint | Description |
|---|---|
| `GET /api/watchlist` | Default 8-stock watchlist |
| `GET /api/stock/<symbol>` | Single stock quote + metadata |
| `GET /api/history/<symbol>?period=1mo` | OHLCV history |
| `GET /api/search?q=AAPL` | Search ticker symbols |
| `GET /api/market_summary` | Major index quotes |

## ⚠️ Notes

- Data is sourced from Yahoo Finance via `yfinance`. It's free but rate-limited.
- During market hours, data is near real-time. After hours, last-session data is shown.
- Not intended for financial advice or trading systems.

## 📄 License

MIT — free to use and modify.
