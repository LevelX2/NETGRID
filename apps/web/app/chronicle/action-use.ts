import type { ChronicleTranslate, ChronicleActionUse } from "./types";
import { positiveIntegerValue } from "./payload";

export function actionUseFromPayload(
  payload: Record<string, unknown>,
  translate?: ChronicleTranslate,
): ChronicleActionUse | undefined {
  const clicks = positiveIntegerValue(payload.actionCostClicks);
  const start = positiveIntegerValue(payload.turnActionOrdinalStart);
  const end = positiveIntegerValue(payload.turnActionOrdinalEnd) ?? start;
  if (!clicks || !start || !end) return undefined;
  return formatActionUse(clicks, start, end, translate);
}

export function formatActionUse(
  clicks: number,
  start: number,
  end: number,
  translate?: ChronicleTranslate,
): ChronicleActionUse {
  return {
    label: start === end ? String(start) : `${start}-${end}`,
    title:
      start === end
        ? (translate?.("actionUse.single", { start }) ??
          `${start}. Aktion in diesem Zug`)
        : (translate?.("actionUse.range", { start, end }) ??
          `Aktionen ${start} bis ${end} in diesem Zug`),
    clicks,
    start,
    end,
  };
}
