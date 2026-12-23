import { isChoiceSourceOf } from "@netgrid/shared";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "./plan-bound-choice-contract";

export function selectedCorpArchivesIceHost(
  input: AiDecisionInput,
  action: LegalAction,
): string[] {
  const view = input.playerView,
    choice = view.pendingChoice;
  const source = view.servers
    .flatMap(({ ice }) => ice)
    .find((c) => c.instanceId === choice?.sourceCardInstanceId);
  const rule =
    source?.definitionId !== undefined &&
    planningCardByDefinitionId(source.definitionId)?.engine.corpArchivesIceHost;
  const fail = () =>
    unresolvedChoiceFailure(
      input,
      action,
      "Use only the exact live Corp Archives or encountered-compartment offer and its visible cards.",
    );
  if (
    input.side !== "corp" ||
    choice?.side !== "corp" ||
    !source?.known ||
    !source.rezzed ||
    source.definitionId !== choice.sourceCardDefinitionId ||
    !rule ||
    exactCurrentChoiceAction(input, choice) !== action
  )
    throw fail();
  const hosted = (view.specialZones?.setAside ?? []).filter(
    (c) => c.known && c.type === "ice" && c.hostedOn === source.instanceId,
  );
  if (isChoiceSourceOf(choice.source, "corp.archives_ice_host_rez")) {
    const pool = view.own.heapOrArchives.filter(
      (c) => c.known && c.type === "ice" && c.owner === "corp",
    );
    if (
      choice.kind !== "select_cards" ||
      choice.minSelections !== 0 ||
      choice.maxSelections !==
        Math.min(rule.maximumPerRez, pool.length) ||
      choice.options.length !== pool.length ||
      !choice.options.every(
        (o) =>
          o.id === `card_${o.value}` &&
          pool.some((c) => c.instanceId === o.value),
      )
    )
      throw fail();
    // Prefer low-cost, low-strength spare ICE before using valuable recoverable ICE.
    return [...pool]
      .sort(
        (a, b) =>
          (a.rezCost ?? 0) +
            (a.strength ?? 0) -
            ((b.rezCost ?? 0) + (b.strength ?? 0)) ||
          a.instanceId.localeCompare(b.instanceId),
      )
      .slice(0, choice.maxSelections)
      .map((c) => `card_${c.instanceId}`);
  }
  if (
    !isChoiceSourceOf(choice.source, "subroutine.corp_burn_hosted_ice") ||
    view.run?.phase !== "encounter_ice" ||
    view.run.encounteredIce?.instanceId !== source.instanceId ||
    choice.kind !== "select_option" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    !choice.options.some((o) => o.id === "decline" && o.value === "decline")
  )
    throw fail();
  const rig = (view.opponent.rig ?? []).filter(
    (c) => c.known && c.type === "program" && c.owner === "runner",
  );
  let best = { id: "decline", score: 0 };
  for (const o of choice.options) {
    if (o.id === "decline") continue;
    const pay = hosted.find(
      (c) => c.instanceId === o.metadata?.sourceCardInstanceId,
    );
    const target = rig.find(
      (c) => c.instanceId === o.metadata?.targetCardInstanceId,
    );
    if (
      !pay ||
      !target ||
      pay.definitionId !== o.metadata?.sourceDefinitionId ||
      target.definitionId !== o.metadata?.targetDefinitionId ||
      o.value !== target.instanceId ||
      o.id !== `burn_${pay.instanceId}_${target.instanceId}`
    )
      throw fail();
    const value =
      (target.installCost ?? 0) +
      (target.subtypes?.includes("icebreaker") ? 4 : 1);
    const score = value - rule.strengthPerHostedIce - (pay.rezCost ?? 0) / 6;
    if (score > best.score) best = { id: o.id, score };
  }
  return [best.id];
}
