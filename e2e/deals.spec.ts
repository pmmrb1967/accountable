import { expect, resetData, test } from "./fixtures";
import { firstColumn, openSection } from "./helpers";

test.beforeAll(resetData);

test("add a deal with only a name and value, then edit it", async ({
  page,
}) => {
  await openSection(page, "Deals");
  await page.getByRole("button", { name: "Add deal" }).click();
  const panel = page.getByRole("dialog", { name: "Add deal" });
  await panel.getByRole("button", { name: "Add deal" }).click();
  await expect(panel.getByText("Enter a value in US dollars")).toBeVisible();
  await panel.getByLabel("Name", { exact: true }).fill("Solar roof survey");
  await panel.getByLabel("Value (USD)").fill("17500");
  await panel.getByRole("button", { name: "Add deal" }).click();
  await expect(panel).toBeHidden();

  await page.getByRole("searchbox", { name: "Search deals" }).fill("solar");
  const row = page.getByRole("row", { name: /Solar roof survey/ });
  await expect(row).toContainText("New");
  await expect(row).toContainText("$17,500 USD");
  await expect(row).toContainText("10%");
  await expect(row).toContainText("$1,750 USD");

  await page.getByRole("button", { name: "Edit Solar roof survey" }).click();
  const edit = page.getByRole("dialog", { name: "Edit Solar roof survey" });
  await edit.getByLabel("Stage").selectOption("proposal");
  await expect(edit.getByLabel("Probability (%)")).toHaveValue("50");
  await edit.getByRole("button", { name: "Save changes" }).click();
  await expect(row).toContainText("Proposal");
  await expect(row).toContainText("50%");
});

test("sort by value and by close date", async ({ page }) => {
  await openSection(page, "Deals");
  await page.getByRole("button", { name: "Value" }).click();
  expect((await firstColumn(page))[0]).toBe("Consulting retainer");
  await page.getByRole("button", { name: "Value" }).click();
  expect((await firstColumn(page))[0]).toBe("Fleet leasing");

  await page.getByRole("button", { name: "Close date" }).click();
  const dates = await page
    .locator("table.table tbody tr .close-date")
    .allInnerTexts();
  const parsed = dates.map((d) => Date.parse(d.replace("Late", "").trim()));
  expect(parsed).toEqual([...parsed].sort((a, b) => a - b));
});

test("late deals stand out (R19)", async ({ page }) => {
  await openSection(page, "Deals");
  await page
    .getByRole("searchbox", { name: "Search deals" })
    .fill("Booking portal");
  await expect(
    page.getByRole("row", { name: /Booking portal/ }).getByText("Late"),
  ).toBeVisible();
  await page
    .getByRole("searchbox", { name: "Search deals" })
    .fill("Compliance suite");
  await expect(
    page.getByRole("row", { name: /Compliance suite/ }).getByText("Late"),
  ).toHaveCount(0);
});

test("deleting a deal says its activities go (R32)", async ({ page }) => {
  await openSection(page, "Deals");
  await page.getByRole("button", { name: "Delete Team seats" }).click();
  const confirm = page.getByRole("alertdialog", { name: "Delete Team seats?" });
  await expect(confirm).toContainText(
    "Its 2 activities will be deleted, including stage changes.",
  );
  await confirm.getByRole("button", { name: "Delete" }).click();
  await page
    .getByRole("searchbox", { name: "Search deals" })
    .fill("Team seats");
  await expect(page.getByText('No deals match "Team seats"')).toBeVisible();
});
