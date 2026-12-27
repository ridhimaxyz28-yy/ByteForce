from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from datetime import date, timedelta
import sqlite3

app = FastAPI(title="CashFlow Compass")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

DB_NAME = "cashflow.db"


def get_db():
    conn = sqlite3.connect(DB_NAME)
    conn.row_factory = sqlite3.Row
    return conn


def initialize_db():
    conn = get_db()
    cursor = conn.cursor()

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS invoices (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            customer TEXT NOT NULL,
            amount REAL NOT NULL,
            due_date TEXT NOT NULL
        )
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS expenses (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            amount REAL NOT NULL,
            due_date TEXT NOT NULL
        )
    """)

    conn.commit()
    conn.close()


initialize_db()


class AlertRequest(BaseModel):
    opening_cash: float = 40000
    safety_limit: float = 10000
    delay_days: int = 0
    days: int = 30


@app.post("/smart-alerts")
def smart_alerts(request: AlertRequest):
    conn = get_db()
    cursor = conn.cursor()

    invoices = cursor.execute(
        "SELECT * FROM invoices"
    ).fetchall()

    expenses = cursor.execute(
        "SELECT * FROM expenses"
    ).fetchall()

    conn.close()

    today = date.today()
    balance = request.opening_cash
    daily_data = []
    alerts = []

    for day_number in range(request.days + 1):
        current_date = today + timedelta(days=day_number)
        incoming = 0
        outgoing = 0
        reasons = []

        for invoice in invoices:
            due = date.fromisoformat(invoice["due_date"])
            adjusted_due = due + timedelta(days=request.delay_days)

            if adjusted_due == current_date:
                incoming += invoice["amount"]
                reasons.append(
                    f"Expected payment from {invoice['customer']}"
                )

        for expense in expenses:
            due = date.fromisoformat(expense["due_date"])

            if due == current_date:
                outgoing += expense["amount"]
                reasons.append(
                    f"Expense: {expense['title']}"
                )

        balance = balance + incoming - outgoing

        daily_data.append({
            "date": current_date.isoformat(),
            "balance": round(balance, 2),
            "incoming": round(incoming, 2),
            "outgoing": round(outgoing, 2)
        })

        if balance < 0:
            risk = "critical"
        elif balance < request.safety_limit:
            risk = "high"
        else:
            risk = "safe"

        if risk != "safe":
            if balance < 0:
                message = "Your projected cash balance may become negative."
                recommendation = (
                    "Follow up on unpaid invoices and review upcoming expenses."
                )
            else:
                message = "Your cash balance may fall below your safety limit."
                recommendation = (
                    "Collect pending payments and postpone non-essential expenses."
                )

            alerts.append({
                "date": current_date.isoformat(),
                "balance": round(balance, 2),
                "risk": risk,
                "message": message,
                "reasons": reasons,
                "recommendation": recommendation
            })

    first_alert = alerts[0] if alerts else None

    return {
        "opening_cash": request.opening_cash,
        "safety_limit": request.safety_limit,
        "forecast_days": request.days,
        "minimum_balance": min(
            item["balance"] for item in daily_data
        ),
        "first_risk_date": (
            first_alert["date"] if first_alert else None
        ),
        "status": (
            first_alert["risk"] if first_alert else "safe"
        ),
        "alerts": alerts,
        "forecast": daily_data
    }


@app.get("/")
def home():
    return {"message": "CashFlow Compass API is running"}