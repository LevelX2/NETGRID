import { type AiDecisionInput } from "@netgrid/shared";

export function technicalIdCompare(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

export function turnKey(input: AiDecisionInput): string {
  return `${input.side}:${input.playerView.turnSerial ?? input.actionNumber}`;
}

export function normalizeIdFragment(value: string): string {
  const cleaned = value.replace(/[^a-zA-Z0-9_.:-]+/g, "_");
  let start = 0;
  let end = cleaned.length;
  while (start < end && cleaned[start] === "_") start++;
  while (end > start && cleaned[end - 1] === "_") end--;
  return cleaned.slice(start, end);
}
