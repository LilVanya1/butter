export function brandGain(b: number, g: number): number {
  return Math.min(100, b + g * Math.pow(1 - b / 100, 1.5));
}
