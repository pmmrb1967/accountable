import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { SignInError, WRONG_PASSWORD } from "../auth/types";
import { fakeSession, renderPage } from "../test/render";
import { SignIn } from "./SignIn";

function show(overrides = {}) {
  const session = fakeSession({ status: "signed-out", ...overrides });
  renderPage(<SignIn />, { session });
  return session;
}

describe("SignIn", () => {
  it("asks for an email and a password (R64)", () => {
    show({ mode: "supabase" });
    expect(screen.getByRole("heading", { name: "Sign in" })).toBeVisible();
    expect(screen.getByLabelText("Email")).toHaveAttribute("type", "email");
    expect(screen.getByLabelText("Password")).toHaveAttribute(
      "type",
      "password",
    );
    expect(
      screen.getByText("No account? Ask whoever runs Accountable to add you."),
    ).toBeVisible();
    expect(screen.queryByText(/Local sign-in/)).not.toBeInTheDocument();
  });

  it("shows how to sign in locally only in local mode (R70)", () => {
    show({ mode: "local" });
    expect(
      screen.getByText(
        "Local sign-in. Use sam@accountable.example with the password accountable.",
      ),
    ).toBeVisible();
  });

  it("signs in with what was typed", async () => {
    const session = show();
    const user = userEvent.setup({ delay: null });
    await user.click(screen.getByLabelText("Email"));
    await user.paste(" sam@accountable.example ");
    await user.click(screen.getByLabelText("Password"));
    await user.paste("accountable");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(session.signIn).toHaveBeenCalledWith(
      "sam@accountable.example",
      "accountable",
    );
  });

  it("says when the email and password don't match", async () => {
    show({
      signIn: vi.fn().mockRejectedValue(new SignInError(WRONG_PASSWORD)),
    });
    const user = userEvent.setup({ delay: null });
    await user.click(screen.getByLabelText("Email"));
    await user.paste("sam@accountable.example");
    await user.click(screen.getByLabelText("Password"));
    await user.paste("wrong");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "That email and password don't match.",
    );
    expect(screen.getByRole("button", { name: "Sign in" })).toBeEnabled();
  });

  it("asks for both fields before trying", async () => {
    const session = show();
    const user = userEvent.setup({ delay: null });
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Enter your email and password.",
    );
    expect(session.signIn).not.toHaveBeenCalled();
  });

  it("says when the session ended (R66)", () => {
    show({ ended: true });
    expect(screen.getByRole("status")).toHaveTextContent(
      "Your session ended. Sign in again.",
    );
  });
});
