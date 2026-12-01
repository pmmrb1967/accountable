import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, vi } from "vitest";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  // Toasts outlive a test; clear them so the next one starts with none.
  toast.dismiss();
  // The mode lives in storage and on <html>, which outlive a test too.
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});
