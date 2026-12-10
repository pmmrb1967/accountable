import { ArrowRight, Check, FileText, Mail, Phone } from "lucide-react";
import { Link } from "react-router";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import { useDashboard, useUpdateActivity } from "../api/hooks";
import type {
  Activity,
  ActivityType,
  Dashboard as DashboardData,
} from "../api/types";
import { LoadError, Loading } from "../components/bits";
import { formatDue, formatLongDay, formatWhen } from "../lib/dates";
import { plural } from "../lib/impact";
import { formatMoney, formatMoneyCompact } from "../lib/money";
import { useMode } from "../lib/theme";
import { OPEN_STAGES, stageInfo } from "../lib/stages";

const CHART_TOKENS = {
  line: "--chart-line",
  point: "--chart-point",
  bar: "--chart-bar",
  barCurrent: "--chart-bar-current",
  grid: "--chart-grid",
  axis: "--chart-axis",
  cursor: "--chart-cursor",
  tooltipBg: "--chart-tooltip-bg",
  tooltipBorder: "--chart-tooltip-border",
  tooltipText: "--chart-tooltip-text",
} as const;

type ChartColors = Record<keyof typeof CHART_TOKENS, string>;

/**
 * Recharts draws SVG attributes that don't reliably resolve var(--…), so the
 * charts get the tokens' resolved values instead.
 */
function readChartColors(): ChartColors {
  const style = getComputedStyle(document.documentElement);
  const entries = Object.entries(CHART_TOKENS).map(([role, token]) => [
    role,
    style.getPropertyValue(token).trim(),
  ]);
  return Object.fromEntries(entries) as ChartColors;
}

/**
 * The chart colors for the current mode. Using the mode re-renders the charts
 * when it changes, and the provider has already switched data-theme by then.
 */
function useChartColors(): ChartColors {
  useMode();
  return readChartColors();
}

const axisTick = (colors: ChartColors) => ({
  fill: colors.axis,
  fontSize: 11,
  fontFamily: "JetBrains Mono, monospace",
});

const tooltipStyle = (colors: ChartColors) => ({
  backgroundColor: colors.tooltipBg,
  border: `1px solid ${colors.tooltipBorder}`,
});

const CHART_SIZE = { width: 640, height: 250 };

const axisMoney = (v: number) =>
  v === 0 ? "0" : formatMoneyCompact(v).replace(" USD", "");

function Hero({ data }: { data: DashboardData }) {
  const { tiles } = data;
  const open = data.stages.filter((s) => OPEN_STAGES.includes(s.stage));
  const total = open.reduce((a, s) => a + s.value, 0);
  const monthName = new Date(`${data.today}T12:00:00`).toLocaleDateString(
    "en-GB",
    { month: "long" },
  );
  return (
    <section className="panel hero" aria-label="Open pipeline">
      <div className="hero-top">
        <div>
          <h1 className="hero-title">
            Open pipeline, {formatMoneyCompact(tiles.open_value)}
          </h1>
          <p className="page-sub">
            {formatLongDay(data.today)}. {plural(tiles.open_count, "open deal")}{" "}
            across four stages
            {tiles.late_deals ? `, ${tiles.late_deals} running late` : ""}.
          </p>
        </div>
        <div className="figures">
          <div>
            <div className="figure-label">Expected revenue</div>
            <div className="figure-value" data-testid="tile-expected">
              {formatMoney(tiles.expected_revenue)}
            </div>
          </div>
          <div>
            <div className="figure-label">Won in {monthName}</div>
            <div className="figure-value" data-testid="tile-won">
              {formatMoney(tiles.won_this_month_value)}
            </div>
            <div className="figure-note">
              {plural(tiles.won_this_month_count, "deal")}
            </div>
          </div>
          <div>
            <div className="figure-label">Overdue follow-ups</div>
            <div
              className={`figure-value${tiles.overdue_follow_ups ? " alert" : ""}`}
              data-testid="tile-overdue"
            >
              {tiles.overdue_follow_ups}
            </div>
            <div className="figure-note">
              {tiles.due_today_follow_ups} due today
            </div>
          </div>
        </div>
      </div>
      <div className="band" role="list" aria-label="Open value by stage">
        {open.map((s) => {
          const info = stageInfo(s.stage);
          // Every stage stays readable, even with little value in it.
          const share = total ? Math.max(s.value / total, 0.12) : 0.25;
          return (
            <Link
              to="/pipeline"
              role="listitem"
              key={s.stage}
              className="band-seg"
              style={{
                flexGrow: share,
                background: info.color,
                color: info.onColor,
              }}
              aria-label={`${info.label}: ${plural(s.count, "deal")}, ${formatMoney(s.value)}, ${formatMoney(s.expected_revenue)} expected`}
            >
              <span className="band-name">
                {info.label}
                <span className="num">{s.count}</span>
              </span>
              <span>
                <span className="band-value num">
                  {formatMoneyCompact(s.value)}
                </span>
                <span className="band-expected num">
                  {formatMoneyCompact(s.expected_revenue)} expected
                </span>
              </span>
            </Link>
          );
        })}
      </div>
      <div className="band-legend">
        <span>Width shows each stage's share of open value</span>
        <span>Expected revenue is value × probability of close</span>
      </div>
    </section>
  );
}

function RevenueChart({ data }: { data: DashboardData }) {
  const colors = useChartColors();
  const tick = axisTick(colors);
  const last = data.months.length - 1;
  const total = data.months.reduce((a, m) => a + m.won_value, 0);
  return (
    <section className="panel" aria-labelledby="revenue-title">
      <h2 className="panel-title" id="revenue-title">
        Revenue won
      </h2>
      <p className="panel-sub">
        By month, last 12 months: {formatMoney(total)} in all
      </p>
      <div
        className="chart"
        role="img"
        aria-label="Line chart of revenue won by month"
      >
        <ResponsiveContainer
          width="100%"
          height={250}
          initialDimension={CHART_SIZE}
        >
          <LineChart
            data={data.months}
            margin={{ top: 10, right: 16, bottom: 0, left: 4 }}
          >
            <CartesianGrid stroke={colors.grid} vertical={false} />
            <XAxis
              dataKey="label"
              tick={tick}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tickFormatter={axisMoney}
              tick={tick}
              axisLine={false}
              tickLine={false}
              width={56}
            />
            <Tooltip
              contentStyle={tooltipStyle(colors)}
              formatter={(v) => [formatMoney(Number(v)), "Won"]}
              labelFormatter={(l, p) =>
                p?.[0] ? `${l} ${String(p[0].payload.month).slice(0, 4)}` : l
              }
            />
            <Line
              type="monotone"
              dataKey="won_value"
              stroke={colors.line}
              strokeWidth={2.5}
              isAnimationActive={false}
              dot={(props: { cx?: number; cy?: number; index?: number }) => (
                <circle
                  key={props.index}
                  cx={props.cx}
                  cy={props.cy}
                  r={props.index === last ? 6 : 4}
                  fill={colors.point}
                  stroke={colors.line}
                  strokeWidth={props.index === last ? 2 : 1.5}
                />
              )}
              activeDot={{ r: 6, fill: colors.point, stroke: colors.line }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

function WonChart({ data }: { data: DashboardData }) {
  const { mode } = useMode();
  const colors = useChartColors();
  const tick = axisTick(colors);
  const last = data.months.length - 1;
  return (
    <section className="panel" aria-labelledby="won-title">
      <h2 className="panel-title" id="won-title">
        Deals won
      </h2>
      <p className="panel-sub">
        Count by month, this month in{" "}
        {mode === "dark" ? "Sea Mist" : "Midnight"}
      </p>
      <div
        className="chart"
        role="img"
        aria-label="Bar chart of deals won by month"
      >
        <ResponsiveContainer
          width="100%"
          height={250}
          initialDimension={CHART_SIZE}
        >
          <BarChart
            data={data.months}
            margin={{ top: 18, right: 8, bottom: 0, left: -18 }}
          >
            <CartesianGrid stroke={colors.grid} vertical={false} />
            <XAxis
              dataKey="label"
              tick={tick}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              allowDecimals={false}
              tick={tick}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              contentStyle={tooltipStyle(colors)}
              // The bars' colors are set per cell, so the item has no color of its own.
              itemStyle={{ color: colors.tooltipText }}
              formatter={(v) => [String(v), "Deals won"]}
              cursor={{ fill: colors.cursor }}
            />
            <Bar
              dataKey="won_count"
              radius={[8, 8, 8, 8]}
              isAnimationActive={false}
            >
              {data.months.map((m, i) => (
                <Cell
                  key={m.month}
                  fill={i === last ? colors.barCurrent : colors.bar}
                />
              ))}
              <LabelList
                dataKey="won_count"
                position="top"
                style={{ ...tick, fontWeight: 500 }}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

function Funnel({ data }: { data: DashboardData }) {
  const max = Math.max(...data.funnel.map((f) => f.value), 1);
  return (
    <section className="panel" aria-labelledby="funnel-title">
      <h2 className="panel-title" id="funnel-title">
        Sales funnel
      </h2>
      <p className="panel-sub">
        Value that reached each stage, open and won deals
      </p>
      <div
        className="funnel"
        role="list"
        aria-label="Value that reached each stage"
      >
        {data.funnel.map((f) => {
          const info = stageInfo(f.stage);
          return (
            <div
              className="funnel-step"
              role="listitem"
              key={f.stage}
              aria-label={`${info.label}: ${formatMoney(f.value)}`}
            >
              <span className="funnel-value num">
                {formatMoneyCompact(f.value)}
              </span>
              <span
                className="funnel-bar"
                style={{
                  height: `${Math.max((f.value / max) * 100, 4)}%`,
                  background: info.color,
                }}
              />
              <span className="funnel-name">{info.label}</span>
              <span className="funnel-count num">
                {plural(f.count, "deal")}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function recordLink(a: Activity) {
  if (a.deal_id) return { to: `/deals/${a.deal_id}`, label: a.deal_name };
  return { to: `/contacts/${a.contact_id}`, label: a.contact_name };
}

function FollowUps({ data }: { data: DashboardData }) {
  const update = useUpdateActivity();
  const groups = [
    { key: "overdue", title: "Overdue", items: data.follow_ups.overdue },
    { key: "today", title: "Today", items: data.follow_ups.today },
    { key: "soon", title: "Coming up", items: data.follow_ups.soon },
  ];
  const none = groups.every((g) => g.items.length === 0);
  return (
    <section className="panel" aria-labelledby="follow-ups-title">
      <h2 className="panel-title" id="follow-ups-title">
        Follow-ups
      </h2>
      <p className="panel-sub">Overdue and next 14 days</p>
      {none && (
        <p className="empty-state">
          Nothing to follow up. Add a follow-up date when you log an activity.
        </p>
      )}
      {groups
        .filter((g) => g.items.length > 0)
        .map((g) => (
          <div
            key={g.key}
            className={`fu-group ${g.key}`}
            role="group"
            aria-label={g.title}
          >
            <div className="fu-title">
              {g.title}
              <span className="fu-count">{g.items.length}</span>
            </div>
            {g.items.map((a) => {
              const link = recordLink(a);
              const other =
                a.deal_id && a.contact_name
                  ? a.contact_name
                  : a.organization_name;
              return (
                <div className="fu" key={a.id}>
                  <button
                    type="button"
                    className="check"
                    aria-label={`Mark done: ${a.description}`}
                    title="Mark done"
                    onClick={() =>
                      update.mutate(
                        { id: a.id, done: true },
                        {
                          onSuccess: () =>
                            toast.success("Follow-up marked done"),
                          onError: (e) =>
                            toast.error(
                              `Couldn't mark the follow-up done: ${e.message}`,
                            ),
                        },
                      )
                    }
                  >
                    <Check size={13} strokeWidth={3} aria-hidden />
                  </button>
                  <div>
                    <div className="fu-text">{a.description}</div>
                    <div className="fu-meta">
                      <Link to={link.to}>{link.label}</Link>
                      {other ? ` · ${other}` : ""}
                    </div>
                  </div>
                  <div className="fu-due">
                    {formatDue(a.follow_up_date!, data.today)}
                  </div>
                </div>
              );
            })}
          </div>
        ))}
    </section>
  );
}

const ICONS: Record<ActivityType, typeof Phone> = {
  note: FileText,
  call: Phone,
  email: Mail,
  stage_change: ArrowRight,
};

function RecentActivity({ data }: { data: DashboardData }) {
  return (
    <section className="panel" aria-labelledby="recent-title">
      <h2 className="panel-title" id="recent-title">
        Recent activity
      </h2>
      <p className="panel-sub">Latest across all records</p>
      {data.recent.length === 0 && (
        <p className="empty-state">Nothing logged yet.</p>
      )}
      <ul className="recent">
        {data.recent.map((a) => {
          const Icon = ICONS[a.type];
          const link = recordLink(a);
          return (
            <li
              key={a.id}
              className={`ra${a.type === "stage_change" ? " stage" : ""}`}
            >
              <span className="ra-icon">
                <Icon size={15} aria-hidden />
              </span>
              <div>
                <div className="ra-text">
                  {a.type === "stage_change" && a.deal_name
                    ? `${a.deal_name} ${a.description.replace(/^Moved/, "moved")}`
                    : a.description}
                </div>
                <div className="ra-meta">
                  <Link to={link.to}>{link.label}</Link>
                  {a.organization_name
                    ? ` · ${a.organization_name}`
                    : ""} · {a.created_by_name} ·{" "}
                  {formatWhen(a.occurred_at, data.today)}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function Dashboard() {
  const { data, error, isPending } = useDashboard();
  if (isPending) return <Loading />;
  if (error) return <LoadError error={error} />;
  return (
    <div className="dashboard">
      <Hero data={data} />
      <div className="dash-row wide-left">
        <RevenueChart data={data} />
        <WonChart data={data} />
      </div>
      <div className="dash-row wide-left">
        <Funnel data={data} />
        <FollowUps data={data} />
      </div>
      <RecentActivity data={data} />
    </div>
  );
}
