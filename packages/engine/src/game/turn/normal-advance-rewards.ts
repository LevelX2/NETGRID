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

/** Only the successfully paid basic Advance calls this owner. Marker effects do not. */
export function recordNormalRootAdvance(
  state: GameState,
  targetCardId: CardInstanceId,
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
  if (entry.serverIds.includes(server.id)) return;
  entry.serverIds.push(server.id);
  const remaining = server.root
    .slice()
    .sort()
    .flatMap((sourceCardId): Reward[] => {
      const source = state.cardInstances[sourceCardId]!;
      if (source.controller !== "corp" || !source.rezzed || source.maintenance)
        return [];
      const reward = cardImplementationForDefinitionId(
        source.definitionId,
      )?.normalAdvanceReward;
      return reward
        ? [
            {
              sourceCardId,
              sourceDefinitionId: source.definitionId,
              creditCost: reward.creditCost,
              amount: reward.amount,
            },
          ]
        : [];
    });
  if (!remaining.length) return;
  if (state.pendingChoice || state.pendingNormalAdvanceRewards)
    throw Error("normal_root_advance_window_occupied");
  state.pendingNormalAdvanceRewards = {
    turnSerial: turnSerial!,
    serverId: server.id,
    targetCardId,
    remaining,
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
  if (state.pendingChoice || state.eventModificationWindow) return;
  const reward = pending.remaining[0];
  if (!reward) {
    delete state.pendingNormalAdvanceRewards;
    return;
  }
  target(state, pending);
  const canPay = corpGeneralCreditAvailability(state) >= reward.creditCost;
  const metadata = {
    targetCardInstanceId: pending.targetCardId,
    targetServerId: pending.serverId,
    sourceRootPosition: target(state, pending).rootPosition,
    creditCost: reward.creditCost,
    amount: reward.amount,
  };
  state.pendingChoice = {
    choiceId: `normal_root_advance_${pending.turnSerial}_${reward.sourceCardId}_${state.stateVersion + 1}`,
    source: NORMAL_ADVANCE_REWARD_SOURCE,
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
    !choice.options.some((o) => o.id === selected[0] && o.selectable !== false)
  )
    throw Error("normal_root_advance_choice_binding_invalid");
  const { card } = target(state, pending);
  const pay = selected[0] === "pay";
  if (pay && corpGeneralCreditAvailability(state) < reward.creditCost)
    throw Error("normal_root_advance_payment_unavailable");
  action.payload = {
    ...action.payload,
    ...publicTarget(state, pending),
    normalAdvanceSourceDefinitionId: reward.sourceDefinitionId,
    normalAdvanceStatus: pay ? "paid" : "declined",
    normalAdvancePlacedAmount: pay ? reward.amount : 0,
    normalAdvancePaidCredits: pay ? reward.creditCost : 0,
  };
  if (pay) {
    spendCredits(state, "corp", reward.creditCost);
    card.advancementCounters += reward.amount;
  }
  pending.remaining.shift();
  delete state.pendingChoice;
}
