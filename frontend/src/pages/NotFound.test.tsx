import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderPage } from "../test/render";
import { NotFound } from "./NotFound";

describe("NotFound", () => {
  it("says the page doesn't exist and links back to the dashboard", () => {
    renderPage(<NotFound />, { path: "/nowhere" });
    expect(
      screen.getByRole("heading", { name: "Page not found" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Go to the dashboard" }),
    ).toHaveAttribute("href", "/");
  });
});
