const DARK_INK = "#111814";
const LIGHT_INK = "#ffffff";

function channel(value: number): number {
  const ratio = value / 255;
  return ratio <= 0.03928 ? ratio / 12.92 : ((ratio + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(hex: string): number {
  const normalized = hex.trim().replace("#", "");
  if (!/^[0-9A-Fa-f]{6}$/.test(normalized)) return 0;

  const red = channel(Number.parseInt(normalized.slice(0, 2), 16));
  const green = channel(Number.parseInt(normalized.slice(2, 4), 16));
  const blue = channel(Number.parseInt(normalized.slice(4, 6), 16));

  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

export function readableInkFor(hex: string): string {
  return relativeLuminance(hex) > 0.179 ? DARK_INK : LIGHT_INK;
}
