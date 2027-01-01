import { actionCreditCost } from "../../mechanics/action-cost";
import { quoteCorpRootRezCost } from "../payment/corp-rez-cost";
import { cardDefinitionForInstance } from "../../ability-engine/card-implementation-modifiers";
import { placeAdvancementCounters } from "../counters/place-advancement-counters";
import type {
  CardInstanceId,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { selectedChoiceIds } from "../choices/choice-validation";
import { corpGeneralCreditAvailability } from "../payment/corp-general-credit-availability";
import { spendCredits } from "../state/economy-mutation";
import { visibleCorpCard } from "../view/card-view";

export const NORMAL_ADVANCE_REWARD_SOURCE = "corp.normal_root_advance_reward";
type Pending = NonNullable<GameState["pendingNormalAdvanceRewards"]>;
type Reward = Pending["remaining"][number];

/** Current first-advance sources, shared by menu quotes and execution. */
export function normalRootAdvanceRewardSources(
  state: GameState,
  targetCardId: CardInstanceId,
): Reward[] {
  const card = state.cardInstances[targetCardId];
  if (card?.zone.side !== "corp" || card.zone.zone !== "serverRoot") return [];
  const serverId = card.zone.serverId;
  const server = state.corp.servers.find((s) => s.id === serverId);
  if (!server?.root.includes(targetCardId))
    throw Error("normal_root_advance_target_binding_invalid");
  const history = state.normalRootAdvanceThisTurn;
  if (
    history &&
    history.turnSerial === state.turnSerial &&
    history.serverIds.includes(server.id)
  )
    return [];
  return activeRootAdvanceRewards(state, server.root);
}

function activeRootAdvanceRewards(
  state: GameState,
  root: CardInstanceId[],
): Reward[] {
  const sources = root
    .slice()
    .sort()
    .flatMap((id) => {
      if (!state.cardInstances[id]?.rezzed) return [];
      const reward = normalRootAdvanceRewardForSource(state, id);
      return reward ? [reward] : [];
    });
  return sources.map((source) =>
    quoteNormalAdvanceReward(
      source,
      sources.filter((s) => s.sourceDefinitionId === source.sourceDefinitionId)
        .length,
    ),
  );
}

/** Shared mechanical profile. Timing, fort membership and rez belong to the caller. */
export function normalRootAdvanceRewardForSource(
  state: GameState,
  sourceCardId: CardInstanceId,
) {
  const source = state.cardInstances[sourceCardId];
  if (!source || source.controller !== "corp" || source.maintenance) return;
  const reward = cardImplementationForDefinitionId(
    source.definitionId,
  )?.normalAdvanceReward;
  if (!reward) return;
  if (
    !Number.isSafeInteger(reward.creditCost) ||
    reward.creditCost < 0 ||
    !Number.isSafeInteger(reward.amount) ||
    reward.amount < 1
  )
    throw Error("normal_root_advance_reward_contract_invalid");
  return {
    sourceCardId,
    sourceDefinitionId: source.definitionId,
    creditCostBasis: reward.creditCostBasis,
    creditCost: reward.creditCost,
    amount: reward.amount,
  };
}

type Profile = NonNullable<ReturnType<typeof normalRootAdvanceRewardForSource>>;

/** One price per offer. The fort includes active copies whose bonus is declined. */
export function quoteNormalAdvanceReward(
  profile: Profile,
  activeCopies: number,
): Reward {
  const { sourceCardId, sourceDefinitionId, amount, creditCostBasis } = profile;
  const creditCost =
    profile.creditCost *
    (creditCostBasis === "per_active_copy_in_fort" ? activeCopies : 1);
  if (
    !Number.isSafeInteger(activeCopies) ||
    activeCopies < 1 ||
    !Number.isSafeInteger(creditCost) ||
    (creditCostBasis !== "fixed" &&
      creditCostBasis !== "per_active_copy_in_fort")
  )
    throw Error("normal_root_advance_reward_price_invalid");
  return { sourceCardId, sourceDefinitionId, amount, creditCost };
}

function validateReward(
  state: GameState,
  pending: Pending,
  reward: Reward,
): void {
  const server = state.corp.servers.find((s) => s.id === pending.serverId);
  const current =
    server &&
    activeRootAdvanceRewards(state, server.root).find(
      (r) => r.sourceCardId === reward.sourceCardId,
    );
  if (
    !current ||
    current.sourceDefinitionId !== reward.sourceDefinitionId ||
    current.creditCost !== reward.creditCost ||
    current.amount !== reward.amount
  )
    throw Error("normal_root_advance_reward_contract_drift");
}

/** Only the successfully paid basic Advance calls this owner. Marker effects do not. */
export function recordNormalRootAdvance(
  state: GameState,
  targetCardId: CardInstanceId,
  originActionId: string,
  selectedSourceCardIds?: CardInstanceId[],
): void {
  const target = state.cardInstances[targetCardId];
  if (
    !target ||
    target.controller !== "corp" ||
    target.zone.side !== "corp" ||
    target.zone.zone !== "serverRoot"
  )
    return;
  const turnSerial = state.turnSerial;
  const serverId = target.zone.serverId;
  const server = state.corp.servers.find((s) => s.id === serverId);
  if (
    !server?.root.includes(targetCardId) ||
    state.activeSide !== "corp" ||
    state.timingPoint !== "corp_action.main" ||
    state.run ||
    !Number.isSafeInteger(turnSerial) ||
    turnSerial! < 0
  )
    throw Error("normal_root_advance_origin_invalid");
  if (state.normalRootAdvanceThisTurn?.turnSerial !== turnSerial)
    state.normalRootAdvanceThisTurn = {
      turnSerial: turnSerial!,
      serverIds: [],
    };
  const entry = state.normalRootAdvanceThisTurn!;
  if (entry.serverIds.includes(server.id)) {
    if (selectedSourceCardIds !== undefined)
      throw Error("normal_root_advance_selection_consumed");
    return;
  }
  const remaining = normalRootAdvanceRewardSources(state, targetCardId);
  entry.serverIds.push(server.id);
  if (
    selectedSourceCardIds &&
    (new Set(selectedSourceCardIds).size !== selectedSourceCardIds.length ||
      selectedSourceCardIds.some(
        (id) => !remaining.some((r) => r.sourceCardId === id),
      ))
  )
    throw Error("normal_root_advance_selection_invalid");
  if (!remaining.length) {
    if (selectedSourceCardIds !== undefined)
      throw Error("normal_root_advance_selection_without_sources");
    return;
  }
  if (state.pendingChoice || state.pendingNormalAdvanceRewards)
    throw Error("normal_root_advance_window_occupied");
  state.pendingNormalAdvanceRewards = {
    originActionId,
    turnSerial: turnSerial!,
    serverId: server.id,
    targetCardId,
    remaining,
    ...(selectedSourceCardIds ? { selectedSourceCardIds } : {}),
  };
}

function target(state: GameState, pending: Pending) {
  const card = state.cardInstances[pending.targetCardId];
  const server = state.corp.servers.find((s) => s.id === pending.serverId);
  if (
    pending.turnSerial !== state.turnSerial ||
    state.activeSide !== "corp" ||
    state.timingPoint !== "corp_action.main" ||
    state.run ||
    !card ||
    card.controller !== "corp" ||
    card.zone.side !== "corp" ||
    card.zone.zone !== "serverRoot" ||
    card.zone.serverId !== pending.serverId ||
    !server?.root.includes(pending.targetCardId)
  )
    throw Error("normal_root_advance_target_binding_invalid");
  return { card, rootPosition: server.root.indexOf(pending.targetCardId) + 1 };
}

function publicTarget(state: GameState, pending: Pending) {
  const { rootPosition } = target(state, pending);
  const visible = visibleCorpCard(
    state,
    pending.targetCardId,
    "runner",
    "root",
  );
  return {
    normalAdvanceServerId: pending.serverId,
    normalAdvanceRootPosition: rootPosition,
    ...(visible.known
      ? { normalAdvanceTargetDefinitionId: visible.definitionId }
      : {}),
  };
}

/** Cost of restoring this fixed target in the current paid branch; no future action is authorized. */
function targetRezProjection(
  state: GameState,
  pending: Pending,
  reward: Reward,
) {
  const card = state.cardInstances[pending.targetCardId]!;
  const definition = cardDefinitionForInstance(state, pending.targetCardId);
  if (definition.type === "agenda" || card.rezzed)
    return { targetRezQuoteComplete: true, targetRezCredits: 0 };
  if (
    corpGeneralCreditAvailability(state) < reward.creditCost ||
    cardImplementationForDefinitionId(card.definitionId)?.lifecycle?.on_rez
      ?.length
  )
    return { targetRezQuoteComplete: false };
  const projected: GameState = {
    ...state,
    corp: { ...state.corp, credits: state.corp.credits - reward.creditCost },
    cardInstances: {
      ...state.cardInstances,
      [pending.targetCardId]: {
        ...card,
        advancementCounters: card.advancementCounters + reward.amount,
      },
    },
  };
  const quote = quoteCorpRootRezCost(projected, pending.targetCardId);
  if (
    quote.costs.some(
      (c) =>
        Object.keys(c).some((k) => k !== "credits") ||
        !Number.isSafeInteger(c.credits) ||
        c.credits! < 0,
    ) ||
    (quote.publicPayload?.agendaPointCost !== undefined &&
      quote.publicPayload.agendaPointCost !== 0)
  )
    return { targetRezQuoteComplete: false };
  return {
    targetRezQuoteComplete: true,
    targetRezCredits: actionCreditCost(quote),
  };
}

/** Finish one copy before quoting the next. No extra rez/score window is opened. */
export function resumeNormalAdvanceRewards(
  state: GameState,
  action: LegalAction,
): void {
  const history = state.normalRootAdvanceThisTurn;
  if (history)
    history.serverIds = history.serverIds.filter((id) =>
      state.corp.servers.some((s) => s.id === id),
    );
  const pending = state.pendingNormalAdvanceRewards;
  if (!pending) return;
  if (state.winner) {
    delete state.pendingNormalAdvanceRewards;
    return;
  }
  if (state.pendingChoice || state.eventModificationWindow) {
    // A new decision/reaction invalidates the advance-menu commitment. The
    // remaining rewards are decided from the resulting state instead.
    delete pending.selectedSourceCardIds;
    return;
  }
  if (pending.selectedSourceCardIds) {
    while (pending.remaining.length) {
      const current = pending.remaining[0]!;
      completeNormalAdvanceReward(
        state,
        action,
        pending,
        current,
        pending.selectedSourceCardIds.includes(current.sourceCardId),
      );
      pending.remaining.shift();
      if (
        state.pendingChoice ||
        state.eventModificationWindow ||
        state.winner
      ) {
        delete pending.selectedSourceCardIds;
        if (!pending.remaining.length) delete state.pendingNormalAdvanceRewards;
        return;
      }
    }
    delete state.pendingNormalAdvanceRewards;
    return;
  }
  const reward = pending.remaining[0];
  if (!reward) {
    delete state.pendingNormalAdvanceRewards;
    return;
  }
  validateReward(state, pending, reward);
  target(state, pending);
  const canPay = corpGeneralCreditAvailability(state) >= reward.creditCost;
  const metadata = {
    targetCardInstanceId: pending.targetCardId,
    targetServerId: pending.serverId,
    sourceRootPosition: target(state, pending).rootPosition,
    creditCost: reward.creditCost,
    amount: reward.amount,
    ...targetRezProjection(state, pending, reward),
  };
  state.pendingChoice = {
    choiceId: `normal_root_advance_${pending.turnSerial}_${reward.sourceCardId}_${state.stateVersion + 1}`,
    source: NORMAL_ADVANCE_REWARD_SOURCE,
    continuation: {
      family: "corp_advancement_counter",
      mode: "reward",
      originActionId: pending.originActionId,
      createdAtStateVersion: state.stateVersion + 1,
    },
    sourceCardInstanceId: reward.sourceCardId,
    sourceCardDefinitionId: reward.sourceDefinitionId,
    presentationKey: "normal_advance_reward",
    side: "corp",
    prompt: "Für zusätzliche Entwicklungsmarker bezahlen?",
    kind: "select_option",
    options: [
      {
        id: "pay",
        value: "pay",
        label: "Zusatzmarker bezahlen",
        metadata,
        ...(canPay ? {} : { selectable: false }),
      },
      { id: "decline", value: "decline", label: "Verzichten", metadata },
    ],
    minSelections: 1,
    maxSelections: 1,
    visibility: "hidden_info_barrier",
    stateVersion: state.stateVersion + 1,
  };
  action.payload = {
    ...action.payload,
    ...publicTarget(state, pending),
    normalAdvanceOpenedSourceDefinitionId: reward.sourceDefinitionId,
    normalAdvanceOfferedAmount: reward.amount,
    normalAdvanceCreditCost: reward.creditCost,
  };
}

export function resolveNormalAdvanceReward(
  state: GameState,
  action: LegalAction,
  playerAction: PlayerAction,
): void {
  const choice = state.pendingChoice;
  const pending = state.pendingNormalAdvanceRewards;
  const reward = pending?.remaining[0];
  const selected = selectedChoiceIds(playerAction.selectedChoices);
  if (
    !choice ||
    choice.source !== NORMAL_ADVANCE_REWARD_SOURCE ||
    !pending ||
    !reward ||
    choice.continuation?.family !== "corp_advancement_counter" ||
    choice.continuation.originActionId !== pending.originActionId ||
    choice.side !== "corp" ||
    action.side !== "corp" ||
    playerAction.side !== "corp" ||
    choice.stateVersion !== state.stateVersion ||
    action.payload?.choiceId !== choice.choiceId ||
    choice.sourceCardInstanceId !== reward.sourceCardId ||
    choice.sourceCardDefinitionId !== reward.sourceDefinitionId ||
    state.cardInstances[reward.sourceCardId]?.definitionId !==
      reward.sourceDefinitionId ||
    selected.length !== 1 ||
    !["pay", "decline"].includes(selected[0]!) ||
    !choice.options.some(
      (o) =>
        o.id === selected[0] &&
        o.selectable !== false &&
        o.metadata?.creditCost === reward.creditCost &&
        o.metadata.amount === reward.amount,
    )
  )
    throw Error("normal_root_advance_choice_binding_invalid");
  target(state, pending);
  completeNormalAdvanceReward(
    state,
    action,
    pending,
    reward,
    selected[0] === "pay",
  );
  pending.remaining.shift();
  delete state.pendingChoice;
}

function completeNormalAdvanceReward(
  state: GameState,
  action: LegalAction,
  pending: Pending,
  reward: Reward,
  pay: boolean,
): void {
  target(state, pending);
  validateReward(state, pending, reward);
  if (pay && corpGeneralCreditAvailability(state) < reward.creditCost)
    throw Error("normal_root_advance_payment_unavailable");
  action.payload = {
    ...action.payload,
    ...publicTarget(state, pending),
  };
  const effectOffset = action.resolvedEffects?.length ?? 0;
  if (pay) {
    spendCredits(state, "corp", reward.creditCost);
    placeAdvancementCounters(
      state,
      action,
      reward,
      {
        kind: "distribute_advancement_counters",
        amount: reward.amount,
        target: "installed_advanceable_cards",
        distribution: "single_target",
        visibility: "public",
      },
      [[pending.targetCardId, reward.amount]],
    );
  }
  action.normalAdvanceOutcomes = [
    ...(action.normalAdvanceOutcomes ?? []),
    {
      sourceDefinitionId: reward.sourceDefinitionId,
      status: pay ? "paid" : "declined",
      paidCredits: pay ? reward.creditCost : 0,
      ...(pay
        ? { placementEffectId: action.resolvedEffects![effectOffset]!.effectId }
        : {}),
    },
  ];
}
