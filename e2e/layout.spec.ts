import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { openSection } from "./helpers";

// R6: laid out for 1280px windows and usable down to 1024px. A 1024px window with a
// classic scrollbar (Windows) leaves about 1009px for the page, so both are checked.

const sidewaysScroll = (page: Page) =>
  page.evaluate(
    () =>
      document.documentElement.scrollWidth >
      document.documentElement.clientWidth,
  );

for (const width of [1024, 1009]) {
  test(`every section fits a ${width}px window without sideways scroll (R6)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    for (const section of [
      "Dashboard",
      "Organizations",
      "Contacts",
      "Deals",
      "Pipeline",
    ]) {
      await openSection(page, section);
      expect(await sidewaysScroll(page), section).toBe(false);
    }
  });
}
