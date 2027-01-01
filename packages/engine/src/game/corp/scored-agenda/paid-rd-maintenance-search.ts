import { discardHandCard } from "../../state/zone-mutation";
import { carryPublicCorpHqDiscardReceipts } from "../../counters/faceup-corp-hq-discards";
import { canonicalCapabilityId } from "@netgrid/cards/engine";
import {
  RandomPurposeCode,
  type CardInstanceId,
  type ChoiceOption,
  type GameState,
  type LegalAction,
  type PlayerAction,
} from "@netgrid/shared";
import { maxHandSize } from "../../../ability-engine/effective-values";
import { cardImplementationForDefinitionId } from "../../../card-implementations/registry";
import { selectedChoiceIds } from "../../choices/choice-validation";
import { hiddenCardChoiceOption } from "../../choices/hidden-zone-choice";
import { corpGeneralCreditAvailability } from "../../payment/corp-general-credit-availability";
import { definitionFor } from "../../state/card-server-lookup";
import {
  scoredAgendaPointValue,
  spendCorpAgendaPoints,
} from "../../state/corp-agenda-point-cost";
import { nextRandom, shuffleStateIds } from "../../state/draw-random";
import { spendClick, spendCredits } from "../../state/economy-mutation";
import { buildLegalAction } from "../../turn/action-builders";

export const PAID_RD_MAINTENANCE_SEARCH = "corp.paid_rd_maintenance_search";
type Mode = "click" | "credits";

function scoredSource(state: GameState, id: CardInstanceId) {
  const instance = state.cardInstances[id];
  if (
    !instance ||
    instance.owner !== "corp" ||
    instance.controller !== "corp" ||
    instance.zone.side !== "corp" ||
    instance.zone.zone !== "scoreArea" ||
    !state.corp.scoreArea.includes(id)
  )
    return undefined;
  const definition = definitionFor(state, id);
  const rule = cardImplementationForDefinitionId(definition.id)?.scoredAgenda;
  if (rule?.kind !== "paid_rd_search_with_persistent_hand_size_cost")
    return undefined;
  return {
    definition,
    rule,
    capability: canonicalCapabilityId(definition.id, rule.capabilityKey),
  };
}
function isCorpMain(state: GameState): boolean {
  return (
    state.timingPoint === "corp_action.main" &&
    state.phase === "corp_action_phase" &&
    state.activeSide === "corp" &&
    !state.run
  );
}
function isPaidWindow(state: GameState): boolean {
  if (isCorpMain(state)) return true;
  if (
    state.timingPoint === "runner_action.main" &&
    state.phase === "runner_action_phase" &&
    !state.run
  )
    return true;
  const run = state.run;
  return Boolean(
    run &&
    ((state.timingPoint === "run.approach_ice" &&
      run.phase === "approach_ice" &&
      !run.preEncounterInstallWindow) ||
      (state.timingPoint === "run.movement_rez_window" &&
        run.phase === "movement") ||
      (state.timingPoint === "run.jack_out_window" &&
        run.phase === "movement")),
  );
}
function ownedZone(state: GameState, id: CardInstanceId, zone: "hq" | "rd") {
  const card = state.cardInstances[id];
  return Boolean(
    card &&
    card.owner === "corp" &&
    card.controller === "corp" &&
    card.zone.side === "corp" &&
    card.zone.zone === zone &&
    !card.rezzed,
  );
}
function quote(state: GameState, id: CardInstanceId, mode: Mode) {
  const source = scoredSource(state, id);
  if (
    !source ||
    state.pendingChoice ||
    state.eventModificationWindow ||
    state.winner ||
    !isPaidWindow(state)
  )
    return undefined;
  const { rule } = source;
  const clicks = mode === "click" ? rule.alternativeClickCost : 0;
  if (clicks > 0 && (!isCorpMain(state) || state.corp.clicks < clicks))
    return undefined;
  const credits =
    rule.baseCreditCost + (mode === "credits" ? rule.alternativeCreditCost : 0);
  const limit = maxHandSize(state, "corp");
  const bonus = state.corpBonusAgendaPoints ?? 0;
  const points =
    bonus +
    state.corp.scoreArea.reduce(
      (n, agendaId) => n + scoredAgendaPointValue(state, agendaId),
      0,
    );
  if (
    !Number.isSafeInteger(limit) ||
    limit < rule.handSizeReduction ||
    !Number.isSafeInteger(bonus) ||
    bonus < 0 ||
    !Number.isSafeInteger(points) ||
    points < rule.agendaPointCost ||
    corpGeneralCreditAvailability(state) < credits ||
    state.corp.hq.length < rule.randomHqDiscardCount ||
    !state.corp.rd.length ||
    !state.corp.hq.every((card) => ownedZone(state, card, "hq")) ||
    !state.corp.rd.every((card) => ownedZone(state, card, "rd"))
  )
    return undefined;
  return { ...source, mode, clicks, credits, limit, agendaPoints: points };
}
function costRows(
  q: NonNullable<ReturnType<typeof quote>>,
): LegalAction["costs"] {
  return [
    { ...(q.clicks > 0 ? { clicks: q.clicks } : {}), credits: q.credits },
  ];
}
export function paidRdMaintenanceSearchActions(
  state: GameState,
  id: CardInstanceId,
): LegalAction[] {
  return (["click", "credits"] as const).flatMap((mode) => {
    const q = quote(state, id, mode);
    if (!q) return [];
    const action = buildLegalAction(
      state,
      "corp",
      "trigger_ability",
      `${q.definition.title}: F&E durchsuchen (${q.clicks ? "1 Aktion + " : ""}${q.credits} Credits)`,
      id,
      costRows(q),
      {
        cardId: id,
        cardImplementationCapabilityBindingKind: "card_spec_capability_key",
        cardImplementationAbilityKey: q.rule.capabilityKey,
        cardImplementationAbilityId: q.capability,
        criticalPathMode: mode,
        criticalPathSourceDefinitionId: q.definition.id,
        criticalPathHandLimitBefore: q.limit,
        criticalPathAvailableAgendaPoints: q.agendaPoints,
        criticalPathAgendaPointCost: q.rule.agendaPointCost,
        criticalPathHandSizeCost: q.rule.handSizeReduction,
      },
      {
        abilityRef: { sourceCardInstanceId: id, sourceAbilityId: q.capability },
      },
    );
    action.actionId += `:rd-maintenance:${mode}`;
    return [action];
  });
}
function privateRdOptions(state: GameState): ChoiceOption[] {
  // Choice order never reflects R&D positions. It is the entire pile after
  // paying the costs, not a public reveal and not a peek at the top card.
  return state.corp.rd
    .map((id) => {
      const definition = definitionFor(state, id);
      return {
        ...hiddenCardChoiceOption({ cardId: id, label: definition.title }),
        metadata: {
          targetDefinitionId: definition.id,
          cardTitle: definition.title,
        },
      };
    })
    .sort((a, b) => a.label.localeCompare(b.label) || a.id.localeCompare(b.id));
}
export function payForRdMaintenanceSearch(
  state: GameState,
  action: LegalAction,
): boolean {
  const mode = action.payload?.criticalPathMode;
  if (mode === undefined) return false;
  const q =
    mode === "click" || mode === "credits"
      ? quote(state, action.source, mode)
      : undefined;
  if (
    !q ||
    action.side !== "corp" ||
    action.type !== "trigger_ability" ||
    action.timingPoint !== state.timingPoint ||
    action.expiresAtStateVersion !== state.stateVersion ||
    action.payload?.cardId !== action.source ||
    action.abilityRef?.sourceCardInstanceId !== action.source ||
    action.abilityRef?.sourceAbilityId !== q.capability ||
    action.payload.cardImplementationCapabilityBindingKind !==
      "card_spec_capability_key" ||
    action.payload.cardImplementationAbilityId !== q.capability ||
    action.payload.cardImplementationAbilityKey !== q.rule.capabilityKey ||
    action.payload.criticalPathSourceDefinitionId !== q.definition.id ||
    action.payload.criticalPathHandLimitBefore !== q.limit ||
    action.payload.criticalPathAvailableAgendaPoints !== q.agendaPoints ||
    action.payload.criticalPathAgendaPointCost !== q.rule.agendaPointCost ||
    action.payload.criticalPathHandSizeCost !== q.rule.handSizeReduction ||
    JSON.stringify(action.costs) !== JSON.stringify(costRows(q))
  )
    throw Error("paid_rd_maintenance_costs_unbound");

  // Stage all costs and the resulting search on a private copy. Nothing reaches
  // the live board unless all five costs and the mandatory choice can complete.
  const { eventLog, ...board } = state;
  const paid: GameState = { ...structuredClone(board), eventLog };
  if (q.clicks) spendClick(paid, "corp");
  spendCredits(paid, "corp", q.credits);
  const payment = spendCorpAgendaPoints(paid, q.rule.agendaPointCost);
  for (let count = 0; count < q.rule.randomHqDiscardCount; count += 1) {
    const roll = nextRandom(paid, [
      RandomPurposeCode.PaidMaintenanceHqDiscard,
      q.definition.id,
      action.source,
      state.stateVersion,
    ]);
    const discarded = paid.corp.hq[Math.floor(roll * paid.corp.hq.length)];
    if (!discarded || !ownedZone(paid, discarded, "hq"))
      throw Error("paid_rd_maintenance_discard_unbound");
    discardHandCard(paid, "corp", discarded);
  }
  paid.corp.permanentHandSizeLoss =
    (paid.corp.permanentHandSizeLoss ?? 0) + q.rule.handSizeReduction;
  const after = maxHandSize(paid, "corp");
  if (after !== q.limit - q.rule.handSizeReduction)
    throw Error("paid_rd_maintenance_hand_limit_drift");
  const options = privateRdOptions(paid);
  if (!options.length) throw Error("paid_rd_maintenance_rd_became_empty");
  paid.pendingChoice = {
    choiceId: `${PAID_RD_MAINTENANCE_SEARCH}:${action.source}:${state.stateVersion + 1}`,
    source: PAID_RD_MAINTENANCE_SEARCH,
    side: "corp",
    kind: "select_cards",
    presentationKey: "corp_paid_rd_maintenance_search",
    prompt: "Eine Karte aus F&E wählen und dann F&E mischen.",
    visibility: "hidden_info_barrier",
    options,
    minSelections: 1,
    maxSelections: 1,
    stateVersion: state.stateVersion + 1,
    sourceCardInstanceId: action.source,
    sourceCardDefinitionId: q.definition.id,
    paidRdMaintenanceSearch: {
      sourceInstanceId: action.source,
      mode: q.mode,
      handLimit: after,
      rdCount: options.length,
    },
  };
  Object.assign(state, paid);
  carryPublicCorpHqDiscardReceipts(paid,state);
  action.payload = {
    ...action.payload,
    criticalPathStatus: "paid",
    criticalPathPaidCredits: q.credits,
    criticalPathSpentAgendaPoints: payment.paidPoints,
    criticalPathDiscardedCount: q.rule.randomHqDiscardCount,
    criticalPathHandLimitAfter: after,
    ...(payment.bonusPointsSpent
      ? { corpBonusAgendaPointsSpent: payment.bonusPointsSpent }
      : {}),
    ...(payment.spentAgendaDefinitionIds.length
      ? { spentAgendaDefinitionIds: payment.spentAgendaDefinitionIds.join(",") }
      : {}),
  };
  return true;
}

export function completePaidRdMaintenanceSearch(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
): void {
  const choice = state.pendingChoice;
  const receipt = choice?.paidRdMaintenanceSearch;
  const source = receipt && scoredSource(state, receipt.sourceInstanceId);
  const selections = selectedChoiceIds(player.selectedChoices);
  if (
    !choice ||
    choice.source !== PAID_RD_MAINTENANCE_SEARCH ||
    choice.side !== "corp" ||
    !receipt ||
    !source ||
    receipt.sourceInstanceId !== choice.sourceCardInstanceId ||
    source.definition.id !== choice.sourceCardDefinitionId ||
    receipt.rdCount !== state.corp.rd.length ||
    receipt.handLimit !== maxHandSize(state, "corp") ||
    choice.stateVersion !== state.stateVersion ||
    action.expiresAtStateVersion !== state.stateVersion ||
    action.side !== "corp" ||
    player.side !== "corp" ||
    action.type !== "resolve_choice" ||
    player.selectedChoices?.choiceId !== choice.choiceId ||
    action.payload?.choiceId !== choice.choiceId ||
    selections.length !== 1
  )
    throw Error("paid_rd_maintenance_search_unbound");
  const offered = choice.options.find(
    (o) => o.id === selections[0] && o.selectable !== false,
  );
  const id = offered?.value;
  if (
    typeof id !== "string" ||
    !ownedZone(state, id, "rd") ||
    !state.corp.rd.includes(id) ||
    offered?.metadata?.targetDefinitionId !== definitionFor(state, id).id ||
    choice.options.length !== state.corp.rd.length ||
    !choice.options.every(
      (o) => typeof o.value === "string" && state.corp.rd.includes(o.value),
    ) ||
    new Set(choice.options.map((o) => o.value)).size !== state.corp.rd.length
  )
    throw Error("paid_rd_maintenance_rd_choice_changed");
  state.corp.rd = shuffleStateIds(
    state,
    state.corp.rd.filter((card) => card !== id),
    [
      RandomPurposeCode.PaidMaintenanceRdShuffle,
      source.definition.id,
      receipt.sourceInstanceId,
      state.stateVersion,
    ],
  );
  state.corp.hq.push(id);
  const card = state.cardInstances[id]!;
  state.cardInstances[id] = {
    ...card,
    faceup: false,
    rezzed: false,
    zone: { side: "corp", zone: "hq" },
  };
  delete state.pendingChoice;
  action.payload = {
    ...action.payload,
    criticalPathStatus: "resolved",
    criticalPathSourceDefinitionId: source.definition.id,
    criticalPathSearchedCount: 1,
    criticalPathShuffledRd: true,
    hiddenZoneBarrier: true,
  };
}
