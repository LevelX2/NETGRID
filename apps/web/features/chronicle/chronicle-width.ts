import { isChronicleWidth, type ChronicleWidth } from "@netgrid/shared";
export type { ChronicleWidth } from "@netgrid/shared";

export function normalizeChronicleWidth(value: unknown): ChronicleWidth {
  return isChronicleWidth(value) ? value : "wide";
}

export function nextChronicleWidth(width: ChronicleWidth): ChronicleWidth {
  switch (width) {
    case "off":
      return "wide";
    case "wide":
      return "medium";
    case "medium":
      return "narrow";
    case "narrow":
      return "off";
  }
}
