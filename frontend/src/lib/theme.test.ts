import { act, renderHook } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  THEME_KEY,
  ThemeProvider,
  applyMode,
  readStoredChoice,
  resolveMode,
  storeChoice,
  useMode,
} from "./theme";

const shownMode = () => document.documentElement.dataset.theme;

/** A device set to dark or light, which can change while the app is open. */
function fakeDevice(dark: boolean) {
  const listeners = new Set<() => void>();
  const query = {
    get matches() {
      return dark;
    },
    addEventListener: (_: string, l: () => void) => listeners.add(l),
    removeEventListener: (_: string, l: () => void) => listeners.delete(l),
  };
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => query),
  );
  return {
    set(next: boolean) {
      dark = next;
      listeners.forEach((l) => l());
    },
    listeners,
  };
}

const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(resolve(here, "../../index.html"), "utf8");
const inlineScript = html.match(/<script>([\s\S]*?)<\/script>/)![1];

describe("theme", () => {
  afterEach(() => vi.restoreAllMocks());

  it("is Light when nothing is stored (concern 21)", () => {
    expect(readStoredChoice()).toBe("light");
  });

  it.each(["light", "dark", "system"] as const)("reads a stored %s", (c) => {
    localStorage.setItem(THEME_KEY, c);
    expect(readStoredChoice()).toBe(c);
  });

  it("is Light when the stored value is unknown", () => {
    localStorage.setItem(THEME_KEY, "sepia");
    expect(readStoredChoice()).toBe("light");
  });

  it("is Light when storage can't be read", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(readStoredChoice()).toBe("light");
  });

  it("remembers the choice under accountable-theme", () => {
    storeChoice("system");
    expect(localStorage.getItem("accountable-theme")).toBe("system");
  });

  it("resolves System from the device, and light when it can't say", () => {
    fakeDevice(true);
    expect(resolveMode("system")).toBe("dark");
    fakeDevice(false);
    expect(resolveMode("system")).toBe("light");
    vi.stubGlobal("matchMedia", undefined);
    expect(resolveMode("system")).toBe("light");
    expect(resolveMode("dark")).toBe("dark");
  });

  it("shows the mode on the page", () => {
    applyMode("dark");
    expect(shownMode()).toBe("dark");
  });

  it("starts from the stored choice and switches at once (R60)", () => {
    localStorage.setItem(THEME_KEY, "dark");
    const { result } = renderHook(useMode, { wrapper: ThemeProvider });
    expect(result.current).toMatchObject({ choice: "dark", mode: "dark" });
    expect(shownMode()).toBe("dark");
    act(() => result.current.setChoice("light"));
    expect(result.current).toMatchObject({ choice: "light", mode: "light" });
    expect(shownMode()).toBe("light");
    expect(localStorage.getItem(THEME_KEY)).toBe("light");
  });

  it("follows the device while System is chosen, and stops after", () => {
    const device = fakeDevice(false);
    const { result } = renderHook(useMode, { wrapper: ThemeProvider });
    act(() => result.current.setChoice("system"));
    expect(result.current.mode).toBe("light");
    act(() => device.set(true));
    expect(result.current.mode).toBe("dark");
    expect(shownMode()).toBe("dark");
    act(() => result.current.setChoice("light"));
    expect(device.listeners.size).toBe(0);
    act(() => device.set(false));
    act(() => device.set(true));
    expect(shownMode()).toBe("light");
  });

  it("still switches for the visit when storage can't be written", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("full");
    });
    const { result } = renderHook(useMode, { wrapper: ThemeProvider });
    act(() => result.current.setChoice("dark"));
    expect(result.current.mode).toBe("dark");
    expect(shownMode()).toBe("dark");
  });

  it.each([
    [null, false],
    ["light", true],
    ["dark", false],
    ["system", true],
    ["system", false],
    ["sepia", true],
  ])(
    "the first-paint script agrees with this module: stored %s, device dark %s",
    (stored, deviceDark) => {
      fakeDevice(deviceDark);
      if (stored) localStorage.setItem(THEME_KEY, stored);
      new Function(inlineScript)();
      expect(shownMode()).toBe(resolveMode(readStoredChoice()));
    },
  );
});
