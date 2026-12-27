
import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  LayoutDashboard, ReceiptText, Wallet, ChartNoAxesCombined,
  FlaskConical, Bell, Search, ArrowUpRight, ArrowDownRight,
  Plus, RefreshCw, Trash2, TrendingUp, CircleDollarSign,
  Menu, X, CalendarDays
} from "lucide-react";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, PieChart, Pie, Cell
} from "recharts";
import "./App.css";
import SmartAlerts from "./smartalerts";
const API = "http://127.0.0.1:8000";
const COLORS = ["#b6ff5c", "#7897ff", "#c084fc", "#ffb86b"];

const money = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(Number(value) || 0);

function App() {
  const [page, setPage] = useState("Overview");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [invoices, setInvoices] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [forecast, setForecast] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [invoiceForm, setInvoiceForm] = useState({
    customer: "", amount: "", due_date: ""
  });
  const [expenseForm, setExpenseForm] = useState({
    title: "", amount: "", due_date: ""
  });
  const [openingCash, setOpeningCash] = useState("50000");
  const [delayDays, setDelayDays] = useState(7);

  const loadData = async () => {
    setLoading(true);
    setError("");

    try {
      const [invoiceRes, expenseRes, forecastRes] = await Promise.all([
        axios.get(`${API}/invoices`),
        axios.get(`${API}/expenses`),
        axios.get(`${API}/forecast`, {
          params: {
            opening_cash: Number(openingCash) || 0,
            delay_days: delayDays,
            days: 30
          }
        })
      ]);

      setInvoices(Array.isArray(invoiceRes.data) ? invoiceRes.data : []);
      setExpenses(Array.isArray(expenseRes.data) ? expenseRes.data : []);

      const forecastData = forecastRes.data;
      const rows = Array.isArray(forecastData)
        ? forecastData
        : forecastData?.forecast || forecastData?.data || [];

      setForecast(Array.isArray(rows) ? rows : []);
    } catch (err) {
      setError(
        "Could not connect to the backend. Make sure FastAPI is running at " +
        API
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const totalIncome = invoices.reduce(
    (sum, item) => sum + Number(item.amount || 0), 0
  );

  const totalExpenses = expenses.reduce(
    (sum, item) => sum + Number(item.amount || 0), 0
  );

  const netBalance = totalIncome - totalExpenses;

  const expenseBreakdown = useMemo(() => {
    const groups = {};
    expenses.forEach((item) => {
      const key = item.title || "Other";
      groups[key] = (groups[key] || 0) + Number(item.amount || 0);
    });
    return Object.entries(groups).map(([name, value]) => ({
      name, value
    }));
  }, [expenses]);

  const addInvoice = async (e) => {
    e.preventDefault();
    try {
      await axios.post(`${API}/invoices`, {
        ...invoiceForm,
        amount: Number(invoiceForm.amount)
      });
      setInvoiceForm({ customer: "", amount: "", due_date: "" });
      loadData();
    } catch {
      setError("Could not add invoice. Check your backend API.");
    }
  };

  const addExpense = async (e) => {
    e.preventDefault();
    try {
      await axios.post(`${API}/expenses`, {
        ...expenseForm,
        amount: Number(expenseForm.amount)
      });
      setExpenseForm({ title: "", amount: "", due_date: "" });
      loadData();
    } catch {
      setError("Could not add expense. Check your backend API.");
    }
  };

  const deleteItem = async (type, id) => {
    try {
      await axios.delete(`${API}/${type}/${id}`);
      loadData();
    } catch {
      setError("Could not delete this record.");
    }
  };

  const navItems = [
    { name: "Overview", icon: LayoutDashboard },
    { name: "Receivables", icon: ReceiptText },
    { name: "Expenses", icon: Wallet },
    { name: "Forecast", icon: ChartNoAxesCombined },
    {name: "Smart Alerts", icon: Bell},
    { name: "Scenario Lab", icon: FlaskConical }
  ];

  const Nav = () => (
    <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
      <div className="brand">
        <div className="brand-icon"><TrendingUp size={22} /></div>
        <div>
          <h2>cashflow<span>.</span></h2>
          <small>COMPASS FINANCE</small>
        </div>
        <button className="mobile-close" onClick={() => setMobileOpen(false)}>
          <X />
        </button>
      </div>

      <p className="nav-label">WORKSPACE</p>
      <nav>
        {navItems.map(({ name, icon: Icon }) => (
          <button
            key={name}
            className={`nav-link ${page === name ? "active" : ""}`}
            onClick={() => {
              setPage(name);
              setMobileOpen(false);
            }}
          >
            <Icon size={19} />
            <span>{name}</span>
            {page === name && <span className="active-dot" />}
          </button>
        ))}
      </nav>

      <div className="sidebar-bottom">
        <div className="upgrade-card">
          <div className="upgrade-icon"><CircleDollarSign /></div>
          <h4>Stay ahead of your cash.</h4>
          <p>Make smarter financial decisions with your data.</p>
        </div>
        <div className="profile">
          <div className="avatar">B</div>
          <div><strong>Business Owner</strong><small>Free workspace</small></div>
          <span className="online-dot" />
        </div>
      </div>
    </aside>
  );

  const StatCard = ({ title, value, note, icon: Icon, type }) => (
    <div className="stat-card">
      <div className="stat-top">
        <span>{title}</span>
        <div className={`stat-icon ${type}`}><Icon size={19} /></div>
      </div>
      <h2>{money(value)}</h2>
      <div className="stat-note">
        <span className="note-arrow"><ArrowUpRight size={14} /></span>
        {note}
      </div>
    </div>
  );

  const Table = ({ items, type }) => (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>{type === "invoices" ? "CUSTOMER" : "EXPENSE"}</th>
            <th>AMOUNT</th>
            <th>DUE DATE</th>
            <th>ACTION</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.id}>
              <td>
                <strong>{item.customer || item.title || "Untitled"}</strong>
              </td>
              <td className="amount-cell">{money(item.amount)}</td>
              <td>{item.due_date || "Not set"}</td>
              <td>
                <button
                  className="delete-btn"
                  onClick={() => deleteItem(type, item.id)}
                  title="Delete"
                ><Trash2 size={16} /></button>
              </td>
            </tr>
          ))}
          {items.length === 0 && (
            <tr><td colSpan="4" className="empty">No records added yet.</td></tr>
          )}
        </tbody>
      </table>
    </div>
  );

  const forecastChart = forecast.map((item, index) => ({
    day: item.date || item.day || `Day ${index + 1}`,
    cash: Number(item.cash_balance ?? item.balance ?? item.cash ?? 0)
  }));

  const chartData = forecastChart.length ? forecastChart : [
    { day: "Day 1", cash: 50000 },
    { day: "Day 5", cash: 58000 },
    { day: "Day 10", cash: 53000 },
    { day: "Day 15", cash: 67000 },
    { day: "Day 20", cash: 62000 },
    { day: "Day 25", cash: 74000 },
    { day: "Day 30", cash: 81000 }
  ];

  return (
    <div className="app-shell">
      <Nav />
      {mobileOpen && <div className="mobile-overlay" onClick={() => setMobileOpen(false)} />}

      <main className="main-content">
        <header className="topbar">
          <div className="topbar-left">
            <button className="menu-btn" onClick={() => setMobileOpen(true)}>
              <Menu />
            </button>
            <div>
              <span className="breadcrumb">WORKSPACE /</span>
              <h2>{page}</h2>
            </div>
          </div>
          <div className="top-actions">
            <div className="date-chip"><CalendarDays size={15} /> {new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}</div>
            <button className="icon-btn" onClick={loadData} title="Refresh"><RefreshCw size={18} /></button>
            <button className="icon-btn" title="Notifications"><Bell size={18} /></button>
            <div className="top-avatar">B</div>
          </div>
        </header>

        {error && <div className="error-banner">{error}</div>}

        {loading && <div className="loading">Loading your financial data...</div>}

        {!loading && page === "Overview" && (
          <>
            <section className="welcome-row">
              <div>
                <span className="eyebrow"><span className="live-dot" /> YOUR FINANCIAL CONTROL CENTER</span>
                <h1>Know your money.<br /><span>Own your future.</span></h1>
                <p>Your business finances, all in one clear view.</p>
              </div>
              <div className="welcome-badge">
                <span>NET POSITION</span>
                <strong>{money(netBalance)}</strong>
                <small>Income minus expenses</small>
              </div>
            </section>

            <section className="stats-grid">
              <StatCard title="Total Income" value={totalIncome} note="Recorded invoices" icon={ArrowDownRight} type="green" />
              <StatCard title="Total Expenses" value={totalExpenses} note="Recorded spending" icon={ArrowUpRight} type="orange" />
              <StatCard title="Net Balance" value={netBalance} note="Income - expenses" icon={Wallet} type="blue" />
              <StatCard title="Invoices" value={invoices.length} note="Total invoice records" icon={ReceiptText} type="purple" />
            </section>

            <section className="dashboard-grid">
              <div className="panel chart-panel">
                <div className="panel-heading">
                  <div><span className="eyebrow">PREDICTIVE ANALYTICS</span><h3>Cash flow forecast</h3><p>Estimated cash position over the next 30 days</p></div>
                  <span className="period-pill">30 DAYS ↗</span>
                </div>
                <div className="chart-legend"><span /> Forecasted balance</div>
                <div className="chart-area">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData}>
                      <defs>
                        <linearGradient id="cashGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#b6ff5c" stopOpacity={0.3} />
                          <stop offset="100%" stopColor="#b6ff5c" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid stroke="#252b2d" strokeDasharray="4 5" vertical={false} />
                      <XAxis dataKey="day" stroke="#777f80" tickLine={false} axisLine={false} />
                      <YAxis stroke="#777f80" tickLine={false} axisLine={false} tickFormatter={(v) => `₹${v / 1000}k`} />
                      <Tooltip contentStyle={{ background: "#151b1c", border: "1px solid #343d3c", borderRadius: 12 }} formatter={(v) => money(v)} />
                      <Area type="monotone" dataKey="cash" stroke="#b6ff5c" strokeWidth={3} fill="url(#cashGradient)" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="panel breakdown-panel">
                <div className="panel-heading">
                  <div><span className="eyebrow">SPENDING ANALYSIS</span><h3>Expense breakdown</h3><p>Where your money goes</p></div>
                </div>
                {expenseBreakdown.length ? (
                  <>
                    <div className="pie-area">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie data={expenseBreakdown} dataKey="value" nameKey="name" innerRadius={57} outerRadius={83} paddingAngle={4}>
                            {expenseBreakdown.map((entry, i) => <Cell key={entry.name} fill={COLORS[i % COLORS.length]} />)}
                          </Pie>
                          <Tooltip formatter={(v) => money(v)} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="legend-list">
                      {expenseBreakdown.map((item, i) => (
                        <div key={item.name}><span><i style={{ background: COLORS[i % COLORS.length] }} />{item.name}</span><strong>{money(item.value)}</strong></div>
                      ))}
                    </div>
                  </>
                ) : <div className="empty-chart">Add expenses to see your spending breakdown.</div>}
              </div>
            </section>

            <section className="panel recent-panel">
              <div className="section-heading"><div><span className="eyebrow">LATEST ACTIVITY</span><h3>Recent invoices</h3></div><button className="text-btn" onClick={() => setPage("Receivables")}>View all <ArrowUpRight size={15} /></button></div>
              <Table items={invoices.slice(0, 5)} type="invoices" />
            </section>
          </>
        )}

        {!loading && page === "Receivables" && (
          <section className="page-section">
            <div className="page-title"><div><span className="eyebrow">MONEY COMING IN</span><h1>Receivables</h1><p>Keep track of customer invoices and payments.</p></div></div>
            <form className="entry-form" onSubmit={addInvoice}>
              <input required placeholder="Customer name" value={invoiceForm.customer} onChange={e => setInvoiceForm({ ...invoiceForm, customer: e.target.value })} />
              <input required type="number" min="1" placeholder="Amount (₹)" value={invoiceForm.amount} onChange={e => setInvoiceForm({ ...invoiceForm, amount: e.target.value })} />
              <input required type="date" value={invoiceForm.due_date} onChange={e => setInvoiceForm({ ...invoiceForm, due_date: e.target.value })} />
              <button className="primary-btn"><Plus size={17} /> Add invoice</button>
            </form>
            <div className="panel"><div className="section-heading"><h3>All invoices</h3><span className="count-pill">{invoices.length} records</span></div><Table items={invoices} type="invoices" /></div>
          </section>
        )}

        {!loading && page === "Expenses" && (
          <section className="page-section">
            <div className="page-title"><div><span className="eyebrow">MONEY GOING OUT</span><h1>Expenses</h1><p>Record and understand your business spending.</p></div></div>
            <form className="entry-form" onSubmit={addExpense}>
              <input required placeholder="Expense title / category" value={expenseForm.title} onChange={e => setExpenseForm({ ...expenseForm, title: e.target.value })} />
              <input required type="number" min="1" placeholder="Amount (₹)" value={expenseForm.amount} onChange={e => setExpenseForm({ ...expenseForm, amount: e.target.value })} />
              <input required type="date" value={expenseForm.due_date} onChange={e => setExpenseForm({ ...expenseForm, due_date: e.target.value })} />
              <button className="primary-btn"><Plus size={17} /> Add expense</button>
            </form>
            <div className="panel"><div className="section-heading"><h3>All expenses</h3><span className="count-pill">{expenses.length} records</span></div><Table items={expenses} type="expenses" /></div>
          </section>
        )}

        {!loading && page === "Forecast" && (
          <section className="page-section">
            <div className="page-title"><div><span className="eyebrow">LOOK AHEAD</span><h1>Cash forecast</h1><p>Explore your estimated future cash position.</p></div></div>
            <div className="panel chart-panel full-chart">
              <div className="panel-heading"><div><h3>30-day projection</h3><p>Based on your recorded financial data</p></div><span className="period-pill">30 DAYS</span></div>
              <div className="chart-area large"><ResponsiveContainer width="100%" height="100%"><AreaChart data={chartData}><defs><linearGradient id="cashGradient2" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#b6ff5c" stopOpacity={0.3} /><stop offset="100%" stopColor="#b6ff5c" stopOpacity={0} /></linearGradient></defs><CartesianGrid stroke="#252b2d" strokeDasharray="4 5" vertical={false} /><XAxis dataKey="day" stroke="#777f80" /><YAxis stroke="#777f80" tickFormatter={(v) => `₹${v / 1000}k`} /><Tooltip contentStyle={{ background: "#151b1c", border: "1px solid #343d3c" }} formatter={(v) => money(v)} /><Area type="monotone" dataKey="cash" stroke="#b6ff5c" strokeWidth={3} fill="url(#cashGradient2)" /></AreaChart></ResponsiveContainer></div>
            </div>
          </section>
        )}

        {!loading && page === "Scenario Lab" && (
          <section className="page-section">
            <div className="page-title"><div><span className="eyebrow">PLAN FOR WHAT-IFS</span><h1>Scenario Lab</h1><p>Test how delayed payments could affect your cash position.</p></div></div>
            <div className="scenario-grid">
              <div className="panel scenario-controls">
                <span className="eyebrow">ADJUST YOUR SCENARIO</span>
                <h3>Payment delay simulator</h3>
                <label>Starting cash balance (₹)</label>
                <input type="number" value={openingCash} onChange={e => setOpeningCash(e.target.value)} />
                <div className="slider-label"><label>Customer payment delay</label><strong>{delayDays} days</strong></div>
                <input type="range" min="0" max="30" value={delayDays} onChange={e => setDelayDays(Number(e.target.value))} />
                <button className="primary-btn wide" onClick={loadData}><RefreshCw size={17} /> Run simulation</button>
              </div>
              <div className="panel scenario-result">
                <span className="eyebrow">SCENARIO SETTINGS</span>
                <div className="scenario-number">{delayDays}<small>days</small></div>
                <h3>Payment delay applied</h3>
                <p>The forecast is refreshed using your selected starting cash and payment delay.</p>
                <div className="scenario-foot"><span>Starting cash</span><strong>{money(openingCash)}</strong></div>
                <div className="scenario-foot"><span>Delay</span><strong>{delayDays} days</strong></div>
              </div>
            </div>
          </section>
        )}
{page === "Smart Alerts" && <SmartAlerts />}
        <footer className="footer"><span>© 2026 CASHFLOW COMPASS</span><span>BUILT FOR BETTER BUSINESS DECISIONS <i>✦</i></span></footer>
      </main>
    </div>
  );
}

export default App;