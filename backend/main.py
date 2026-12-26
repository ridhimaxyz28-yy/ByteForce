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