import { expect, resetData, test } from "./fixtures";
import { firstColumn, openSection } from "./helpers";

test.beforeAll(resetData);

test("add a lead with only a name, then edit them", async ({ page }) => {
  await openSection(page, "Contacts");
  await page.getByRole("button", { name: "Add contact" }).click();
  const panel = page.getByRole("dialog", { name: "Add contact" });
  await panel.getByLabel("Name").fill("Juniper Hale");
  await panel.getByRole("button", { name: "Add contact" }).click();
  await expect(panel).toBeHidden();

  await page
    .getByRole("searchbox", { name: "Search contacts" })
    .fill("juniper");
  const row = page.getByRole("row", { name: /Juniper Hale/ });
  await expect(row).toContainText("Lead");

  await page.getByRole("button", { name: "Edit Juniper Hale" }).click();
  const edit = page.getByRole("dialog", { name: "Edit Juniper Hale" });
  await edit.getByLabel("Status").selectOption("qualified");
  await edit.getByLabel("Organization").click();
  await page.getByPlaceholder("Search organizations").fill("Kestrel");
  await page.getByRole("option", { name: /Kestrel Labs/ }).click();
  await edit.getByRole("button", { name: "Save changes" }).click();
  await expect(row).toContainText("Qualified");
  await expect(row).toContainText("Kestrel Labs");
});

test("filter by status (R18)", async ({ page }) => {
  await openSection(page, "Contacts");
  const filter = page.getByRole("group", { name: "Filter by status" });
  for (const [button, tag] of [
    ["Leads", "Lead"],
    ["Qualified", "Qualified"],
    ["Customers", "Customer"],
  ]) {
    await filter
      .getByRole("button", { name: new RegExp(`^${button}`) })
      .click();
    const statuses = page.locator("table.table tbody tr td:nth-child(2)");
    await expect
      .poll(async () => [...new Set(await statuses.allInnerTexts())])
      .toEqual([tag]);
  }
  await filter.getByRole("button", { name: /^All/ }).click();
  await expect
    .poll(async () => (await firstColumn(page)).length)
    .toBeGreaterThan(30);
});

test("deleting a contact deletes their activities and keeps their deals (R31)", async ({
  page,
}) => {
  await openSection(page, "Contacts");
  await page.getByRole("button", { name: "Delete Lily Hughes" }).click();
  const confirm = page.getByRole("alertdialog", {
    name: "Delete Lily Hughes?",
  });
  await expect(confirm).toContainText(
    "1 activity will be deleted, including 1 shown on a deal.",
  );
  await expect(confirm).toContainText(
    "Their 3 deals will be kept, with no main contact.",
  );
  await confirm.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByRole("link", { name: "Lily Hughes" })).toHaveCount(0);

  await openSection(page, "Deals");
  await page
    .getByRole("searchbox", { name: "Search deals" })
    .fill("Online store rebuild");
  await expect(
    page.getByRole("row", { name: /Online store rebuild/ }),
  ).toContainText("None");
});

test("an unknown status in the address shows every contact", async ({
  page,
}) => {
  await page.goto("/contacts?status=nonsense");
  await expect(page.getByRole("heading", { name: "Contacts" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^All/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByRole("row")).not.toHaveCount(1);
});
