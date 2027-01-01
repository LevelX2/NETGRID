import type {
  GameState,
  LegalAction,
  PlayerAction,
  CardInstanceId,
  ChoiceOption,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { removeInstalledIceCounters } from "../../ability-engine/installed-ice-counters";
import { selectedChoiceIds } from "../choices/choice-validation";
import { drawCorpCards } from "../state/draw-random";
import { definitionFor } from "../state/card-server-lookup";
import { installedCorpPosition } from "../../mechanics/installed-corp-position";
import {
  publicCounterMutation,
} from "../../mechanics/public-counter-mutations";
type Reward = NonNullable<GameState["pendingCorpMaintenanceRewards"]>[number];
function activeRule(state: GameState, id: CardInstanceId) {
  const card = state.cardInstances[id];
  if (
    card?.controller !== "corp" ||
    !card.rezzed ||
    card.maintenance ||
    !installedCorpPosition(state, id)
  )
    return;
  return cardImplementationForDefinitionId(card.definitionId)?.corpMaintenance;
}
export function maintenanceDiscounts(state: GameState) {
  return state.corp.servers
    .flatMap((s) => s.root)
    .flatMap((id) => {
      const rule = activeRule(state, id);
      return rule?.kind === "spend_advancement_for_normal_maintenance" &&
        state.cardInstances[id]!.advancementCounters > 0
        ? [{ id, discount: rule.discount }]
        : [];
    });
}
export function maintenanceReserveEffectId(state: GameState) {
  return "maintenance-reserve:" + state.stateVersion;
}

export function payMaintenanceReserve(state: GameState, action: LegalAction) {
  const id = action.payload?.maintenanceReserveId;
  if (typeof id !== "string") return;
  const card = state.cardInstances[id]!,
    scope = installedCorpPosition(state, id),
    before = card.advancementCounters;
  const rule = activeRule(state, id);
  if (
    rule?.kind !== "spend_advancement_for_normal_maintenance" ||
    !scope ||
    before < 1
  )
    throw Error("maintenance_reserve_payment_invalid");
  card.advancementCounters--;
  action.resolvedEffects = [
    ...(action.resolvedEffects ?? []),
    {
      effectId: maintenanceReserveEffectId(state),
      kind: "counter_change",
      visibility: "public",
      side: "corp",
      sourceDefinitionId: card.definitionId,
      sourceTitle: definitionFor(state, id).title,
      counterMutation: publicCounterMutation({
        operation: "remove",
        counterType: "advancement",
        scope,
        before,
        after: before - 1,
      }),
    },
  ];
  return { sourceId: id, kind: "draw" as const, amount: rule.draw };
}
export function recordCorpRewards(
  state: GameState,
  first: boolean,
  draw?: Reward,
) {
  const rewards: Reward[] = draw ? [draw] : [];
  if (first)
    for (const id of state.corp.servers.flatMap((s) => s.ice).sort()) {
      const rule = activeRule(state, id);
      if (rule?.kind === "first_normal_maintenance_repair_fort")
        rewards.push({ sourceId: id, kind: "repair", amount: rule.amount });
    }
  if (rewards.length) state.pendingCorpMaintenanceRewards = rewards;
}
function options(state: GameState, reward: Reward): ChoiceOption[] {
  if (reward.kind === "draw")
    return [
      {
        id: "draw",
        value: "draw",
        label: "Karte ziehen",
        metadata: { amount: reward.amount },
      },
    ];
  const fort = state.corp.servers.find((s) => s.ice.includes(reward.sourceId));
  if (!fort) throw Error("maintenance_reward_fort_missing");
  return fort.ice.flatMap((id, index) => {
    const ice = state.cardInstances[id]!;
    if (
      ice.controller !== "corp" ||
      (ice.counters?.strain ?? 0) < reward.amount
    )
      return [];
    return [
      {
        id,
        value: id,
        label: definitionFor(state, id).title,
        metadata: {
          targetCardInstanceId: id,
          targetDefinitionId: ice.definitionId,
          targetServerId: fort.id,
          amount: index + 1,
        },
      },
    ];
  });
}
export function resumeCorpMaintenanceRewards(state: GameState) {
  if (state.winner) {
    delete state.pendingCorpMaintenanceRewards;
    return;
  }
  if (state.pendingChoice || state.pendingCorpDraw) return;
  const queue = state.pendingCorpMaintenanceRewards;
  while (queue?.length) {
    const reward = queue[0]!,
      targets = options(state, reward);
    if (!targets.length) {
      queue.shift();
      continue;
    }
    const draw = reward.kind === "draw";
    state.pendingChoice = {
      choiceId:
        "maintenance.corp_completion:" +
        reward.sourceId +
        ":" +
        (state.stateVersion + 1),
      source: "maintenance.corp_completion",
      sourceCardInstanceId: reward.sourceId,
      sourceCardDefinitionId: definitionFor(state, reward.sourceId).id,
      side: "corp",
      kind: "select_option",
      presentationKey: draw
        ? "corp_maintenance_draw"
        : "corp_maintenance_repair",
      prompt: draw ? "Karte ziehen?" : "Verschleiß entfernen?",
      minSelections: 1,
      maxSelections: 1,
      stateVersion: state.stateVersion + 1,
      visibility: "private_to_side",
      options: [
        ...targets,
        { id: "decline", value: "decline", label: "Verzichten" },
      ],
    };
    return;
  }
  delete state.pendingCorpMaintenanceRewards;
}
export function resolveCorpMaintenanceReward(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
) {
  const choice = state.pendingChoice,
    reward = state.pendingCorpMaintenanceRewards?.[0],
    ids = selectedChoiceIds(player.selectedChoices),
    id = ids[0];
  if (
    !choice ||
    !reward ||
    choice.sourceCardInstanceId !== reward.sourceId ||
    action.side !== "corp" ||
    player.side !== "corp" ||
    choice.stateVersion !== state.stateVersion ||
    action.payload?.choiceId !== choice.choiceId ||
    ids.length !== 1 ||
    !id ||
    (id !== "decline" && !options(state, reward).some((o) => o.id === id))
  )
    throw Error("maintenance_reward_binding_invalid");
  delete state.pendingChoice;
  state.pendingCorpMaintenanceRewards!.shift();
  if (!state.pendingCorpMaintenanceRewards!.length)
    delete state.pendingCorpMaintenanceRewards;
  action.payload = {
    ...action.payload,
    corpMaintenanceRewardId: reward.sourceId,
    corpMaintenanceSelection: id,
  };
  if (id === "decline") return;
  if (reward.kind === "draw") {
    drawCorpCards(state, reward.amount);
    return;
  }
  const mutation = removeInstalledIceCounters(
      state,
      id,
      "strain",
      reward.amount,
    ),
    source = definitionFor(state, reward.sourceId);
  action.resolvedEffects = [
    ...(action.resolvedEffects ?? []),
    {
      effectId: "maintenance-repair:" + state.stateVersion,
      kind: "counter_change",
      visibility: "public",
      side: "corp",
      sourceTitle: source.title,
      sourceDefinitionId: source.id,
      counterMutation: mutation,
    },
  ];
}
