import { describe, expect, it } from "vitest";
import { initials } from "./initials";

describe("initials", () => {
  it.each([
    ["Sam Rivera", "SR"],
    ["Jo", "J"],
    ["  ana maria da silva ", "AS"],
    ["Émile Zola", "ÉZ"],
    ["jo@accountable.example", "J"],
    ["sam.rivera@accountable.example", "SR"],
    ["", "?"],
  ])("%s gives %s", (name, expected) => {
    expect(initials(name)).toBe(expected);
  });
});
