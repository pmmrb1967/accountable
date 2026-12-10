import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AUTHORED } from "../test/fixtures";
import { Attribution } from "./Attribution";

describe("Attribution", () => {
  it("says who added a record and when (R80)", () => {
    render(
      <Attribution
        record={{ ...AUTHORED, created_at: "2026-12-03T10:00:00" }}
      />,
    );
    expect(screen.getByText("Added by Sam Rivera on 3 Dec 2026")).toBeVisible();
    expect(screen.queryByText(/Last changed/)).not.toBeInTheDocument();
  });

  it("adds who changed it last, once someone has", () => {
    render(
      <Attribution
        record={{
          ...AUTHORED,
          created_at: "2026-12-03T10:00:00",
          updated_at: "2026-12-05T10:00:00+00:00",
          updated_by_name: "Alex Chen",
        }}
      />,
    );
    expect(
      screen.getByText(
        "Added by Sam Rivera on 3 Dec 2026 · Last changed by Alex Chen on 5 Dec 2026",
      ),
    ).toBeVisible();
  });

  it("says Sample data for records nobody added (concern 25)", () => {
    render(
      <Attribution record={{ ...AUTHORED, created_by_name: "Sample data" }} />,
    );
    expect(screen.getByText(/^Added by Sample data on/)).toBeVisible();
  });
});
