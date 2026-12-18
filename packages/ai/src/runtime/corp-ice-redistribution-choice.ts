import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "./plan-bound-choice-contract";

export function selectedCorpIceRedistribution(
  input: AiDecisionInput,
  action: LegalAction,
): string[] {
  const view = input.playerView,
    choice = view.pendingChoice;
  const source = view.own.heapOrArchives.find(
    (c) => c.instanceId === choice?.sourceCardInstanceId && c.known,
  );
  const rule =
    source?.definitionId !== undefined &&
    planningCardByDefinitionId(source.definitionId)
      ?.engine.abilities?.flatMap((a) =>
        a.kind === "on_play" ? [...a.effects] : [],
      )
      .find((e) => e.kind === "redistribute_installed_corp_ice");
  const fail = () =>
    unresolvedChoiceFailure(
      input,
      action,
      "Reserve a matching played operation, exact choice and current Corp-visible ICE/fort geometry.",
    );
  if (
    input.side !== "corp" ||
    choice?.side !== "corp" ||
    !source ||
    !rule ||
    source.definitionId !== choice.sourceCardDefinitionId ||
    view.run ||
    exactCurrentChoiceAction(input, choice) !== action
  )
    throw fail();
  const ice = view.servers.flatMap((f) => f.ice.map((c) => ({ c, f })));
  const importance = (fort: (typeof view.servers)[number]): number =>
    (fort.id === "hq"
      ? view.own.gripOrHq.filter((c) => c.type === "agenda").length * 2
      : 0) +
    fort.root.reduce(
      (value, c) =>
        value +
        (c.type === "agenda" ? 5 + Math.min(5, c.advancementCounters ?? 0) : 0),
      0,
    );
  const coverageGap = (fort: (typeof view.servers)[number]): number =>
    importance(fort) -
    fort.ice.reduce((value, c) => value + (c.rezzed ? 2 : 0.5), 0);
  if (choice.source === "corp.ice_redistribution:select") {
    if (
      choice.kind !== "select_cards" ||
      choice.minSelections !== 0 ||
      choice.maxSelections !== Math.min(rule.maximumIce, ice.length) ||
      choice.options.length !== ice.length
    )
      throw fail();
    return choice.options
      .map((o) => {
        const row = ice.find(({ c }) => c.instanceId === o.value && c.known);
        if (!row || o.id !== `card_${o.value}`) throw fail();
        const planGap =
          Math.max(0, ...view.servers.map(coverageGap)) - coverageGap(row.f);
        return {
          id: o.id,
          score:
            (row.c.counters?.strain ?? 0) * 2 +
            (row.c.rezzed ||
            (row.c.rezCost ?? Infinity) - rule.rezReduction <= view.own.credits
              ? Math.max(0, planGap - 2)
              : 0),
        };
      })
      .filter((o) => o.score > 0)
      .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
      .slice(0, choice.maxSelections)
      .map((o) => o.id);
  }
  if (
    choice.kind !== "select_option" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1
  )
    throw fail();
  if (choice.source === "corp.ice_redistribution:place") {
    const scored = choice.options.map((o) => {
      const m = o.metadata;
      const row = ice.find(
        ({ c }) => c.instanceId === m?.sourceCardInstanceId && c.known,
      );
      const fort = view.servers.find(({ id }) => id === m?.targetServerId);
      if (
        !row ||
        !fort ||
        !Number.isSafeInteger(m?.targetIcePosition) ||
        m!.targetIcePosition! < 0 ||
        o.value !== fort.id ||
        o.id !== `place_${fort.id}_${m!.targetIcePosition}`
      )
        throw fail();
      return {
        id: o.id,
        score:
          coverageGap(fort) +
          (row.f.id === fort.id ? 2 : 0) +
          m!.targetIcePosition! / 20,
      };
    });
    const first = scored.sort(
      (a, b) => b.score - a.score || a.id.localeCompare(b.id),
    )[0];
    if (!first) throw fail();
    return [first.id];
  }
  if (
    choice.source !== "corp.ice_redistribution:rez" ||
    !choice.options.some((o) => o.id === "decline" && o.value === "decline")
  )
    throw fail();
  let best = { id: "decline", score: 0 };
  for (const o of choice.options) {
    if (o.id === "decline") continue;
    const c = o.metadata;
    const row = ice.find(
      ({ c: row }) => row.instanceId === o.value && row.known && !row.rezzed,
    );
    if (
      !row ||
      !c ||
      c.targetCardInstanceId !== row.c.instanceId ||
      !Number.isSafeInteger(c.creditCost) ||
      c.creditCost! < 0 ||
      !Number.isSafeInteger(c.amount) ||
      c.amount! < 0 ||
      !o.id.startsWith(`rez_${row.c.instanceId}_`)
    )
      throw fail();
    const score =
      Math.max(0, coverageGap(row.f)) +
      (row.c.strength ?? 0) / 2 -
      c.creditCost! -
      c.amount! * 5 +
      2;
    if (score > best.score) best = { id: o.id, score };
  }
  return [best.id];
}
