import React, {
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutDashboard,
  Shirt,
  Boxes,
  ShoppingBag,
  Truck,
  ClipboardList,
  ChartNoAxesCombined,
  Users,
  LogOut,
  ChevronDown,
  ArrowUpRight,
  Plus,
  Search,
  PanelLeftClose,
  Menu,
  PackageCheck,
  AlertTriangle,
  Wallet,
  ArrowRight,
  RefreshCw,
  Download,
  X,
  Eye,
  EyeOff,
  Moon,
  Sun,
  Layers,
  History,
  CheckCircle2,
  SlidersHorizontal,
  Settings,
  ExternalLink,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  BarChart,
  Bar,
  Cell,
  PieChart,
  Pie,
} from "recharts";
import {
  supabase,
  allData,
  empty,
  roles,
  demoProfile,
  getDemo,
  resetDemo,
  demoRpc,
  money,
  integer,
  day,
  today,
  dateKey,
  label,
  sku,
  qty,
  saleTotal,
  poTotal,
  shortRef,
  type DB,
  type Row,
} from "./data";
import "./style.css";
const nav = [
  ["Overview", LayoutDashboard],
  ["Products", Shirt],
  ["Inventory", Boxes],
  ["Sales", ShoppingBag],
  ["Suppliers", Truck],
  ["Purchase orders", ClipboardList],
  ["Reports", ChartNoAxesCombined],
  ["Staff", Users],
] as const;
const can = (r: string, kind: string) =>
  r === "Administrator" ||
  (r === "Manager" && kind !== "staff") ||
  (
    {
      catalog: ["Inventory Staff"],
      inventory: ["Inventory Staff"],
      sales: ["Sales Staff"],
      procurement: ["Procurement Staff"],
      receive: ["Inventory Staff", "Procurement Staff"],
    } as Record<string, string[]>
  )[kind]?.includes(r) ||
  false;
const num = (v: FormDataEntryValue | null) => Number(v);
const str = (v: FormDataEntryValue | null) => String(v ?? "").trim();
const statuses = [
  "Draft",
  "Pending Approval",
  "Approved",
  "Rejected",
  "Ordered",
  "Partially Received",
  "Received",
];
function Badge({ value }: { value: string }) {
  const c = [
    "Completed",
    "Received",
    "In stock",
    "Active",
    "Approved",
  ].includes(value)
    ? "green"
    : ["Cancelled", "Rejected", "Out of stock", "Inactive"].includes(value)
      ? "red"
      : ["Pending Approval", "Low stock", "Partially Received"].includes(value)
        ? "amber"
        : "blue";
  return (
    <span className={"badge " + c}>
      <i />
      {value}
    </span>
  );
}
function Empty({ text = "No records found." }: { text?: string }) {
  return (
    <div className="empty">
      <PackageCheck size={28} />
      <p>{text}</p>
    </div>
  );
}
function Field({
  label,
  children,
  wide = false,
}: {
  label: string;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <label className={"field " + (wide ? "wide" : "")}>
      <span>{label}</span>
      {children}
    </label>
  );
}
function Button({
  children,
  onClick,
  variant = "primary",
  type = "button",
  disabled = false,
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: string;
  type?: "button" | "submit";
  disabled?: boolean;
}) {
  return (
    <button
      type={type}
      className={"btn " + variant}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  );
}
function Panel({
  title,
  subtitle,
  action,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="panel">
      <header className="panel-header">
        <div>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}
function Table({ heads, rows }: { heads: string[]; rows: ReactNode[][] }) {
  const [page, setPage] = useState(0);
  const p = Math.min(page, Math.max(0, Math.ceil(rows.length / 10) - 1));
  return rows.length ? (
    <>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              {heads.map((h, i) => (
                <th key={i}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.slice(p * 10, p * 10 + 10).map((r, i) => (
              <tr key={i}>
                {r.map((c, j) => (
                  <td key={j}>{c}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="pagination">
        <span>
          {p * 10 + 1}–{Math.min((p + 1) * 10, rows.length)} of {rows.length}{" "}
          records
        </span>
        <div>
          <button disabled={!p} onClick={() => setPage(p - 1)}>
            Previous
          </button>
          <button
            disabled={(p + 1) * 10 >= rows.length}
            onClick={() => setPage(p + 1)}
          >
            Next
          </button>
        </div>
      </div>
    </>
  ) : (
    <Empty />
  );
}
function downloadCsv(name: string, rows: (string | number)[][]) {
  const blob = new Blob(
    [
      "\uFEFF" +
        rows
          .map((r) =>
            r
              .map(
                (v) =>
                  '"' +
                  String(v)
                    .replace(/"/g, '""')
                    .replace(/^[=+@-]/, "'$&") +
                  '"',
              )
              .join(","),
          )
          .join("\n"),
    ],
    { type: "text/csv;charset=utf-8" },
  );
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
type Theme = "light" | "dark";

function readTheme(): Theme {
  try {
    const saved = localStorage.getItem("threadline-theme");
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    // The theme still works if browser storage is unavailable.
  }
  return typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function ThemeToggle({
  theme,
  onToggle,
}: {
  theme: Theme;
  onToggle: () => void;
}) {
  const dark = theme === "dark";
  return (
    <button
      type="button"
      className="theme-toggle"
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      title={dark ? "Switch to light mode" : "Switch to dark mode"}
      aria-pressed={dark}
      onClick={onToggle}
    >
      {dark ? <Sun size={17} /> : <Moon size={17} />}
      <span>{dark ? "Light mode" : "Dark mode"}</span>
    </button>
  );
}

function Login({
  onDemo,
  onLogin,
  error,
  busy,
  theme,
  onToggleTheme,
}: {
  onDemo: () => void;
  onLogin: (email: string, pw: string) => void;
  error: string;
  busy: boolean;
  theme: Theme;
  onToggleTheme: () => void;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="login">
      <div className="login-theme">
        <ThemeToggle theme={theme} onToggle={onToggleTheme} />
      </div>
      <div className="login-art">
        <div className="logo">
          <div className="mark">
            <Layers size={23} />
          </div>
          threadline<span>.</span>
        </div>
        <div className="login-pattern" />
        <div className="login-copy">
          <div className="eyebrow">CLOTHING OPERATIONS</div>
          <h1 aria-label="In stock. In sync.">
            <span className="kinetic-line"><span>In stock.</span></span>
            <span className="kinetic-line"><span>In sync.</span></span>
          </h1>
          <p>Manage the flow of every garment — from supplier to sale.</p>
        </div>
        <div className="login-footer">INVENTORY & PROCUREMENT MANAGEMENT</div>
      </div>
      <div className="login-form">
        <div className="login-inner">
          <div className="eyebrow">STAFF WORKSPACE</div>
          <h2>Welcome back.</h2>
          <p>Sign in to manage your clothing business.</p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              onLogin(str(f.get("email")), String(f.get("password") ?? ""));
            }}
          >
            <Field label="Email address">
              <input
                type="email"
                name="email"
                required
                placeholder="you@company.com"
                autoComplete="email"
                disabled={!supabase}
              />
            </Field>
            <Field label="Password">
              <div className="password">
                <input
                  type={show ? "text" : "password"}
                  name="password"
                  required
                  placeholder="Your password"
                  autoComplete="current-password"
                  disabled={!supabase}
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShow((value) => !value)}
                  aria-label={show ? "Hide password" : "Show password"}
                  title={show ? "Hide password" : "Show password"}
                  aria-pressed={show}
                  disabled={!supabase}
                >
                  {show ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
            </Field>
            {error && <div className="error">{error}</div>}
            {!supabase && (
              <div className="setup-note">
                Connect your Supabase project using the .env file to enable live
                sign-in.
              </div>
            )}
            <Button type="submit" disabled={!supabase || busy}>
              {busy ? "Signing in…" : "Sign in"} <ArrowRight size={17} />
            </Button>
          </form>
          <div className="or">
            <span /> or <span />
          </div>
          <Button variant="secondary" onClick={onDemo}>
            Explore local demo <ArrowUpRight size={16} />
          </Button>
          <p className="fine">
            Demo data is stored on this browser only. It never writes to
            Supabase.
          </p>
        </div>
      </div>
    </div>
  );
}
type Modal = { kind: string; row?: Row };
function App() {
  const [theme, setTheme] = useState<Theme>(readTheme);
  function toggleTheme() {
    setTheme((value) => value === "light" ? "dark" : "light");
  }
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute(
      "content", theme === "dark" ? "#0d0d0d" : "#ffffff",
    );
    try {
      localStorage.setItem("threadline-theme", theme);
    } catch {
      // Theme switching is still available for the current session.
    }
  }, [theme]);
  const [demo, setDemo] = useState(false),
    [profile, setProfile] = useState<Row | null>(null),
    [db, setDb] = useState<DB>(empty),
    [page, setPage] = useState<string>("Overview"),
    [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(!!supabase),
    [error, setError] = useState(""),
    [toast, setToast] = useState(""),
    [modal, setModal] = useState<Modal | null>(null),
    [search, setSearch] = useState(""),
    [filter, setFilter] = useState("All"),
    [mobile, setMobile] = useState(false);
  const [from, setFrom] = useState(() => today().slice(0, 7) + "-01"),
    [to, setTo] = useState(today),
    [reportFrom, setReportFrom] = useState(
      () => today().slice(0, 4) + "-01-01",
    ),
    [reportTo, setReportTo] = useState(today);
  const [lines, setLines] = useState<Row[]>([{ variant_id: 0, quantity: 1 }]),
    [supplierSelected, setSupplierSelected] = useState(0);
  async function loadLive(uid: string) {
    setLoading(true);
    setError("");
    try {
      const { data, error } = await supabase!
        .from("profiles")
        .select("*")
        .eq("id", uid)
        .maybeSingle();
      if (error) throw Error(error.message);
      if (!data?.is_active) {
        setProfile(null);
        throw Error(
          "Your staff account is not active or assigned a role. Contact your administrator.",
        );
      }
      const dataAll = await allData();
      setDb(dataAll);
      setProfile(data);
      setDemo(false);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    if (!supabase) return;
    let active = true;
    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) {
        setError(error.message);
        setLoading(false);
      } else if (data.session) void loadLive(data.session.user.id);
      else setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        setProfile(null);
        setDb(empty());
        setDemo(false);
      }
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);
  async function login(email: string, password: string) {
    setBusy(true);
    setError("");
    const { data, error } = await supabase!.auth.signInWithPassword({
      email,
      password,
    });
    if (error) setError(error.message);
    else if (data.user) await loadLive(data.user.id);
    setBusy(false);
  }
  function enterDemo() {
    setError("");
    setDb(getDemo());
    setDemo(true);
    setProfile(demoProfile);
    setPage("Overview");
  }
  async function signOut() {
    if (!demo && supabase) await supabase.auth.signOut();
    setProfile(null);
    setDemo(false);
    setError("");
    setDb(empty());
  }
  function go(p: string) {
    setPage(p);
    setSearch("");
    setFilter("All");
    setMobile(false);
  }
  function open(kind: string, row?: Row) {
    setError("");
    setLines([{ variant_id: 0, quantity: 1 }]);
    setSupplierSelected(row?.supplier_id || 0);
    setModal({ kind, row });
  }
  async function action(fn: string, p: Row, msg: string) {
    setBusy(true);
    setError("");
    try {
      if (demo) setDb(await demoRpc(db, fn, p));
      else {
        const { error } = await supabase!.rpc(fn, p);
        if (error) throw Error(error.message);
        try {
          setDb(await allData());
        } catch (e: any) {
          setToast("Saved, but refresh failed: " + e.message);
          setModal(null);
          return;
        }
      }
      setModal(null);
      setToast(msg);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 4500);
    return () => clearTimeout(t);
  }, [toast]);
  const variants: Row[] = db.product_variants.map((v) => ({
    ...v,
    product: db.products.find((p) => p.id === v.product_id),
    stock: qty(db, v.id),
    category:
      db.categories.find(
        (c) =>
          c.id === db.products.find((p) => p.id === v.product_id)?.category_id,
      )?.name || "—",
  }));
  const active = variants.filter((v) => v.is_active),
    stockState = (v: Row) =>
      v.stock === 0
        ? "Out of stock"
        : v.stock <= v.reorder_point
          ? "Low stock"
          : "In stock";
  const sales = db.sales
      .slice()
      .sort((a, b) => b.sale_date.localeCompare(a.sale_date)),
    pos = db.purchase_orders
      .slice()
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  const matches = (...values: any[]) =>
    values.join(" ").toLowerCase().includes(search.toLowerCase());
  const currentSales = sales.filter(
    (s) =>
      s.status === "Completed" &&
      dateKey(s.sale_date) >= from &&
      dateKey(s.sale_date) <= to,
  );
  const periodSales = sales.filter(
    (s) =>
      dateKey(s.sale_date) >= reportFrom && dateKey(s.sale_date) <= reportTo,
  );
  const sumRevenue = (s: Row[]) =>
    s
      .filter((x) => x.status === "Completed")
      .reduce((a, x) => a + saleTotal(db, x.id), 0);
  const totalUnits = (s: Row[]) =>
    db.sale_items
      .filter((i) =>
        s.some((x) => x.id === i.sale_id && x.status === "Completed"),
      )
      .reduce((a, i) => a + i.quantity, 0);
  const stockValue = variants.reduce(
    (a, v) => a + v.stock * Number(v.unit_cost),
    0,
  );
  const low = active.filter((x) => stockState(x) !== "In stock");
  const trend = useMemo(
    () =>
      Array.from({ length: 6 }, (_, i) => {
        const d = new Date();
        d.setDate(1);
        d.setMonth(d.getMonth() - 5 + i);
        const key = dateKey(d.toISOString()).slice(0, 7);
        const month = sales.filter(
          (s) => dateKey(s.sale_date).slice(0, 7) === key,
        );
        return {
          month: d.toLocaleString("en", { month: "short" }),
          Revenue: sumRevenue(month),
          Units: totalUnits(month),
        };
      }),
    [db],
  );
  const breakdown = [
    {
      name: "In stock",
      value: active.filter((v) => stockState(v) === "In stock").length,
      color: "var(--chart-1)",
    },
    {
      name: "Low stock",
      value: active.filter((v) => stockState(v) === "Low stock").length,
      color: "var(--chart-2)",
    },
    {
      name: "Out of stock",
      value: active.filter((v) => stockState(v) === "Out of stock").length,
      color: "var(--chart-3)",
    },
  ];
  const role = profile?.role || "";
  const pName = (id: number) => label(db, id);
  const staffName = (id: string) =>
    db.profiles.find((p) => p.id === id)?.full_name || "Staff member";
  const supplierName = (id: number) =>
    db.suppliers.find((s) => s.id === id)?.name || "—";
  const filteredVariants = variants.filter(
    (v) =>
      matches(v.product?.name, v.sku, v.color, v.size, v.category) &&
      (filter === "All" || v.category === filter || stockState(v) === filter),
  );
  function skuSelect(
    value: number,
    onChange: (v: number) => void,
    withStock = false,
  ) {
    return (
      <select
        required
        value={value || ""}
        onChange={(e) => onChange(Number(e.target.value))}
      >
        <option value="">Select a SKU</option>
        {active.map((v) => (
          <option value={v.id} key={v.id}>
            {v.sku} · {v.product?.name} ({v.size}, {v.color})
            {withStock ? " — " + v.stock + " left" : ""}
          </option>
        ))}
      </select>
    );
  }
  function lineEditor(po = false) {
    return (
      <div className="line-editor wide">
        <div className="line-head">
          <span>SKU / product</span>
          <span>Qty</span>
          <span />
        </div>
        {lines.map((l, i) => (
          <div className="line-row" key={i}>
            {skuSelect(
              l.variant_id,
              (value) =>
                setLines((x) =>
                  x.map((v, j) => (j === i ? { ...v, variant_id: value } : v)),
                ),
              !po,
            )}
            <input
              aria-label="Quantity"
              type="number"
              min="1"
              step="1"
              required
              value={l.quantity}
              onChange={(e) =>
                setLines((x) =>
                  x.map((v, j) =>
                    j === i ? { ...v, quantity: Number(e.target.value) } : v,
                  ),
                )
              }
            />
            <button
              className="icon-btn"
              type="button"
              aria-label="Remove line"
              disabled={lines.length === 1}
              onClick={() => setLines((x) => x.filter((_, j) => j !== i))}
            >
              <X size={16} />
            </button>
          </div>
        ))}
        <Button
          variant="secondary"
          onClick={() =>
            setLines((x) => [...x, { variant_id: 0, quantity: 1 }])
          }
        >
          <Plus size={16} /> Add item
        </Button>
        <div className="form-total">
          <span>Estimated total</span>
          <strong>
            {money(
              lines.reduce((sum, l) => {
                const v = active.find((x) => x.id === l.variant_id);
                const cost = po
                  ? (db.supplier_products.find(
                      (q) =>
                        q.supplier_id === supplierSelected &&
                        q.variant_id === l.variant_id,
                    )?.unit_cost ?? v?.unit_cost)
                  : v?.selling_price;
                return sum + Number(cost || 0) * l.quantity;
              }, 0),
            )}
          </strong>
        </div>
      </div>
    );
  }
  if (loading)
    return (
      <div className="loading">
        <div className="mark">
          <Layers />
        </div>
        <p>Loading workspace…</p>
      </div>
    );
  if (!profile)
    return (
      <Login
        onDemo={enterDemo}
        onLogin={login}
        error={error}
        busy={busy}
        theme={theme}
        onToggleTheme={toggleTheme}
      />
    );
  const title: Record<string, string> = {
    Overview: "Overview",
    Products: "Product catalog",
    Inventory: "Inventory",
    Sales: "Sales transactions",
    Suppliers: "Suppliers",
    "Purchase orders": "Purchase orders",
    Reports: "Reports & analytics",
    Staff: "Staff management",
  };
  const sub: Record<string, string> = {
    Overview: "A current view of your clothing business.",
    Products: "Manage clothing styles, variants, pricing and categories.",
    Inventory: "Monitor stock levels and track every stock movement.",
    Sales: "Record orders and manage completed or cancelled sales.",
    Suppliers: "Manage supplier relationships and SKU quotations.",
    "Purchase orders": "Create, approve and receive supplier orders.",
    Reports: "Analyze sales and inventory performance.",
    Staff: "Manage staff workspace roles and access.",
  };
  function card(label: string, value: string, desc: string, Icon: any) {
    return (
      <div className="metric">
        <div className="metric-top">
          <span>{label}</span>
          <div className="metric-icon">
            <Icon size={19} />
          </div>
        </div>
        <strong>{value}</strong>
        <div className="metric-desc">{desc}</div>
      </div>
    );
  }
  function saleRows(list: Row[]) {
    return list.map((s) => [
      <button className="text-link" onClick={() => open("saleDetail", s)}>
        {shortRef(s.order_reference)}
      </button>,
      day(s.sale_date),
      s.channel,
      integer(
        db.sale_items
          .filter((x) => x.sale_id === s.id)
          .reduce((a, x) => a + x.quantity, 0),
      ),
      money(saleTotal(db, s.id)),
      <Badge value={s.status} />,
      <button className="text-link" onClick={() => open("saleDetail", s)}>
        Details <ArrowRight size={13} />
      </button>,
    ]);
  }
  function toolbar(placeholder: string, options?: string[]) {
    return (
      <div className="toolbar">
        <div className="search">
          <Search size={18} />
          <input
            placeholder={placeholder}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        {options && (
          <div className="filter">
            <SlidersHorizontal size={16} />
            <select value={filter} onChange={(e) => setFilter(e.target.value)}>
              {["All", ...options].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </div>
        )}
      </div>
    );
  }
  function dateFilter(
    a: string,
    b: string,
    setA: (s: string) => void,
    setB: (s: string) => void,
  ) {
    return (
      <div className="dates">
        <input
          aria-label="Start date"
          type="date"
          max={b}
          value={a}
          onChange={(e) => setA(e.target.value)}
        />{" "}
        <span>to</span>{" "}
        <input
          aria-label="End date"
          type="date"
          min={a}
          value={b}
          onChange={(e) => setB(e.target.value)}
        />
      </div>
    );
  }
  return (
    <div className="app">
      <aside className={mobile ? "sidebar open" : "sidebar"}>
        <div className="logo">
          <div className="mark">
            <Layers size={22} />
          </div>
          threadline<span>.</span>
        </div>
        <div className="workspace">
          <div className="workspace-icon">T</div>
          <div>
            <strong>Threadline Studio</strong>
            <small>Clothing operations</small>
          </div>
          <ChevronDown size={15} />
        </div>
        <div className="nav-caption">WORKSPACE</div>
        <nav>
          {nav
            .filter(([p]) => p !== "Staff" || role === "Administrator")
            .map(([p, Icon]) => (
              <button
                key={p}
                onClick={() => go(p)}
                className={page === p ? "active" : ""}
              >
                <Icon size={19} />
                <span>{p}</span>
                {p === "Inventory" && low.length > 0 && <i>{low.length}</i>}
              </button>
            ))}
        </nav>
        <div className="sidebar-bottom">
          <span className={"connection " + (demo ? "demo" : "live")}>
            <i />
            {demo ? "Local demo" : "Supabase connected"}
          </span>
          {demo && (
            <button
              className="subtle"
              onClick={() => {
                if (confirm("Reset all local demo changes?"))
                  setDb(resetDemo());
              }}
            >
              <RefreshCw size={15} /> Reset demo
            </button>
          )}
          <div className="profile">
            <div className="avatar">
              {profile.full_name.slice(0, 1).toUpperCase()}
            </div>
            <div>
              <strong>{profile.full_name}</strong>
              <small>{role}</small>
            </div>
            <button
              className="icon-btn"
              aria-label="Sign out"
              onClick={signOut}
            >
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </aside>
      <main>
        <div className="topbar">
          <button
            className="icon-btn mobile-toggle"
            onClick={() => setMobile(!mobile)}
            aria-label="Menu"
          >
            <Menu />
          </button>
          <span>
            Workspace <span className="crumb">/</span> <strong>{page}</strong>
          </span>
          <div className="top-actions">
            <ThemeToggle theme={theme} onToggle={toggleTheme} />
            <span className="date-today">
              {new Date().toLocaleDateString("en-PH", {
                weekday: "short",
                month: "long",
                day: "numeric",
                timeZone: "Asia/Manila",
              })}
            </span>
            <button
              className="icon-btn"
              aria-label="Refresh"
              onClick={async () => {
                try {
                  setDb(demo ? getDemo() : await allData());
                  setToast("Workspace refreshed");
                } catch (e: any) {
                  setToast(e.message);
                }
              }}
            >
              <RefreshCw size={18} />
            </button>
          </div>
        </div>
        {demo && (
          <div className="demo-bar">
            You're exploring local sample data.{" "}
            <span>No changes are sent to Supabase.</span>
            <button onClick={signOut}>
              Back to login <ArrowRight size={14} />
            </button>
          </div>
        )}
        <div className="content">
          <header className="page-header">
            <div>
              <h1 key={page} className="kinetic-heading">{title[page]}</h1>
              <p>{sub[page]}</p>
            </div>
            <div className="page-actions">
              {page === "Overview" && dateFilter(from, to, setFrom, setTo)}
              {page === "Products" && can(role, "catalog") && (
                <>
                  <Button variant="secondary" onClick={() => open("category")}>
                    <Plus size={16} /> Category
                  </Button>
                  <Button onClick={() => open("variant")}>
                    <Plus size={17} /> New product
                  </Button>
                </>
              )}
              {page === "Inventory" && can(role, "inventory") && (
                <Button onClick={() => open("adjust")}>
                  <Plus size={17} /> Adjust stock
                </Button>
              )}
              {page === "Sales" && can(role, "sales") && (
                <Button onClick={() => open("sale")}>
                  <Plus size={17} /> Record sale
                </Button>
              )}
              {page === "Suppliers" && can(role, "procurement") && (
                <Button onClick={() => open("supplier")}>
                  <Plus size={17} /> Add supplier
                </Button>
              )}
              {page === "Purchase orders" && can(role, "procurement") && (
                <Button onClick={() => open("po")}>
                  <Plus size={17} /> New purchase order
                </Button>
              )}
              {page === "Staff" && (
                <Button onClick={() => open("staff")}>
                  <Plus size={17} /> Link staff account
                </Button>
              )}
            </div>
          </header>
          {page === "Overview" && (
            <>
              <div className="metrics">
                {card(
                  "Sales revenue",
                  money(sumRevenue(currentSales)),
                  day(from) + " – " + day(to),
                  Wallet,
                )}
                {card(
                  "Units sold",
                  integer(totalUnits(currentSales)),
                  integer(currentSales.length) + " completed orders",
                  ShoppingBag,
                )}
                {card(
                  "Inventory value",
                  money(stockValue),
                  integer(active.length) + " active SKUs",
                  Boxes,
                )}
                {card(
                  "Low stock alerts",
                  integer(low.length),
                  integer(breakdown[2].value) + " out of stock",
                  AlertTriangle,
                )}
              </div>
              <div className="chart-grid">
                <Panel
                  title="Revenue trend"
                  subtitle="Completed sales over the last 6 months"
                >
                  <div className="chart">
                    <ResponsiveContainer width="100%" height={245}>
                      <AreaChart
                        data={trend}
                        margin={{ top: 15, right: 16, bottom: 0, left: 4 }}
                      >
                        <defs>
                          <linearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
                            <stop
                              offset="0%"
                              stopColor="var(--chart-1)"
                              stopOpacity={0.27}
                            />
                            <stop
                              offset="100%"
                              stopColor="var(--chart-1)"
                              stopOpacity={0}
                            />
                          </linearGradient>
                        </defs>
                        <CartesianGrid
                          strokeDasharray="4 4"
                          vertical={false}
                          stroke="var(--line)"
                        />
                        <XAxis
                          dataKey="month"
                          tickLine={false}
                          axisLine={false}
                          tick={{ fontSize: 12 }}
                        />
                        <YAxis
                          tickFormatter={(v) =>
                            "₱" + (v >= 1000 ? (v / 1000).toFixed(0) + "k" : v)
                          }
                          axisLine={false}
                          tickLine={false}
                          tick={{ fontSize: 11 }}
                        />
                        <Tooltip formatter={(v: any) => money(Number(v))} />
                        <Area
                          type="monotone"
                          dataKey="Revenue"
                          stroke="var(--chart-1)"
                          strokeWidth={3}
                          fill="url(#fill)"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </Panel>
                <Panel
                  title="Stock health"
                  subtitle="Across active product variants"
                >
                  <div className="donut">
                    <ResponsiveContainer width="100%" height={176}>
                      <PieChart>
                        <Pie
                          data={breakdown}
                          dataKey="value"
                          nameKey="name"
                          innerRadius={55}
                          outerRadius={76}
                          paddingAngle={active.length ? 4 : 0}
                          stroke="none"
                        >
                          {breakdown.map((x) => (
                            <Cell key={x.name} fill={x.color} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="donut-total">
                      <strong>{active.length}</strong>
                      <small>Active SKUs</small>
                    </div>
                  </div>
                  <div className="legend">
                    {breakdown.map((b) => (
                      <div key={b.name}>
                        <i style={{ background: b.color }} />
                        <span>{b.name}</span>
                        <strong>{b.value}</strong>
                      </div>
                    ))}
                  </div>
                </Panel>
              </div>
              <div className="lower-grid">
                <Panel
                  title="Recent sales"
                  subtitle="Latest recorded transactions"
                  action={
                    <button className="text-link" onClick={() => go("Sales")}>
                      View all <ArrowRight size={15} />
                    </button>
                  }
                >
                  <Table
                    heads={["Reference", "Date", "Amount", "Status"]}
                    rows={sales.slice(0, 5).map((s) => [
                      <button
                        className="text-link"
                        onClick={() => open("saleDetail", s)}
                      >
                        {shortRef(s.order_reference)}
                      </button>,
                      day(s.sale_date),
                      money(saleTotal(db, s.id)),
                      <Badge value={s.status} />,
                    ])}
                  />
                </Panel>
                <Panel
                  title="Restock priorities"
                  subtitle="SKUs at or below reorder level"
                  action={
                    <button
                      className="text-link"
                      onClick={() => go("Inventory")}
                    >
                      Inventory <ArrowRight size={15} />
                    </button>
                  }
                >
                  {low.length ? (
                    <div className="restock">
                      {low.slice(0, 5).map((v) => (
                        <div className="restock-row" key={v.id}>
                          <div className="product-icon">
                            <Shirt size={19} />
                          </div>
                          <div>
                            <strong>{v.product?.name}</strong>
                            <small>
                              {v.sku} · {v.color} / {v.size}
                            </small>
                          </div>
                          <Badge value={stockState(v)} />
                          <strong>{v.stock}</strong>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <Empty text="All active SKUs have sufficient stock." />
                  )}
                </Panel>
              </div>
            </>
          )}
          {page === "Products" && (
            <>
              <Panel
                title="Product variants"
                subtitle={variants.length + " clothing SKUs"}
              >
                {toolbar(
                  "Search products, colors or SKU…",
                  db.categories.map((c) => c.name),
                )}
                <Table
                  heads={[
                    "Product / SKU",
                    "Category",
                    "Size / Color",
                    "Retail price",
                    "Unit cost",
                    "Status",
                    "Action",
                  ]}
                  rows={filteredVariants.map((v) => [
                    <div className="product-cell">
                      <div className="product-icon">
                        <Shirt size={19} />
                      </div>
                      <div>
                        <strong>{v.product?.name}</strong>
                        <small>{v.sku}</small>
                      </div>
                    </div>,
                    v.category,
                    v.size + " / " + v.color,
                    money(v.selling_price),
                    money(v.unit_cost),
                    <Badge value={v.is_active ? "Active" : "Inactive"} />,
                    can(role, "catalog") ? (
                      <button
                        className="text-link"
                        onClick={() => open("variant", v)}
                      >
                        Edit
                      </button>
                    ) : (
                      "—"
                    ),
                  ])}
                />
              </Panel>
              <Panel title="Categories">
                <Table
                  heads={["Name", "Description", "Styles", "Action"]}
                  rows={db.categories.map((c) => [
                    c.name,
                    c.description || "—",
                    db.products.filter((p) => p.category_id === c.id).length,
                    can(role, "catalog") ? (
                      <button
                        className="text-link"
                        onClick={() => open("category", c)}
                      >
                        Edit
                      </button>
                    ) : (
                      "—"
                    ),
                  ])}
                />
              </Panel>
            </>
          )}
          {page === "Inventory" && (
            <>
              <div className="metrics three">
                {card(
                  "Total on hand",
                  integer(variants.reduce((a, v) => a + v.stock, 0)),
                  "Units across all variants",
                  Boxes,
                )}
                {card(
                  "Inventory value",
                  money(stockValue),
                  "Quantity × unit cost",
                  Wallet,
                )}
                {card(
                  "Needs restocking",
                  integer(low.length),
                  "Active SKUs at reorder threshold",
                  AlertTriangle,
                )}
              </div>
              <Panel title="Stock overview">
                {toolbar("Search inventory…", [
                  "In stock",
                  "Low stock",
                  "Out of stock",
                ])}
                <Table
                  heads={[
                    "SKU / product",
                    "On hand",
                    "Reorder point",
                    "Safety stock",
                    "Inventory value",
                    "Status",
                    "Action",
                  ]}
                  rows={filteredVariants.map((v) => [
                    <div>
                      <strong>{v.product?.name}</strong>
                      <small>
                        {v.sku} · {v.color} / {v.size}
                      </small>
                    </div>,
                    integer(v.stock),
                    v.reorder_point,
                    v.safety_stock,
                    money(v.stock * v.unit_cost),
                    <Badge value={stockState(v)} />,
                    can(role, "inventory") ? (
                      <button
                        className="text-link"
                        onClick={() => open("adjust", v)}
                      >
                        Adjust
                      </button>
                    ) : (
                      "—"
                    ),
                  ])}
                />
              </Panel>
              <Panel
                title="Stock movement history"
                subtitle="Audit trail of every quantity change"
              >
                <Table
                  heads={[
                    "Date",
                    "Product",
                    "Type",
                    "Change",
                    "Reference",
                    "Reason",
                  ]}
                  rows={db.inventory_transactions
                    .slice()
                    .sort((a, b) => b.created_at.localeCompare(a.created_at))
                    .map((t) => [
                      day(t.created_at),
                      pName(t.variant_id),
                      t.transaction_type,
                      <strong
                        className={
                          t.quantity_change > 0 ? "positive" : "negative"
                        }
                      >
                        {t.quantity_change > 0 ? "+" : ""}
                        {t.quantity_change}
                      </strong>,
                      t.reference_id ? "#" + t.reference_id : "—",
                      t.notes || "—",
                    ])}
                />
              </Panel>
            </>
          )}
          {page === "Sales" && (
            <>
              <Panel
                title="Sales history"
                subtitle={sales.length + " recorded transactions"}
              >
                {toolbar("Search sales reference or channel…", [
                  "Completed",
                  "Cancelled",
                ])}
                <Table
                  heads={[
                    "Reference",
                    "Date",
                    "Channel",
                    "Units",
                    "Amount",
                    "Status",
                    "Action",
                  ]}
                  rows={saleRows(
                    sales.filter(
                      (s) =>
                        matches(s.order_reference, s.channel) &&
                        (filter === "All" || s.status === filter),
                    ),
                  )}
                />
              </Panel>
            </>
          )}
          {page === "Suppliers" && (
            <>
              <Panel title="Supplier directory">
                {toolbar("Search name, contact or email…")}
                <Table
                  heads={[
                    "Supplier",
                    "Contact person",
                    "Email / Phone",
                    "Lead time",
                    "Action",
                  ]}
                  rows={db.suppliers
                    .filter((s) =>
                      matches(s.name, s.contact_person, s.email, s.phone),
                    )
                    .map((s) => [
                      <div>
                        <strong>{s.name}</strong>
                        <small>{s.address || "—"}</small>
                      </div>,
                      s.contact_person || "—",
                      <div>
                        {s.email || "—"}
                        <small>{s.phone || "—"}</small>
                      </div>,
                      s.lead_time_days + " days",
                      can(role, "procurement") ? (
                        <button
                          className="text-link"
                          onClick={() => open("supplier", s)}
                        >
                          Edit
                        </button>
                      ) : (
                        "—"
                      ),
                    ])}
                />
              </Panel>
              <Panel
                title="Supplier SKU quotations"
                subtitle="Used to estimate purchase order cost."
                action={
                  can(role, "procurement") && (
                    <Button variant="secondary" onClick={() => open("quote")}>
                      <Plus size={16} /> Add quote
                    </Button>
                  )
                }
              >
                <Table
                  heads={[
                    "Supplier",
                    "SKU",
                    "Product",
                    "Quoted unit cost",
                    "Action",
                  ]}
                  rows={db.supplier_products.map((q) => [
                    supplierName(q.supplier_id),
                    sku(db, q.variant_id),
                    pName(q.variant_id),
                    money(q.unit_cost),
                    can(role, "procurement") ? (
                      <button
                        className="text-link"
                        onClick={() => open("quote", q)}
                      >
                        Edit
                      </button>
                    ) : (
                      "—"
                    ),
                  ])}
                />
              </Panel>
            </>
          )}
          {page === "Purchase orders" && (
            <>
              <div className="metrics three">
                {card(
                  "Pending approval",
                  integer(
                    pos.filter((p) => p.status === "Pending Approval").length,
                  ),
                  "Awaiting manager decision",
                  ClipboardList,
                )}
                {card(
                  "Open deliveries",
                  integer(
                    pos.filter((p) =>
                      ["Ordered", "Partially Received"].includes(p.status),
                    ).length,
                  ),
                  "Ordered or partially received",
                  Truck,
                )}
                {card(
                  "Received orders",
                  integer(pos.filter((p) => p.status === "Received").length),
                  "Complete deliveries",
                  PackageCheck,
                )}
              </div>
              <Panel title="Purchase order register">
                {toolbar("Search PO number or supplier…", statuses)}
                <Table
                  heads={[
                    "PO number",
                    "Supplier",
                    "Expected date",
                    "Order value",
                    "Status",
                    "Action",
                  ]}
                  rows={pos
                    .filter(
                      (p) =>
                        matches(p.po_number, supplierName(p.supplier_id)) &&
                        (filter === "All" || p.status === filter),
                    )
                    .map((p) => [
                      <button
                        className="text-link"
                        onClick={() => open("poDetail", p)}
                      >
                        {shortRef(p.po_number)}
                      </button>,
                      supplierName(p.supplier_id),
                      day(p.expected_date),
                      money(poTotal(db, p.id)),
                      <Badge value={p.status} />,
                      <button
                        className="text-link"
                        onClick={() => open("poDetail", p)}
                      >
                        View <ArrowRight size={13} />
                      </button>,
                    ])}
                />
              </Panel>
              <Panel title="Receipt history">
                <Table
                  heads={[
                    "Date",
                    "PO",
                    "Product",
                    "Quantity received",
                    "Notes",
                  ]}
                  rows={db.purchase_order_receipts
                    .slice()
                    .sort((a, b) => b.received_at.localeCompare(a.received_at))
                    .map((r) => {
                      const item = db.purchase_order_items.find(
                        (i) => i.id === r.purchase_order_item_id,
                      );
                      return [
                        day(r.received_at),
                        shortRef(
                          pos.find((p) => p.id === item?.purchase_order_id)
                            ?.po_number || "—",
                        ),
                        pName(item?.variant_id),
                        r.received_quantity,
                        r.notes || "—",
                      ];
                    })}
                />
              </Panel>
            </>
          )}
          {page === "Reports" && (
            <>
              <div className="report-filter">
                {dateFilter(reportFrom, reportTo, setReportFrom, setReportTo)}
                <Button
                  variant="secondary"
                  onClick={() =>
                    downloadCsv("sales-report.csv", [
                      [
                        "Reference",
                        "Date",
                        "Channel",
                        "Status",
                        "Units",
                        "Amount (PHP)",
                      ],
                      ...periodSales.map((s) => [
                        s.order_reference,
                        day(s.sale_date),
                        s.channel,
                        s.status,
                        db.sale_items
                          .filter((x) => x.sale_id === s.id)
                          .reduce((a, x) => a + x.quantity, 0),
                        saleTotal(db, s.id),
                      ]),
                    ])
                  }
                >
                  <Download size={16} /> Export sales CSV
                </Button>
                <Button
                  variant="secondary"
                  onClick={() =>
                    downloadCsv("inventory-report.csv", [
                      [
                        "SKU",
                        "Product",
                        "Quantity",
                        "Unit cost (PHP)",
                        "Value (PHP)",
                      ],
                      ...variants.map((v) => [
                        v.sku,
                        v.product?.name,
                        v.stock,
                        v.unit_cost,
                        v.stock * v.unit_cost,
                      ]),
                    ])
                  }
                >
                  <Download size={16} /> Export inventory CSV
                </Button>
              </div>
              <div className="metrics three">
                {card(
                  "Completed revenue",
                  money(sumRevenue(periodSales)),
                  "Selected date range",
                  Wallet,
                )}
                {card(
                  "Units sold",
                  integer(totalUnits(periodSales)),
                  "Completed sales only",
                  ShoppingBag,
                )}
                {card(
                  "Cancelled orders",
                  integer(
                    periodSales.filter((s) => s.status === "Cancelled").length,
                  ),
                  "Selected date range",
                  History,
                )}
              </div>
              <Panel
                title="Top-selling product variants"
                subtitle="Units sold in the selected period"
              >
                <div className="chart">
                  <ResponsiveContainer width="100%" height={280}>
                    <BarChart
                      layout="vertical"
                      data={variants
                        .map((v) => ({
                          name: v.sku,
                          units: db.sale_items
                            .filter(
                              (i) =>
                                i.variant_id === v.id &&
                                periodSales.some(
                                  (s) =>
                                    s.id === i.sale_id &&
                                    s.status === "Completed",
                                ),
                            )
                            .reduce((a, i) => a + i.quantity, 0),
                        }))
                        .sort((a, b) => b.units - a.units)
                        .slice(0, 8)}
                    >
                      <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" horizontal={false} />
                      <XAxis type="number" allowDecimals={false} />
                      <YAxis type="category" dataKey="name" width={90} />
                      <Tooltip />
                      <Bar
                        dataKey="units"
                        fill="var(--chart-1)"
                        radius={[0, 5, 5, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Panel>
              <Panel title="Sales report">
                <Table
                  heads={[
                    "Reference",
                    "Date",
                    "Channel",
                    "Units",
                    "Amount",
                    "Status",
                    "Action",
                  ]}
                  rows={saleRows(periodSales)}
                />
              </Panel>
              <Panel
                title="Inventory valuation"
                subtitle="Current stock snapshot (not restricted by report dates)"
              >
                <Table
                  heads={[
                    "SKU",
                    "Product",
                    "On hand",
                    "Unit cost",
                    "Total value",
                  ]}
                  rows={variants.map((v) => [
                    v.sku,
                    v.product?.name,
                    v.stock,
                    money(v.unit_cost),
                    money(v.stock * v.unit_cost),
                  ])}
                />
              </Panel>
            </>
          )}
          {page === "Staff" && role === "Administrator" && (
            <Panel
              title="Staff accounts"
              subtitle="Create the email in Supabase Authentication first, then link it here."
            >
              <Table
                heads={["Full name", "Email", "Role", "Status", "Action"]}
                rows={db.profiles.map((u) => [
                  u.full_name,
                  u.email,
                  u.role,
                  <Badge value={u.is_active ? "Active" : "Inactive"} />,
                  <button
                    className="text-link"
                    onClick={() => open("staff", u)}
                  >
                    Edit
                  </button>,
                ])}
              />
            </Panel>
          )}
        </div>
      </main>
      {toast && (
        <div className="toast">
          <CheckCircle2 size={20} />
          {toast}
          <button
            className="icon-btn"
            onClick={() => setToast("")}
            aria-label="Dismiss"
          >
            <X size={16} />
          </button>
        </div>
      )}
      {modal && (
        <div
          className="overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget && !busy) setModal(null);
          }}
        >
          <section
            key={modal.kind + "-" + (modal.row?.id ?? "new")}
            className="modal"
            role="dialog"
            aria-modal="true"
          >
            <header>
              <h2>
                {
                  {
                    category: "Save category",
                    variant: modal.row
                      ? "Edit product variant"
                      : "New product variant",
                    supplier: "Save supplier",
                    quote: "Supplier quotation",
                    adjust: "Adjust stock",
                    sale: "Record sale",
                    po: "Create purchase order",
                    staff: "Staff access",
                    saleDetail: "Sale details",
                    poDetail: "Purchase order details",
                    cancel: "Cancel sale",
                    transition: "Purchase order action",
                    receipt: "Receive items",
                  }[modal.kind]
                }
              </h2>
              <button
                className="icon-btn"
                onClick={() => {
                  if (!busy) setModal(null);
                }}
                aria-label="Close"
              >
                <X />
              </button>
            </header>
            {renderModal()}
          </section>
        </div>
      )}
    </div>
  );
  function renderModal() {
    if (!modal) return null;
    const { kind: k, row: r } = modal;
    const field = (
      name: string,
      labelText: string,
      value: any = "",
      type = "text",
      required = true,
      min?: number,
      step?: string,
    ) => (
      <Field label={labelText}>
        <input
          name={name}
          type={type}
          defaultValue={value ?? ""}
          required={required}
          min={min}
          step={step}
        />
      </Field>
    );
    const form = (
      children: ReactNode,
      submit: (f: FormData) => void,
      button = "Save changes",
    ) => (
      <form
        className="modal-body"
        onSubmit={(e: FormEvent<HTMLFormElement>) => {
          e.preventDefault();
          submit(new FormData(e.currentTarget));
        }}
      >
        <div className="form-grid">{children}</div>
        {error && <div className="error">{error}</div>}
        <footer>
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() => setModal(null)}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? "Saving…" : button}
          </Button>
        </footer>
      </form>
    );
    const supplierSelect = (value: any) => (
      <Field label="Supplier" wide>
        <select
          name="supplier"
          required
          defaultValue={value ?? ""}
          onChange={(e) => setSupplierSelected(Number(e.target.value))}
        >
          <option value="">Select supplier</option>
          {db.suppliers.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </Field>
    );
    const variantSelect = (v: any) => (
      <Field label="Product variant" wide>
        <select name="variant" required defaultValue={v ?? ""}>
          <option value="">Select SKU</option>
          {variants.map((x) => (
            <option key={x.id} value={x.id}>
              {x.sku} · {x.product?.name} · {x.color}/{x.size}
            </option>
          ))}
        </select>
      </Field>
    );
    if (k === "category")
      return form(
        <>
          {field("name", "Category name", r?.name)}
          <Field label="Description" wide>
            <textarea name="description" defaultValue={r?.description} />
          </Field>
        </>,
        (f) =>
          action(
            "save_category",
            {
              p_id: r?.id ?? null,
              p_name: str(f.get("name")),
              p_description: str(f.get("description")),
            },
            "Category saved",
          ),
      );
    if (k === "variant")
      return form(
        <>
          <Field label="Category">
            <select
              name="category"
              required
              defaultValue={r?.product?.category_id ?? ""}
            >
              <option value="">Select category</option>
              {db.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          {field("name", "Product / style name", r?.product?.name)}
          {field("sku", "SKU (unique)", r?.sku)}
          {field("size", "Size", r?.size)}
          {field("color", "Color", r?.color)}
          {field(
            "price",
            "Retail price (₱)",
            r?.selling_price ?? 0,
            "number",
            true,
            0,
            "0.01",
          )}
          {field(
            "cost",
            "Unit cost (₱)",
            r?.unit_cost ?? 0,
            "number",
            true,
            0,
            "0.01",
          )}
          {field(
            "reorder",
            "Reorder point",
            r?.reorder_point ?? 5,
            "number",
            true,
            0,
            "1",
          )}
          {field(
            "safety",
            "Safety stock",
            r?.safety_stock ?? 0,
            "number",
            true,
            0,
            "1",
          )}
          <Field label="Status">
            <select
              name="active"
              defaultValue={r?.is_active === false ? "false" : "true"}
            >
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </select>
          </Field>
          <Field label="Product description" wide>
            <textarea
              name="description"
              defaultValue={r?.product?.description}
            />
          </Field>
        </>,
        (f) =>
          action(
            "save_variant",
            {
              p_id: r?.id ?? null,
              p_category: num(f.get("category")),
              p_name: str(f.get("name")),
              p_description: str(f.get("description")),
              p_sku: str(f.get("sku")),
              p_size: str(f.get("size")),
              p_color: str(f.get("color")),
              p_price: num(f.get("price")),
              p_cost: num(f.get("cost")),
              p_reorder: num(f.get("reorder")),
              p_safety: num(f.get("safety")),
              p_active: f.get("active") === "true",
            },
            "Product variant saved",
          ),
      );
    if (k === "supplier")
      return form(
        <>
          {field("name", "Supplier name", r?.name)}
          {field("contact", "Contact person", r?.contact_person, "text", false)}
          {field("email", "Email address", r?.email, "email", false)}
          {field("phone", "Phone number", r?.phone, "text", false)}
          {field(
            "lead",
            "Lead time (days)",
            r?.lead_time_days ?? 0,
            "number",
            true,
            0,
            "1",
          )}
          <Field label="Address" wide>
            <textarea name="address" defaultValue={r?.address} />
          </Field>
        </>,
        (f) =>
          action(
            "save_supplier",
            {
              p_id: r?.id ?? null,
              p_name: str(f.get("name")),
              p_contact: str(f.get("contact")),
              p_email: str(f.get("email")),
              p_phone: str(f.get("phone")),
              p_lead: num(f.get("lead")),
              p_address: str(f.get("address")),
            },
            "Supplier saved",
          ),
      );
    if (k === "quote")
      return form(
        <>
          {supplierSelect(r?.supplier_id)}
          {variantSelect(r?.variant_id)}
          {field(
            "cost",
            "Quoted unit cost (₱)",
            r?.unit_cost ?? 0,
            "number",
            true,
            0,
            "0.01",
          )}
        </>,
        (f) =>
          action(
            "save_supplier_product",
            {
              p_supplier: num(f.get("supplier")),
              p_variant: num(f.get("variant")),
              p_cost: num(f.get("cost")),
            },
            "Quotation saved",
          ),
      );
    if (k === "adjust")
      return form(
        <>
          {variantSelect(r?.id)}
          {field(
            "delta",
            "Quantity change (+ or −)",
            1,
            "number",
            true,
            undefined,
            "1",
          )}
          <Field label="Reason" wide>
            <textarea
              name="notes"
              required
              placeholder="Reason for stock adjustment"
            />
          </Field>
        </>,
        (f) =>
          action(
            "adjust_stock",
            {
              p_variant: num(f.get("variant")),
              p_delta: num(f.get("delta")),
              p_notes: str(f.get("notes")),
            },
            "Stock updated",
          ),
        "Apply adjustment",
      );
    if (k === "sale")
      return form(
        <>
          {field("reference", "Order reference (optional)", "", "text", false)}
          <Field label="Channel">
            <select name="channel">
              <option>Online</option>
              <option>In-store</option>
              <option>Other</option>
            </select>
          </Field>
          {lineEditor()}
        </>,
        (f) =>
          action(
            "record_sale",
            {
              p_reference: str(f.get("reference")),
              p_channel: str(f.get("channel")),
              p_items: lines,
            },
            "Sale recorded and stock deducted",
          ),
        "Complete sale",
      );
    if (k === "po")
      return form(
        <>
          {supplierSelect(null)}
          {field("expected", "Expected delivery", "", "date", false)}
          <Field label="Initial status">
            <select name="status">
              <option value="true">Pending Approval</option>
              <option value="false">Draft</option>
            </select>
          </Field>
          {lineEditor(true)}
        </>,
        (f) =>
          action(
            "create_po",
            {
              p_supplier: num(f.get("supplier")),
              p_expected: str(f.get("expected")) || null,
              p_submit: f.get("status") === "true",
              p_items: lines,
            },
            "Purchase order created",
          ),
        "Create order",
      );
    if (k === "staff")
      return form(
        <>
          {field("email", "Existing Auth email", r?.email, "email")}
          {field("name", "Full name", r?.full_name)}
          <Field label="Role">
            <select name="role" defaultValue={r?.role || "Sales Staff"}>
              {roles.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </Field>
          <Field label="Access">
            <select
              name="active"
              defaultValue={r?.is_active === false ? "false" : "true"}
            >
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </select>
          </Field>
        </>,
        (f) =>
          action(
            "save_staff",
            {
              p_email: str(f.get("email")),
              p_name: str(f.get("name")),
              p_role: str(f.get("role")),
              p_active: f.get("active") === "true",
            },
            "Staff access saved",
          ),
      );
    if (k === "cancel")
      return form(
        <>
          <div className="wide">
            Cancelling this sale restores all its items to inventory.
          </div>
          <Field label="Cancellation reason" wide>
            <textarea name="notes" required />
          </Field>
        </>,
        (f) =>
          action(
            "cancel_sale",
            { p_sale: r?.id, p_notes: str(f.get("notes")) },
            "Sale cancelled and stock restored",
          ),
        "Cancel sale",
      );
    if (k === "transition")
      return form(
        <>
          <div className="wide">
            Confirm {r?.action} for {shortRef(r?.po_number)}.
          </div>
          <Field label="Notes" wide>
            <textarea name="notes" />
          </Field>
        </>,
        (f) =>
          action(
            "transition_po",
            { p_po: r?.id, p_action: r?.action, p_notes: str(f.get("notes")) },
            "Purchase order updated",
          ),
        "Confirm",
      );
    if (k === "receipt")
      return form(
        <>
          <div className="wide">
            {pName(r?.variant_id)} · remaining:{" "}
            {r!.quantity_ordered - r!.quantity_received}
          </div>
          <Field label="Quantity received">
            <input
              type="number"
              name="quantity"
              min="1"
              max={r!.quantity_ordered - r!.quantity_received}
              step="1"
              required
            />
          </Field>
          <Field label="Receipt notes" wide>
            <textarea name="notes" />
          </Field>
        </>,
        (f) =>
          action(
            "receive_po",
            {
              p_item: r?.id,
              p_quantity: num(f.get("quantity")),
              p_notes: str(f.get("notes")),
            },
            "Receipt saved and stock increased",
          ),
        "Receive stock",
      );
    if (k === "saleDetail")
      return (
        <div className="modal-body">
          <div className="detail-head">
            <div>
              <strong>{r?.order_reference}</strong>
              <small>
                {day(r?.sale_date)} · {r?.channel}
              </small>
            </div>
            <Badge value={r?.status} />
          </div>
          <Table
            heads={["Product", "Qty", "Unit price", "Total"]}
            rows={db.sale_items
              .filter((x) => x.sale_id === r?.id)
              .map((x) => [
                pName(x.variant_id),
                x.quantity,
                money(x.unit_price),
                money(x.quantity * x.unit_price),
              ])}
          />
          <div className="form-total">
            <span>Total</span>
            <strong>{money(saleTotal(db, r!.id))}</strong>
          </div>
          {r?.status === "Completed" && can(role, "sales") && (
            <Button variant="danger" onClick={() => open("cancel", r)}>
              Cancel sale
            </Button>
          )}
        </div>
      );
    if (k === "poDetail") {
      const items = db.purchase_order_items.filter(
        (x) => x.purchase_order_id === r?.id,
      );
      const buttons: string[] =
        r?.status === "Draft" && can(role, "procurement")
          ? ["submit"]
          : r?.status === "Pending Approval" &&
              ["Administrator", "Manager"].includes(role)
            ? ["approve", "reject"]
            : r?.status === "Approved" && can(role, "procurement")
              ? ["order"]
              : [];
      return (
        <div className="modal-body">
          <div className="detail-head">
            <div>
              <strong>{r?.po_number}</strong>
              <small>
                {supplierName(r?.supplier_id)} · Expected{" "}
                {day(r?.expected_date)}
              </small>
            </div>
            <Badge value={r?.status} />
          </div>
          <Table
            heads={["Product", "Ordered", "Received", "Cost", "Action"]}
            rows={items.map((x) => [
              pName(x.variant_id),
              x.quantity_ordered,
              x.quantity_received,
              money(x.unit_cost),
              ["Ordered", "Partially Received"].includes(r?.status) &&
              can(role, "receive") &&
              x.quantity_received < x.quantity_ordered ? (
                <button
                  className="text-link"
                  onClick={() => open("receipt", x)}
                >
                  Receive
                </button>
              ) : (
                "—"
              ),
            ])}
          />
          <div className="form-total">
            <span>Order value</span>
            <strong>{money(poTotal(db, r!.id))}</strong>
          </div>
          {r?.approval_notes && <p>Notes: {r.approval_notes}</p>}
          <footer>
            {buttons.map((b) => (
              <Button
                key={b}
                variant={b === "reject" ? "danger" : "primary"}
                onClick={() => open("transition", { ...r, action: b })}
              >
                {b[0].toUpperCase() + b.slice(1)}
              </Button>
            ))}
          </footer>
        </div>
      );
    }
    return null;
  }
}
createRoot(document.getElementById("root")!).render(<App />);
