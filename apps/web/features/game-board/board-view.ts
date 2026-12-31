export const BOARD_VIEWS = ["tall", "wide"] as const;
export type BoardView = (typeof BOARD_VIEWS)[number];

export function normalizeBoardView(value: unknown): BoardView {
  if (value === undefined || value === "tall" || value === "wide")
    return value ?? "tall";
  throw new Error("INVALID_BOARD_VIEW");
}
