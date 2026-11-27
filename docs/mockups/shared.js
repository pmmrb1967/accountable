// Sample figures and small SVG chart helpers shared by the three mockups.
// "Today" in the mockups is Friday 27 November 2026.

const STAGES = [
  { key: "new", name: "New", color: "#118AB2", text: "#0B5E79", tint: "#E3F1F6", prob: 10 },
  { key: "qualified", name: "Qualified", color: "#FFC145", text: "#8A5A00", tint: "#FFF4DC", prob: 25 },
  { key: "proposal", name: "Proposal", color: "#F78C6B", text: "#A3401F", tint: "#FDEBE5", prob: 50 },
  { key: "negotiation", name: "Negotiation", color: "#073B4C", text: "#073B4C", tint: "#E1E8EA", prob: 75 },
  { key: "won", name: "Won", color: "#06D6A0", text: "#037A5B", tint: "#DDF8F0", prob: 100 },
  { key: "lost", name: "Lost", color: "#073B4C59", text: "#5B7680", tint: "#ECEFF0", prob: 0 },
];

const MONTHS = ["Dec", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov"];
const WON_REVENUE = [42000, 28000, 65000, 51000, 38000, 90000, 72000, 55000, 110000, 84000, 96000, 61000];
const WON_COUNT = [2, 1, 3, 2, 1, 3, 2, 2, 4, 3, 3, 2];

const DEALS = [
  { name: "Fleet tracking", org: "Northwind Logistics", stage: "new", value: 24000, close: "15 Jan 2027" },
  { name: "Imaging upgrade", org: "Harbor Dental Group", stage: "new", value: 8500, close: "20 Dec 2026" },
  { name: "POS rollout", org: "Bluepeak Retail", stage: "new", value: 36000, close: "10 Feb 2027" },
  { name: "ERP pilot", org: "Corliss Manufacturing", stage: "qualified", value: 72000, close: "18 Jan 2027" },
  { name: "Booking portal", org: "Fernway Hotels", stage: "qualified", value: 45500, close: "20 Nov 2026", late: true },
  { name: "Patient analytics", org: "Lumen Health", stage: "qualified", value: 38000, close: "4 Jan 2027" },
  { name: "Compliance suite", org: "Quarry Bank", stage: "proposal", value: 96000, close: "12 Dec 2026" },
  { name: "Supplier portal", org: "Tidewell Foods", stage: "proposal", value: 52000, close: "25 Nov 2026", late: true },
  { name: "Data platform", org: "Kestrel Labs", stage: "proposal", value: 41000, close: "30 Jan 2027" },
  { name: "Contract renewal", org: "Atlas Freight", stage: "negotiation", value: 64000, close: "8 Dec 2026" },
  { name: "Team seats", org: "Orchard Software", stage: "negotiation", value: 90000, close: "19 Nov 2026", late: true },
  { name: "Clinic onboarding", org: "Meridian Clinics", stage: "won", value: 48000, close: "21 Nov 2026" },
  { name: "Loyalty program", org: "Pinecrest Outfitters", stage: "won", value: 13000, close: "6 Nov 2026" },
  { name: "Warehouse sensors", org: "Atlas Freight", stage: "won", value: 84000, close: "14 Oct 2026" },
  { name: "Guest wifi", org: "Silverline Hospitality", stage: "lost", value: 22000, close: "3 Nov 2026" },
  { name: "Store displays", org: "Redfern Retail", stage: "lost", value: 18500, close: "17 Oct 2026" },
];

// Won and Lost columns hold every closed deal, not just the cards drawn.
const CLOSED_TOTALS = { won: { count: 28, value: 792000 }, lost: { count: 6, value: 131000 } };

const FOLLOW_UPS = {
  overdue: [
    { text: "Call Dana Whitfield about the ERP pilot scope", on: "Corliss Manufacturing", due: "24 Nov" },
    { text: "Send the revised quote", on: "Fernway Hotels", due: "25 Nov" },
    { text: "Email Priya Nair the compliance pack", on: "Quarry Bank", due: "26 Nov" },
  ],
  today: [{ text: "Call Marcus Lee about renewal terms", on: "Atlas Freight", due: "Today" }],
  soon: [
    { text: "Product demo with the data team", on: "Kestrel Labs", due: "2 Dec" },
    { text: "Check in on the imaging quote", on: "Harbor Dental Group", due: "5 Dec" },
  ],
};

const RECENT = [
  { type: "stage", text: "Team seats moved from Proposal to Negotiation", on: "Orchard Software", when: "Today, 10:12" },
  { type: "call", text: "Call with Marcus Lee: agreed to send renewal terms", on: "Atlas Freight", when: "Today, 09:30" },
  { type: "email", text: "Sent the pricing summary to Priya Nair", on: "Quarry Bank", when: "Yesterday, 16:05" },
  { type: "note", text: "Wants supplier onboarding done by the end of Q1", on: "Tidewell Foods", when: "25 Nov, 11:40" },
  { type: "stage", text: "Data platform moved from Qualified to Proposal", on: "Kestrel Labs", when: "24 Nov, 15:22" },
  { type: "stage", text: "Clinic onboarding moved from Negotiation to Won", on: "Meridian Clinics", when: "21 Nov, 14:02" },
];

const ICONS = {
  call: '<path d="M5 4h3l2 5-2.5 1.5a11 11 0 0 0 6 6L15 14l5 2v3a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
  email: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  note: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
  stage: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  home: '<path d="M3 11 12 4l9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  org: '<rect x="4" y="3" width="16" height="18" rx="1"/><path d="M9 7h1M14 7h1M9 11h1M14 11h1M9 15h1M14 15h1"/>',
  people: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20a6.5 6.5 0 0 0-4-6"/>',
  deal: '<path d="M3 7h18v12H3zM8 7V5h8v2"/><path d="M3 12h18"/>',
  board: '<rect x="3" y="4" width="5" height="16" rx="1"/><rect x="10" y="4" width="5" height="11" rx="1"/><rect x="17" y="4" width="4" height="7" rx="1"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  check: '<path d="m5 12 5 5 9-10"/>',
};
const icon = (name, size = 18) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;

const money = (n) => `$${Math.round(n).toLocaleString("en-US")} USD`;
const compact = (n) => {
  if (n >= 1e6) return `$${(n / 1e6).toFixed(2).replace(/\.?0+$/, "")}M USD`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(n >= 1e5 ? 0 : 1).replace(/\.0$/, "")}K USD`;
  return money(n);
};
const stage = (key) => STAGES.find((s) => s.key === key);
const expected = (d) => (d.value * stage(d.stage).prob) / 100;

function stageTotals(key) {
  if (CLOSED_TOTALS[key]) {
    const t = CLOSED_TOTALS[key];
    return { count: t.count, value: t.value, expected: (t.value * stage(key).prob) / 100 };
  }
  const deals = DEALS.filter((d) => d.stage === key);
  return {
    count: deals.length,
    value: deals.reduce((a, d) => a + d.value, 0),
    expected: deals.reduce((a, d) => a + expected(d), 0),
  };
}
const OPEN_KEYS = ["new", "qualified", "proposal", "negotiation"];
const OPEN = OPEN_KEYS.map(stageTotals).reduce(
  (a, t) => ({ count: a.count + t.count, value: a.value + t.value, expected: a.expected + t.expected }),
  { count: 0, value: 0, expected: 0 },
);

// Cumulative funnel: value that reached each stage (open deals + won deals; lost left out).
const FUNNEL = (() => {
  const keys = ["new", "qualified", "proposal", "negotiation", "won"];
  const out = [];
  let running = 0;
  for (let i = keys.length - 1; i >= 0; i--) {
    const t = stageTotals(keys[i]);
    running += t.value;
    out.unshift({ ...stage(keys[i]), value: running });
  }
  return out;
})();

function niceMax(v) {
  const step = 10 ** Math.floor(Math.log10(v));
  return Math.ceil(v / step) * step;
}

// Line chart of monthly values. opts: w, h, stroke, grid, ink, area (fill colour or null), dot
function lineChart(values, opts) {
  const { w, h, stroke, grid, ink, area, dotFill = "#fff", fmt = compact } = opts;
  const pad = { l: 64, r: 16, t: 16, b: 28 };
  const max = niceMax(Math.max(...values));
  const x = (i) => pad.l + (i * (w - pad.l - pad.r)) / (values.length - 1);
  const y = (v) => pad.t + (1 - v / max) * (h - pad.t - pad.b);
  const pts = values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`);
  let s = `<svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="Revenue won by month">`;
  for (let g = 0; g <= 4; g++) {
    const v = (max * g) / 4;
    s += `<line x1="${pad.l}" x2="${w - pad.r}" y1="${y(v)}" y2="${y(v)}" stroke="${grid}"/>`;
    s += `<text x="${pad.l - 10}" y="${y(v) + 4}" text-anchor="end" class="axis" fill="${ink}">${v ? fmt(v).replace(" USD", "") : "0"}</text>`;
  }
  MONTHS.forEach((m, i) => (s += `<text x="${x(i)}" y="${h - 6}" text-anchor="middle" class="axis" fill="${ink}">${m}</text>`));
  if (area) s += `<path d="M${pts[0]} L${pts.join(" L")} L${x(values.length - 1)},${y(0)} L${x(0)},${y(0)}Z" fill="${area}"/>`;
  s += `<polyline points="${pts.join(" ")}" fill="none" stroke="${stroke}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`;
  values.forEach((v, i) => (s += `<circle cx="${x(i)}" cy="${y(v)}" r="${i === values.length - 1 ? 5 : 3}" fill="${i === values.length - 1 ? stroke : dotFill}" stroke="${stroke}" stroke-width="2"/>`));
  return s + "</svg>";
}

// Bar chart of monthly counts. opts: w, h, fill, current (fill for current month), grid, ink
function barChart(values, opts) {
  const { w, h, fill, current, grid, ink, radius = 4 } = opts;
  const pad = { l: 28, r: 8, t: 18, b: 28 };
  const max = Math.max(...values) + 1;
  const slot = (w - pad.l - pad.r) / values.length;
  const bw = slot * 0.56;
  const y = (v) => pad.t + (1 - v / max) * (h - pad.t - pad.b);
  let s = `<svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="Deals won by month">`;
  for (let g = 0; g <= max; g++) {
    if (g % 1) continue;
    s += `<line x1="${pad.l}" x2="${w - pad.r}" y1="${y(g)}" y2="${y(g)}" stroke="${grid}"/>`;
    s += `<text x="${pad.l - 8}" y="${y(g) + 4}" text-anchor="end" class="axis" fill="${ink}">${g}</text>`;
  }
  values.forEach((v, i) => {
    const bx = pad.l + i * slot + (slot - bw) / 2;
    const last = i === values.length - 1;
    s += `<rect x="${bx}" y="${y(v)}" width="${bw}" height="${y(0) - y(v)}" rx="${radius}" fill="${last && current ? current : fill}"/>`;
    s += `<text x="${bx + bw / 2}" y="${y(v) - 5}" text-anchor="middle" class="axis val" fill="${ink}">${v}</text>`;
    s += `<text x="${bx + bw / 2}" y="${h - 6}" text-anchor="middle" class="axis" fill="${ink}">${MONTHS[i]}</text>`;
  });
  return s + "</svg>";
}

function followUpList(cls = "") {
  const group = (title, items, kind) =>
    `<div class="fu-group ${kind}"><div class="fu-title">${title}<span>${items.length}</span></div>` +
    items
      .map(
        (f) =>
          `<div class="fu"><button class="fu-check" aria-label="Mark done">${icon("check", 14)}</button><div><div class="fu-text">${f.text}</div><div class="fu-meta">${f.on}</div></div><div class="fu-due">${f.due}</div></div>`,
      )
      .join("") +
    "</div>";
  return `<div class="followups ${cls}">${group("Overdue", FOLLOW_UPS.overdue, "overdue")}${group("Today", FOLLOW_UPS.today, "today")}${group("Coming up", FOLLOW_UPS.soon, "soon")}</div>`;
}

function recentList() {
  return (
    '<div class="recent">' +
    RECENT.map(
      (r) =>
        `<div class="ra ${r.type}"><div class="ra-icon">${icon(r.type, 16)}</div><div class="ra-body"><div class="ra-text">${r.text}</div><div class="ra-meta">${r.on} · ${r.when}</div></div></div>`,
    ).join("") +
    "</div>"
  );
}

function card(d, extra = "") {
  const st = stage(d.stage);
  const open = OPEN_KEYS.includes(d.stage);
  return `<div class="card${d.late ? " late" : ""}">
    <div class="card-name">${d.name}</div>
    <div class="card-org">${d.org}</div>
    ${extra}
    <div class="card-foot">
      <span class="card-value">${money(d.value)}</span>
      ${open ? `<span class="card-prob">${st.prob}%</span>` : ""}
    </div>
    <div class="card-date">${d.late ? '<span class="late-tag">Late</span>' : ""}<span>${open ? "Expected" : "Closed"} ${d.close}</span></div>
  </div>`;
}

// ?view=dashboard or ?view=pipeline shows one screen only, for screenshots.
window.addEventListener("DOMContentLoaded", () => {
  const view = new URLSearchParams(location.search).get("view");
  if (!view) return;
  document.body.style.margin = "0";
  document.body.style.background = "transparent";
  document.querySelectorAll(".frame").forEach((f) => {
    if (f.id !== view) f.style.display = "none";
    else f.style.margin = "0";
  });
});
