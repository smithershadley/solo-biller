import { useState, useEffect, useMemo, useCallback } from "react";
import { LineChart, Line, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianTooltip, Tooltip, ResponsiveContainer, Legend, Area, AreaChart } from "recharts";

// ─── CONSTANTS & SEED DATA ───────────────────────────────────────────────
const PAYERS = ["Medicare", "Blue Cross", "Aetna", "Cigna", "UnitedHealth", "Humana", "Self-Pay"];
const CLAIM_STATUSES = ["Draft", "Submitted", "Accepted", "Denied", "Paid", "Appeal", "Write-Off"];
const STATUS_COLORS = { Draft: "#94a3b8", Submitted: "#3b82f6", Accepted: "#22d3ee", Denied: "#ef4444", Paid: "#22c55e", Appeal: "#f59e0b", "Write-Off": "#6b7280" };
const DENIAL_REASONS = [
  "Missing/invalid diagnosis code", "Prior authorization required", "Timely filing limit exceeded",
  "Duplicate claim", "Patient not eligible on DOS", "Incorrect modifier", "Bundled service",
  "Medical necessity not established", "Coordination of benefits needed", "Invalid place of service"
];

const CPT_CODES = [
  { code: "99213", desc: "Office visit, established patient, low complexity", fee: 110 },
  { code: "99214", desc: "Office visit, established patient, moderate complexity", fee: 165 },
  { code: "99215", desc: "Office visit, established patient, high complexity", fee: 225 },
  { code: "99203", desc: "Office visit, new patient, low complexity", fee: 145 },
  { code: "99204", desc: "Office visit, new patient, moderate complexity", fee: 215 },
  { code: "99205", desc: "Office visit, new patient, high complexity", fee: 295 },
  { code: "99381", desc: "Preventive visit, new patient, infant", fee: 175 },
  { code: "99391", desc: "Preventive visit, established patient, infant", fee: 155 },
  { code: "99392", desc: "Preventive visit, established patient, age 1-4", fee: 160 },
  { code: "99395", desc: "Preventive visit, established patient, 18-39", fee: 185 },
  { code: "99396", desc: "Preventive visit, established patient, 40-64", fee: 195 },
  { code: "36415", desc: "Venipuncture", fee: 12 },
  { code: "81002", desc: "Urinalysis, non-automated", fee: 8 },
  { code: "87880", desc: "Strep test, rapid", fee: 25 },
  { code: "90471", desc: "Immunization administration", fee: 25 },
  { code: "96372", desc: "Therapeutic injection, SC/IM", fee: 30 },
  { code: "17000", desc: "Destruction, first lesion", fee: 95 },
  { code: "11102", desc: "Tangential biopsy, skin, single lesion", fee: 120 },
  { code: "20610", desc: "Joint injection, major joint", fee: 110 },
  { code: "93000", desc: "Electrocardiogram, complete", fee: 45 },
];

const ICD10_CODES = [
  { code: "J06.9", desc: "Acute upper respiratory infection" }, { code: "J20.9", desc: "Acute bronchitis" },
  { code: "E11.9", desc: "Type 2 diabetes mellitus without complications" }, { code: "I10", desc: "Essential hypertension" },
  { code: "E78.5", desc: "Hyperlipidemia" }, { code: "M54.5", desc: "Low back pain" },
  { code: "J45.20", desc: "Mild intermittent asthma, uncomplicated" }, { code: "F41.1", desc: "Generalized anxiety disorder" },
  { code: "F32.1", desc: "Major depressive disorder, moderate" }, { code: "R10.9", desc: "Unspecified abdominal pain" },
  { code: "K21.0", desc: "GERD with esophagitis" }, { code: "N39.0", desc: "Urinary tract infection" },
  { code: "L70.0", desc: "Acne vulgaris" }, { code: "M79.3", desc: "Panniculitis" },
  { code: "R05.9", desc: "Cough, unspecified" }, { code: "Z00.00", desc: "Encounter for general exam" },
  { code: "E03.9", desc: "Hypothyroidism, unspecified" }, { code: "G43.909", desc: "Migraine, unspecified" },
  { code: "J30.1", desc: "Allergic rhinitis due to pollen" }, { code: "M25.511", desc: "Pain in right shoulder" },
];

const TIMELY_FILING = { Medicare: 365, "Blue Cross": 180, Aetna: 90, Cigna: 90, UnitedHealth: 90, Humana: 365, "Self-Pay": 9999 };

function generateId() { return Math.random().toString(36).substring(2, 10); }
function daysBetween(d1, d2) { return Math.floor((d2 - d1) / 86400000); }
function formatCurrency(n) { return "$" + Number(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function formatDate(d) { if (!d) return "—"; const dt = new Date(d); return dt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }); }
function randomDate(start, end) { return new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime())); }

function generateSeedData() {
  const patients = [
    { id: generateId(), firstName: "Maria", lastName: "Garcia", dob: "1965-03-15", phone: "(555) 234-5678", email: "m.garcia@email.com", insurance: "Medicare", memberId: "1EG4-TE5-MK72", groupNum: "GRP-001", address: "123 Oak St, Springfield, IL 62701" },
    { id: generateId(), firstName: "James", lastName: "Wilson", dob: "1978-11-02", phone: "(555) 345-6789", email: "jwilson@email.com", insurance: "Blue Cross", memberId: "XKP942816503", groupNum: "BC-2847", address: "456 Maple Ave, Springfield, IL 62702" },
    { id: generateId(), firstName: "Sarah", lastName: "Chen", dob: "1990-07-22", phone: "(555) 456-7890", email: "schen@email.com", insurance: "Aetna", memberId: "W927461830", groupNum: "AET-551", address: "789 Pine Rd, Springfield, IL 62703" },
    { id: generateId(), firstName: "Robert", lastName: "Johnson", dob: "1955-01-30", phone: "(555) 567-8901", email: "rjohnson@email.com", insurance: "Medicare", memberId: "1EG9-RJ3-AK18", groupNum: "GRP-001", address: "321 Elm Blvd, Springfield, IL 62704" },
    { id: generateId(), firstName: "Emily", lastName: "Davis", dob: "1982-09-11", phone: "(555) 678-9012", email: "edavis@email.com", insurance: "UnitedHealth", memberId: "UHC38472615", groupNum: "UH-7793", address: "654 Birch Ln, Springfield, IL 62705" },
    { id: generateId(), firstName: "Michael", lastName: "Brown", dob: "1971-04-25", phone: "(555) 789-0123", email: "mbrown@email.com", insurance: "Cigna", memberId: "CIG5729413", groupNum: "CI-3301", address: "987 Cedar Ct, Springfield, IL 62706" },
    { id: generateId(), firstName: "Linda", lastName: "Martinez", dob: "1960-12-08", phone: "(555) 890-1234", email: "lmartinez@email.com", insurance: "Humana", memberId: "HUM84261539", groupNum: "HU-4420", address: "147 Walnut Dr, Springfield, IL 62707" },
    { id: generateId(), firstName: "David", lastName: "Anderson", dob: "1988-06-17", phone: "(555) 901-2345", email: "danderson@email.com", insurance: "Self-Pay", memberId: "—", groupNum: "—", address: "258 Spruce Way, Springfield, IL 62708" },
  ];

  const now = new Date();
  const claims = [];
  const payments = [];

  patients.forEach((pt) => {
    const numClaims = 2 + Math.floor(Math.random() * 4);
    for (let i = 0; i < numClaims; i++) {
      const dos = randomDate(new Date(now.getFullYear(), now.getMonth() - 5, 1), now);
      const cptIdx = Math.floor(Math.random() * CPT_CODES.length);
      const icdIdx = Math.floor(Math.random() * ICD10_CODES.length);
      const cpt = CPT_CODES[cptIdx];
      const icd = ICD10_CODES[icdIdx];
      const statusRoll = Math.random();
      let status, denialReason = null, paidAmount = 0, submittedDate = null, paidDate = null;

      if (statusRoll < 0.08) { status = "Draft"; }
      else if (statusRoll < 0.18) { status = "Submitted"; submittedDate = new Date(dos.getTime() + 86400000 * (1 + Math.floor(Math.random() * 5))); }
      else if (statusRoll < 0.25) { status = "Accepted"; submittedDate = new Date(dos.getTime() + 86400000 * (1 + Math.floor(Math.random() * 5))); }
      else if (statusRoll < 0.40) { status = "Denied"; submittedDate = new Date(dos.getTime() + 86400000 * (1 + Math.floor(Math.random() * 5))); denialReason = DENIAL_REASONS[Math.floor(Math.random() * DENIAL_REASONS.length)]; }
      else if (statusRoll < 0.48) { status = "Appeal"; submittedDate = new Date(dos.getTime() + 86400000 * (1 + Math.floor(Math.random() * 5))); denialReason = DENIAL_REASONS[Math.floor(Math.random() * DENIAL_REASONS.length)]; }
      else { status = "Paid"; submittedDate = new Date(dos.getTime() + 86400000 * (1 + Math.floor(Math.random() * 5))); paidAmount = cpt.fee * (0.6 + Math.random() * 0.35); paidDate = new Date(submittedDate.getTime() + 86400000 * (14 + Math.floor(Math.random() * 30))); }

      const claimId = generateId();
      claims.push({
        id: claimId, patientId: pt.id, patientName: `${pt.lastName}, ${pt.firstName}`,
        dos: dos.toISOString().split("T")[0], payer: pt.insurance, memberId: pt.memberId,
        cptCode: cpt.code, cptDesc: cpt.desc, icdCode: icd.code, icdDesc: icd.desc,
        chargedAmount: cpt.fee, paidAmount: Math.round(paidAmount * 100) / 100,
        status, denialReason, submittedDate: submittedDate?.toISOString().split("T")[0],
        paidDate: paidDate?.toISOString().split("T")[0],
        notes: "", createdAt: dos.toISOString(),
      });

      if (status === "Paid") {
        payments.push({
          id: generateId(), claimId, patientName: `${pt.lastName}, ${pt.firstName}`,
          payer: pt.insurance, amount: Math.round(paidAmount * 100) / 100,
          date: paidDate.toISOString().split("T")[0], checkNum: "EFT" + Math.floor(Math.random() * 900000 + 100000),
          type: Math.random() > 0.3 ? "Insurance" : "Patient",
        });
      }
    }
  });

  return { patients, claims, payments };
}

// ─── REUSABLE UI COMPONENTS ──────────────────────────────────────────────
const Badge = ({ color, children }) => (
  <span style={{ display: "inline-block", padding: "2px 10px", borderRadius: 9999, fontSize: 11, fontWeight: 600, background: color + "22", color, border: `1px solid ${color}44`, whiteSpace: "nowrap" }}>{children}</span>
);

const Card = ({ children, style, onClick }) => (
  <div onClick={onClick} style={{ background: "#fff", borderRadius: 12, border: "1px solid #e2e8f0", padding: 20, boxShadow: "0 1px 3px rgba(0,0,0,0.04)", cursor: onClick ? "pointer" : "default", transition: "box-shadow 0.15s", ...style }}>{children}</div>
);

const MetricCard = ({ label, value, sub, icon, color = "#3b82f6", trend, alert }) => (
  <Card style={{ position: "relative", overflow: "hidden", borderLeft: `4px solid ${color}` }}>
    {alert && <div style={{ position: "absolute", top: 8, right: 8 }}><Badge color="#ef4444">{alert}</Badge></div>}
    <div style={{ fontSize: 12, color: "#64748b", fontWeight: 500, marginBottom: 4, display: "flex", alignItems: "center", gap: 6 }}>
      <span style={{ fontSize: 16 }}>{icon}</span>{label}
    </div>
    <div style={{ fontSize: 28, fontWeight: 700, color: "#0f172a", lineHeight: 1.1 }}>{value}</div>
    {sub && <div style={{ fontSize: 12, color: trend === "up" ? "#22c55e" : trend === "down" ? "#ef4444" : "#94a3b8", marginTop: 4, fontWeight: 500 }}>{sub}</div>}
  </Card>
);

const Button = ({ children, onClick, variant = "primary", size = "md", disabled, style: extraStyle }) => {
  const base = { border: "none", borderRadius: 8, cursor: disabled ? "not-allowed" : "pointer", fontWeight: 600, display: "inline-flex", alignItems: "center", gap: 6, transition: "all 0.15s", opacity: disabled ? 0.5 : 1 };
  const sizes = { sm: { padding: "5px 12px", fontSize: 12 }, md: { padding: "8px 18px", fontSize: 13 }, lg: { padding: "12px 24px", fontSize: 14 } };
  const variants = {
    primary: { background: "#3b82f6", color: "#fff" },
    success: { background: "#22c55e", color: "#fff" },
    danger: { background: "#ef4444", color: "#fff" },
    warning: { background: "#f59e0b", color: "#fff" },
    ghost: { background: "transparent", color: "#3b82f6", border: "1px solid #e2e8f0" },
    outline: { background: "transparent", color: "#0f172a", border: "1px solid #cbd5e1" },
  };
  return <button onClick={onClick} disabled={disabled} style={{ ...base, ...sizes[size], ...variants[variant], ...extraStyle }}>{children}</button>;
};

const Input = ({ label, ...props }) => (
  <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
    {label && <label style={{ fontSize: 12, fontWeight: 600, color: "#475569" }}>{label}</label>}
    <input {...props} style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid #cbd5e1", fontSize: 13, outline: "none", background: "#f8fafc", ...props.style }} />
  </div>
);

const Select = ({ label, options, ...props }) => (
  <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
    {label && <label style={{ fontSize: 12, fontWeight: 600, color: "#475569" }}>{label}</label>}
    <select {...props} style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid #cbd5e1", fontSize: 13, outline: "none", background: "#f8fafc", ...props.style }}>
      {options.map(o => <option key={typeof o === "string" ? o : o.value} value={typeof o === "string" ? o : o.value}>{typeof o === "string" ? o : o.label}</option>)}
    </select>
  </div>
);

const Table = ({ columns, data, onRowClick }) => (
  <div style={{ overflowX: "auto", borderRadius: 10, border: "1px solid #e2e8f0" }}>
    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
      <thead><tr style={{ background: "#f8fafc" }}>
        {columns.map(c => <th key={c.key} style={{ padding: "10px 14px", textAlign: "left", fontWeight: 600, color: "#475569", borderBottom: "2px solid #e2e8f0", whiteSpace: "nowrap", fontSize: 12 }}>{c.label}</th>)}
      </tr></thead>
      <tbody>
        {data.length === 0 && <tr><td colSpan={columns.length} style={{ padding: 40, textAlign: "center", color: "#94a3b8" }}>No records found</td></tr>}
        {data.map((row, i) => (
          <tr key={row.id || i} onClick={() => onRowClick?.(row)} style={{ cursor: onRowClick ? "pointer" : "default", borderBottom: "1px solid #f1f5f9", transition: "background 0.1s" }} onMouseEnter={e => e.currentTarget.style.background = "#f8fafc"} onMouseLeave={e => e.currentTarget.style.background = "transparent"}>
            {columns.map(c => <td key={c.key} style={{ padding: "10px 14px", whiteSpace: c.nowrap ? "nowrap" : "normal" }}>{c.render ? c.render(row[c.key], row) : row[c.key]}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

const Modal = ({ title, open, onClose, children, width = 560 }) => {
  if (!open) return null;
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center" }} onClick={onClose}>
      <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.35)", backdropFilter: "blur(2px)" }} />
      <div style={{ position: "relative", background: "#fff", borderRadius: 14, width: "90%", maxWidth: width, maxHeight: "85vh", overflow: "auto", boxShadow: "0 20px 60px rgba(0,0,0,0.2)" }} onClick={e => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "16px 20px", borderBottom: "1px solid #e2e8f0", position: "sticky", top: 0, background: "#fff", zIndex: 1, borderRadius: "14px 14px 0 0" }}>
          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: "#0f172a" }}>{title}</h3>
          <button onClick={onClose} style={{ background: "none", border: "none", fontSize: 20, cursor: "pointer", color: "#94a3b8", padding: "4px 8px" }}>×</button>
        </div>
        <div style={{ padding: 20 }}>{children}</div>
      </div>
    </div>
  );
};

const TabBar = ({ tabs, active, onChange }) => (
  <div style={{ display: "flex", gap: 2, background: "#f1f5f9", borderRadius: 10, padding: 3, marginBottom: 20 }}>
    {tabs.map(t => (
      <button key={t.id} onClick={() => onChange(t.id)} style={{
        flex: 1, padding: "8px 12px", borderRadius: 8, border: "none", fontSize: 13, fontWeight: 600, cursor: "pointer",
        background: active === t.id ? "#fff" : "transparent", color: active === t.id ? "#0f172a" : "#64748b",
        boxShadow: active === t.id ? "0 1px 3px rgba(0,0,0,0.08)" : "none", transition: "all 0.15s",
      }}>{t.icon} {t.label}</button>
    ))}
  </div>
);

const SearchBar = ({ value, onChange, placeholder }) => (
  <div style={{ position: "relative" }}>
    <span style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "#94a3b8" }}>🔍</span>
    <input value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder || "Search..."} style={{ width: "100%", padding: "10px 12px 10px 36px", borderRadius: 10, border: "1px solid #e2e8f0", fontSize: 13, outline: "none", background: "#f8fafc", boxSizing: "border-box" }} />
  </div>
);

// ─── MAIN APPLICATION ────────────────────────────────────────────────────
export default function SoloBillingApp() {
  const [seed] = useState(() => generateSeedData());
  const [patients, setPatients] = useState(seed.patients);
  const [claims, setClaims] = useState(seed.claims);
  const [paymentsList, setPayments] = useState(seed.payments);
  const [activeNav, setActiveNav] = useState("dashboard");
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(null);
  const [selectedItem, setSelectedItem] = useState(null);
  const [filterStatus, setFilterStatus] = useState("All");
  const [filterPayer, setFilterPayer] = useState("All");
  const [codeSearch, setCodeSearch] = useState("");
  const [codeTab, setCodeTab] = useState("cpt");
  const [claimForm, setClaimForm] = useState({});
  const [patientForm, setPatientForm] = useState({});
  const [alerts, setAlerts] = useState([]);

  const now = new Date();

  // ── COMPUTED ANALYTICS ──────────────────────────────────────────────
  const analytics = useMemo(() => {
    const totalCharged = claims.reduce((s, c) => s + c.chargedAmount, 0);
    const totalPaid = claims.filter(c => c.status === "Paid").reduce((s, c) => s + c.paidAmount, 0);
    const totalDenied = claims.filter(c => c.status === "Denied" || c.status === "Appeal");
    const deniedAmount = totalDenied.reduce((s, c) => s + c.chargedAmount, 0);
    const collectionRate = totalCharged > 0 ? (totalPaid / totalCharged * 100) : 0;
    const denialRate = claims.length > 0 ? (totalDenied.length / claims.length * 100) : 0;
    const avgDaysToPay = (() => {
      const paidClaims = claims.filter(c => c.status === "Paid" && c.submittedDate && c.paidDate);
      if (paidClaims.length === 0) return 0;
      const totalDays = paidClaims.reduce((s, c) => s + daysBetween(new Date(c.submittedDate), new Date(c.paidDate)), 0);
      return Math.round(totalDays / paidClaims.length);
    })();

    const drafts = claims.filter(c => c.status === "Draft");
    const submitted = claims.filter(c => c.status === "Submitted" || c.status === "Accepted");
    const unpaid = claims.filter(c => c.status !== "Paid" && c.status !== "Write-Off" && c.status !== "Draft");

    // Aging buckets
    const agingBuckets = { "0-30": 0, "31-60": 0, "61-90": 0, "91-120": 0, "120+": 0 };
    unpaid.forEach(c => {
      const age = daysBetween(new Date(c.dos), now);
      if (age <= 30) agingBuckets["0-30"] += c.chargedAmount;
      else if (age <= 60) agingBuckets["31-60"] += c.chargedAmount;
      else if (age <= 90) agingBuckets["61-90"] += c.chargedAmount;
      else if (age <= 120) agingBuckets["91-120"] += c.chargedAmount;
      else agingBuckets["120+"] += c.chargedAmount;
    });

    // Monthly revenue trend (last 6 months)
    const monthlyRevenue = [];
    for (let i = 5; i >= 0; i--) {
      const m = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const mEnd = new Date(now.getFullYear(), now.getMonth() - i + 1, 0);
      const monthClaims = claims.filter(c => { const d = new Date(c.dos); return d >= m && d <= mEnd; });
      const charged = monthClaims.reduce((s, c) => s + c.chargedAmount, 0);
      const collected = monthClaims.filter(c => c.status === "Paid").reduce((s, c) => s + c.paidAmount, 0);
      monthlyRevenue.push({ month: m.toLocaleString("en", { month: "short" }), charged, collected });
    }

    // Denial breakdown by reason
    const denialByReason = {};
    totalDenied.forEach(c => { if (c.denialReason) denialByReason[c.denialReason] = (denialByReason[c.denialReason] || 0) + 1; });
    const denialBreakdown = Object.entries(denialByReason).map(([reason, count]) => ({ reason: reason.length > 35 ? reason.substring(0, 35) + "..." : reason, fullReason: reason, count })).sort((a, b) => b.count - a.count);

    // Payer mix
    const payerMix = {};
    claims.forEach(c => { payerMix[c.payer] = (payerMix[c.payer] || 0) + c.chargedAmount; });
    const payerData = Object.entries(payerMix).map(([name, value]) => ({ name, value: Math.round(value) })).sort((a, b) => b.value - a.value);

    // Claims approaching timely filing
    const atRisk = claims.filter(c => {
      if (c.status === "Paid" || c.status === "Write-Off") return false;
      const limit = TIMELY_FILING[c.payer] || 90;
      const age = daysBetween(new Date(c.dos), now);
      const remaining = limit - age;
      return remaining <= 30 && remaining > 0;
    });

    const expired = claims.filter(c => {
      if (c.status === "Paid" || c.status === "Write-Off" || c.status === "Draft") return false;
      const limit = TIMELY_FILING[c.payer] || 90;
      const age = daysBetween(new Date(c.dos), now);
      return age > limit && c.status !== "Submitted";
    });

    return { totalCharged, totalPaid, deniedAmount, collectionRate, denialRate, avgDaysToPay, drafts, submitted, unpaid, agingBuckets, monthlyRevenue, denialBreakdown, payerData, atRisk, expired, totalDenied };
  }, [claims, now]);

  // ── ALERTS GENERATION ───────────────────────────────────────────────
  useEffect(() => {
    const newAlerts = [];
    analytics.atRisk.forEach(c => {
      const limit = TIMELY_FILING[c.payer] || 90;
      const remaining = limit - daysBetween(new Date(c.dos), now);
      newAlerts.push({ id: c.id, type: "warning", message: `Claim for ${c.patientName} (${c.cptCode}) — ${remaining} days until ${c.payer} filing deadline`, claimId: c.id });
    });
    analytics.drafts.forEach(c => {
      const age = daysBetween(new Date(c.dos), now);
      if (age > 3) newAlerts.push({ id: c.id + "-draft", type: "info", message: `Draft claim for ${c.patientName} has been unsubmitted for ${age} days`, claimId: c.id });
    });
    analytics.totalDenied.filter(c => c.status === "Denied").forEach(c => {
      newAlerts.push({ id: c.id + "-denied", type: "error", message: `Denied: ${c.patientName} (${c.cptCode}) — ${c.denialReason}`, claimId: c.id });
    });
    setAlerts(newAlerts);
  }, [analytics]);

  // ── CLAIM CRUD ──────────────────────────────────────────────────────
  const saveClaim = useCallback(() => {
    if (!claimForm.patientId || !claimForm.cptCode || !claimForm.dos) return;
    const pt = patients.find(p => p.id === claimForm.patientId);
    const cpt = CPT_CODES.find(c => c.code === claimForm.cptCode);
    const newClaim = {
      ...claimForm, id: claimForm.id || generateId(), patientName: `${pt.lastName}, ${pt.firstName}`,
      payer: pt.insurance, memberId: pt.memberId, cptDesc: cpt?.desc || "", chargedAmount: cpt?.fee || 0,
      icdDesc: ICD10_CODES.find(c => c.code === claimForm.icdCode)?.desc || "", paidAmount: 0,
      status: claimForm.status || "Draft", createdAt: new Date().toISOString(),
    };
    setClaims(prev => {
      const idx = prev.findIndex(c => c.id === newClaim.id);
      if (idx >= 0) { const updated = [...prev]; updated[idx] = { ...updated[idx], ...newClaim }; return updated; }
      return [...prev, newClaim];
    });
    setModalOpen(null);
    setClaimForm({});
  }, [claimForm, patients]);

  const updateClaimStatus = useCallback((claimId, newStatus, extra = {}) => {
    setClaims(prev => prev.map(c => c.id === claimId ? { ...c, status: newStatus, ...extra } : c));
  }, []);

  const savePatient = useCallback(() => {
    if (!patientForm.firstName || !patientForm.lastName) return;
    const newPt = { ...patientForm, id: patientForm.id || generateId() };
    setPatients(prev => {
      const idx = prev.findIndex(p => p.id === newPt.id);
      if (idx >= 0) { const updated = [...prev]; updated[idx] = { ...updated[idx], ...newPt }; return updated; }
      return [...prev, newPt];
    });
    setModalOpen(null);
    setPatientForm({});
  }, [patientForm]);

  const postPayment = useCallback((claim) => {
    const amount = parseFloat(prompt("Enter payment amount:") || "0");
    if (!amount || amount <= 0) return;
    const payment = { id: generateId(), claimId: claim.id, patientName: claim.patientName, payer: claim.payer, amount, date: new Date().toISOString().split("T")[0], checkNum: "EFT" + Math.floor(Math.random() * 900000 + 100000), type: "Insurance" };
    setPayments(prev => [...prev, payment]);
    updateClaimStatus(claim.id, "Paid", { paidAmount: amount, paidDate: payment.date });
  }, [updateClaimStatus]);

  // ── FILTERED DATA ───────────────────────────────────────────────────
  const filteredClaims = useMemo(() => {
    return claims.filter(c => {
      if (filterStatus !== "All" && c.status !== filterStatus) return false;
      if (filterPayer !== "All" && c.payer !== filterPayer) return false;
      if (search) {
        const s = search.toLowerCase();
        return c.patientName.toLowerCase().includes(s) || c.cptCode.includes(s) || c.icdCode?.includes(s) || c.payer.toLowerCase().includes(s);
      }
      return true;
    }).sort((a, b) => new Date(b.dos) - new Date(a.dos));
  }, [claims, filterStatus, filterPayer, search]);

  const filteredPatients = useMemo(() => {
    if (!search) return patients;
    const s = search.toLowerCase();
    return patients.filter(p => `${p.firstName} ${p.lastName}`.toLowerCase().includes(s) || p.insurance.toLowerCase().includes(s) || p.phone.includes(s));
  }, [patients, search]);

  const PIE_COLORS = ["#3b82f6", "#22c55e", "#f59e0b", "#ef4444", "#8b5cf6", "#06b6d4", "#ec4899"];
  const AGING_COLORS = { "0-30": "#22c55e", "31-60": "#3b82f6", "61-90": "#f59e0b", "91-120": "#f97316", "120+": "#ef4444" };

  // ── NAVIGATION ──────────────────────────────────────────────────────
  const navItems = [
    { id: "dashboard", icon: "📊", label: "Dashboard" },
    { id: "claims", icon: "📋", label: "Claims" },
    { id: "patients", icon: "👤", label: "Patients" },
    { id: "payments", icon: "💰", label: "Payments" },
    { id: "denials", icon: "⚠️", label: "Denials" },
    { id: "codes", icon: "🔢", label: "Code Lookup" },
    { id: "alerts", icon: "🔔", label: "Alerts" },
  ];

  const urgentAlerts = alerts.filter(a => a.type === "warning" || a.type === "error").length;

  // ── RENDER ──────────────────────────────────────────────────────────
  return (
    <div style={{ display: "flex", minHeight: "100vh", fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif", background: "#f1f5f9", color: "#0f172a" }}>
      {/* Sidebar */}
      <nav style={{ width: 220, background: "#0f172a", color: "#fff", padding: "20px 0", display: "flex", flexDirection: "column", flexShrink: 0 }}>
        <div style={{ padding: "0 20px 20px", borderBottom: "1px solid #1e293b" }}>
          <div style={{ fontSize: 18, fontWeight: 800, letterSpacing: "-0.5px" }}>SoloBill</div>
          <div style={{ fontSize: 11, color: "#64748b", marginTop: 2 }}>Medical Billing Manager</div>
        </div>
        <div style={{ flex: 1, padding: "12px 10px", display: "flex", flexDirection: "column", gap: 2 }}>
          {navItems.map(n => (
            <button key={n.id} onClick={() => { setActiveNav(n.id); setSearch(""); setFilterStatus("All"); setFilterPayer("All"); }}
              style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 8, border: "none", background: activeNav === n.id ? "#1e293b" : "transparent", color: activeNav === n.id ? "#fff" : "#94a3b8", fontSize: 13, fontWeight: 500, cursor: "pointer", textAlign: "left", position: "relative", transition: "all 0.15s" }}>
              <span style={{ fontSize: 16, width: 20, textAlign: "center" }}>{n.icon}</span>{n.label}
              {n.id === "alerts" && urgentAlerts > 0 && <span style={{ position: "absolute", right: 10, background: "#ef4444", color: "#fff", fontSize: 10, fontWeight: 700, borderRadius: 99, padding: "1px 6px", minWidth: 18, textAlign: "center" }}>{urgentAlerts}</span>}
            </button>
          ))}
        </div>
        <div style={{ padding: "12px 20px", borderTop: "1px solid #1e293b", fontSize: 11, color: "#475569" }}>
          <div>Solo Practitioner Edition</div>
          <div style={{ color: "#3b82f6", marginTop: 2 }}>v1.0 — All data in-browser</div>
        </div>
      </nav>

      {/* Main content */}
      <main style={{ flex: 1, padding: 28, overflowY: "auto", maxHeight: "100vh" }}>
        {/* ── DASHBOARD ─────────────────────────────────────────────── */}
        {activeNav === "dashboard" && (
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
              <div>
                <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800 }}>Revenue Dashboard</h1>
                <p style={{ margin: "4px 0 0", color: "#64748b", fontSize: 13 }}>Real-time financial overview for your practice</p>
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <Button variant="ghost" onClick={() => setActiveNav("alerts")} style={{ position: "relative" }}>
                  🔔 Alerts {urgentAlerts > 0 && <Badge color="#ef4444">{urgentAlerts}</Badge>}
                </Button>
                <Button onClick={() => { setClaimForm({}); setModalOpen("claim"); }}>+ New Claim</Button>
              </div>
            </div>

            {/* Leakage alert banner */}
            {(analytics.atRisk.length > 0 || analytics.drafts.length > 0) && (
              <div style={{ background: "#fef3c7", border: "1px solid #f59e0b44", borderRadius: 12, padding: "14px 20px", marginBottom: 20, display: "flex", alignItems: "center", gap: 12 }}>
                <span style={{ fontSize: 22 }}>🚨</span>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: 14, color: "#92400e" }}>Claims Leakage Prevention</div>
                  <div style={{ fontSize: 13, color: "#a16207" }}>
                    {analytics.atRisk.length > 0 && <span>{analytics.atRisk.length} claim{analytics.atRisk.length !== 1 ? "s" : ""} approaching filing deadline. </span>}
                    {analytics.drafts.filter(c => daysBetween(new Date(c.dos), now) > 3).length > 0 && <span>{analytics.drafts.filter(c => daysBetween(new Date(c.dos), now) > 3).length} draft{analytics.drafts.filter(c => daysBetween(new Date(c.dos), now) > 3).length !== 1 ? "s" : ""} sitting unsubmitted. </span>}
                    <span style={{ fontWeight: 600 }}>Est. at-risk revenue: {formatCurrency(analytics.atRisk.reduce((s, c) => s + c.chargedAmount, 0) + analytics.drafts.reduce((s, c) => s + c.chargedAmount, 0))}</span>
                  </div>
                </div>
                <Button size="sm" variant="warning" onClick={() => setActiveNav("alerts")}>Review →</Button>
              </div>
            )}

            {/* Top metrics */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 16, marginBottom: 24 }}>
              <MetricCard icon="💵" label="Total Charged" value={formatCurrency(analytics.totalCharged)} color="#3b82f6" />
              <MetricCard icon="✅" label="Total Collected" value={formatCurrency(analytics.totalPaid)} sub={`${analytics.collectionRate.toFixed(1)}% collection rate`} trend={analytics.collectionRate > 70 ? "up" : "down"} color="#22c55e" />
              <MetricCard icon="❌" label="Denied Revenue" value={formatCurrency(analytics.deniedAmount)} sub={`${analytics.denialRate.toFixed(1)}% denial rate`} trend="down" color="#ef4444" alert={analytics.denialRate > 10 ? "High" : null} />
              <MetricCard icon="⏱️" label="Avg Days to Pay" value={`${analytics.avgDaysToPay}d`} color="#f59e0b" />
              <MetricCard icon="📝" label="Pending Claims" value={analytics.unpaid.length} sub={formatCurrency(analytics.unpaid.reduce((s, c) => s + c.chargedAmount, 0)) + " outstanding"} color="#8b5cf6" />
              <MetricCard icon="📄" label="Unsubmitted Drafts" value={analytics.drafts.length} color="#94a3b8" alert={analytics.drafts.length > 3 ? "Act Now" : null} />
            </div>

            {/* Charts row */}
            <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 16, marginBottom: 24 }}>
              <Card>
                <h3 style={{ margin: "0 0 16px", fontSize: 15, fontWeight: 700 }}>Revenue Trend (6 months)</h3>
                <ResponsiveContainer width="100%" height={220}>
                  <AreaChart data={analytics.monthlyRevenue}>
                    <defs>
                      <linearGradient id="chg" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#3b82f6" stopOpacity={0.15} /><stop offset="95%" stopColor="#3b82f6" stopOpacity={0} /></linearGradient>
                      <linearGradient id="col" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#22c55e" stopOpacity={0.15} /><stop offset="95%" stopColor="#22c55e" stopOpacity={0} /></linearGradient>
                    </defs>
                    <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} tickFormatter={v => "$" + (v / 1000).toFixed(0) + "k"} />
                    <Tooltip formatter={v => formatCurrency(v)} />
                    <Area type="monotone" dataKey="charged" stroke="#3b82f6" fill="url(#chg)" strokeWidth={2} name="Charged" />
                    <Area type="monotone" dataKey="collected" stroke="#22c55e" fill="url(#col)" strokeWidth={2} name="Collected" />
                    <Legend />
                  </AreaChart>
                </ResponsiveContainer>
              </Card>
              <Card>
                <h3 style={{ margin: "0 0 16px", fontSize: 15, fontWeight: 700 }}>Payer Mix</h3>
                <ResponsiveContainer width="100%" height={220}>
                  <PieChart>
                    <Pie data={analytics.payerData} cx="50%" cy="50%" innerRadius={45} outerRadius={75} paddingAngle={3} dataKey="value">
                      {analytics.payerData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                    </Pie>
                    <Tooltip formatter={v => formatCurrency(v)} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                  </PieChart>
                </ResponsiveContainer>
              </Card>
            </div>

            {/* Aging + Denial breakdown */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
              <Card>
                <h3 style={{ margin: "0 0 16px", fontSize: 15, fontWeight: 700 }}>A/R Aging Buckets</h3>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={Object.entries(analytics.agingBuckets).map(([range, amount]) => ({ range, amount: Math.round(amount) }))} layout="vertical">
                    <XAxis type="number" tick={{ fontSize: 11 }} tickFormatter={v => "$" + (v / 1000).toFixed(1) + "k"} />
                    <YAxis type="category" dataKey="range" tick={{ fontSize: 12 }} width={55} />
                    <Tooltip formatter={v => formatCurrency(v)} />
                    <Bar dataKey="amount" radius={[0, 6, 6, 0]}>
                      {Object.keys(analytics.agingBuckets).map((k, i) => <Cell key={i} fill={AGING_COLORS[k]} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </Card>
              <Card>
                <h3 style={{ margin: "0 0 16px", fontSize: 15, fontWeight: 700 }}>Top Denial Reasons</h3>
                {analytics.denialBreakdown.length === 0 ? <p style={{ color: "#94a3b8", textAlign: "center", padding: 40 }}>No denials — great job!</p> :
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {analytics.denialBreakdown.slice(0, 5).map((d, i) => (
                      <div key={i} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <div style={{ flex: 1, fontSize: 12, color: "#475569" }} title={d.fullReason}>{d.reason}</div>
                        <div style={{ width: 120, height: 8, background: "#f1f5f9", borderRadius: 4, overflow: "hidden" }}>
                          <div style={{ height: "100%", width: `${(d.count / (analytics.denialBreakdown[0]?.count || 1)) * 100}%`, background: "#ef4444", borderRadius: 4, transition: "width 0.3s" }} />
                        </div>
                        <div style={{ fontSize: 12, fontWeight: 700, color: "#ef4444", minWidth: 24, textAlign: "right" }}>{d.count}</div>
                      </div>
                    ))}
                  </div>
                }
              </Card>
            </div>
          </div>
        )}

        {/* ── CLAIMS ───────────────────────────────────────────────────── */}
        {activeNav === "claims" && (
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
              <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800 }}>Claims Management</h1>
              <Button onClick={() => { setClaimForm({}); setModalOpen("claim"); }}>+ New Claim</Button>
            </div>
            <div style={{ display: "flex", gap: 12, marginBottom: 16, flexWrap: "wrap", alignItems: "end" }}>
              <div style={{ flex: 1, minWidth: 200 }}><SearchBar value={search} onChange={setSearch} placeholder="Search patient, CPT, payer..." /></div>
              <Select label="Status" value={filterStatus} onChange={e => setFilterStatus(e.target.value)} options={["All", ...CLAIM_STATUSES]} />
              <Select label="Payer" value={filterPayer} onChange={e => setFilterPayer(e.target.value)} options={["All", ...PAYERS]} />
            </div>
            <div style={{ fontSize: 12, color: "#64748b", marginBottom: 10 }}>{filteredClaims.length} claim{filteredClaims.length !== 1 ? "s" : ""}</div>
            <Table columns={[
              { key: "dos", label: "DOS", nowrap: true, render: v => formatDate(v) },
              { key: "patientName", label: "Patient" },
              { key: "cptCode", label: "CPT", render: (v, row) => <span title={row.cptDesc}><strong>{v}</strong></span> },
              { key: "icdCode", label: "ICD-10", render: (v, row) => <span title={row.icdDesc}>{v || "—"}</span> },
              { key: "payer", label: "Payer" },
              { key: "chargedAmount", label: "Charged", nowrap: true, render: v => formatCurrency(v) },
              { key: "paidAmount", label: "Paid", nowrap: true, render: v => v > 0 ? formatCurrency(v) : "—" },
              { key: "status", label: "Status", render: v => <Badge color={STATUS_COLORS[v]}>{v}</Badge> },
              { key: "id", label: "Actions", render: (_, row) => (
                <div style={{ display: "flex", gap: 4 }}>
                  {row.status === "Draft" && <Button size="sm" variant="primary" onClick={e => { e.stopPropagation(); updateClaimStatus(row.id, "Submitted", { submittedDate: new Date().toISOString().split("T")[0] }); }}>Submit</Button>}
                  {row.status === "Submitted" && <Button size="sm" variant="success" onClick={e => { e.stopPropagation(); updateClaimStatus(row.id, "Accepted"); }}>Accept</Button>}
                  {(row.status === "Accepted" || row.status === "Submitted") && <Button size="sm" variant="success" onClick={e => { e.stopPropagation(); postPayment(row); }}>Pay</Button>}
                  {row.status === "Denied" && <Button size="sm" variant="warning" onClick={e => { e.stopPropagation(); updateClaimStatus(row.id, "Appeal"); }}>Appeal</Button>}
                </div>
              )},
            ]} data={filteredClaims} onRowClick={row => { setSelectedItem(row); setModalOpen("claimDetail"); }} />
          </div>
        )}

        {/* ── PATIENTS ─────────────────────────────────────────────────── */}
        {activeNav === "patients" && (
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
              <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800 }}>Patients</h1>
              <Button onClick={() => { setPatientForm({}); setModalOpen("patient"); }}>+ New Patient</Button>
            </div>
            <div style={{ maxWidth: 400, marginBottom: 16 }}><SearchBar value={search} onChange={setSearch} placeholder="Search by name, insurance, phone..." /></div>
            <Table columns={[
              { key: "lastName", label: "Name", render: (_, row) => <strong>{row.lastName}, {row.firstName}</strong> },
              { key: "dob", label: "DOB", render: v => formatDate(v) },
              { key: "phone", label: "Phone" },
              { key: "insurance", label: "Insurance" },
              { key: "memberId", label: "Member ID" },
              { key: "id", label: "Claims", render: (_, row) => {
                const ct = claims.filter(c => c.patientId === row.id).length;
                return <Badge color="#3b82f6">{ct} claim{ct !== 1 ? "s" : ""}</Badge>;
              }},
            ]} data={filteredPatients} onRowClick={row => { setSelectedItem(row); setModalOpen("patientDetail"); }} />
          </div>
        )}

        {/* ── PAYMENTS ─────────────────────────────────────────────────── */}
        {activeNav === "payments" && (
          <div>
            <h1 style={{ margin: "0 0 20px", fontSize: 24, fontWeight: 800 }}>Payment Ledger</h1>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 16, marginBottom: 24 }}>
              <MetricCard icon="💰" label="Total Payments" value={formatCurrency(paymentsList.reduce((s, p) => s + p.amount, 0))} color="#22c55e" />
              <MetricCard icon="🏥" label="Insurance Payments" value={formatCurrency(paymentsList.filter(p => p.type === "Insurance").reduce((s, p) => s + p.amount, 0))} color="#3b82f6" />
              <MetricCard icon="👤" label="Patient Payments" value={formatCurrency(paymentsList.filter(p => p.type === "Patient").reduce((s, p) => s + p.amount, 0))} color="#8b5cf6" />
            </div>
            <Table columns={[
              { key: "date", label: "Date", render: v => formatDate(v), nowrap: true },
              { key: "patientName", label: "Patient" },
              { key: "payer", label: "Payer" },
              { key: "type", label: "Type", render: v => <Badge color={v === "Insurance" ? "#3b82f6" : "#8b5cf6"}>{v}</Badge> },
              { key: "amount", label: "Amount", render: v => <strong style={{ color: "#22c55e" }}>{formatCurrency(v)}</strong> },
              { key: "checkNum", label: "Check/EFT #" },
            ]} data={[...paymentsList].sort((a, b) => new Date(b.date) - new Date(a.date))} />
          </div>
        )}

        {/* ── DENIALS ──────────────────────────────────────────────────── */}
        {activeNav === "denials" && (
          <div>
            <h1 style={{ margin: "0 0 8px", fontSize: 24, fontWeight: 800 }}>Denial Management</h1>
            <p style={{ margin: "0 0 20px", color: "#64748b", fontSize: 13 }}>Track, appeal, and recover denied claims to prevent revenue leakage.</p>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 16, marginBottom: 24 }}>
              <MetricCard icon="❌" label="Total Denials" value={analytics.totalDenied.length} color="#ef4444" />
              <MetricCard icon="💸" label="Denied Revenue" value={formatCurrency(analytics.deniedAmount)} color="#ef4444" />
              <MetricCard icon="📨" label="Pending Appeal" value={claims.filter(c => c.status === "Appeal").length} color="#f59e0b" />
              <MetricCard icon="📈" label="Denial Rate" value={`${analytics.denialRate.toFixed(1)}%`} sub={analytics.denialRate > 10 ? "Above 10% target" : "Within target"} trend={analytics.denialRate > 10 ? "down" : "up"} color={analytics.denialRate > 10 ? "#ef4444" : "#22c55e"} />
            </div>

            <Card style={{ marginBottom: 20 }}>
              <h3 style={{ margin: "0 0 12px", fontSize: 15, fontWeight: 700 }}>Denial Reason Breakdown</h3>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={analytics.denialBreakdown.slice(0, 6)}>
                  <XAxis dataKey="reason" tick={{ fontSize: 10 }} interval={0} angle={-15} textAnchor="end" height={60} />
                  <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#ef4444" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </Card>

            <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 12 }}>Denied & Appealed Claims</h3>
            <Table columns={[
              { key: "dos", label: "DOS", render: v => formatDate(v), nowrap: true },
              { key: "patientName", label: "Patient" },
              { key: "cptCode", label: "CPT" },
              { key: "payer", label: "Payer" },
              { key: "chargedAmount", label: "Amount", render: v => formatCurrency(v) },
              { key: "denialReason", label: "Denial Reason", render: v => <span style={{ fontSize: 12, color: "#dc2626" }}>{v}</span> },
              { key: "status", label: "Status", render: v => <Badge color={STATUS_COLORS[v]}>{v}</Badge> },
              { key: "id", label: "Action", render: (_, row) => (
                <div style={{ display: "flex", gap: 4 }}>
                  {row.status === "Denied" && <Button size="sm" variant="warning" onClick={e => { e.stopPropagation(); updateClaimStatus(row.id, "Appeal"); }}>Appeal</Button>}
                  {row.status === "Denied" && <Button size="sm" variant="ghost" onClick={e => { e.stopPropagation(); updateClaimStatus(row.id, "Write-Off"); }}>Write Off</Button>}
                  {row.status === "Appeal" && <Button size="sm" variant="success" onClick={e => { e.stopPropagation(); postPayment(row); }}>Resolved</Button>}
                </div>
              )},
            ]} data={claims.filter(c => c.status === "Denied" || c.status === "Appeal").sort((a, b) => new Date(b.dos) - new Date(a.dos))} />
          </div>
        )}

        {/* ── CODE LOOKUP ──────────────────────────────────────────────── */}
        {activeNav === "codes" && (
          <div>
            <h1 style={{ margin: "0 0 8px", fontSize: 24, fontWeight: 800 }}>Code Reference</h1>
            <p style={{ margin: "0 0 20px", color: "#64748b", fontSize: 13 }}>Quick CPT and ICD-10 lookup for accurate claim coding.</p>
            <TabBar tabs={[{ id: "cpt", icon: "🏷️", label: "CPT Codes" }, { id: "icd", icon: "🩺", label: "ICD-10 Codes" }]} active={codeTab} onChange={setCodeTab} />
            <div style={{ maxWidth: 400, marginBottom: 16 }}>
              <SearchBar value={codeSearch} onChange={setCodeSearch} placeholder={codeTab === "cpt" ? "Search CPT code or description..." : "Search ICD-10 code or diagnosis..."} />
            </div>
            {codeTab === "cpt" && (
              <Table columns={[
                { key: "code", label: "CPT Code", render: v => <strong style={{ color: "#3b82f6" }}>{v}</strong> },
                { key: "desc", label: "Description" },
                { key: "fee", label: "Fee Schedule", render: v => formatCurrency(v) },
              ]} data={CPT_CODES.filter(c => {
                if (!codeSearch) return true;
                const s = codeSearch.toLowerCase();
                return c.code.includes(s) || c.desc.toLowerCase().includes(s);
              })} />
            )}
            {codeTab === "icd" && (
              <Table columns={[
                { key: "code", label: "ICD-10 Code", render: v => <strong style={{ color: "#8b5cf6" }}>{v}</strong> },
                { key: "desc", label: "Diagnosis Description" },
              ]} data={ICD10_CODES.filter(c => {
                if (!codeSearch) return true;
                const s = codeSearch.toLowerCase();
                return c.code.toLowerCase().includes(s) || c.desc.toLowerCase().includes(s);
              })} />
            )}
          </div>
        )}

        {/* ── ALERTS ───────────────────────────────────────────────────── */}
        {activeNav === "alerts" && (
          <div>
            <h1 style={{ margin: "0 0 8px", fontSize: 24, fontWeight: 800 }}>Alerts & Action Items</h1>
            <p style={{ margin: "0 0 20px", color: "#64748b", fontSize: 13 }}>Claims that need your attention to prevent revenue loss.</p>

            {alerts.length === 0 ? (
              <Card style={{ textAlign: "center", padding: 60 }}>
                <div style={{ fontSize: 40, marginBottom: 12 }}>✅</div>
                <div style={{ fontSize: 18, fontWeight: 700, color: "#22c55e" }}>All Clear!</div>
                <div style={{ fontSize: 13, color: "#64748b", marginTop: 4 }}>No claims require immediate attention.</div>
              </Card>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {alerts.map(a => {
                  const colors = { warning: { bg: "#fffbeb", border: "#f59e0b", icon: "⚠️" }, error: { bg: "#fef2f2", border: "#ef4444", icon: "🚨" }, info: { bg: "#eff6ff", border: "#3b82f6", icon: "📝" } };
                  const c = colors[a.type] || colors.info;
                  const claim = claims.find(cl => cl.id === a.claimId);
                  return (
                    <Card key={a.id} style={{ background: c.bg, borderLeft: `4px solid ${c.border}`, display: "flex", alignItems: "center", gap: 14 }}>
                      <span style={{ fontSize: 20 }}>{c.icon}</span>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 13, fontWeight: 500 }}>{a.message}</div>
                        {claim && <div style={{ fontSize: 11, color: "#64748b", marginTop: 2 }}>Charged: {formatCurrency(claim.chargedAmount)} · DOS: {formatDate(claim.dos)} · {claim.payer}</div>}
                      </div>
                      {claim && (
                        <div style={{ display: "flex", gap: 6 }}>
                          {claim.status === "Draft" && <Button size="sm" variant="primary" onClick={() => updateClaimStatus(claim.id, "Submitted", { submittedDate: new Date().toISOString().split("T")[0] })}>Submit Now</Button>}
                          {claim.status === "Denied" && <Button size="sm" variant="warning" onClick={() => updateClaimStatus(claim.id, "Appeal")}>Appeal</Button>}
                          <Button size="sm" variant="ghost" onClick={() => { setSelectedItem(claim); setModalOpen("claimDetail"); }}>View</Button>
                        </div>
                      )}
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      {/* ── MODALS ───────────────────────────────────────────────────── */}

      {/* New / Edit Claim */}
      <Modal title={claimForm.id ? "Edit Claim" : "Create New Claim"} open={modalOpen === "claim"} onClose={() => setModalOpen(null)} width={640}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
          <Select label="Patient *" value={claimForm.patientId || ""} onChange={e => setClaimForm(f => ({ ...f, patientId: e.target.value }))} options={[{ value: "", label: "Select patient..." }, ...patients.map(p => ({ value: p.id, label: `${p.lastName}, ${p.firstName}` }))]} />
          <Input label="Date of Service *" type="date" value={claimForm.dos || ""} onChange={e => setClaimForm(f => ({ ...f, dos: e.target.value }))} />
          <Select label="CPT Code *" value={claimForm.cptCode || ""} onChange={e => setClaimForm(f => ({ ...f, cptCode: e.target.value }))} options={[{ value: "", label: "Select CPT..." }, ...CPT_CODES.map(c => ({ value: c.code, label: `${c.code} — ${c.desc} (${formatCurrency(c.fee)})` }))]} />
          <Select label="ICD-10 Code" value={claimForm.icdCode || ""} onChange={e => setClaimForm(f => ({ ...f, icdCode: e.target.value }))} options={[{ value: "", label: "Select ICD-10..." }, ...ICD10_CODES.map(c => ({ value: c.code, label: `${c.code} — ${c.desc}` }))]} />
        </div>
        <div style={{ marginTop: 14 }}>
          <Input label="Notes" value={claimForm.notes || ""} onChange={e => setClaimForm(f => ({ ...f, notes: e.target.value }))} placeholder="Optional notes..." style={{ width: "100%", boxSizing: "border-box" }} />
        </div>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 20 }}>
          <Button variant="ghost" onClick={() => setModalOpen(null)}>Cancel</Button>
          <Button onClick={saveClaim} disabled={!claimForm.patientId || !claimForm.cptCode || !claimForm.dos}>Save Claim</Button>
        </div>
      </Modal>

      {/* Claim Detail */}
      <Modal title="Claim Details" open={modalOpen === "claimDetail" && selectedItem} onClose={() => setModalOpen(null)} width={600}>
        {selectedItem && selectedItem.cptCode && (() => {
          const c = selectedItem;
          const age = daysBetween(new Date(c.dos), now);
          const limit = TIMELY_FILING[c.payer] || 90;
          const remaining = limit - age;
          return (
            <div>
              <div style={{ display: "flex", gap: 10, marginBottom: 16 }}>
                <Badge color={STATUS_COLORS[c.status]}>{c.status}</Badge>
                {remaining <= 30 && remaining > 0 && c.status !== "Paid" && <Badge color="#f59e0b">{remaining}d until filing deadline</Badge>}
                {remaining <= 0 && c.status !== "Paid" && <Badge color="#ef4444">Past filing deadline</Badge>}
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, fontSize: 13 }}>
                <div><span style={{ color: "#64748b" }}>Patient:</span> <strong>{c.patientName}</strong></div>
                <div><span style={{ color: "#64748b" }}>Payer:</span> <strong>{c.payer}</strong></div>
                <div><span style={{ color: "#64748b" }}>DOS:</span> {formatDate(c.dos)}</div>
                <div><span style={{ color: "#64748b" }}>Member ID:</span> {c.memberId}</div>
                <div><span style={{ color: "#64748b" }}>CPT:</span> <strong>{c.cptCode}</strong> — {c.cptDesc}</div>
                <div><span style={{ color: "#64748b" }}>ICD-10:</span> <strong>{c.icdCode}</strong> — {c.icdDesc}</div>
                <div><span style={{ color: "#64748b" }}>Charged:</span> <strong>{formatCurrency(c.chargedAmount)}</strong></div>
                <div><span style={{ color: "#64748b" }}>Paid:</span> <strong style={{ color: c.paidAmount > 0 ? "#22c55e" : "#94a3b8" }}>{c.paidAmount > 0 ? formatCurrency(c.paidAmount) : "—"}</strong></div>
                <div><span style={{ color: "#64748b" }}>Submitted:</span> {formatDate(c.submittedDate)}</div>
                <div><span style={{ color: "#64748b" }}>Paid Date:</span> {formatDate(c.paidDate)}</div>
                <div><span style={{ color: "#64748b" }}>Claim Age:</span> {age} days</div>
                <div><span style={{ color: "#64748b" }}>Filing Limit:</span> {limit} days ({c.payer})</div>
              </div>
              {c.denialReason && (
                <div style={{ marginTop: 14, padding: 12, background: "#fef2f2", borderRadius: 8, border: "1px solid #fecaca" }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "#dc2626", marginBottom: 4 }}>Denial Reason</div>
                  <div style={{ fontSize: 13 }}>{c.denialReason}</div>
                </div>
              )}
              <div style={{ display: "flex", gap: 8, marginTop: 20 }}>
                {c.status === "Draft" && <Button variant="primary" onClick={() => { updateClaimStatus(c.id, "Submitted", { submittedDate: new Date().toISOString().split("T")[0] }); setModalOpen(null); }}>Submit Claim</Button>}
                {(c.status === "Accepted" || c.status === "Submitted") && <Button variant="success" onClick={() => { postPayment(c); setModalOpen(null); }}>Post Payment</Button>}
                {c.status === "Denied" && <Button variant="warning" onClick={() => { updateClaimStatus(c.id, "Appeal"); setModalOpen(null); }}>File Appeal</Button>}
                {c.status === "Denied" && <Button variant="ghost" onClick={() => { updateClaimStatus(c.id, "Write-Off"); setModalOpen(null); }}>Write Off</Button>}
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* Patient Detail */}
      <Modal title="Patient Details" open={modalOpen === "patientDetail" && selectedItem} onClose={() => setModalOpen(null)} width={600}>
        {selectedItem && selectedItem.firstName && (() => {
          const p = selectedItem;
          const ptClaims = claims.filter(c => c.patientId === p.id).sort((a, b) => new Date(b.dos) - new Date(a.dos));
          const totalCharged = ptClaims.reduce((s, c) => s + c.chargedAmount, 0);
          const totalPaid = ptClaims.filter(c => c.status === "Paid").reduce((s, c) => s + c.paidAmount, 0);
          return (
            <div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, fontSize: 13, marginBottom: 20 }}>
                <div><span style={{ color: "#64748b" }}>Name:</span> <strong>{p.firstName} {p.lastName}</strong></div>
                <div><span style={{ color: "#64748b" }}>DOB:</span> {formatDate(p.dob)}</div>
                <div><span style={{ color: "#64748b" }}>Phone:</span> {p.phone}</div>
                <div><span style={{ color: "#64748b" }}>Email:</span> {p.email}</div>
                <div><span style={{ color: "#64748b" }}>Insurance:</span> <strong>{p.insurance}</strong></div>
                <div><span style={{ color: "#64748b" }}>Member ID:</span> {p.memberId}</div>
                <div style={{ gridColumn: "1 / -1" }}><span style={{ color: "#64748b" }}>Address:</span> {p.address}</div>
              </div>
              <div style={{ display: "flex", gap: 12, marginBottom: 16 }}>
                <Badge color="#3b82f6">{ptClaims.length} Claims</Badge>
                <Badge color="#22c55e">Collected: {formatCurrency(totalPaid)}</Badge>
                <Badge color="#64748b">Charged: {formatCurrency(totalCharged)}</Badge>
              </div>
              {ptClaims.length > 0 && (
                <div>
                  <h4 style={{ fontSize: 13, fontWeight: 700, margin: "0 0 8px" }}>Claim History</h4>
                  <Table columns={[
                    { key: "dos", label: "DOS", render: v => formatDate(v), nowrap: true },
                    { key: "cptCode", label: "CPT" },
                    { key: "chargedAmount", label: "Charged", render: v => formatCurrency(v) },
                    { key: "status", label: "Status", render: v => <Badge color={STATUS_COLORS[v]}>{v}</Badge> },
                  ]} data={ptClaims} />
                </div>
              )}
            </div>
          );
        })()}
      </Modal>

      {/* New Patient */}
      <Modal title={patientForm.id ? "Edit Patient" : "Add New Patient"} open={modalOpen === "patient"} onClose={() => setModalOpen(null)} width={600}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
          <Input label="First Name *" value={patientForm.firstName || ""} onChange={e => setPatientForm(f => ({ ...f, firstName: e.target.value }))} />
          <Input label="Last Name *" value={patientForm.lastName || ""} onChange={e => setPatientForm(f => ({ ...f, lastName: e.target.value }))} />
          <Input label="Date of Birth" type="date" value={patientForm.dob || ""} onChange={e => setPatientForm(f => ({ ...f, dob: e.target.value }))} />
          <Input label="Phone" value={patientForm.phone || ""} onChange={e => setPatientForm(f => ({ ...f, phone: e.target.value }))} />
          <Input label="Email" type="email" value={patientForm.email || ""} onChange={e => setPatientForm(f => ({ ...f, email: e.target.value }))} />
          <Select label="Insurance" value={patientForm.insurance || ""} onChange={e => setPatientForm(f => ({ ...f, insurance: e.target.value }))} options={[{ value: "", label: "Select insurance..." }, ...PAYERS.map(p => ({ value: p, label: p }))]} />
          <Input label="Member ID" value={patientForm.memberId || ""} onChange={e => setPatientForm(f => ({ ...f, memberId: e.target.value }))} />
          <Input label="Group Number" value={patientForm.groupNum || ""} onChange={e => setPatientForm(f => ({ ...f, groupNum: e.target.value }))} />
          <div style={{ gridColumn: "1 / -1" }}>
            <Input label="Address" value={patientForm.address || ""} onChange={e => setPatientForm(f => ({ ...f, address: e.target.value }))} style={{ width: "100%", boxSizing: "border-box" }} />
          </div>
        </div>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 20 }}>
          <Button variant="ghost" onClick={() => setModalOpen(null)}>Cancel</Button>
          <Button onClick={savePatient} disabled={!patientForm.firstName || !patientForm.lastName}>Save Patient</Button>
        </div>
      </Modal>
    </div>
  );
}
