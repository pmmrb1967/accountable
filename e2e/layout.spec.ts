import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { openSection } from "./helpers";

// R6: laid out for 1280px windows and usable down to 1024px, with the Copilot panel
// open or closed (concern 31). Chrome here keeps its classic scrollbar, as on Windows,
// so the page gets the window's width less the scrollbar, as a person's would.
test.use({ launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] } });

const SECTIONS = [
  "Dashboard",
  "Organizations",
  "Contacts",
  "Deals",
  "Pipeline",
];

const sidewaysScroll = (page: Page) =>
  page.evaluate(
    () =>
      document.documentElement.scrollWidth >
      document.documentElement.clientWidth,
  );

/** Text in the stage blocks and column headers that doesn't fit its box. */
const clipped = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll(".band *, .column-head *")]
      .filter((e) => e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 1)
      .map((e) => e.textContent),
  );

async function openCopilot(page: Page) {
  await page.getByRole("button", { name: "Copilot", exact: true }).click();
  await expect(
    page.getByRole("complementary", { name: "Copilot" }),
  ).toBeVisible();
}

test("the browser shows a classic scrollbar, so the checks below are real", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openSection(page, "Deals");
  const width = await page.evaluate(() => document.documentElement.clientWidth);
  expect(width).toBeLessThan(1280);
});

for (const width of [1024, 1280]) {
  test(`every section fits a ${width}px window, with nothing cut off (R6)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    for (const section of SECTIONS) {
      await openSection(page, section);
      expect(await sidewaysScroll(page), section).toBe(false);
      expect(await clipped(page), section).toEqual([]);
    }
  });
}

test("with the Copilot docked at 1440px, nothing is cut off (concern 31)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openSection(page, "Dashboard");
  await openCopilot(page);
  for (const section of SECTIONS) {
    await openSection(page, section);
    expect(await sidewaysScroll(page), section).toBe(false);
    expect(await clipped(page), section).toEqual([]);
  }
});
