import { expect, resetData, test } from "./fixtures";
import { firstColumn, openSection } from "./helpers";

test.beforeAll(resetData);

test("add, find, edit and delete an organization", async ({ page }) => {
  await openSection(page, "Organizations");

  // Add with only a name (R15).
  await page.getByRole("button", { name: "Add organization" }).click();
  const panel = page.getByRole("dialog", { name: "Add organization" });
  await panel.getByRole("button", { name: "Add organization" }).click();
  await expect(panel.getByText("Enter a name")).toBeVisible();
  await panel.getByLabel("Name").fill("Granite Peak Builders");
  await panel.getByLabel("Industry").fill("Construction");
  await panel.getByRole("button", { name: "Add organization" }).click();
  await expect(panel).toBeHidden();

  // Find it by searching (R13), and it's still there after a refresh (R4).
  await page.reload();
  await page
    .getByRole("searchbox", { name: "Search organizations" })
    .fill("granite");
  expect(await firstColumn(page)).toEqual(["Granite Peak Builders"]);

  // Edit (R16).
  await page
    .getByRole("button", { name: "Edit Granite Peak Builders" })
    .click();
  const edit = page.getByRole("dialog", { name: "Edit Granite Peak Builders" });
  await edit.getByLabel("Industry").fill("Building");
  await edit.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("cell", { name: "Building" })).toBeVisible();

  // Delete asks first (R17).
  await page
    .getByRole("button", { name: "Delete Granite Peak Builders" })
    .click();
  const confirm = page.getByRole("alertdialog", {
    name: "Delete Granite Peak Builders?",
  });
  await expect(confirm).toContainText("No contacts or deals are linked to it.");
  await confirm.getByRole("button", { name: "Delete" }).click();
  await expect(
    page.getByText('No organizations match "granite"'),
  ).toBeVisible();
});

test("sort by clicking a heading", async ({ page }) => {
  await openSection(page, "Organizations");
  await page.getByRole("button", { name: "Name" }).click();
  const asc = await firstColumn(page);
  expect(asc).toEqual([...asc].sort((a, b) => a.localeCompare(b)));
  await page.getByRole("button", { name: "Name" }).click();
  expect(await firstColumn(page)).toEqual([...asc].reverse());
});

test("deleting an organization keeps its contacts and deals (R30)", async ({
  page,
}) => {
  await openSection(page, "Organizations");
  await page
    .getByRole("button", { name: "Delete Pinecrest Outfitters" })
    .click();
  const confirm = page.getByRole("alertdialog", {
    name: "Delete Pinecrest Outfitters?",
  });
  await expect(confirm).toContainText(
    "Its 2 contacts and 3 deals will be kept, with no organization.",
  );
  await confirm.getByRole("button", { name: "Delete" }).click();
  await expect(
    page.getByRole("link", { name: "Pinecrest Outfitters" }),
  ).toHaveCount(0);

  await openSection(page, "Contacts");
  await page
    .getByRole("searchbox", { name: "Search contacts" })
    .fill("Lily Hughes");
  await expect(page.getByRole("row", { name: /Lily Hughes/ })).toContainText(
    "None",
  );

  await openSection(page, "Deals");
  await page
    .getByRole("searchbox", { name: "Search deals" })
    .fill("Mobile app");
  await expect(page.getByRole("row", { name: /Mobile app/ })).toBeVisible();
});
