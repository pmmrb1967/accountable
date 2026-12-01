import { Check, Moon, Sun } from "lucide-react";
import { Link, NavLink, Outlet } from "react-router";
import { useMode } from "../lib/theme";

const SECTIONS = [
  { to: "/", label: "Dashboard", end: true },
  { to: "/organizations", label: "Organizations" },
  { to: "/contacts", label: "Contacts" },
  { to: "/deals", label: "Deals" },
  { to: "/pipeline", label: "Pipeline" },
];

/** Switches between light and dark; names the mode it switches to. */
function ModeToggle() {
  const { mode, toggleMode } = useMode();
  const label = mode === "dark" ? "Light mode" : "Dark mode";
  const Icon = mode === "dark" ? Sun : Moon;
  return (
    <button
      type="button"
      className="theme-toggle"
      aria-label={label}
      title={label}
      onClick={toggleMode}
    >
      <Icon size={17} aria-hidden />
    </button>
  );
}

/** Top bar with the five sections as pill tabs (mockup B) and the mode toggle. */
export function AppShell() {
  return (
    <div className="shell">
      <header className="topbar">
        <Link to="/" className="brand" aria-label="Accountable, dashboard">
          <span className="brand-mark">
            <Check size={16} strokeWidth={3} aria-hidden />
          </span>
          Accountable
        </Link>
        <nav className="tabs" aria-label="Sections">
          {SECTIONS.map((s) => (
            <NavLink
              key={s.to}
              to={s.to}
              end={s.end}
              className={({ isActive }) => (isActive ? "active" : undefined)}
            >
              {s.label}
            </NavLink>
          ))}
        </nav>
        <ModeToggle />
      </header>
      <main>
        <Outlet />
      </main>
    </div>
  );
}
