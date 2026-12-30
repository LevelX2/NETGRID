import type {
  CardInstanceId,
  GameState,
  LegalAction,
  PlayerAction,
  ServerId,
  SubroutineDefinition,
} from "@netgrid/shared";
import type { DistributeAdvancementCountersEffectImplementation } from "../../ability-engine/definition-types";
import { isInstalledCorpCardAdvanceable } from "../../mechanics/corp-development";
import { definitionFor } from "../state/card-server-lookup";
import { selectedChoiceIds } from "../choices/choice-validation";
import { placeAdvancementCounters } from "../counters/place-advancement-counters";
import { corpGeneralCreditAvailability } from "../payment/corp-general-credit-availability";
import { spendCorpRunTemporaryCreditsForCurrentRunCost } from "../payment/corp-run-credit-payment";
import { effectiveIceRunSubroutines } from "./effective-ice-run-subroutines";

export const PRINTED_FORT_ADVANCE_CHOICE =
  "printed_subroutine.same_fort_advance";
const type = "corp_optional_paid_same_fort_advancement";
const distribution = {
  kind: "distribute_advancement_counters",
  target: "installed_advanceable_cards",
  distribution: "single_target",
  amount: 1,
  sameServerAsSource: true,
  visibility: "public",
} satisfies DistributeAdvancementCountersEffectImplementation;

function targets(state: GameState, fortId: ServerId) {
  return (state.corp.servers.find((s) => s.id === fortId)?.root ?? [])
    .slice()
    .sort()
    .filter((id) => isInstalledCorpCardAdvanceable(state, id));
}

export function openPrintedFortAdvance(
  state: GameState,
  subroutine: SubroutineDefinition,
  index: number,
  action: LegalAction,
): boolean {
  const run = state.run;
  const sourceId = run?.encounteredIceId;
  const zone = sourceId ? state.cardInstances[sourceId]?.zone : undefined;
  if (
    !run ||
    !sourceId ||
    !zone ||
    zone.side !== "corp" ||
    zone.zone !== "serverIce" ||
    zone.serverId !== run.attackedServerId ||
    subroutine.type !== type ||
    subroutine.amount !== 1 ||
    subroutine.creditAmount !== 1 ||
    state.pendingChoice
  )
    throw Error("printed_fort_advance_source_invalid");
  const price = subroutine.creditAmount;
  const candidates = targets(state, zone.serverId);
  if (!candidates.length || corpGeneralCreditAvailability(state) < price)
    return false;
  run.resolvedSubroutineIndexes.push(index);
  state.pendingChoice = {
    source: PRINTED_FORT_ADVANCE_CHOICE,
    choiceId: `${type}:${run.runId}:${index}:${state.stateVersion + 1}`,
    sourceCardInstanceId: sourceId,
    sourceCardDefinitionId: definitionFor(state, sourceId).id,
    printedFortAdvance: {
      runId: run.runId,
      subroutineIndex: index,
      originalSubroutine: structuredClone(subroutine),
      fortId: zone.serverId,
    },
    side: "corp",
    kind: "select_option",
    presentationKey: "corp_printed_fort_advance",
    prompt: "1 Credit zahlen, um eine Karte in diesem Fort zu entwickeln?",
    options: [
      { id: "decline", value: "decline", label: "Ablehnen" },
      ...candidates.map((id) => ({
        id,
        value: id,
        label: definitionFor(state, id).title,
        metadata: {
          targetDefinitionId: definitionFor(state, id).id,
          amount: 1,
          creditCost: price,
        },
      })),
    ],
    minSelections: 1,
    maxSelections: 1,
    stateVersion: state.stateVersion + 1,
    visibility: "private_to_side",
  };
  state.activeSide = "corp";
  action.payload = { ...action.payload, printedFortAdvanceOpened: true };
  return true;
}

export function resolvePrintedFortAdvance(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
): void {
  const choice = state.pendingChoice;
  const receipt = choice?.printedFortAdvance;
  const run = state.run;
  const id = choice?.sourceCardInstanceId;
  const zone = id ? state.cardInstances[id]?.zone : undefined;
  const [picked, ...extra] = selectedChoiceIds(player.selectedChoices);
  if (
    !choice ||
    choice.source !== PRINTED_FORT_ADVANCE_CHOICE ||
    action.side !== "corp" ||
    choice.stateVersion !== state.stateVersion ||
    !receipt ||
    !run ||
    run.runId !== receipt.runId ||
    run.phase !== "encounter_ice" ||
    run.encounteredIceId !== id ||
    !id ||
    !zone ||
    zone.side !== "corp" ||
    zone.zone !== "serverIce" ||
    zone.serverId !== receipt.fortId ||
    run.attackedServerId !== receipt.fortId ||
    !run.resolvedSubroutineIndexes.includes(receipt.subroutineIndex) ||
    extra.length ||
    !picked ||
    !choice.options.some((o) => o.id === picked)
  )
    throw Error("printed_fort_advance_choice_invalid");
  const def = definitionFor(state, id);
  const current = effectiveIceRunSubroutines(state, id, def)[
    receipt.subroutineIndex
  ];
  if (
    current?.type !== type ||
    JSON.stringify(current) !== JSON.stringify(receipt.originalSubroutine)
  )
    throw Error("printed_fort_advance_subroutine_stale");
  const targetId = picked as CardInstanceId;
  if (picked !== "decline") {
    if (
      !targets(state, receipt.fortId).includes(targetId) ||
      current.creditAmount !== 1 ||
      corpGeneralCreditAvailability(state) < current.creditAmount
    )
      throw Error("printed_fort_advance_target_stale");
    spendCorpRunTemporaryCreditsForCurrentRunCost(state, current.creditAmount);
  }
  delete state.pendingChoice;
  state.activeSide = "runner";
  action.payload = {
    ...action.payload,
    printedFortAdvanceSourceDefinitionId: def.id,
    printedFortAdvanceResolved: picked !== "decline",
  };
  if (picked === "decline") return;
  placeAdvancementCounters(
    state,
    action,
    {
      sourceCardId: id,
      sourceDefinitionId: def.id,
      sourceServerId: receipt.fortId,
    },
    distribution,
    [[targetId, 1]],
  );
}
