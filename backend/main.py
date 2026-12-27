import sqlite3
from datetime import date, timedelta
from pydantic import BaseModel
from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import create_engine, Column, Integer, String, Float, Date
from sqlalchemy.orm import declarative_base, sessionmaker, Session
from pydantic import BaseModel
from datetime import date, timedelta
import pandas as pd
import os

# Database configuration
DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "sqlite:///./cashflow.db"
)

engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False}
    if DATABASE_URL.startswith("sqlite") else {}
)

SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine
)

Base = declarative_base()

# Database tables
class Invoice(Base):
    __tablename__ = "invoices"

    id = Column(Integer, primary_key=True, index=True)
    customer = Column(String)
    amount = Column(Float)
    due_date = Column(Date)
    status = Column(String, default="Pending")


class Expense(Base):
    __tablename__ = "expenses"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String)
    amount = Column(Float)
    due_date = Column(Date)


Base.metadata.create_all(bind=engine)

app = FastAPI(title="CashFlow Compass API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


# Input models
class InvoiceInput(BaseModel):
    customer: str
    amount: float
    due_date: date


class ExpenseInput(BaseModel):
    title: str
    amount: float
    due_date: date


# Home route
@app.get("/")
def home():
    return {"message": "CashFlow Compass API is running!"}


# Add invoice
@app.post("/invoices")
def add_invoice(data: InvoiceInput, db: Session = Depends(get_db)):
    if data.amount <= 0:
        raise HTTPException(400, "Amount must be positive")

    invoice = Invoice(
        customer=data.customer,
        amount=data.amount,
        due_date=data.due_date
    )

    db.add(invoice)
    db.commit()
    db.refresh(invoice)

    return invoice


# Get invoices
@app.get("/invoices")
def get_invoices(db: Session = Depends(get_db)):
    return db.query(Invoice).order_by(Invoice.due_date).all()


# Add expense
@app.post("/expenses")
def add_expense(data: ExpenseInput, db: Session = Depends(get_db)):
    if data.amount <= 0:
        raise HTTPException(400, "Amount must be positive")

    expense = Expense(
        title=data.title,
        amount=data.amount,
        due_date=data.due_date
    )

    db.add(expense)
    db.commit()
    db.refresh(expense)

    return expense


# Get expenses
@app.get("/expenses")
def get_expenses(db: Session = Depends(get_db)):
    return db.query(Expense).order_by(Expense.due_date).all()


# Delete an invoice
@app.delete("/invoices/{invoice_id}")
def delete_invoice(invoice_id: int, db: Session = Depends(get_db)):
    item = db.query(Invoice).filter(
        Invoice.id == invoice_id
    ).first()

    if not item:
        raise HTTPException(404, "Invoice not found")

    db.delete(item)
    db.commit()
    return {"message": "Invoice deleted"}


# Delete an expense
@app.delete("/expenses/{expense_id}")
def delete_expense(expense_id: int, db: Session = Depends(get_db)):
    item = db.query(Expense).filter(
        Expense.id == expense_id
    ).first()

    if not item:
        raise HTTPException(404, "Expense not found")

    db.delete(item)
    db.commit()
    return {"message": "Expense deleted"}


# Cash flow forecast
@app.get("/forecast")
def forecast(
    opening_cash: float = 40000,
    delay_days: int = 0,
    days: int = 30,
    db: Session = Depends(get_db)
):
    if opening_cash < 0 or not 0 <= delay_days <= 365:
        raise HTTPException(400, "Invalid forecast inputs")

    if not 1 <= days <= 365:
        raise HTTPException(400, "Days must be between 1 and 365")

    invoices = db.query(Invoice).all()
    expenses = db.query(Expense).all()

    events = []

    for inv in invoices:
        events.append({
            "date": inv.due_date + timedelta(days=delay_days),
            "amount": inv.amount,
            "type": "income",
            "description": inv.customer
        })

    for exp in expenses:
        events.append({
            "date": exp.due_date,
            "amount": -exp.amount,
            "type": "expense",
            "description": exp.title
        })

    df = pd.DataFrame(events)

    start = date.today()
    cash = opening_cash
    results = []

    for i in range(days + 1):
        current_date = start + timedelta(days=i)

        if not df.empty:
            todays_events = df[df["date"] == current_date]

            for _, event in todays_events.iterrows():
                cash += event["amount"]

        results.append({
            "date": current_date.isoformat(),
            "cash": round(cash, 2)
        })

    return {
        "opening_cash": opening_cash,
        "delay_days": delay_days,
        "projected_balance": round(cash, 2),
        "minimum_balance": min(x["cash"] for x in results),
        "risk": any(x["cash"] < 0 for x in results),
        "forecast": results
    }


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