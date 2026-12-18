export function formatCompactCount(count) {
  const n = Number(count);
  if (!Number.isFinite(n) || n <= 0) return "0";
  if (n < 1000) return String(Math.floor(n));

  const units = [
    { threshold: 1_000_000_000, suffix: "b" },
    { threshold: 1_000_000, suffix: "m" },
    { threshold: 1_000, suffix: "k" },
  ];

  for (let i = 0; i < units.length; i += 1) {
    const { threshold, suffix } = units[i];
    if (n >= threshold) {
      const raw = n / threshold;
      const decimals = raw >= 100 ? 0 : 1;
      const rounded = Number(raw.toFixed(decimals));
      if (rounded >= 1000 && i > 0) {
        return `1${units[i - 1].suffix}`;
      }
      return `${rounded}${suffix}`;
    }
  }

  return String(Math.floor(n));
}
