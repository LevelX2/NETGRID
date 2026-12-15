export type IceOverlap = "auto" | number;

export function normalizeIceOverlap(value: unknown): IceOverlap {
  if (value === undefined || value === "auto") return "auto";
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 0 ||
    value > 60
  )
    throw new Error("INVALID_ICE_OVERLAP");
  return value;
}

// Allow 2.6 card lengths, growing when the longest stack needs
// 40% of each additional card to stay visible.
export function iceOverlapRatio(
  setting: IceOverlap,
  count: number,
  longest: number,
) {
  if (count < 2) return 0;
  if (setting !== "auto") return setting / 100;
  const steps = Math.max(1.6, (longest - 1) * 0.4);
  return Math.max(0, 1 - steps / (count - 1));
}
