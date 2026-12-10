import { Check } from "lucide-react";
import { Link, NavLink, Outlet } from "react-router";
import { SearchBox } from "./SearchBox";
import { UserMenu } from "./UserMenu";

const SECTIONS = [
  { to: "/", label: "Dashboard", end: true },
  { to: "/organizations", label: "Organizations" },
  { to: "/contacts", label: "Contacts" },
  { to: "/deals", label: "Deals" },
  { to: "/pipeline", label: "Pipeline" },
];

/** Top bar: the wordmark, the five sections as pill tabs (mockup B), the search
 * box and the user menu (spec look-and-feel.md, Shell). */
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
        <SearchBox />
        <UserMenu />
      </header>
      <main>
        <Outlet />
      </main>
    </div>
  );
}
