// Light or dark mode (spec R60, concern 14). The inline script in index.html
// applies the stored mode before the first paint; this module keeps React in step.
import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type Mode = "light" | "dark";

export const THEME_KEY = "accountable-theme";

/** The remembered mode; anything missing, unknown or unreadable is light. */
export function readStoredMode(): Mode {
  try {
    return localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

/** Remembers the mode; if storage can't be written, it lasts for the visit. */
export function storeMode(mode: Mode) {
  try {
    localStorage.setItem(THEME_KEY, mode);
  } catch {
    // Private windows and blocked storage: the mode still applies until reload.
  }
}

export function applyMode(mode: Mode) {
  document.documentElement.dataset.theme = mode;
}

interface ModeState {
  mode: Mode;
  toggleMode: () => void;
}

const ModeContext = createContext<ModeState | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  // data-theme changes before React re-renders, so components that read the
  // tokens' values (the charts) see the new mode's colors as they render.
  const [mode, setMode] = useState(() => {
    const stored = readStoredMode();
    applyMode(stored);
    return stored;
  });
  const toggleMode = useCallback(() => {
    const next = mode === "dark" ? "light" : "dark";
    applyMode(next);
    storeMode(next);
    setMode(next);
  }, [mode]);
  const value = useMemo(() => ({ mode, toggleMode }), [mode, toggleMode]);
  return createElement(ModeContext.Provider, { value }, children);
}

export function useMode(): ModeState {
  const state = useContext(ModeContext);
  if (!state) throw new Error("useMode needs a ThemeProvider");
  return state;
}
