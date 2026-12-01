import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  THEME_KEY,
  ThemeProvider,
  applyMode,
  readStoredMode,
  storeMode,
  useMode,
} from "./theme";

const shownMode = () => document.documentElement.dataset.theme;

describe("theme", () => {
  afterEach(() => vi.restoreAllMocks());

  it("is light when nothing is stored", () => {
    expect(readStoredMode()).toBe("light");
  });

  it("reads a stored dark choice", () => {
    localStorage.setItem(THEME_KEY, "dark");
    expect(readStoredMode()).toBe("dark");
  });

  it("is light when the stored value is unknown", () => {
    localStorage.setItem(THEME_KEY, "sepia");
    expect(readStoredMode()).toBe("light");
  });

  it("is light when storage can't be read", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(readStoredMode()).toBe("light");
  });

  it("shows the mode on the page", () => {
    applyMode("dark");
    expect(shownMode()).toBe("dark");
    applyMode("light");
    expect(shownMode()).toBe("light");
  });

  it("remembers the choice under accountable-theme", () => {
    storeMode("dark");
    expect(localStorage.getItem("accountable-theme")).toBe("dark");
  });

  it("starts from the stored choice and switches", () => {
    localStorage.setItem(THEME_KEY, "dark");
    const { result } = renderHook(useMode, { wrapper: ThemeProvider });
    expect(result.current.mode).toBe("dark");
    expect(shownMode()).toBe("dark");
    act(() => result.current.toggleMode());
    expect(result.current.mode).toBe("light");
    expect(shownMode()).toBe("light");
    expect(localStorage.getItem(THEME_KEY)).toBe("light");
  });

  it("still switches for the visit when storage can't be written", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("full");
    });
    const { result } = renderHook(useMode, { wrapper: ThemeProvider });
    act(() => result.current.toggleMode());
    expect(result.current.mode).toBe("dark");
    expect(shownMode()).toBe("dark");
  });
});
