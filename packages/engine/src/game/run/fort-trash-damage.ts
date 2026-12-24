import { returnActingSide } from "../../mechanics/acting-side";
import type {
  CardInstanceId,
  GameState,
  LegalAction,
  PlayerAction,
  RunState,
  ServerId,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { selectedChoiceIds } from "../choices/choice-validation";
import { resolveDamageOperation } from "../damage/damage-core";
import { spendCredits } from "../state/economy-mutation";

export const FORT_TRASH_DAMAGE_CHOICE = "corp.fort_trash_damage";
type Pending = NonNullable<RunState["pendingFortTrashDamage"]>;

function currentSource(state: GameState, pending: Pending) {
  const instance = state.cardInstances[pending.sourceId];
  const rule = cardImplementationForDefinitionId(pending.sourceDefinitionId)
    ?.lifecycle?.on_first_other_corp_fort_card_trashed_during_run;
  return !!(
    rule &&
    instance?.definitionId === pending.sourceDefinitionId &&
    instance.owner === "corp" &&
    instance.controller === "corp" &&
    instance.rezzed &&
    !instance.maintenance &&
    instance.zone.side === "corp" &&
    instance.zone.zone === "serverRoot" &&
    instance.zone.serverId === pending.serverId &&
    rule.creditCost === pending.creditCost &&
    rule.netDamage === pending.netDamage
  );
}

/** Record only the successfully executed, directly attributed Runner trash. */
export function noteFortTrashDamage(
  state: GameState,
  cardId: CardInstanceId,
  serverId: Exclude<ServerId, "new_remote">,
) {
  const run = state.run;
  if (!run || run.attackedServerId !== serverId) return;
  const fort = state.corp.servers.find((s) => s.id === serverId);
  const knownSourceIds = (fort?.root ?? []).filter(
    (id) =>
      cardImplementationForDefinitionId(state.cardInstances[id]!.definitionId)
        ?.lifecycle?.on_first_other_corp_fort_card_trashed_during_run,
  );
  if (!knownSourceIds.length) return;
  const seen = (run.fortTrashSeenCardIdsByServer ??= {});
  const prior = seen[serverId] ?? [];
  if (!prior.includes(cardId)) seen[serverId] = [...prior, cardId];
  if (run.pendingFortTrashDamage || state.winner) return;
  for (const sourceId of knownSourceIds) {
    if (sourceId === cardId || prior.some((id) => id !== sourceId)) continue;
    const source = state.cardInstances[sourceId];
    if (
      !source ||
      run.fortTrashDamageUsedDefinitionIds?.includes(source.definitionId)
    )
      continue;
    const rule = cardImplementationForDefinitionId(source.definitionId)
      ?.lifecycle?.on_first_other_corp_fort_card_trashed_during_run;
    if (!rule) continue;
    if (
      !Number.isSafeInteger(rule.creditCost) ||
      rule.creditCost < 1 ||
      !Number.isSafeInteger(rule.netDamage) ||
      rule.netDamage < 1 ||
      rule.visibility !== "public"
    )
      throw Error("fort_trash_damage_rule_invalid");
    const pending: Pending = {
      sourceId,
      sourceDefinitionId: source.definitionId,
      serverId,
      creditCost: rule.creditCost,
      netDamage: rule.netDamage,
      stage: "pending",
    };
    if (!currentSource(state, pending)) continue;
    (run.fortTrashDamageUsedDefinitionIds ??= []).push(source.definitionId);
    if (state.corp.credits >= rule.creditCost)
      run.pendingFortTrashDamage = pending;
    // Copies of the printed source spend the same once-per-run occasion.
    return;
  }
}

function annotate(action: LegalAction, pending: Pending, outcome: string) {
  (action.resolvedEffects ??= []).push({
    effectId: `fort_trash_damage:${pending.sourceId}:${action.expiresAtStateVersion}:${outcome}`,
    visibility: "public",
    side: "corp",
    kind: "fort_trash_damage",
    sourceDefinitionId: pending.sourceDefinitionId,
    reason: outcome,
    amount: pending.netDamage,
    ...(outcome === "paid" ? { paidCredits: pending.creditCost } : {}),
    serverId: pending.serverId,
  });
}

function occupied(state: GameState) {
  return !!(
    state.pendingChoice ||
    state.imminentEvent ||
    state.eventModificationWindow ||
    state.replacementWindow ||
    state.pendingAddTagContinuation
  );
}

export function advanceFortTrashDamage(
  state: GameState,
  action: LegalAction,
  finishRun: (successful: boolean) => void,
) {
  const run = state.run;
  const pending = run?.pendingFortTrashDamage;
  if (!run || !pending) return;
  if (state.winner) {
    delete run.pendingFortTrashDamage;
    return;
  }
  if (occupied(state)) return;
  if (pending.stage === "choosing")
    throw Error("fort_trash_damage_missing_choice");
  if (
    pending.stage === "damage" ||
    !currentSource(state, pending) ||
    state.corp.credits < pending.creditCost
  ) {
    const finish = pending.finishSuccessful;
    delete run.pendingFortTrashDamage;
    if (finish !== undefined) finishRun(finish);
    return;
  }
  pending.stage = "choosing";
  pending.resumeSide = state.activeSide;
  state.activeSide = "corp";
  state.pendingChoice = {
    choiceId: `${FORT_TRASH_DAMAGE_CHOICE}:${state.stateVersion + 1}`,
    source: FORT_TRASH_DAMAGE_CHOICE,
    sourceCardInstanceId: pending.sourceId,
    sourceCardDefinitionId: pending.sourceDefinitionId,
    presentationKey: "fort_trash_damage",
    side: "corp",
    kind: "select_option",
    visibility: "public",
    minSelections: 1,
    maxSelections: 1,
    stateVersion: state.stateVersion + 1,
    prompt: "Für Netzwerkschaden bezahlen?",
    options: [
      {
        id: "pay_damage",
        value: "pay_damage",
        label: "Bezahlen",
        metadata: { creditCost: pending.creditCost, amount: pending.netDamage },
      },
      { id: "decline", value: "decline", label: "Verzichten" },
    ],
  };
  annotate(action, pending, "offered");
}

export function resolveFortTrashDamageChoice(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
) {
  const pending = state.run?.pendingFortTrashDamage;
  const choice = state.pendingChoice;
  const option = selectedChoiceIds(player.selectedChoices);
  if (
    !pending ||
    pending.stage !== "choosing" ||
    !pending.resumeSide ||
    !currentSource(state, pending) ||
    action.side !== "corp" ||
    player.side !== "corp" ||
    choice?.source !== FORT_TRASH_DAMAGE_CHOICE ||
    choice.sourceCardInstanceId !== pending.sourceId ||
    choice.sourceCardDefinitionId !== pending.sourceDefinitionId ||
    action.payload?.choiceId !== choice.choiceId ||
    choice.stateVersion !== state.stateVersion ||
    option.length !== 1 ||
    (option[0] !== "pay_damage" && option[0] !== "decline")
  )
    throw Error("fort_trash_damage_choice_unbound");
  delete state.pendingChoice;
  returnActingSide(state, pending.resumeSide);
  pending.stage = "damage";
  if (option[0] === "decline") {
    annotate(action, pending, "declined");
    return;
  }
  spendCredits(state, "corp", pending.creditCost);
  annotate(action, pending, "paid");
  resolveDamageOperation(
    state,
    action,
    "net",
    pending.netDamage,
    pending.sourceDefinitionId,
  );
}

export function validateFortTrashDamage(state: GameState) {
  const run = state.run;
  const pending = run?.pendingFortTrashDamage;
  const choice = state.pendingChoice;
  const used = run?.fortTrashDamageUsedDefinitionIds ?? [];
  if (
    new Set(used).size !== used.length ||
    used.some(
      (id) =>
        !cardImplementationForDefinitionId(id)?.lifecycle
          ?.on_first_other_corp_fort_card_trashed_during_run,
    )
  )
    return false;
  if (!pending) return choice?.source !== FORT_TRASH_DAMAGE_CHOICE;
  if (
    !run ||
    pending.serverId !== run.attackedServerId ||
    !used.includes(pending.sourceDefinitionId) ||
    !Number.isSafeInteger(pending.creditCost) ||
    pending.creditCost < 1 ||
    !Number.isSafeInteger(pending.netDamage) ||
    pending.netDamage < 1
  )
    return false;
  if (pending.stage !== "choosing")
    return choice?.source !== FORT_TRASH_DAMAGE_CHOICE;
  return (
    !!choice &&
    currentSource(state, pending) &&
    pending.resumeSide !== undefined &&
    choice.source === FORT_TRASH_DAMAGE_CHOICE &&
    choice.side === "corp" &&
    choice.visibility === "public" &&
    choice.kind === "select_option" &&
    choice.sourceCardInstanceId === pending.sourceId &&
    choice.sourceCardDefinitionId === pending.sourceDefinitionId &&
    choice.minSelections === 1 &&
    choice.maxSelections === 1 &&
    choice.options.length === 2 &&
    choice.options.some(
      (option) => option.id === "decline" && option.value === "decline",
    ) &&
    choice.options.some(
      (option) =>
        option.id === "pay_damage" &&
        option.value === "pay_damage" &&
        option.metadata?.creditCost === pending.creditCost &&
        option.metadata?.amount === pending.netDamage,
    )
  );
}
