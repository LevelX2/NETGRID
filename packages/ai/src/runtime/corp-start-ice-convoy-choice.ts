import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "./plan-bound-choice-contract";

export function selectedCorpStartIceConvoy(
  input: AiDecisionInput,
  action: LegalAction,
): string {
  const view = input.playerView,
    choice = view.pendingChoice;
  const sourceFort = view.servers.find(({ ice }) =>
    ice.some(({ instanceId }) => instanceId === choice?.sourceCardInstanceId),
  );
  const position =
    sourceFort?.ice.findIndex(
      ({ instanceId }) => instanceId === choice?.sourceCardInstanceId,
    ) ?? -1;
  const ice = sourceFort?.ice[position];
  const rule =
    ice?.definitionId !== undefined &&
    planningCardByDefinitionId(ice.definitionId)?.engine.corpStartIceConvoy;
  const decline = choice?.options.find(
    (o) => o.id === "decline" && o.value === "decline",
  );
  const invalid = () =>
    unresolvedChoiceFailure(
      input,
      action,
      "Bind Corp ICE convoy to public geometry, the exact source and current Corp-private fort options.",
    );
  if (
    input.side !== "corp" ||
    choice?.source !== "corp.start_ice_convoy" ||
    choice.side !== "corp" ||
    choice.kind !== "select_option" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    exactCurrentChoiceAction(input, choice) !== action ||
    !rule ||
    !decline ||
    !sourceFort ||
    !ice?.known ||
    !ice.rezzed ||
    ice.maintenance ||
    ice.definitionId !== choice.sourceCardDefinitionId
  )
    throw invalid();
  const inner = sourceFort.ice[position - 1];
  function priority(fort: typeof sourceFort): number {
    if (!fort) return 0;
    if (fort.id === "hq")
      return view.own.gripOrHq.filter((c) => c.type === "agenda").length * 2;
    return fort.root.reduce(
      (value, root) =>
        root.type === "agenda"
          ? value + 5 + Math.min(5, root.advancementCounters ?? 0)
          : value,
      0,
    );
  }
  const knownIceStrength = (card: typeof ice | undefined): number =>
    card?.known && card.rezzed ? (card.strength ?? 0) : 0;
  let best = { id: decline.id, score: 0 };
  for (const option of choice.options) {
    if (option === decline) continue;
    const target = view.servers.find(({ id }) => id === option.value);
    const m = option.metadata;
    const pair = Boolean(m?.targetCardInstanceId);
    if (
      !target ||
      target.id === sourceFort.id ||
      !m ||
      m.sourceServerId !== sourceFort.id ||
      m.targetServerId !== target.id ||
      m.sourceIcePosition !== position ||
      m.targetIcePosition !== target.ice.length + Number(pair) ||
      (pair && m.targetCardInstanceId !== inner?.instanceId) ||
      m.amount !== rule.strainPerMovedIce * (pair ? 2 : 1) ||
      option.id !== `convoy_${target.id}_${pair ? "pair" : "solo"}`
    )
      throw invalid();
    const priorityGain = priority(target) - priority(sourceFort);
    const targetDefense = target.ice.reduce(
      (sum, card) => sum + knownIceStrength(card),
      0,
    );
    const score =
      priorityGain * 2 -
      targetDefense / 3 -
      m.amount +
      (pair ? knownIceStrength(inner) / 2 : 0);
    if (priorityGain > 0 && score > best.score) best = { id: option.id, score };
  }
  return best.id;
}
