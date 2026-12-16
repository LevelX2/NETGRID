import type {
  CardInstanceId,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { selectedChoiceIds } from "../choices/choice-validation";
import { quoteCorpRootRezCost } from "../payment/corp-rez-cost";
import { rezCard, type RezCardHost } from "../rez/rez-card";
import { definitionFor } from "../state/card-server-lookup";
import { addCardCounter, cardCounter } from "../state/turn-flags-counters";

export const CORP_RUN_START_COUNTER_REZ = "corp.run_start_counter_rez";

function counterSource(state: GameState, id: CardInstanceId) {
  const card = state.cardInstances[id];
  const zone = card?.zone;
  if (
    !card ||
    zone?.zone !== "serverRoot" ||
    zone.side !== "corp" ||
    card.controller !== "corp" ||
    card.owner !== "corp" ||
    card.maintenance ||
    !state.corp.servers.some(
      (s) => s.id === zone.serverId && s.root.includes(id),
    )
  )
    return;
  const rule = cardImplementationForDefinitionId(
    card.definitionId,
  )?.corpUtility;
  if (rule?.kind !== "run_start_liquid_counter_pool") return;
  return { card, rule };
}

function placeRunCounter(
  state: GameState,
  id: CardInstanceId,
  action?: LegalAction,
) {
  const bound = counterSource(state, id);
  if (!state.run || !bound?.card.rezzed || !bound.card.faceup)
    throw Error("corp_run_start_counter_source_unbound");
  addCardCounter(state, id, bound.rule.counterType, bound.rule.amountPerRun);
  if (!action) return;
  (action.resolvedEffects ??= []).push({
    effectId: `corp.run_start.liquid_counter.${state.run.runId}.${id}`,
    kind: "counter_change",
    reason: "run_start",
    visibility: "public",
    side: "corp",
    sourceDefinitionId: bound.card.definitionId,
    sourceTitle: definitionFor(state, id).title,
    counterType: bound.rule.counterType,
    amount: bound.rule.amountPerRun,
    addedCounterAmount: bound.rule.amountPerRun,
    remainingCounters: cardCounter(state, id, bound.rule.counterType),
  });
}

function advanceCorpRunStartCounterRez(state: GameState): boolean {
  const run = state.run;
  const window = run?.corpRunStartCounterRezWindow;
  if (!run || !window || state.winner) return false;
  if (state.pendingChoice || window.offeredSourceId)
    throw Error("corp_run_start_counter_rez_pending");
  for (;;) {
    const id = window.options.shift();
    if (!id) {
      delete run.corpRunStartCounterRezWindow;
      state.activeSide = "runner";
      return false;
    }
    const bound = counterSource(state, id);
    if (!bound || bound.card.rezzed || !bound.rule.mayRezAtRunStart) continue;
    const quote = quoteCorpRootRezCost(state, id);
    if (!quote.canPay) continue;
    window.offeredSourceId = id;
    const stateVersion = state.stateVersion + 1;
    state.pendingChoice = {
      side: "corp",
      source: CORP_RUN_START_COUNTER_REZ,
      choiceId: `corp_run_start_counter_rez:${run.runId}:${stateVersion}`,
      sourceCardDefinitionId: bound.card.definitionId,
      sourceCardInstanceId: id,
      kind: "select_option",
      visibility: "private_to_side",
      presentationKey: "corp_run_start_counter_rez",
      prompt: "Rez-Angebot am Runbeginn",
      options: [
        {
          id: "rez",
          value: "rez",
          label: "Rezzen",
          metadata: { creditCost: quote.finalCredits },
        },
        { id: "pass", value: "pass", label: "Nicht rezzen" },
      ],
      minSelections: 1,
      maxSelections: 1,
      stateVersion,
    };
    state.activeSide = "corp";
    state.timingPoint = "run.approach_ice";
    return true;
  }
}

/** Called once after the Runner's start transaction and before optional tolls. */
export function beginCorpRunStartCounterRez(
  state: GameState,
  action?: LegalAction,
): boolean {
  const run = state.run;
  if (!run || state.winner) return false;
  if (run.corpRunStartCounterHandled) return false;
  const options: CardInstanceId[] = [];
  for (const id of state.corp.servers.flatMap((s) => s.root).sort()) {
    const bound = counterSource(state, id);
    if (!bound) continue;
    run.corpRunStartCounterHandled = true;
    if (bound.card.rezzed) placeRunCounter(state, id, action);
    else if (bound.rule.mayRezAtRunStart) options.push(id);
  }
  if (!options.length) return false;
  run.corpRunStartCounterRezWindow = { options };
  return advanceCorpRunStartCounterRez(state);
}

export function resolveCorpRunStartCounterRez(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
  rezHost: () => RezCardHost,
  expireTemporaryCredits: () => void,
  continueRun: () => void,
): void {
  const run = state.run;
  const window = run?.corpRunStartCounterRezWindow;
  const id = window?.offeredSourceId;
  const choice = state.pendingChoice;
  const [selected] = selectedChoiceIds(player.selectedChoices);
  if (
    !run ||
    !window ||
    !id ||
    state.activeSide !== "corp" ||
    state.timingPoint !== "run.approach_ice" ||
    state.pendingChoice?.source !== CORP_RUN_START_COUNTER_REZ ||
    state.pendingChoice.stateVersion !== state.stateVersion ||
    player.side !== "corp" ||
    player.selectedChoices?.choiceId !== choice?.choiceId ||
    choice?.sourceCardInstanceId !== id ||
    run.successful ||
    (selected !== "rez" && selected !== "pass")
  )
    throw Error("corp_run_start_counter_rez_offer_unbound");
  const bound = counterSource(state, id);
  if (
    !bound ||
    bound.card.rezzed ||
    !bound.rule.mayRezAtRunStart ||
    choice.sourceCardDefinitionId !== bound.card.definitionId
  )
    throw Error("corp_run_start_counter_rez_source_changed");
  const quote = quoteCorpRootRezCost(state, id);
  const offeredPrice = choice.options.find((o) => o.id === "rez")?.metadata
    ?.creditCost;
  if (
    selected === "rez" &&
    (!quote.canPay || quote.finalCredits !== offeredPrice)
  )
    throw Error("corp_run_start_counter_rez_payment_changed");
  delete state.pendingChoice;
  delete window.offeredSourceId;
  if (selected === "rez") {
    // The existing rez runtime consumes the actual root-rez credits and throws
    // on invalid costs. Its usual run continuation is still closed here.
    rezCard(rezHost(), id, true, action, { runContinuation: "none" });
    if (state.pendingChoice || !state.cardInstances[id]?.rezzed)
      throw Error("corp_run_start_counter_rez_did_not_complete");
    expireTemporaryCredits();
    placeRunCounter(state, id, action);
    action.payload = {
      ...action.payload,
      corpRunStartCounterRezzedDefinitionId: bound.card.definitionId,
      corpRunStartCounterRezCredits: quote.finalCredits,
    };
  }
  if (!advanceCorpRunStartCounterRez(state)) continueRun();
}
