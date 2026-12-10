import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { Deal } from "../../api/types";
import { ContactForm } from "./ContactForm";
import { DealForm } from "./DealForm";
import { OrganizationForm } from "./OrganizationForm";

describe("OrganizationForm", () => {
  it("needs a name before saving", async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup({ delay: null });
    render(<OrganizationForm onSubmit={onSubmit} onCancel={() => {}} />);
    await user.click(screen.getByRole("button", { name: "Add organization" }));
    expect(await screen.findByText("Enter a name")).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("saves with empty optional fields as null", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const user = userEvent.setup({ delay: null });
    render(<OrganizationForm onSubmit={onSubmit} onCancel={() => {}} />);
    await user.type(screen.getByLabelText(/Name/), "Acme");
    await user.click(screen.getByRole("button", { name: "Add organization" }));
    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        name: "Acme",
        website: null,
        industry: null,
        notes: null,
      }),
    );
  });

  it("says Save changes when editing", () => {
    render(
      <OrganizationForm
        initial={{
          name: "Acme",
          website: null,
          industry: "Retail",
          notes: null,
        }}
        onSubmit={() => {}}
        onCancel={() => {}}
      />,
    );
    expect(
      screen.getByRole("button", { name: "Save changes" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Industry/)).toHaveValue("Retail");
  });
});

describe("ContactForm", () => {
  it("needs a name and defaults to Lead", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const user = userEvent.setup({ delay: null });
    render(
      <ContactForm
        organizations={[]}
        onSubmit={onSubmit}
        onCancel={() => {}}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Add contact" }));
    expect(await screen.findByText("Enter a name")).toBeInTheDocument();
    await user.type(screen.getByLabelText(/Name/), "Maya Singh");
    await user.click(screen.getByRole("button", { name: "Add contact" }));
    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        name: "Maya Singh",
        email: null,
        phone: null,
        job_title: null,
        organization_id: null,
        status: "lead",
      }),
    );
  });
});

describe("DealForm", () => {
  const props = { organizations: [], contacts: [], onCancel: () => {} };

  it("needs a name and a value", async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup({ delay: null });
    render(<DealForm {...props} onSubmit={onSubmit} />);
    await user.click(screen.getByRole("button", { name: "Add deal" }));
    expect(await screen.findByText("Enter a name")).toBeInTheDocument();
    expect(screen.getByText("Enter a value in US dollars")).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("starts at the given stage with its probability, leaving probability to the server", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const user = userEvent.setup({ delay: null });
    render(<DealForm {...props} defaultStage="proposal" onSubmit={onSubmit} />);
    expect(screen.getByLabelText(/Probability/)).toHaveValue(50);
    await user.type(screen.getByLabelText(/^Name/), "Big deal");
    await user.type(screen.getByLabelText(/Value/), "12500");
    await user.click(screen.getByRole("button", { name: "Add deal" }));
    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "Big deal",
          value: 12500,
          stage: "proposal",
          probability: null,
        }),
      ),
    );
  });

  it("fills the new stage's probability when the stage changes", async () => {
    const user = userEvent.setup({ delay: null });
    render(<DealForm {...props} onSubmit={() => {}} />);
    await user.selectOptions(screen.getByLabelText(/Stage/), "negotiation");
    expect(screen.getByLabelText(/Probability/)).toHaveValue(75);
  });

  it("sends a probability typed by hand, even with a stage change (concern 7)", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const user = userEvent.setup({ delay: null });
    const deal = {
      name: "D",
      value: 1000,
      stage: "proposal",
      probability: 50,
      close_date: null,
      organization_id: null,
      contact_id: null,
    } as Pick<
      Deal,
      | "name"
      | "value"
      | "stage"
      | "probability"
      | "close_date"
      | "organization_id"
      | "contact_id"
    >;
    render(<DealForm {...props} initial={deal} onSubmit={onSubmit} />);
    await user.selectOptions(screen.getByLabelText(/Stage/), "negotiation");
    const prob = screen.getByLabelText(/Probability/);
    await user.clear(prob);
    await user.type(prob, "60");
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ stage: "negotiation", probability: 60 }),
      ),
    );
  });

  it("leaves out an unchanged close date when editing, so Won sets today (R34)", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const user = userEvent.setup({ delay: null });
    const deal = {
      name: "D",
      value: 1000,
      stage: "negotiation",
      probability: 75,
      close_date: "2027-01-10",
      organization_id: null,
      contact_id: null,
    } as Pick<
      Deal,
      | "name"
      | "value"
      | "stage"
      | "probability"
      | "close_date"
      | "organization_id"
      | "contact_id"
    >;
    render(<DealForm {...props} initial={deal} onSubmit={onSubmit} />);
    await user.selectOptions(screen.getByLabelText(/Stage/), "won");
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0]).not.toHaveProperty("close_date");
  });

  it("sends a close date the user changed when editing", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const user = userEvent.setup({ delay: null });
    const deal = {
      name: "D",
      value: 1000,
      stage: "negotiation",
      probability: 75,
      close_date: "2027-01-10",
      organization_id: null,
      contact_id: null,
    } as Pick<
      Deal,
      | "name"
      | "value"
      | "stage"
      | "probability"
      | "close_date"
      | "organization_id"
      | "contact_id"
    >;
    render(<DealForm {...props} initial={deal} onSubmit={onSubmit} />);
    await user.selectOptions(screen.getByLabelText(/Stage/), "won");
    const close = screen.getByLabelText(/Close date/);
    await user.clear(close);
    await user.type(close, "2026-11-20");
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ stage: "won", close_date: "2026-11-20" }),
      ),
    );
  });

  it("sends a close date re-typed to the same day when editing", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const user = userEvent.setup({ delay: null });
    const deal = {
      name: "D",
      value: 1000,
      stage: "negotiation",
      probability: 75,
      close_date: "2026-11-20",
      organization_id: null,
      contact_id: null,
    } as Pick<
      Deal,
      | "name"
      | "value"
      | "stage"
      | "probability"
      | "close_date"
      | "organization_id"
      | "contact_id"
    >;
    render(<DealForm {...props} initial={deal} onSubmit={onSubmit} />);
    await user.selectOptions(screen.getByLabelText(/Stage/), "won");
    const close = screen.getByLabelText(/Close date/);
    await user.clear(close);
    await user.type(close, "2026-11-20");
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ stage: "won", close_date: "2026-11-20" }),
      ),
    );
  });

  it("rejects a negative value", async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup({ delay: null });
    render(<DealForm {...props} onSubmit={onSubmit} />);
    await user.type(screen.getByLabelText(/^Name/), "D");
    await user.type(screen.getByLabelText(/Value/), "-5");
    await user.click(screen.getByRole("button", { name: "Add deal" }));
    expect(
      await screen.findByText("Enter a value in US dollars"),
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
