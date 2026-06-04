from flask import Flask, render_template, jsonify, request
import yfinance as yf

app = Flask(__name__)

DEFAULT_WATCHLIST = ["AAPL", "GOOGL", "MSFT", "AMZN", "NVDA", "TSLA", "META", "NFLX"]

def get_stock_data(symbol):
    try:
        ticker = yf.Ticker(symbol)
        
        # Use fast_info (works well in new yfinance)
        fast = ticker.fast_info
        
        price = fast.last_price or 0
        prev_close = fast.previous_close or price
        change = price - prev_close
        change_pct = (change / prev_close * 100) if prev_close else 0

        # Get intraday chart data
        hist = ticker.history(period="1d", interval="5m")
        if hist.empty:
            hist = ticker.history(period="5d", interval="1h")

        chart_data = []
        if not hist.empty:
            for idx, row in hist.iterrows():
                chart_data.append({
                    "time": idx.strftime("%H:%M"),
                    "price": round(float(row["Close"]), 2),
                    "volume": int(row["Volume"])
                })

        # Try to get extra info safely
        try:
            info = ticker.info
        except:
            info = {}

        return {
            "symbol": symbol,
            "name": info.get("shortName") or info.get("longName") or symbol,
            "price": round(float(price), 2),
            "change": round(float(change), 2),
            "change_pct": round(float(change_pct), 2),
            "volume": int(fast.three_month_average_volume or 0),
            "market_cap": int(fast.market_cap or 0),
            "pe_ratio": info.get("trailingPE", "N/A"),
            "week_high": float(fast.year_high or 0),
            "week_low": float(fast.year_low or 0),
            "avg_volume": int(fast.three_month_average_volume or 0),
            "chart": chart_data,
            "sector": info.get("sector", ""),
        }
    except Exception as e:
        print(f"Error fetching {symbol}: {e}")
        return {"symbol": symbol, "error": str(e)}


def get_history(symbol, period="1mo"):
    try:
        ticker = yf.Ticker(symbol)
        interval_map = {
            "1d": "5m", "5d": "30m", "1mo": "1d",
            "3mo": "1d", "6mo": "1wk", "1y": "1wk", "5y": "1mo"
        }
        interval = interval_map.get(period, "1d")
        hist = ticker.history(period=period, interval=interval)

        data = []
        for idx, row in hist.iterrows():
            data.append({
                "date": idx.strftime("%Y-%m-%d"),
                "open": round(float(row["Open"]), 2),
                "high": round(float(row["High"]), 2),
                "low": round(float(row["Low"]), 2),
                "close": round(float(row["Close"]), 2),
                "volume": int(row["Volume"])
            })
        return data
    except Exception as e:
        print(f"History error for {symbol}: {e}")
        return []


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/watchlist")
def watchlist():
    symbols = request.args.get("symbols", ",".join(DEFAULT_WATCHLIST)).split(",")
    data = []
    for sym in symbols[:10]:
        result = get_stock_data(sym.strip().upper())
        if "error" not in result:
            data.append(result)
    return jsonify(data)


@app.route("/api/stock/<symbol>")
def stock_detail(symbol):
    data = get_stock_data(symbol.upper())
    return jsonify(data)


@app.route("/api/history/<symbol>")
def stock_history(symbol):
    period = request.args.get("period", "1mo")
    data = get_history(symbol.upper(), period)
    return jsonify(data)


@app.route("/api/search")
def search():
    q = request.args.get("q", "").upper()
    common = {
        "AAPL": "Apple Inc.", "GOOGL": "Alphabet Inc.", "MSFT": "Microsoft Corporation",
        "AMZN": "Amazon.com Inc.", "NVDA": "NVIDIA Corporation", "TSLA": "Tesla Inc.",
        "META": "Meta Platforms Inc.", "NFLX": "Netflix Inc.", "AMD": "Advanced Micro Devices",
        "INTC": "Intel Corporation", "BABA": "Alibaba Group", "JPM": "JPMorgan Chase",
        "BAC": "Bank of America", "WMT": "Walmart Inc.", "DIS": "The Walt Disney Company",
        "PYPL": "PayPal Holdings", "UBER": "Uber Technologies", "SPOT": "Spotify Technology",
        "COIN": "Coinbase Global", "SNAP": "Snap Inc.", "CRM": "Salesforce Inc.",
        "ORCL": "Oracle Corporation", "IBM": "IBM Corporation", "V": "Visa Inc.",
        "MA": "Mastercard Inc.", "ADBE": "Adobe Inc.", "QCOM": "Qualcomm"
    }
    results = [{"symbol": k, "name": v} for k, v in common.items() if q in k or q in v.upper()]
    return jsonify(results[:8])


@app.route("/api/market_summary")
def market_summary():
    indices = ["^GSPC", "^DJI", "^IXIC", "^RUT"]
    names = {"^GSPC": "S&P 500", "^DJI": "Dow Jones", "^IXIC": "NASDAQ", "^RUT": "Russell 2000"}
    result = []
    for idx in indices:
        try:
            t = yf.Ticker(idx)
            fast = t.fast_info
            price = fast.last_price or 0
            prev = fast.previous_close or price
            change = price - prev
            pct = (change / prev * 100) if prev else 0
            result.append({
                "symbol": idx,
                "name": names[idx],
                "price": round(float(price), 2),
                "change": round(float(change), 2),
                "change_pct": round(float(pct), 2)
            })
        except Exception as e:
            print(f"Index error {idx}: {e}")
    return jsonify(result)


if __name__ == "__main__":
    app.run(debug=True, port=5000)
