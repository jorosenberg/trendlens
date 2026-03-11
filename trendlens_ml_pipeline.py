"""
TrendLens Menswear — ML Pipeline
Runs once daily via GitHub Actions. Writes results to Firestore.
Dependencies: pip install pytrends praw prophet pandas firebase-admin requests python-dotenv
"""

import os
import json
import logging
import requests
import numpy as np
import pandas as pd
from datetime import datetime, timedelta
from dotenv import load_dotenv

import firebase_admin
from firebase_admin import credentials, firestore

from pytrends.request import TrendReq
import praw
from prophet import Prophet

load_dotenv()
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("trendlens")

# ─────────────────────────────────────────────────────────
# CONFIG
# ─────────────────────────────────────────────────────────

TRENDS_KEYWORDS = [
    "Corduroy Blazer",
    "Wide Leg Trousers Men",
    "Bucket Hat Men",
    "Cargo Pants Men",
    "Double Denim Men",
    "Knit Polo Shirt",
    "Chelsea Boots Men",
    "Oversized Trench Coat Men",
    "Linen Suit Men",
    "Varsity Jacket Men",
    "Platform Sneakers Men",
    "Pleated Trousers Men",
    "Mesh Jersey Men",
    "Mandarin Collar Shirt",
    "Workwear Overshirt Men",
]

UNSPLASH_ACCESS_KEY = os.getenv("UNSPLASH_ACCESS_KEY", "")
PEXELS_API_KEY      = os.getenv("PEXELS_API_KEY", "")
REDDIT_CLIENT_ID    = os.getenv("REDDIT_CLIENT_ID", "")
REDDIT_SECRET       = os.getenv("REDDIT_CLIENT_SECRET", "")
REDDIT_USER_AGENT   = "trendlens/1.0 (by u/trendlens_bot)"

# ─────────────────────────────────────────────────────────
# FIREBASE INIT  (uses GOOGLE_APPLICATION_CREDENTIALS env var
#                 pointing to your service-account JSON path,
#                 OR inline JSON stored in FIREBASE_SA_JSON)
# ─────────────────────────────────────────────────────────

def init_firebase() -> firestore.Client:
    if firebase_admin._apps:
        return firestore.client()

    sa_json = os.getenv("FIREBASE_SA_JSON")
    if sa_json:
        sa_dict = json.loads(sa_json)
        cred = credentials.Certificate(sa_dict)
    else:
        cred = credentials.ApplicationDefault()

    firebase_admin.initialize_app(cred)
    log.info("Firebase initialised")
    return firestore.client()


# ─────────────────────────────────────────────────────────
# GOOGLE TRENDS  (10-year weekly data)
# ─────────────────────────────────────────────────────────

def fetch_trends_data(keyword: str) -> pd.DataFrame:
    """Return weekly interest (0-100) for the last 10 years."""
    pytrends = TrendReq(hl="en-US", tz=0, retries=3, backoff_factor=0.5)
    end   = datetime.today()
    start = end - timedelta(days=365 * 10)
    timeframe = f"{start.strftime('%Y-%m-%d')} {end.strftime('%Y-%m-%d')}"

    pytrends.build_payload([keyword], cat=185, timeframe=timeframe, geo="")
    df = pytrends.interest_over_time()
    if df.empty:
        return pd.DataFrame()

    df = df[[keyword]].rename(columns={keyword: "y"}).reset_index()
    df = df.rename(columns={"date": "ds"})
    df["ds"] = pd.to_datetime(df["ds"])
    return df


# ─────────────────────────────────────────────────────────
# PROPHET  "Style Echo" Model
# ─────────────────────────────────────────────────────────

def run_prophet(df: pd.DataFrame) -> dict:
    """
    Train Prophet on 10 years of weekly data.
    Returns forecast dict + first-derivative acceleration signal.
    """
    if df.empty or len(df) < 52:
        return {}

    model = Prophet(
        yearly_seasonality=True,
        weekly_seasonality=False,
        changepoint_prior_scale=0.15,   # lets model flex for "echo" inflection points
        seasonality_prior_scale=10,
    )
    # Add a 20-year cyclical regressor as a Fourier term to catch "Style Echoes"
    model.add_seasonality(name="20yr_echo", period=365.25 * 20, fourier_order=3)
    model.fit(df)

    future  = model.make_future_dataframe(periods=52, freq="W")
    forecast = model.predict(future)

    # ── Acceleration (second derivative via finite diff on yhat) ──
    recent = forecast.tail(26)["yhat"].values          # last 6 months
    d1     = np.gradient(recent)                        # first derivative
    d2     = np.gradient(d1)                            # second derivative
    accel  = float(np.mean(d2[-8:]))                   # avg acceleration last 8 weeks

    # Graph data for frontend sparkline (next 52 weeks)
    future_forecast = forecast[forecast["ds"] > df["ds"].max()][
        ["ds", "yhat", "yhat_lower", "yhat_upper"]
    ].copy()
    future_forecast["ds"] = future_forecast["ds"].dt.strftime("%Y-%m-%d")

    return {
        "forecast_52w": future_forecast.to_dict(orient="records"),
        "current_yhat": float(forecast.iloc[-53]["yhat"]),
        "acceleration": round(accel, 4),
        "d1_slope":     round(float(np.mean(d1[-8:])), 4),
    }


# ─────────────────────────────────────────────────────────
# CLASSIFICATION  Logic
# ─────────────────────────────────────────────────────────

def fetch_sale_correlation(keyword: str, pytrends: TrendReq) -> float:
    """Returns a 0-1 score for how strongly 'sale' co-occurs with keyword."""
    try:
        pytrends.build_payload(
            [keyword, f"{keyword} sale"],
            timeframe="today 12-m",
            geo="",
        )
        related = pytrends.interest_over_time()
        if related.empty or f"{keyword} sale" not in related.columns:
            return 0.0
        corr = related[keyword].corr(related[f"{keyword} sale"])
        return round(max(0.0, float(corr)), 3)
    except Exception:
        return 0.0


def classify_trend(
    df: pd.DataFrame,
    prophet_result: dict,
    sale_corr: float,
) -> str:
    """
    OUT        → volume < 30 % of 5-yr peak  AND  sale_corr > 0.55
    IN         → volume > 70 % of 5-yr peak  AND  sale_corr < 0.40
    PREDICTED  → low volume  BUT  d1 slope positive + positive acceleration
    """
    if df.empty or "y" not in df.columns:
        return "predicted"

    five_yr   = df.tail(260)["y"]           # 260 weeks ≈ 5 years
    peak      = five_yr.max()
    current   = float(df["y"].iloc[-1])
    ratio     = current / peak if peak > 0 else 0.0

    slope = prophet_result.get("d1_slope", 0)
    accel = prophet_result.get("acceleration", 0)

    if ratio < 0.30 and sale_corr > 0.55:
        return "out"
    if ratio > 0.70 and sale_corr < 0.40:
        return "in"
    if ratio < 0.45 and slope > 0 and accel > 0:
        return "predicted"
    if ratio >= 0.45:
        return "in"
    return "out"


# ─────────────────────────────────────────────────────────
# IMAGE FETCH  (Unsplash → Pexels fallback)
# ─────────────────────────────────────────────────────────

def fetch_image_url(keyword: str) -> str:
    """Try Unsplash first, fallback to Pexels, fallback to placeholder."""
    query = f"{keyword} fashion menswear"

    # Unsplash
    if UNSPLASH_ACCESS_KEY:
        try:
            r = requests.get(
                "https://api.unsplash.com/search/photos",
                params={"query": query, "per_page": 1, "orientation": "portrait"},
                headers={"Authorization": f"Client-ID {UNSPLASH_ACCESS_KEY}"},
                timeout=8,
            )
            data = r.json()
            if data.get("results"):
                return data["results"][0]["urls"]["regular"]
        except Exception as e:
            log.warning(f"Unsplash error for '{keyword}': {e}")

    # Pexels
    if PEXELS_API_KEY:
        try:
            r = requests.get(
                "https://api.pexels.com/v1/search",
                params={"query": query, "per_page": 1, "orientation": "portrait"},
                headers={"Authorization": PEXELS_API_KEY},
                timeout=8,
            )
            data = r.json()
            if data.get("photos"):
                return data["photos"][0]["src"]["large"]
        except Exception as e:
            log.warning(f"Pexels error for '{keyword}': {e}")

    return f"https://placehold.co/600x800/191CEB/white?text={keyword.replace(' ', '+')}"


# ─────────────────────────────────────────────────────────
# REDDIT  Sentiment (PRAW)
# ─────────────────────────────────────────────────────────

def fetch_reddit_sentiment(keyword: str) -> float:
    """
    Scrapes r/malefashionadvice + r/streetwear for the keyword.
    Returns normalised mention velocity (posts-per-week, capped 0-1).
    """
    if not (REDDIT_CLIENT_ID and REDDIT_SECRET):
        return 0.5   # neutral if no creds

    try:
        reddit = praw.Reddit(
            client_id=REDDIT_CLIENT_ID,
            client_secret=REDDIT_SECRET,
            user_agent=REDDIT_USER_AGENT,
            check_for_async=False,
        )
        subreddits = ["malefashionadvice", "streetwear", "mensfashion"]
        count = 0
        for sub in subreddits:
            results = reddit.subreddit(sub).search(keyword, time_filter="month", limit=25)
            count += sum(1 for _ in results)
        # cap at 75 mentions/month → 1.0 velocity
        return round(min(count / 75.0, 1.0), 3)
    except Exception as e:
        log.warning(f"Reddit error for '{keyword}': {e}")
        return 0.5


# ─────────────────────────────────────────────────────────
# FIRESTORE  Write
# ─────────────────────────────────────────────────────────

def upsert_trend(
    db: firestore.Client,
    keyword: str,
    status: str,
    score: float,
    sale_corr: float,
    reddit_velocity: float,
    prophet_result: dict,
    image_url: str,
) -> None:
    """
    Upserts a document in the `trends` collection.
    Document ID = slugified keyword, e.g. "corduroy-blazer"
    """
    doc_id   = keyword.lower().replace(" ", "-")
    doc_ref  = db.collection("trends").document(doc_id)

    payload = {
        # ── Core fields (required by frontend) ──
        "trend_name":            keyword,
        "status":                status,          # "in" | "out" | "predicted"
        "score":                 round(score, 2), # 0-100 normalised interest
        "image_url":             image_url,

        # ── ML signals ──
        "sale_correlation":      sale_corr,
        "reddit_velocity":       reddit_velocity,
        "prediction_graph_data": prophet_result.get("forecast_52w", []),
        "current_yhat":          prophet_result.get("current_yhat", 0.0),
        "acceleration":          prophet_result.get("acceleration", 0.0),
        "d1_slope":              prophet_result.get("d1_slope", 0.0),

        # ── Meta ──
        "last_updated":          firestore.SERVER_TIMESTAMP,
        "data_source":           ["google_trends", "reddit", "prophet_ml"],
    }

    doc_ref.set(payload, merge=True)
    log.info(f"  ✓  {doc_id}  →  {status.upper()}  (score={round(score,1)})")


# ─────────────────────────────────────────────────────────
# MAIN  Orchestration
# ─────────────────────────────────────────────────────────

def main():
    log.info("═══ TrendLens ML Pipeline starting ═══")
    db = init_firebase()
    pytrends_client = TrendReq(hl="en-US", tz=0, retries=3, backoff_factor=0.5)

    for keyword in TRENDS_KEYWORDS:
        log.info(f"Processing: {keyword}")
        try:
            # 1 — Fetch 10-year weekly Google Trends data
            df = fetch_trends_data(keyword)

            # 2 — Run Prophet "Style Echo" model
            prophet_result = run_prophet(df) if not df.empty else {}

            # 3 — Sale-keyword correlation
            sale_corr = fetch_sale_correlation(keyword, pytrends_client)

            # 4 — Reddit mention velocity
            reddit_vel = fetch_reddit_sentiment(keyword)

            # 5 — Classify
            status = classify_trend(df, prophet_result, sale_corr)

            # 6 — Normalised score (0-100)
            score = float(df["y"].iloc[-1]) if not df.empty else 0.0

            # 7 — Image
            image_url = fetch_image_url(keyword)

            # 8 — Write to Firestore
            upsert_trend(
                db, keyword, status, score,
                sale_corr, reddit_vel, prophet_result, image_url
            )

        except Exception as e:
            log.error(f"Failed on '{keyword}': {e}", exc_info=True)

    log.info("═══ Pipeline complete ═══")


if __name__ == "__main__":
    main()
