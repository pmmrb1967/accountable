const whole = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/** "$12,500 USD": whole US dollars with the currency (spec concern 13). */
export function formatMoney(value: number): string {
  return `$${whole.format(Math.round(value))} USD`;
}

function trim(n: number, digits: number): string {
  const s = n.toFixed(digits);
  // Drop zeros after the decimal point only: "1.50" → "1.5", but "100" stays.
  return s.includes(".") ? s.replace(/\.?0+$/, "") : s;
}

/** "$1.2M USD", "$68.5K USD": short form for charts and summary figures. */
export function formatMoneyCompact(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) return `$${trim(value / 1_000_000, 2)}M USD`;
  if (abs >= 1_000)
    return `$${trim(value / 1_000, abs >= 100_000 ? 0 : 1)}K USD`;
  return formatMoney(value);
}
