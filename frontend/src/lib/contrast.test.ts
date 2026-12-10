import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// WCAG AA (spec concern 16): every token pair used for text, and the chart
// marks that carry no label of their own, checked in each mode.

const here = dirname(fileURLToPath(import.meta.url));
const css = readFileSync(resolve(here, "../styles/global.css"), "utf8");

type Rgba = [number, number, number, number];

function tokenBlock(selector: string): Map<string, string> {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`No ${selector} block in global.css`);
  const body = css.slice(start, css.indexOf("}", start));
  const tokens = new Map<string, string>();
  for (const [, name, value] of body.matchAll(/(--[\w-]+):\s*([^;]+);/g))
    tokens.set(name, value.trim());
  return tokens;
}

function parseColor(value: string): Rgba {
  const hex = value.match(/^#([0-9a-f]{6})$/i);
  if (hex) {
    const n = parseInt(hex[1], 16);
    return [n >> 16, (n >> 8) & 255, n & 255, 1];
  }
  const rgba = value.match(/^rgba?\(([^)]+)\)$/);
  if (!rgba) throw new Error(`Not a color: ${value}`);
  const [r, g, b, a = 1] = rgba[1].split(",").map(Number);
  return [r, g, b, a];
}

/** A translucent color as it shows over an opaque surface. */
function over([r, g, b, a]: Rgba, [sr, sg, sb]: Rgba): Rgba {
  const mix = (c: number, s: number) => c * a + s * (1 - a);
  return [mix(r, sr), mix(g, sg), mix(b, sb), 1];
}

function luminance([r, g, b]: Rgba): number {
  const linear = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

function contrast(tokens: Map<string, string>, fg: string, bg: string) {
  const color = (name: string) => {
    const value = tokens.get(name);
    if (!value) throw new Error(`No token ${name}`);
    return parseColor(value);
  };
  const surface = color(bg);
  const [hi, lo] = [
    luminance(over(color(fg), surface)),
    luminance(surface),
  ].sort((a, b) => b - a);
  return (hi + 0.05) / (lo + 0.05);
}

const STAGES = ["new", "qualified", "proposal", "negotiation", "won", "lost"];
const STATUSES = ["lead", "qualified", "customer"];

/** [text, the surface it sits on] */
const TEXT_PAIRS: [string, string][] = [
  ...["--ink", "--ink-2", "--ink-3"].flatMap((ink) =>
    ["--bg", "--panel", "--soft"].map((s): [string, string] => [ink, s]),
  ),
  ["--ink-2", "--lane"],
  ["--ink", "--lane-hover"],
  ["--ink", "--ink-tint"],
  ["--ink-2", "--ink-tint"],
  ["--on-ink", "--ink"],
  ["--on-sea-green", "--sea-green"],
  ["--on-sea-green", "--sea-green-hover"],
  ["--on-raspberry", "--raspberry-fill"],
  ["--raspberry-text", "--bg"],
  ["--raspberry-text", "--panel"],
  ["--raspberry-text", "--raspberry-tint"],
  ["--chart-axis", "--panel"],
  ["--ink", "--chart-tooltip-bg"],
  ["--chart-tooltip-text", "--chart-tooltip-bg"],
  ["--toast-text", "--toast-bg"],
  ...STAGES.flatMap((s): [string, string][] => [
    [`--stage-${s}-text`, `--stage-${s}-tint`],
    [`--stage-${s}-on`, `--stage-${s}`],
  ]),
  ...STATUSES.map((s): [string, string] => [
    `--status-${s}-text`,
    `--status-${s}-tint`,
  ]),
];

// Bars and funnel steps print their values as text, so their brand colors are
// exempt (WCAG 1.4.11); the marks below carry no label and must stand out.
const MARK_PAIRS: [string, string][] = [
  ["--chart-line", "--panel"],
  ["--chart-bar-current", "--panel"],
  // The Raspberry outline is all that marks a late card (concern 16).
  ["--raspberry", "--panel"],
];

const light = tokenBlock(":root");
const dark = tokenBlock(':root[data-theme="dark"]');
const MODES = [
  { mode: "light", tokens: light },
  { mode: "dark", tokens: dark },
] as const;

it("defines the same tokens in both modes", () => {
  expect([...dark.keys()].sort()).toEqual([...light.keys()].sort());
});

describe.each(MODES)("$mode mode contrast", ({ tokens }) => {
  it.each(TEXT_PAIRS)("%s on %s reaches 4.5:1", (fg, bg) => {
    expect(contrast(tokens, fg, bg)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(MARK_PAIRS)("chart mark %s on %s reaches 3:1", (fg, bg) => {
    expect(contrast(tokens, fg, bg)).toBeGreaterThanOrEqual(3);
  });
});
