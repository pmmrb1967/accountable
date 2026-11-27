const whole = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/** "$12,500 USD": whole US dollars with the currency (spec concern 13). */
export function formatMoney(value: number): string {
  return `$${whole.format(Math.round(value))} USD`;
}

function trim(n: number, digits: number): string {
  return n.toFixed(digits).replace(/\.?0+$/, "");
}

/** "$1.2M USD", "$68.5K USD": short form for charts and summary figures. */
export function formatMoneyCompact(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) return `$${trim(value / 1_000_000, 2)}M USD`;
  if (abs >= 1_000) return `$${trim(value / 1_000, abs >= 100_000 ? 0 : 1)}K USD`;
  return formatMoney(value);
}
