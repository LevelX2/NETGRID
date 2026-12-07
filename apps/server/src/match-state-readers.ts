import type { GameState, Side } from "@netgrid/shared";

export function handFor(state: GameState, side: Side): string[] {
  return side === "corp" ? state.corp.hq : state.runner.grip;
}

export function sideValue(value: unknown): Side | undefined {
  return value === "runner" || value === "corp" ? value : undefined;
}

export function stringValue(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}
