

import React, { useState } from "react";
import axios from "axios";
import "./SmartAlerts.css";

const API = "http://127.0.0.1:8000";

function SmartAlerts() {
  const [cash, setCash] = useState(40000);
  const [limit, setLimit] = useState(10000);
  const [delay, setDelay] = useState(0);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const analyzeCashFlow = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await axios.post(`${API}/smart-alerts`, {
        opening_cash: Number(cash),
        safety_limit: Number(limit),
        delay_days: Number(delay),
        days: 30
      });

      setData(response.data);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        "Unable to analyze cash flow. Check whether the backend is running."
      );
    } finally {
      setLoading(false);
    }
  };

  const formatMoney = (value) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0
    }).format(value);

  return (
    <div className="smart-alerts">
      <div className="alert-heading">
        <div>
          <span className="eyebrow">FINANCIAL INTELLIGENCE</span>
          <h2>Smart Cash Alerts</h2>
          <p>Identify potential cash shortages before they happen.</p>
        </div>
        <span className="alert-icon">⚡</span>
      </div>

      <div className="alert-inputs">
        <label>
          Opening Cash (₹)
          <input
            type="number"
            value={cash}
            onChange={(e) => setCash(e.target.value)}
            min="0"
          />
        </label>

        <label>
          Safety Limit (₹)
          <input
            type="number"
            value={limit}
            onChange={(e) => setLimit(e.target.value)}
            min="0"
          />
        </label>

        <label>
          Payment Delay (Days)
          <input
            type="number"
            value={delay}
            onChange={(e) => setDelay(e.target.value)}
            min="0"
            max="365"
          />
        </label>
      </div>

      <button
        className="analyze-btn"
        onClick={analyzeCashFlow}
        disabled={loading}
      >
        {loading ? "Analyzing..." : "Analyze Cash Flow →"}
      </button>

      {error && <p className="alert-error">{error}</p>}

      {data && (
        <div className="alert-results">
          <div className={`risk-card ${data.status}`}>
            <span className="risk-label">CURRENT FORECAST RISK</span>
            <h2>
              {data.status === "critical"
                ? "Critical Risk"
                : data.status === "high"
                ? "Low Cash Warning"
                : "Healthy Cash Flow"}
            </h2>

            <p>
              {data.first_risk_date
                ? `First risk detected: ${data.first_risk_date}`
                : "No cash shortage detected in the forecast period."}
            </p>
          </div>

          <div className="alert-stats">
            <div>
              <span>Minimum projected cash</span>
              <strong>{formatMoney(data.minimum_balance)}</strong>
            </div>
            <div>
              <span>Safety limit</span>
              <strong>{formatMoney(data.safety_limit)}</strong>
            </div>
            <div>
              <span>Risk days</span>
              <strong>{data.alerts.length}</strong>
            </div>
          </div>

          <h3>Risk Timeline</h3>

          {data.alerts.length === 0 ? (
            <p className="safe-message">
              ✓ Your projected balance stays above the safety limit.
            </p>
          ) : (
            data.alerts.map((alert, index) => (
              <div className="alert-item" key={index}>
                <div className="alert-item-top">
                  <strong>{alert.date}</strong>
                  <span className={alert.risk}>
                    {alert.risk.toUpperCase()}
                  </span>
                </div>

                <p>{alert.message}</p>
                <strong>{formatMoney(alert.balance)}</strong>

                {alert.reasons.map((reason, i) => (
                  <small key={i}>• {reason}</small>
                ))}

                <div className="recommendation">
                  <b>Recommended action:</b>
                  <p>{alert.recommendation}</p>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

export default SmartAlerts;
