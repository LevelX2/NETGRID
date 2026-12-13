import type { LegalAction } from "../lib/presented-player-view";
import type { AppLocale } from "../i18n/locale";
import { actionPresentationText } from "../i18n/action-presentation";
import {
  publicCardTitle,
  type PublicCardPresentationsById,
} from "./public-card-presentation";

/** Show prebound menu alternatives; the canonical deferred action is for later decisions. */
export function normalAdvancePresentationActions(
  actions: LegalAction[],
): LegalAction[] {
  const targets = new Set(
    actions
      .filter(
        (action) =>
          action.type === "advance_card" &&
          action.payload?.normalAdvanceSelectedSourceIds !== undefined,
      )
      .map((action) => action.source),
  );
  return actions.filter(
    (action) =>
      action.type !== "advance_card" ||
      action.payload?.normalAdvanceSelectedSourceIds !== undefined ||
      !targets.has(action.source),
  );
}

export function normalAdvanceActionPresentation(
  action: LegalAction,
  cards: PublicCardPresentationsById | undefined,
  locale: AppLocale,
): { label: string; tooltip: string } | null {
  if (
    action.type !== "advance_card" ||
    action.payload?.normalAdvanceSelectedSourceIds === undefined
  )
    return null;
  const payload = action.payload;
  const amount = payload.normalAdvanceCounterAmount;
  const sourceCount = payload.normalAdvanceRewardSourceCount;
  if (
    !Number.isSafeInteger(sourceCount) ||
    Number(sourceCount) < 1 ||
    typeof payload.normalAdvanceSelectedSourceIds !== "string" ||
    typeof payload.normalAdvanceSelectedSourceDefinitionIds !== "string" ||
    typeof payload.normalAdvanceSelectedSourcePositions !== "string"
  )
    throw Error("normal_advance_menu_presentation_invalid");
  const ids = String(payload.normalAdvanceSelectedSourceDefinitionIds)
    .split(",")
    .filter(Boolean);
  const positions = String(payload.normalAdvanceSelectedSourcePositions)
    .split(",")
    .filter(Boolean);
  if (
    !Number.isSafeInteger(amount) ||
    Number(amount) < 1 ||
    ids.length !== positions.length ||
    Number(sourceCount) < ids.length ||
    ids.length !==
      payload.normalAdvanceSelectedSourceIds.split(",").filter(Boolean)
        .length ||
    (ids.length === 0 && amount !== 1)
  )
    throw Error("normal_advance_menu_presentation_invalid");
  const sources = ids.map((id, index) => {
    const source = publicCardTitle(Number(id), cards, locale);
    if (
      !source ||
      !Number.isSafeInteger(Number(positions[index])) ||
      Number(positions[index]) < 1
    )
      throw Error("normal_advance_menu_source_missing");
    return source;
  });
  const showPositions = Number(sourceCount) > 1;
  const headline = actionPresentationText(locale, "actionAdvanceAmount", {
    amount: Number(amount),
  });
  const groups = new Map<string, string[]>();
  sources.forEach((source, index) => {
    const group = groups.get(source) ?? [];
    group.push(`#${positions[index]}`);
    groups.set(source, group);
  });
  const shortSources = Array.from(groups, ([source, slots]) =>
    showPositions ? `${source} ${slots.join(", ")}` : source,
  );
  const details = sources.map((source, index) =>
    showPositions
      ? actionPresentationText(locale, "actionAdvanceSourcePosition", {
          source,
          position: positions[index]!,
        })
      : source,
  );
  const tooltip = actionPresentationText(
    locale,
    sources.length ? "actionAdvanceWithSources" : "actionAdvanceOneCounter",
    { sources: details.join(" + "), amount: Number(amount) },
  );
  return { label: [headline, ...shortSources].join("\n"), tooltip };
}
