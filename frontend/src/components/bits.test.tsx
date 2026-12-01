import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  LateTag,
  LoadError,
  Loading,
  Money,
  StageTag,
  StatusTag,
} from "./bits";

describe("display bits", () => {
  it("shows money in full or in short", () => {
    render(
      <>
        <Money value={68500} />
        <Money value={68500} compact />
      </>,
    );
    expect(screen.getByText("$68,500 USD")).toBeInTheDocument();
    expect(screen.getByText("$68.5K USD")).toBeInTheDocument();
  });

  it("names stages, including lost ones", () => {
    render(
      <>
        <StageTag stage="proposal" />
        <StageTag stage="lost" />
      </>,
    );
    expect(screen.getByText("Proposal")).toBeInTheDocument();
    expect(screen.getByText("Lost")).toBeInTheDocument();
  });

  it("names a contact's status", () => {
    render(<StatusTag status="customer" />);
    expect(screen.getByText("Customer")).toBeInTheDocument();
  });

  it("marks late deals", () => {
    render(<LateTag />);
    expect(screen.getByText("Late")).toBeInTheDocument();
  });

  it("says when a page is loading or failed to load", () => {
    render(
      <>
        <Loading />
        <LoadError error={new Error("Server error")} />
      </>,
    );
    expect(screen.getByText("Loading…")).toBeInTheDocument();
    expect(
      screen.getByText("Couldn't load this page: Server error"),
    ).toBeInTheDocument();
  });
});
