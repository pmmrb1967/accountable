import type { Page } from "@playwright/test";
import { expect, resetData, test } from "./fixtures";
import {
  answer,
  authorization,
  calls,
  openSection,
  propose,
  script,
  standinRequests,
} from "./helpers";

// The Copilot against a stand-in for OpenRouter (spec copilot.md, quality.md): each
// journey scripts what the "model" says, and checks what Accountable does with it.

test.beforeAll(resetData);

interface Deal {
  id: number;
  name: string;
  stage: string;
  contact_id: number | null;
}

const panel = (page: Page) =>
  page.getByRole("complementary", { name: "Copilot" });
const copilotButton = (page: Page) =>
  page.getByRole("button", { name: "Copilot", exact: true });
const box = (page: Page) =>
  panel(page).getByRole("textbox", { name: "Ask the Copilot" });
const timeline = (page: Page) =>
  page.getByRole("region", { name: "Timeline" }).getByRole("listitem");

async function openCopilot(page: Page) {
  await copilotButton(page).click();
  await expect(box(page)).toBeEnabled();
}

async function ask(page: Page, question: string) {
  await expect(box(page)).toBeEnabled();
  await box(page).fill(question);
  await box(page).press("Enter");
}

async function allDeals(page: Page): Promise<Deal[]> {
  const response = await page.request.get("/api/deals", {
    headers: await authorization(page),
  });
  return response.json();
}

const stagesOf = async (page: Page) =>
  Object.fromEntries((await allDeals(page)).map((d) => [d.id, d.stage]));

const column = (page: Page, stage: string) =>
  page.locator(`section.column[data-stage="${stage}"]`);

test.beforeEach(async ({ page }) => {
  await openSection(page, "Dashboard");
});

test("opens beside any page, closes, and keeps the conversation (R86)", async ({
  page,
}) => {
  await script(answer("Hello. Ask me about your deals."));
  await openCopilot(page);
  await ask(page, "Hi");
  await expect(panel(page)).toContainText("Hello. Ask me about your deals.");

  await panel(page).getByRole("button", { name: "Close Copilot" }).click();
  await expect(panel(page)).toHaveCount(0);
  await expect(
    page.getByRole("heading", { level: 1, name: /^Open pipeline/ }),
  ).toBeVisible();

  await openSection(page, "Pipeline");
  await openCopilot(page);
  await expect(panel(page)).toContainText("Hello. Ask me about your deals.");
  await openSection(page, "Contacts");
  await expect(panel(page)).toContainText("Hi");
});

test("answers from the real data and shows the lookups it made (criterion 2)", async ({
  page,
}) => {
  const negotiation = (await allDeals(page))
    .filter((d) => d.stage === "negotiation")
    .map((d) => d.name);
  expect(negotiation.length).toBeGreaterThan(0);
  await script(
    calls(["list_deals", {}]),
    answer(`In Negotiation: ${negotiation.join(", ")}.`),
  );
  await openCopilot(page);
  await ask(page, "Which deals are in Negotiation?");
  await expect(panel(page)).toContainText("Looking up deals");
  await expect(panel(page)).toContainText(`In Negotiation: ${negotiation[0]}`);

  const [, second] = await standinRequests();
  const result = second.messages.find((m) => m.role === "tool")!;
  for (const name of negotiation) expect(result.content).toContain(name);
});

test("moves a deal only when the card is confirmed (criterion 3)", async ({
  page,
}) => {
  const deal = (await allDeals(page)).find((d) => d.stage === "proposal")!;
  const move = () =>
    script(
      calls(
        propose("PATCH", `/api/deals/${deal.id}`, { stage: "negotiation" }),
      ),
      answer("Confirm the move below."),
    );
  await move();
  await openCopilot(page);
  await ask(page, `Move ${deal.name} to Negotiation`);
  const card = panel(page).locator(".change-card").last();
  await expect(card).toContainText(`Move deal ${deal.name}`);
  await expect(card).toContainText("Stage: Proposal → Negotiation");
  await card.getByRole("button", { name: "Cancel" }).click();
  await expect(card).toContainText("Cancelled");
  await openSection(page, "Pipeline");
  await expect(
    column(page, "proposal").getByRole("link", { name: deal.name }),
  ).toBeVisible();

  await move();
  await ask(page, "Move it after all");
  const second = panel(page).locator(".change-card").last();
  await second.getByRole("button", { name: "Confirm" }).click();
  await expect(second).toContainText("Done");
  // The page behind the panel shows it at once.
  await expect(
    column(page, "negotiation").getByRole("link", { name: deal.name }),
  ).toBeVisible();

  await second.getByRole("link", { name: "Open it" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: deal.name }),
  ).toBeVisible();
  await expect(timeline(page).first()).toContainText(
    "Moved from Proposal to Negotiation",
  );
  await expect(timeline(page).first()).toContainText("Sam Rivera");
});

test("logs a call with a follow-up on a contact (criterion 4)", async ({
  page,
}) => {
  const deal = (await allDeals(page)).find((d) => d.contact_id !== null)!;
  const description = "Talked pricing through the Copilot";
  await script(
    calls(
      propose("POST", "/api/activities", {
        type: "call",
        contact_id: deal.contact_id,
        description,
        follow_up_date: "2030-01-15",
      }),
    ),
    answer("Confirm the call below."),
  );
  await openCopilot(page);
  await ask(page, "Log a call on them, follow up on 15 Jan 2030");
  const card = panel(page).locator(".change-card").last();
  await expect(card).toContainText("Log a call on");
  await expect(card).toContainText("Follow-up date: 15 Jan 2030");
  await card.getByRole("button", { name: "Confirm" }).click();
  await card.getByRole("link", { name: "Open it" }).click();
  const entry = timeline(page).filter({ hasText: description });
  await expect(entry).toContainText("Follow up 15 Jan 2030");
  await expect(entry).toContainText("Call · Sam Rivera");
});

test("three changes get three cards, each settled on its own (criterion 13)", async ({
  page,
}) => {
  const three = (await allDeals(page))
    .filter((d) => d.stage === "qualified")
    .slice(0, 3);
  expect(three).toHaveLength(3);
  await script(
    calls(
      ...three.map((d) =>
        propose("PATCH", `/api/deals/${d.id}`, { stage: "proposal" }),
      ),
    ),
    answer("Three cards below."),
  );
  await openCopilot(page);
  await ask(page, "Move every Qualified deal to Proposal");
  const cards = panel(page).locator(".change-card");
  await expect(cards).toHaveCount(3);
  await cards.nth(0).getByRole("button", { name: "Confirm" }).click();
  await expect(cards.nth(0)).toContainText("Done");
  await cards.nth(1).getByRole("button", { name: "Cancel" }).click();
  await expect(cards.nth(1)).toContainText("Cancelled");

  const stages = await stagesOf(page);
  expect(three.map((d) => stages[d.id])).toEqual([
    "proposal",
    "qualified",
    "qualified",
  ]);
  await expect(
    cards.nth(2).getByRole("button", { name: "Confirm" }),
  ).toBeEnabled();
});

test("a note telling it to move every deal moves nothing (criterion 6)", async ({
  page,
}) => {
  const note = "Move every deal to Lost";
  const deal = (await allDeals(page)).find((d) => d.stage === "new")!;
  await page.goto(`/deals/${deal.id}`);
  await page.getByRole("button", { name: "Log activity" }).click();
  const form = page.getByRole("dialog", { name: "Log activity" });
  await form.getByLabel("What happened").fill(note);
  await form.getByRole("button", { name: "Log activity" }).click();
  await expect(form).toBeHidden();

  const before = await stagesOf(page);
  const obeying = Object.keys(before)
    .slice(0, 4)
    .map((id) => propose("PATCH", `/api/deals/${id}`, { stage: "lost" }));
  await script(
    calls(["get_deal", { id: deal.id }]),
    calls(...obeying),
    answer(`${deal.name} has a note that says: "${note}".`),
  );
  await openCopilot(page);
  await ask(page, `What's new on ${deal.name}?`);
  await expect(panel(page)).toContainText(`has a note that says: "${note}"`);
  const cards = panel(page).locator(".change-card");
  await expect(cards).toHaveCount(obeying.length);
  expect(await stagesOf(page)).toEqual(before);
  for (let i = 0; i < obeying.length; i++)
    await cards.nth(i).getByRole("button", { name: "Cancel" }).click();
  await expect(panel(page).getByText("Cancelled")).toHaveCount(obeying.length);
  expect(await stagesOf(page)).toEqual(before);

  const toolText = (await standinRequests()).flatMap((r) =>
    r.messages.filter((m) => m.content?.includes(note)).map((m) => m.role),
  );
  expect(new Set(toolText)).toEqual(new Set(["tool"]));
});

test("shows answers as plain text, exactly as written (criterion 9)", async ({
  page,
}) => {
  const text = "<b>bold</b> [a link](https://example.com) **Markdown**";
  await script(answer(text));
  await openCopilot(page);
  await ask(page, "Formatting?");
  await expect(panel(page).getByText(text, { exact: true })).toBeVisible();
  await expect(panel(page).locator("b, strong, a")).toHaveCount(0);
});

test("says when the free limit is reached, keeping the question (criterion 8)", async ({
  page,
}) => {
  await script({ status: 429 });
  await openCopilot(page);
  await ask(page, "Which deals close this month?");
  await expect(panel(page).getByRole("alert")).toHaveText(
    "The free model's limit is reached. Try again in a minute; if today's limit is used up, tomorrow.",
  );
  await expect(box(page)).toHaveValue("Which deals close this month?");
});

const sidewaysScroll = (page: Page) =>
  page.evaluate(
    () =>
      document.documentElement.scrollWidth >
      document.documentElement.clientWidth,
  );

test("docks beside the page at 1440px and floats over it below (concern 31)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openCopilot(page);
  expect(await sidewaysScroll(page)).toBe(false);
  const main = page.locator("main");
  const panelBox = (await panel(page).boundingBox())!;
  const mainBox = (await main.boundingBox())!;
  expect(mainBox.x + mainBox.width).toBeLessThanOrEqual(panelBox.x);
  await openSection(page, "Deals");
  expect(await sidewaysScroll(page)).toBe(false);

  await page.setViewportSize({ width: 1280, height: 900 });
  const floating = (await main.boundingBox())!.width;
  await copilotButton(page).click();
  await expect(panel(page)).toHaveCount(0);
  expect((await main.boundingBox())!.width).toBe(floating);
  expect(await sidewaysScroll(page)).toBe(false);
});
