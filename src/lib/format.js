export const usd = (n, digits = 2) =>
  `$${Number(n || 0).toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}`;

export const pct = (n, digits = 1) => `${Number(n || 0).toFixed(digits)}%`;

export const signed = (n, digits = 1) => {
  const v = Number(n || 0);
  return `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(digits)}`;
};

export const compact = (n) =>
  Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(Number(n || 0));

export const ms = (n) => {
  const v = Number(n || 0);
  return v >= 1000 ? `${(v / 1000).toFixed(1)}s` : `${Math.round(v)}ms`;
};