// Light, Dark or System (spec R60, concerns 14 and 21). The inline script in
// index.html applies the stored choice before the first paint; this module keeps
// React in step, and follows the device while System is chosen.
import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

/** What the page shows. */
export type Mode = "light" | "dark";
/** What the person chose in the user menu. */
export type Choice = Mode | "system";

export const THEME_KEY = "accountable-theme";
export const CHOICES: readonly Choice[] = ["light", "dark", "system"];
const DARK_QUERY = "(prefers-color-scheme: dark)";

/** The remembered choice; anything missing, unknown or unreadable is Light. */
export function readStoredChoice(): Choice {
  try {
    const stored = localStorage.getItem(THEME_KEY);
    return CHOICES.find((c) => c === stored) ?? "light";
  } catch {
    return "light";
  }
}

/** Remembers the choice; if storage can't be written, it lasts for the visit. */
export function storeChoice(choice: Choice) {
  try {
    localStorage.setItem(THEME_KEY, choice);
  } catch {
    // Private windows and blocked storage: the choice still applies until reload.
  }
}

function darkQuery(): MediaQueryList | null {
  return typeof window.matchMedia === "function"
    ? window.matchMedia(DARK_QUERY)
    : null;
}

/** The device's light or dark setting; light when the browser can't say. */
export function deviceMode(): Mode {
  return darkQuery()?.matches ? "dark" : "light";
}

export function resolveMode(choice: Choice): Mode {
  return choice === "system" ? deviceMode() : choice;
}

export function applyMode(mode: Mode) {
  document.documentElement.dataset.theme = mode;
}

interface ThemeState {
  choice: Choice;
  mode: Mode;
  setChoice: (choice: Choice) => void;
}

const ThemeContext = createContext<ThemeState | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  // data-theme changes before React re-renders, so components that read the
  // tokens' values (the charts) see the new mode's colors as they render.
  const [choice, setChoiceState] = useState<Choice>(readStoredChoice);
  const [mode, setMode] = useState<Mode>(() => {
    const first = resolveMode(readStoredChoice());
    applyMode(first);
    return first;
  });

  const setChoice = useCallback((next: Choice) => {
    const nextMode = resolveMode(next);
    applyMode(nextMode);
    storeChoice(next);
    setChoiceState(next);
    setMode(nextMode);
  }, []);

  // While System is chosen, follow the device when its setting changes.
  useEffect(() => {
    if (choice !== "system") return;
    const query = darkQuery();
    if (!query) return;
    const follow = () => {
      const next = query.matches ? "dark" : "light";
      applyMode(next);
      setMode(next);
    };
    query.addEventListener("change", follow);
    return () => query.removeEventListener("change", follow);
  }, [choice]);

  const value = useMemo(
    () => ({ choice, mode, setChoice }),
    [choice, mode, setChoice],
  );
  return createElement(ThemeContext.Provider, { value }, children);
}

export function useMode(): ThemeState {
  const state = useContext(ThemeContext);
  if (!state) throw new Error("useMode needs a ThemeProvider");
  return state;
}
