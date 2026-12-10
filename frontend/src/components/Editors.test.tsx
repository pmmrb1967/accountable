import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { Contact, Deal, Organization } from "../api/types";
import { fail, fakeApi, renderPage } from "../test/render";
import { ContactEditor, DealEditor, OrganizationEditor } from "./Editors";
import { AUTHORED } from "../test/fixtures";

const ACME: Organization = {
  ...AUTHORED,
  id: 1,
  name: "Acme",
  website: null,
  industry: "Retail",
  notes: null,
};

const MAYA: Contact = {
  ...AUTHORED,
  id: 2,
  name: "Maya Singh",
  email: "maya@acme.test",
  phone: null,
  job_title: "Buyer",
  organization_id: 1,
  organization_name: "Acme",
  status: "lead",
};

const BIG_DEAL: Deal = {
  ...AUTHORED,
  id: 3,
  name: "Big deal",
  value: 12500,
  organization_id: 1,
  organization_name: "Acme",
  contact_id: 2,
  contact_name: "Maya Singh",
  stage: "proposal",
  probability: 50,
  close_date: null,
  position: 0,
  is_late: false,
  expected_revenue: 6250,
};

const LISTS = {
  "GET /organizations": [
    { ...ACME, contact_count: 1, open_deal_count: 1, open_value: 12500 },
  ],
  "GET /contacts": [MAYA],
};

const panel = (name: string) => screen.getByRole("dialog", { name });

describe("OrganizationEditor", () => {
  it("adds an organization", async () => {
    const onSaved = vi.fn();
    const onClose = vi.fn();
    const { calls } = fakeApi({
      "POST /organizations": (body: unknown) => ({
        id: 9,
        ...(body as object),
      }),
    });
    const user = userEvent.setup({ delay: null });
    renderPage(<OrganizationEditor open onClose={onClose} onSaved={onSaved} />);
    const form = panel("Add organization");
    await user.type(within(form).getByLabelText(/Name/), "Globex");
    await user.click(
      within(form).getByRole("button", { name: "Add organization" }),
    );
    expect(await screen.findByText("Added Globex")).toBeInTheDocument();
    expect(onSaved).toHaveBeenCalledWith(
      expect.objectContaining({ id: 9, name: "Globex" }),
    );
    expect(onClose).toHaveBeenCalled();
    expect(calls).toContainEqual(
      expect.objectContaining({ method: "POST", path: "/organizations" }),
    );
  });

  it("saves changes to an organization", async () => {
    const onClose = vi.fn();
    const { calls } = fakeApi({
      "PATCH /organizations/1": (body: unknown) => ({
        ...ACME,
        ...(body as object),
      }),
    });
    const user = userEvent.setup({ delay: null });
    renderPage(<OrganizationEditor open record={ACME} onClose={onClose} />);
    const form = panel("Edit Acme");
    await user.clear(within(form).getByLabelText(/Industry/));
    await user.type(within(form).getByLabelText(/Industry/), "Wholesale");
    await user.click(
      within(form).getByRole("button", { name: "Save changes" }),
    );
    expect(await screen.findByText("Changes saved")).toBeInTheDocument();
    expect(onClose).toHaveBeenCalled();
    expect(calls).toContainEqual({
      method: "PATCH",
      path: "/organizations/1",
      body: { name: "Acme", website: null, industry: "Wholesale", notes: null },
    });
  });

  it("keeps the form open with the error when saving fails", async () => {
    const onClose = vi.fn();
    fakeApi({ "POST /organizations": fail(409, "That name is taken") });
    const user = userEvent.setup({ delay: null });
    renderPage(<OrganizationEditor open onClose={onClose} />);
    const form = panel("Add organization");
    await user.type(within(form).getByLabelText(/Name/), "Acme");
    await user.click(
      within(form).getByRole("button", { name: "Add organization" }),
    );
    expect(
      await within(form).findByText("That name is taken"),
    ).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("closes from Cancel", async () => {
    const onClose = vi.fn();
    fakeApi({});
    const user = userEvent.setup({ delay: null });
    renderPage(<OrganizationEditor open onClose={onClose} />);
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalled();
  });
});

describe("ContactEditor", () => {
  it("adds a contact", async () => {
    const onSaved = vi.fn();
    const { calls } = fakeApi({
      ...LISTS,
      "POST /contacts": (body: unknown) => ({ ...MAYA, ...(body as object) }),
    });
    const user = userEvent.setup({ delay: null });
    renderPage(
      <ContactEditor
        open
        onClose={() => {}}
        onSaved={onSaved}
        defaults={{ organization_id: 1 }}
      />,
    );
    const form = panel("Add contact");
    await user.type(within(form).getByLabelText(/Name/), "Sam Lee");
    await user.click(within(form).getByRole("button", { name: "Add contact" }));
    expect(await screen.findByText("Added Sam Lee")).toBeInTheDocument();
    expect(onSaved).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Sam Lee" }),
    );
    expect(calls).toContainEqual(
      expect.objectContaining({
        method: "POST",
        path: "/contacts",
        body: expect.objectContaining({ name: "Sam Lee", status: "lead" }),
      }),
    );
  });

  it("saves changes to a contact, showing their organization", async () => {
    const { calls } = fakeApi({
      ...LISTS,
      "PATCH /contacts/2": (body: unknown) => ({
        ...MAYA,
        ...(body as object),
      }),
    });
    const user = userEvent.setup({ delay: null });
    renderPage(<ContactEditor open record={MAYA} onClose={() => {}} />);
    const form = panel("Edit Maya Singh");
    await waitFor(() =>
      expect(within(form).getByLabelText("Organization")).toHaveTextContent(
        "Acme",
      ),
    );
    await user.selectOptions(within(form).getByLabelText(/Status/), "customer");
    await user.click(
      within(form).getByRole("button", { name: "Save changes" }),
    );
    expect(await screen.findByText("Changes saved")).toBeInTheDocument();
    expect(calls).toContainEqual(
      expect.objectContaining({
        method: "PATCH",
        path: "/contacts/2",
        body: expect.objectContaining({ status: "customer" }),
      }),
    );
  });
});

describe("DealEditor", () => {
  it("adds a deal, leaving the probability to the server", async () => {
    const onSaved = vi.fn();
    const { calls } = fakeApi({
      ...LISTS,
      "POST /deals": (body: unknown) => ({ ...BIG_DEAL, ...(body as object) }),
    });
    const user = userEvent.setup({ delay: null });
    renderPage(
      <DealEditor
        open
        defaultStage="qualified"
        onClose={() => {}}
        onSaved={onSaved}
      />,
    );
    const form = panel("Add deal");
    await user.type(within(form).getByLabelText(/^Name/), "New deal");
    await user.type(within(form).getByLabelText(/Value/), "5000");
    await user.click(within(form).getByRole("button", { name: "Add deal" }));
    expect(await screen.findByText("Added New deal")).toBeInTheDocument();
    const post = calls.find((c) => c.method === "POST");
    expect(post?.body).toMatchObject({
      name: "New deal",
      value: 5000,
      stage: "qualified",
    });
    expect(post?.body).not.toHaveProperty("probability");
    expect(onSaved).toHaveBeenCalled();
  });

  it("sends a probability typed by hand", async () => {
    const { calls } = fakeApi({
      ...LISTS,
      "PATCH /deals/3": (body: unknown) => ({
        ...BIG_DEAL,
        ...(body as object),
      }),
    });
    const user = userEvent.setup({ delay: null });
    renderPage(<DealEditor open record={BIG_DEAL} onClose={() => {}} />);
    const form = panel("Edit Big deal");
    await user.clear(within(form).getByLabelText(/Probability/));
    await user.type(within(form).getByLabelText(/Probability/), "65");
    await user.click(
      within(form).getByRole("button", { name: "Save changes" }),
    );
    expect(await screen.findByText("Changes saved")).toBeInTheDocument();
    expect(calls.find((c) => c.method === "PATCH")?.body).toMatchObject({
      name: "Big deal",
      probability: 65,
    });
  });
});
