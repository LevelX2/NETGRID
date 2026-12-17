import { canonicalCapabilityId } from "@netgrid/cards";
import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import {
  RandomPurposeCode,
  type CardInstanceId,
  type GameState,
  type LegalAction,
  type ServerId,
} from "@netgrid/shared";
import { maxHandSize } from "../../ability-engine/effective-values";
import { runnerMayTrashAccessedCorpCards } from "../../ability-engine/runner-corp-trash-prohibition";
import {
  bankRestrictedRunGrant,
  consumeRestrictedRunGrant,
  currentRestrictedRunGrants,
  restrictedRunGrantAllows,
} from "../../mechanics/restricted-run-grants";
import { shuffleRunnerStackInState } from "../hidden-zone/runner-stack-shuffle";
import {
  ensureRunnerTurnFlags,
  recordRunnerActionCapacityConsumed,
} from "../state/turn-flags-counters";
import { definitionFor } from "../state/card-server-lookup";
import type { buildLegalAction } from "../turn/action-builders";
import { runnerTrashBlockedInFort } from "./fort-trash-protection";
import { successfulRunServerId } from "./run-server-identities";

type Fort = Exclude<ServerId, "new_remote">;
export const BANK_STORED_ACCESS_TRASH_RUN = "bank_stored_access_trash_run";
export const SPEND_STORED_ACCESS_TRASH_RUN = "spend_stored_access_trash_run";
export const SHUFFLE_GRIP_AND_REDRAW = "shuffle_grip_and_redraw";

function cardRule(state: GameState, id: CardInstanceId, installed = true) {
  const card = state.cardInstances[id];
  if (
    !card ||
    card.owner !== "runner" ||
    (installed &&
      (!card.faceup ||
        card.maintenance ||
        card.controller !== "runner" ||
        card.zone.side !== "runner" ||
        card.zone.zone !== "rig" ||
        !state.runner.rig.resources.includes(id)))
  )
    return;
  const rule = engineCardByDefinitionId(card.definitionId)?.engine
    .runnerUtilityLongtail;
  if (rule?.kind !== "central_stored_access_trash_and_grip_redraw") return;
  return {
    card,
    rule,
    ability: canonicalCapabilityId(card.definitionId, rule.capabilityKey),
  };
}

function bankTiming(state: GameState) {
  return (
    !state.pendingChoice &&
    !state.winner &&
    state.activeSide === "runner" &&
    (state.timingPoint === "runner_action.main" ||
      (state.phase === "run" && !!state.run))
  );
}

function mayBank(
  state: GameState,
  source: NonNullable<ReturnType<typeof cardRule>>,
) {
  return (
    bankTiming(state) &&
    maxHandSize(state, "runner") >= source.rule.handSizeReduction &&
    !state.runnerTurnFlags?.storedAccessTrashRunUsedDefinitionIds?.includes(
      source.card.definitionId,
    )
  );
}

export function hasStoredAccessTrashRunAction(state: GameState): boolean {
  return (
    currentRestrictedRunGrants(state).some(
      (g) => g.effect.kind === "one_free_stored_access_trash",
    ) ||
    state.runner.rig.resources.some((id) => {
      const source = cardRule(state, id);
      return source !== undefined && mayBank(state, source);
    })
  );
}

export function storedAccessTrashAbilities(
  state: GameState,
  build: typeof buildLegalAction,
): LegalAction[] {
  if (!bankTiming(state)) return [];
  return state.runner.rig.resources.flatMap((id) => {
    const source = cardRule(state, id);
    if (!source) return [];
    const { card, rule, ability } = source;
    const title = definitionFor(state, id).title;
    const bind = {
      cardId: id,
      sourceDefinitionId: card.definitionId,
      cardImplementationCapabilityBindingKind: "card_spec_capability_key",
      cardImplementationAbilityKey: rule.capabilityKey,
      cardImplementationAbilityId: ability,
    };
    const result: LegalAction[] = [];
    if (mayBank(state, source)) {
      const before = maxHandSize(state, "runner");
      result.push(
        build(
          state,
          "runner",
          "trigger_ability",
          `${title}: HQ-/F&E-Run vorbereiten (Handkartenlimit −2)`,
          id,
          [],
          {
            ...bind,
            runnerAbility: BANK_STORED_ACCESS_TRASH_RUN,
            storedAccessTrashHandSizeBefore: before,
            storedAccessTrashHandSizeAfter: before - rule.handSizeReduction,
          },
        ),
      );
    }
    if (
      !state.run &&
      state.timingPoint === "runner_action.main" &&
      !state.runnerDrawSequence &&
      state.runner.clicks >= rule.redrawCost.clicks &&
      state.runner.credits >= rule.redrawCost.credits
    ) {
      result.push(
        build(
          state,
          "runner",
          "trigger_ability",
          `${title}: Hand einmischen und zwei Karten ziehen`,
          id,
          [rule.redrawCost],
          {
            ...bind,
            runnerAbility: SHUFFLE_GRIP_AND_REDRAW,
            storedAccessTrashDrawRequested: rule.redrawCount,
            storedAccessTrashCurrentGripSize: state.runner.grip.length,
          },
        ),
      );
    }
    result.forEach((a) => {
      a.abilityRef = { sourceCardInstanceId: id, sourceAbilityId: ability };
    });
    return result;
  });
}

export function resolveStoredAccessTrashAbility(
  state: GameState,
  action: LegalAction,
  host: {
    spendClick: () => void;
    spendCredits: (amount: number) => void;
    drawCards: (amount: number) => number;
  },
): boolean {
  const p = action.payload;
  if (
    p?.runnerAbility !== BANK_STORED_ACCESS_TRASH_RUN &&
    p?.runnerAbility !== SHUFFLE_GRIP_AND_REDRAW
  )
    return false;
  const id = String(action.source);
  const source = cardRule(state, id);
  if (
    !source ||
    !bankTiming(state) ||
    action.type !== "trigger_ability" ||
    action.side !== "runner" ||
    action.expiresAtStateVersion !== state.stateVersion ||
    action.abilityRef?.sourceCardInstanceId !== id ||
    action.abilityRef.sourceAbilityId !== source.ability ||
    p.cardId !== id ||
    p.sourceDefinitionId !== source.card.definitionId ||
    p.cardImplementationAbilityId !== source.ability ||
    p.cardImplementationAbilityKey !== source.rule.capabilityKey
  )
    throw Error("stored_access_trash_ability_unbound");
  const { rule } = source;
  if (p.runnerAbility === BANK_STORED_ACCESS_TRASH_RUN) {
    const before = maxHandSize(state, "runner");
    if (
      !mayBank(state, source) ||
      action.costs.length ||
      p.storedAccessTrashHandSizeBefore !== before ||
      p.storedAccessTrashHandSizeAfter !== before - rule.handSizeReduction
    )
      throw Error("stored_access_trash_hand_size_quote_changed");
    state.runner.permanentHandSizeLoss =
      (state.runner.permanentHandSizeLoss ?? 0) + rule.handSizeReduction;
    (ensureRunnerTurnFlags(state).storedAccessTrashRunUsedDefinitionIds ??=
      []).push(source.card.definitionId);
    bankRestrictedRunGrant(state, {
      sourceCardId: id,
      sourceDefinitionId: source.card.definitionId,
      target: { kind: "servers", serverIds: rule.permittedServers },
      effect: { kind: "one_free_stored_access_trash" },
    });
    action.payload = {
      ...p,
      storedAccessTrashStage: "banked",
      storedAccessTrashSourceDefinitionId: source.card.definitionId,
    };
    return true;
  }
  if (
    state.run ||
    state.timingPoint !== "runner_action.main" ||
    state.runnerDrawSequence ||
    state.runner.clicks < rule.redrawCost.clicks ||
    state.runner.credits < rule.redrawCost.credits ||
    action.costs.length !== 1 ||
    action.costs[0]?.clicks !== rule.redrawCost.clicks ||
    action.costs[0]?.credits !== rule.redrawCost.credits ||
    p.storedAccessTrashDrawRequested !== rule.redrawCount ||
    p.storedAccessTrashCurrentGripSize !== state.runner.grip.length
  )
    throw Error("stored_access_trash_redraw_quote_changed");
  host.spendClick();
  host.spendCredits(rule.redrawCost.credits);
  const grip = state.runner.grip.splice(0);
  for (const cardId of grip) {
    const card = state.cardInstances[cardId];
    if (!card || card.zone.side !== "runner" || card.zone.zone !== "grip")
      throw Error("stored_access_trash_redraw_grip_binding_changed");
    state.cardInstances[cardId] = { ...card, faceup: false, rezzed: false };
  }
  state.runner.stack.push(...grip);
  shuffleRunnerStackInState(state, [
    RandomPurposeCode.StoredAccessTrashGripRedraw,
    id,
    state.stateVersion,
  ]);
  const drawn = host.drawCards(rule.redrawCount);
  action.payload = {
    ...action.payload,
    storedAccessTrashStage: "redraw",
    storedAccessTrashSourceDefinitionId: source.card.definitionId,
    storedAccessTrashShuffled: grip.length,
    storedAccessTrashDrawnNow: drawn,
  };
  return true;
}

export function storedAccessTrashRunOptions(
  state: GameState,
  build: typeof buildLegalAction,
  serverId: Fort,
  label: string,
  tax: number,
  runPayload: NonNullable<LegalAction["payload"]>,
): LegalAction[] {
  if (serverId !== "hq" && serverId !== "rd") return [];
  return currentRestrictedRunGrants(state).flatMap((grant) => {
    if (
      grant.effect.kind !== "one_free_stored_access_trash" ||
      !restrictedRunGrantAllows(grant, serverId)
    )
      return [];
    const source = cardRule(state, grant.sourceCardId, false);
    if (!source || source.card.definitionId !== grant.sourceDefinitionId)
      throw Error("stored_access_trash_grant_unbound");
    const title = definitionFor(state, grant.sourceCardId).title;
    const quoted = build(
      state,
      "runner",
      "start_run",
      `${title}: ${label} (vorbereitete Aktion)`,
      grant.sourceCardId,
      tax ? [{ credits: tax }] : [],
      {
        ...runPayload,
        cardId: grant.sourceCardId,
        sourceDefinitionId: grant.sourceDefinitionId,
        runnerAbility: SPEND_STORED_ACCESS_TRASH_RUN,
        restrictedActionGrantActionType: "start_run",
        restrictedActionGrantCostProfile: "no_click",
        restrictedActionGrantRemainingActions: 1,
        storedAccessTrashPermittedAtStart:
          runnerMayTrashAccessedCorpCards(state),
        cardImplementationCapabilityBindingKind: "card_spec_capability_key",
        cardImplementationAbilityKey: source.rule.capabilityKey,
        cardImplementationAbilityId: source.ability,
      },
    );
    quoted.abilityRef = {
      sourceCardInstanceId: grant.sourceCardId,
      sourceAbilityId: source.ability,
    };
    return [quoted];
  });
}

export function spendStoredAccessTrashRunAction(
  state: GameState,
  action: LegalAction,
  serverId: Fort,
): NonNullable<GameState["run"]>["storedAccessTrashRunGrant"] {
  const p = action.payload;
  if (p?.runnerAbility !== SPEND_STORED_ACCESS_TRASH_RUN) return;
  const id = String(action.source);
  const source = cardRule(state, id, false);
  if (
    !source ||
    !bankTiming(state) ||
    state.timingPoint !== "runner_action.main" ||
    state.run ||
    action.expiresAtStateVersion !== state.stateVersion ||
    action.type !== "start_run" ||
    action.side !== "runner" ||
    p.serverId !== serverId ||
    (serverId !== "hq" && serverId !== "rd") ||
    p.sourceDefinitionId !== source.card.definitionId ||
    p.cardId !== id ||
    p.cardImplementationAbilityId !== source.ability ||
    p.restrictedActionGrantActionType !== "start_run" ||
    p.restrictedActionGrantCostProfile !== "no_click" ||
    p.restrictedActionGrantRemainingActions !== 1 ||
    action.costs.some((cost) => !!cost.clicks)
  )
    throw Error("stored_access_trash_run_offer_changed");
  const grant = consumeRestrictedRunGrant(
    state,
    (g) =>
      g.effect.kind === "one_free_stored_access_trash" &&
      g.sourceCardId === id &&
      g.sourceDefinitionId === source.card.definitionId &&
      restrictedRunGrantAllows(g, serverId),
  );
  if (!grant) throw Error("stored_access_trash_run_not_banked");
  recordRunnerActionCapacityConsumed(state, 1);
  action.payload = {
    ...p,
    storedAccessTrashStage: "run_started",
    storedAccessTrashSourceDefinitionId: grant.sourceDefinitionId,
  };
  return {
    sourceCardId: id,
    sourceDefinitionId: grant.sourceDefinitionId,
    serverId,
  };
}

export function currentStoredAccessTrashOffer(state: GameState) {
  const run = state.run;
  const grant = run?.storedAccessTrashRunGrant;
  const breach = run?.breach;
  const item = breach?.queue[breach.currentIndex];
  const targetId = run?.accessedCardId;
  const target = targetId && state.cardInstances[targetId];
  if (
    !run?.successful ||
    !grant ||
    grant.used ||
    !breach ||
    !item ||
    !targetId ||
    !target ||
    successfulRunServerId(run) !== grant.serverId ||
    breach.serverId !== grant.serverId ||
    item.zone !== grant.serverId ||
    item.status !== "accessed" ||
    item.cardInstanceId !== targetId ||
    target.zone.side !== "corp" ||
    target.zone.zone !== grant.serverId ||
    !state.corp[grant.serverId].includes(targetId) ||
    !runnerMayTrashAccessedCorpCards(state) ||
    runnerTrashBlockedInFort(state, targetId)
  )
    return;
  const source = cardRule(state, grant.sourceCardId, false);
  if (!source || source.card.definitionId !== grant.sourceDefinitionId)
    throw Error("stored_access_trash_run_source_unbound");
  return {
    grant,
    targetId,
    definitionId: target.definitionId,
    runId: run.runId,
    index: breach.currentIndex,
  };
}

export function requireStoredAccessTrashOffer(
  state: GameState,
  action: LegalAction,
  targetId: CardInstanceId,
) {
  const p = action.payload;
  const offer = currentStoredAccessTrashOffer(state);
  if (
    !offer ||
    offer.targetId !== targetId ||
    action.source !== targetId ||
    action.side !== "runner" ||
    action.type !== "trash_accessed_card" ||
    action.expiresAtStateVersion !== state.stateVersion ||
    action.costs.length ||
    p?.accessTrashCostOverride !== 0 ||
    p.freeAccessTrash !== true ||
    p.storedAccessTrashForRunId !== offer.runId ||
    p.storedAccessTrashBreachIndex !== offer.index ||
    p.storedAccessTrashOfferSourceDefinitionId !==
      offer.grant.sourceDefinitionId ||
    p.cardId !== targetId
  )
    throw Error("stored_access_trash_access_offer_changed");
  return offer;
}
