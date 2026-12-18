import { Check } from "lucide-react";
import { Link, NavLink, Outlet } from "react-router";
import { CopilotButton } from "./copilot/CopilotButton";
import { useCopilot } from "./copilot/CopilotContext";
import { CopilotPanel } from "./copilot/CopilotPanel";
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
 * box, the Copilot button and the user menu (spec look-and-feel.md, Shell). The
 * Copilot panel docks beside the page in wide windows and floats over it in
 * narrower ones (copilot.md, concern 31). */
export function AppShell() {
  const { open } = useCopilot();
  return (
    <div className={open ? "shell copilot-open" : "shell"}>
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
        <CopilotButton />
        <UserMenu />
      </header>
      <main>
        <Outlet />
      </main>
      {open && <CopilotPanel />}
    </div>
  );
}
