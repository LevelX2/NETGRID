import { trashTemporaryEncounterIce } from "../run/successful-run-followups";
import { removeFromAllZones } from "../state/zone-mutation";
import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import type {
  CardInstanceId,
  ChoiceRequest,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
type DamageControlReaction = NonNullable<
  GameState["damageControlReactions"]
>[number];
type GoldenMasterReceipt = NonNullable<
  ChoiceRequest["installedIceTrashAttempt"]
>;
import { selectedChoiceIds } from "../choices/choice-validation";
import { corpGeneralCreditAvailability } from "../payment/corp-general-credit-availability";
import { definitionFor } from "../state/card-server-lookup";
import { spendCredits } from "../state/economy-mutation";
import { BAD_PUBLICITY_LOSS_THRESHOLD } from "../win-conditions";

const iceChoice = "corp.damage_control.prevent_ice_trash";
const publicityChoice = "corp.damage_control.remove_publicity";

function activeProtectionSources(state: GameState) {
  return state.corp.servers.flatMap((server) =>
    server.root.flatMap((id) => {
      const card = state.cardInstances[id];
      const rule =
        card &&
        engineCardByDefinitionId(card.definitionId)?.engine.corpDamageControl;
      return card?.rezzed &&
        card.faceup &&
        card.controller === "corp" &&
        !card.maintenance &&
        rule &&
        corpGeneralCreditAvailability(state) >=
          rule.preventRunnerIceTrashCredits
        ? [{ id, card, amount: rule.preventRunnerIceTrashCredits }]
        : [];
    }),
  );
}

export function queueDamageControlIceTrash(
  state: GameState,
  target: CardInstanceId,
  action: LegalAction,
  visibility?: "overwrite" | "preserve",
  continuation?: {
    temporary?: boolean;
    continueEncounterAfterTrash?: boolean;
    afterGoldenMaster?: GoldenMasterReceipt;
  },
): boolean {
  const instance = state.cardInstances[target];
  const targetIsInstalledIce =
    instance?.zone.side === "corp" && instance.zone.zone === "serverIce";
  const targetIsTemporary =
    continuation?.temporary === true &&
    instance?.zone.side === "special" &&
    instance.zone.zone === "set_aside";
  if (
    (!targetIsInstalledIce && !targetIsTemporary) ||
    action.side !== "runner" ||
    visibility === "overwrite" ||
    action.payload?.damageControlIceTrashDeclined === target ||
    !activeProtectionSources(state).length
  )
    return false;
  const receipt = continuation?.afterGoldenMaster;
  if (
    receipt &&
    (receipt.targetId !== target ||
      (receipt.temporary === true) !== targetIsTemporary ||
      continuation?.continueEncounterAfterTrash)
  )
    throw Error("damage_control_golden_master_origin_unbound");
  const queue = (state.damageControlReactions ??= []);
  if (
    !queue.some(
      (entry) =>
        entry.kind === "runner_ice_trash_attempt" && entry.iceId === target,
    )
  ) {
    queue.push({
      kind: "runner_ice_trash_attempt",
      ...(receipt
        ? {
            afterGoldenMaster: {
              ...receipt,
              remainingIds: receipt.remainingIds.slice(),
            },
          }
        : {}),
      iceId: target,
      operation: {
        ...action,
        ...(action.payload ? { payload: { ...action.payload } } : {}),
      },
      ...(continuation?.temporary ? { temporary: true } : {}),
      ...(continuation?.continueEncounterAfterTrash
        ? { continueEncounterAfterTrash: true }
        : {}),
      ...(visibility ? { visibility } : {}),
    });
  }
  return true;
}

export function queueDamageControlPublicity(
  state: GameState,
  sourceId: CardInstanceId,
) {
  const card = state.cardInstances[sourceId];
  const rule =
    card &&
    engineCardByDefinitionId(card.definitionId)?.engine.corpDamageControl;
  if (
    !rule ||
    state.corp.badPublicity < 1 ||
    state.corp.badPublicity >= BAD_PUBLICITY_LOSS_THRESHOLD
  )
    return;
  (state.damageControlReactions ??= []).push({
    kind: "runner_trashed_node",
    sourceId,
  });
}

/** Open only after the actual trash/ordinary run bookkeeping has settled, and
 * never overwrite another effect's current choice. The queue lives in replay state. */
export function openNextDamageControlReaction(state: GameState): void {
  if (state.pendingChoice || state.winner) return;
  while (state.damageControlReactions?.length) {
    const entry = state.damageControlReactions.shift()!;
    if (!state.damageControlReactions.length)
      delete state.damageControlReactions;
    const choice = damageControlChoiceFor(state, entry);
    if (!choice) continue;
    state.pendingChoice = choice;
    return;
  }
}

function damageControlChoiceFor(
  state: GameState,
  entry: DamageControlReaction,
): ChoiceRequest | undefined {
  const version = state.stateVersion + 1;
  const common = {
    side: "corp" as const,
    kind: "select_option" as const,
    visibility: "private_to_side" as const,
    minSelections: 1,
    maxSelections: 1,
    stateVersion: version,
    damageControlReaction: entry,
  };
  if (entry.kind === "runner_trashed_node") {
    const card = state.cardInstances[entry.sourceId];
    const rule =
      card &&
      engineCardByDefinitionId(card.definitionId)?.engine.corpDamageControl;
    if (
      !card ||
      !rule ||
      !state.corp.archives.includes(entry.sourceId) ||
      state.corp.badPublicity >= BAD_PUBLICITY_LOSS_THRESHOLD
    )
      return;
    const limit = Math.min(
      state.corp.badPublicity,
      rule.runnerTrashBadPublicityLimit,
    );
    if (limit <= 0) return;
    return {
      ...common,
      choiceId: `${publicityChoice}:${version}:${entry.sourceId}`,
      source: publicityChoice,
      sourceCardInstanceId: entry.sourceId,
      sourceCardDefinitionId: card.definitionId,
      presentationKey: "damage_control_bad_publicity",
      prompt: "Entferne bis zu vier Punkte schlechte Publicity.",
      options: Array.from({ length: limit + 1 }, (_, amount) => ({
        id: `publicity:${amount}`,
        label: `${amount}`,
        value: amount,
        metadata: { amount },
      })),
    };
  }
  const ice = state.cardInstances[entry.iceId];
  if (!ice || !stillAvailableIce(state, entry.iceId, entry.temporary)) return;
  return {
    ...common,
    choiceId: `${iceChoice}:${version}:${entry.iceId}`,
    source: iceChoice,
    sourceCardInstanceId: entry.iceId,
    sourceCardDefinitionId: ice.definitionId,
    presentationKey: "damage_control_ice_trash",
    prompt: "Für vier Credits den Trash dieses ICE verhindern?",
    options: [
      { id: "pass", label: "ICE trashen lassen" },
      ...activeProtectionSources(state).map(({ id, card, amount }) => ({
        id: `protect:${id}`,
        label: definitionFor(state, id).title,
        value: id,
        metadata: {
          amount,
          sourceDefinitionId: card.definitionId,
          sourceCardInstanceId: id,
        },
      })),
    ],
  };
}

function stillAvailableIce(
  state: GameState,
  target: CardInstanceId,
  temporary: boolean | undefined,
): boolean {
  const card = state.cardInstances[target];
  return temporary
    ? card?.zone.side === "special" &&
        card.zone.zone === "set_aside" &&
        (state.specialZones?.setAside ?? []).includes(target)
    : card?.zone.side === "corp" && card.zone.zone === "serverIce";
}

export function resolveDamageControlReaction(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
  trash: (
    state: GameState,
    id: CardInstanceId,
    action: LegalAction,
    visibility?: "overwrite" | "preserve",
  ) => void,
  resumeEncounter?: (state: GameState, action: LegalAction) => void,
  resumeGoldenMaster?: (
    state: GameState,
    receipt: GoldenMasterReceipt,
    trashed: boolean,
    action: LegalAction,
  ) => void,
): boolean {
  const choice = state.pendingChoice;
  if (choice?.source !== iceChoice && choice?.source !== publicityChoice)
    return false;
  const entry = choice.damageControlReaction;
  const selectedIds = selectedChoiceIds(player.selectedChoices);
  const selected = choice.options.find(({ id }) => id === selectedIds[0]);
  if (
    !entry ||
    !selected ||
    selectedIds.length !== 1 ||
    choice.side !== "corp" ||
    action.side !== "corp" ||
    choice.stateVersion !== state.stateVersion
  )
    throw Error("damage_control_reaction_stale");
  delete state.pendingChoice;
  if (entry.kind === "runner_trashed_node") {
    const source = state.cardInstances[entry.sourceId];
    const rule =
      source &&
      engineCardByDefinitionId(source.definitionId)?.engine.corpDamageControl;
    const amount = selected.value;
    if (
      !source ||
      !rule ||
      !state.corp.archives.includes(entry.sourceId) ||
      typeof amount !== "number" ||
      !Number.isSafeInteger(amount) ||
      amount < 0 ||
      amount >
        Math.min(state.corp.badPublicity, rule.runnerTrashBadPublicityLimit)
    )
      throw Error("damage_control_publicity_choice_invalid");
    state.corp.badPublicity -= amount;
    if (amount > 0)
      (action.resolvedEffects ??= []).push({
        effectId: `${choice.choiceId}:bad_publicity`,
        kind: "remove_bad_publicity",
        visibility: "public",
        side: "corp",
        reason: "runner_trashed_damage_control",
        sourceDefinitionId: source.definitionId,
        sourceTitle: definitionFor(state, entry.sourceId).title,
        amount,
        corpBadPublicityAfter: state.corp.badPublicity,
      });
    return true;
  }
  const ice = state.cardInstances[entry.iceId];
  if (!ice || !stillAvailableIce(state, entry.iceId, entry.temporary))
    throw Error("damage_control_ice_trash_stale");
  const goldenMaster = entry.afterGoldenMaster;
  if (
    goldenMaster &&
    (!resumeGoldenMaster ||
      goldenMaster.targetId !== entry.iceId ||
      goldenMaster.temporary !== entry.temporary ||
      goldenMaster.turnSerial !== (state.turnSerial ?? 0) ||
      goldenMaster.actor !== state.activeSide ||
      goldenMaster.runId !== state.run?.runId)
  )
    throw Error("damage_control_golden_master_continuation_unbound");
  if (selected.id === "pass") {
    const resumed: LegalAction = {
      ...entry.operation,
      payload: {
        ...entry.operation.payload,
        damageControlIceTrashDeclined: entry.iceId,
      },
      resolvedEffects: [],
    };
    if (entry.temporary) {
      if (
        !trashTemporaryEncounterIce(
          {
            state,
            zones: {
              removeFromAllZones: (id) => removeFromAllZones(state, id),
            },
          },
          entry.iceId,
          resumed,
        )
      )
        throw Error("damage_control_temporary_ice_trash_stale");
    } else {
      trash(state, entry.iceId, resumed, entry.visibility);
    }
    if (!state.corp.archives.includes(entry.iceId))
      throw Error("damage_control_ice_trash_not_completed");
    if (entry.continueEncounterAfterTrash) {
      if (!resumeEncounter)
        throw Error("damage_control_encounter_owner_missing");
      resumed.payload = {
        ...resumed.payload,
        removedEncounteredIceId: entry.iceId,
      };
      resumeEncounter(state, resumed);
    }
    (action.resolvedEffects ??= []).push(...(resumed.resolvedEffects ?? []), {
      effectId: `${choice.choiceId}:trash`,
      side: entry.operation.side,
      visibility: "public",
      kind: "trash_card",
      ...(state.cardInstances[entry.iceId]?.faceup
        ? {
            cardDefinitionId: ice.definitionId,
            cardTitle: definitionFor(state, entry.iceId).title,
          }
        : {}),
    });
    if (goldenMaster) resumeGoldenMaster!(state, goldenMaster, true, action);
    return true;
  }
  const source = activeProtectionSources(state).find(
    ({ id }) => id === selected.value,
  );
  if (!source || selected.id !== `protect:${source.id}`)
    throw Error("damage_control_ice_source_unavailable");
  spendCredits(state, "corp", source.amount);
  (action.resolvedEffects ??= []).push({
    effectId: `${choice.choiceId}:ice_saved`,
    kind: "prevent_runner_ice_trash",
    visibility: "public",
    side: "corp",
    amount: source.amount,
    sourceDefinitionId: source.card.definitionId,
    sourceTitle: definitionFor(state, source.id).title,
    ...(ice.faceup || ice.rezzed
      ? { targetCardDefinitionId: ice.definitionId }
      : {}),
  });
  if (goldenMaster) resumeGoldenMaster!(state, goldenMaster, false, action);
  return true;
}
