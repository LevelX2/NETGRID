import { bindChoiceSource } from "@netgrid/shared";
import type { CorpHandArchiveEffectImplementation } from "@netgrid/cards/engine";
import type {
  CardCreditGainContinuation,
  CardInstanceId,
  CorpDrawCompletionReceipt,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import { activatedAbilityBindingForPersistedIdentity } from "../../ability-engine/card-capability-binding";
import { gainCreditsForCardImplementation } from "../card-implementation/card-effect-credit-gain";
import { discardHandCard } from "../state/zone-mutation";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import {
  canPayMaintenanceEntryCost,
  isInstalledCorpRoot,
  payMaintenanceEntryCost,
} from "../../mechanics/maintenance-state";
import { selectedChoiceIds } from "../choices/choice-validation";
import { corpGeneralCreditAvailability } from "../payment/corp-general-credit-availability";
import { definitionFor } from "../state/card-server-lookup";
import { drawCorpCards } from "../state/draw-random";
import {
  appendCorpDrawResult,
  drawCorpCardsForAction,
} from "./corp-draw-public-result";
import { spendCredits } from "../state/economy-mutation";
import {
  assertIceDiscardCreditBonus,
  corpDiscardRewardMetadata,
  discardCorpHandBatch,
} from "./corp-hand-discard";
import {
  corpAccessRecoveryRule,
  recoverCorpAccessTrash,
} from "./corp-access-recovery";

import {
  recordCorpRdReorderDrawResult,
  resolveCorpRdReorderDraw,
  startCorpRdReorderDraw,
} from "./corp-rd-reorder-draw";

const PREFIX = "corp_hand_archive";
type Sequence = NonNullable<GameState["corpHandArchiveSequence"]>;
export type CorpHandArchiveResumeHost = {
  beforeAccess: () => void;
  afterAccessTrash: () => void;
};
function operational(state: GameState, id: string) {
  const c = state.cardInstances[id];
  return (
    !!c &&
    c.owner === "corp" &&
    c.controller === "corp" &&
    c.rezzed === true &&
    !c.maintenance &&
    isInstalledCorpRoot(state, id)
  );
}
export function corpFaceupArchivesBottomTargets(state: GameState) {
  return state.corp.archives.filter((id) => {
    const c = state.cardInstances[id];
    return (
      c?.faceup === true &&
      c.zone.side === "corp" &&
      c.zone.zone === "archives" &&
      definitionFor(state, id).type !== "agenda"
    );
  });
}
type DiscardGainDrawRule = Extract<
  CorpHandArchiveEffectImplementation,
  { kind: "corp_discard_then_gain_draw" }
>;
type DiscardGainDrawContinuation = Extract<
  CardCreditGainContinuation,
  { kind: "corp_discard_gain_draw" }
>;
function discardGainDrawTargets(state: GameState, effect: DiscardGainDrawRule) {
  if (
    !["any_hq_card", "ice_in_hq"].includes(effect.target) ||
    !Number.isSafeInteger(effect.gainCredits) ||
    effect.gainCredits < 0 ||
    !Number.isSafeInteger(effect.drawCount) ||
    effect.drawCount < 0
  )
    throw Error("corp_discard_gain_draw_contract_invalid");
  return state.corp.hq.filter(
    (id) =>
      effect.target === "any_hq_card" ||
      definitionFor(state, id).type === "ice",
  );
}
function boundDiscardGainDrawRule(
  state: GameState,
  source: DiscardGainDrawContinuation,
) {
  if (
    source.turnSerial !== state.turnSerial ||
    state.run ||
    state.activeSide !== "corp" ||
    state.timingPoint !== "corp_action.main" ||
    !operational(state, source.sourceCardId)
  )
    throw Error("corp_discard_gain_draw_source_unavailable");
  const definition = definitionFor(state, source.sourceCardId);
  const binding = activatedAbilityBindingForPersistedIdentity(
    definition,
    source,
  );
  const effect = binding?.ability.effects[0];
  if (
    definition.id !== source.sourceDefinitionId ||
    binding?.ability.effects.length !== 1 ||
    effect?.kind !== "corp_discard_then_gain_draw"
  )
    throw Error("corp_discard_gain_draw_ability_unbound");
  return effect;
}
export function resumeCorpDiscardGainDraw(
  state: GameState,
  action: LegalAction,
  source: DiscardGainDrawContinuation,
) {
  if (state.pendingChoice || state.pendingCorpCreditGainReplacement)
    throw Error("corp_discard_gain_draw_credit_unresolved");
  const effect = boundDiscardGainDrawRule(state, source);
  if (effect.drawCount > 0)
    drawCorpCardsForAction(state, action, effect.drawCount, source);
}

export function canStartCorpHandArchiveAbility(
  state: GameState,
  sourceId: string,
  effect: CorpHandArchiveEffectImplementation,
) {
  if (
    state.activeSide !== "corp" ||
    state.run ||
    state.pendingChoice ||
    state.corpHandArchiveSequence ||
    state.timingPoint !== "corp_action.main" ||
    !operational(state, sourceId)
  )
    return false;
  if (effect.kind === "corp_discard_then_gain_draw")
    return discardGainDrawTargets(state, effect).length > 0;
  if (effect.kind === "corp_draw_then_discard")
    assertIceDiscardCreditBonus(effect.iceDiscardCreditBonus);
  return (
    effect.kind === "corp_draw_then_discard" ||
    effect.kind === "corp_rd_top_reorder_then_draw" ||
    corpFaceupArchivesBottomTargets(state).length > 0
  );
}
function cardOptions(state: GameState, ids: string[]) {
  return ids.map((id) => ({
    id,
    value: id,
    label: definitionFor(state, id).title,
    publicLabel: "Karte",
    metadata: {
      targetCardInstanceId: id,
      targetDefinitionId: definitionFor(state, id).id,
    },
  }));
}
function choiceForCards(
  state: GameState,
  sequence: Sequence,
  ids: string[],
  min: number,
  max: number,
  prompt: string,
  ordered = false,
) {
  if (state.pendingChoice) throw Error("corp_hand_archive_choice_already_open");
  state.pendingChoice = {
    choiceId: `${PREFIX}:${sequence.kind}:${sequence.sourceId}:${state.stateVersion + 1}`,
    side: "corp",
    source: bindChoiceSource(`${PREFIX}.${sequence.kind}`, {
      sourceCardId: sequence.sourceId,
    }),
    sourceCardInstanceId: sequence.sourceId,
    sourceCardDefinitionId: sequence.sourceDefinitionId,
    kind: "select_cards",
    presentationKey:
      sequence.kind === "draw_discard" || sequence.kind === "discard_gain_draw"
        ? "corp_hand_archive_discard"
        : sequence.kind === "archives_bottom"
          ? "corp_hand_archive_bottom"
          : "corp_hand_archive_hq",
    prompt,
    options: cardOptions(state, ids).map((option) => ({
      ...option,
      metadata: {
        ...option.metadata,
        ...(sequence.kind === "draw_discard" &&
        sequence.iceDiscardCreditBonus !== undefined
          ? corpDiscardRewardMetadata(
              state,
              sequence.sourceId,
              option.id,
              sequence.iceDiscardCreditBonus,
            )
          : {}),
      },
    })),
    minSelections: min,
    maxSelections: max,
    ...(ordered ? { selectionOrdering: "ordered" as const } : {}),
    stateVersion: state.stateVersion + 1,
    visibility: "hidden_info_barrier",
  };
}
function publicResult(action: LegalAction, sequence: Sequence, count: number) {
  action.payload = {
    ...(action.payload ?? {}),
    hiddenZoneBarrier: true,
    hiddenZoneAction: sequence.kind,
    sourceDefinitionId: sequence.sourceDefinitionId,
    movedCount: count,
    hiddenZoneContentsChanged: count > 0,
  };
}
export function startCorpDrawThenBottomHq(
  state: GameState,
  action: LegalAction,
  sourceId: CardInstanceId,
  drawCount: number,
) {
  const sourceDefinitionId = definitionFor(state, sourceId).id;
  const utility =
    cardImplementationForDefinitionId(sourceDefinitionId)?.corpUtility;
  if (
    utility?.kind !== "purge_virus_location_or_draw_then_bottom_hq" ||
    utility.drawCount !== drawCount ||
    state.pendingChoice ||
    state.corpHandArchiveSequence ||
    !state.corp.archives.includes(sourceId)
  )
    throw Error("corp_draw_bottom_source_binding_invalid");
  state.corpHandArchiveSequence = {
    kind: "draw_bottom",
    sourceId,
    sourceDefinitionId,
    stage: "drawing",
  };
  drawCorpCards(state, drawCount, {
    kind: "corp_hand_archive",
    sourceCardId: sourceId,
    sourceDefinitionId,
  });
  if (!state.pendingCorpDraw) finishCorpHandArchiveDraw(state, action);
}

export function startCorpHandArchiveAbility(
  state: GameState,
  action: LegalAction,
  sourceId: string,
  effect: CorpHandArchiveEffectImplementation,
) {
  if (
    !operational(state, sourceId) ||
    state.corpHandArchiveSequence ||
    state.pendingChoice
  )
    throw Error("corp_hand_archive_source_unavailable");
  const sourceDefinitionId = definitionFor(state, sourceId).id;
  if (effect.kind === "corp_rd_top_reorder_then_draw") {
    startCorpRdReorderDraw(state, action, sourceId, effect);
    return;
  }
  if (effect.kind === "corp_discard_then_gain_draw") {
    const sourceAbilityId = action.abilityRef?.sourceAbilityId;
    if (!sourceAbilityId || !Number.isSafeInteger(state.turnSerial))
      throw Error("corp_discard_gain_draw_activation_unbound");
    const sequence: Sequence = {
      kind: "discard_gain_draw",
      sourceId,
      sourceDefinitionId,
      sourceAbilityId,
      turnSerial: state.turnSerial!,
    };
    const targets = discardGainDrawTargets(state, effect);
    if (!targets.length) throw Error("corp_discard_gain_draw_no_target");
    state.corpHandArchiveSequence = sequence;
    choiceForCards(state, sequence, targets, 1, 1, "Wirf 1 Karte aus HQ ab");
    return;
  }
  if (effect.kind === "corp_draw_then_discard") {
    assertIceDiscardCreditBonus(effect.iceDiscardCreditBonus);
    if (
      !Number.isSafeInteger(effect.drawCount) ||
      effect.drawCount < 1 ||
      !Number.isSafeInteger(effect.discardCount) ||
      effect.discardCount < 1
    )
      throw Error("corp_draw_discard_contract_invalid");
    state.corpHandArchiveSequence = {
      kind: "draw_discard",
      sourceId,
      sourceDefinitionId,
      discardCount: effect.discardCount,
      hqCountBeforeDraw: state.corp.hq.length,
      drawTransaction: { transactionId: state.stateVersion + 1, drawnCount: 0 },
      ...(effect.iceDiscardCreditBonus !== undefined
        ? { iceDiscardCreditBonus: effect.iceDiscardCreditBonus }
        : {}),
      stage: "drawing",
    };
    const sequence = state.corpHandArchiveSequence;
    drawCorpCards(state, effect.drawCount, {
      kind: "corp_hand_archive",
      sourceCardId: sourceId,
      sourceDefinitionId,
    });
    sequence.drawTransaction.drawnCount = state.pendingCorpDraw
      ? state.pendingCorpDraw.drawnCardIds.length
      : state.corp.hq.length - sequence.hqCountBeforeDraw;
    if (!state.pendingCorpDraw) finishCorpHandArchiveDraw(state, action);
    return;
  }
  const targets = corpFaceupArchivesBottomTargets(state);
  if (!targets.length) throw Error("corp_archives_bottom_target_missing");
  const sequence: Sequence = {
    kind: "archives_bottom",
    sourceId,
    sourceDefinitionId,
  };
  state.corpHandArchiveSequence = sequence;
  action.payload = {
    ...action.payload,
    hiddenZoneBarrier: true,
    hiddenZoneAction: "archives_bottom",
    sourceDefinitionId,
  };
  choiceForCards(
    state,
    sequence,
    targets,
    1,
    1,
    "Eine offenliegende Nichtagenda unter R&D legen",
  );
}
export function openCorpHqBeforeAccess(state: GameState): boolean {
  const run = state.run;
  if (
    !run ||
    run.attackedServerId !== "hq" ||
    run.breach ||
    state.pendingChoice ||
    state.corpHandArchiveSequence
  )
    return false;
  for (const id of state.corp.servers
    .flatMap((s) => s.root)
    .slice()
    .sort()) {
    if (
      !operational(state, id) ||
      run.corpHqBeforeAccessDecidedSourceIds?.includes(id)
    )
      continue;
    const rule = cardImplementationForDefinitionId(
      state.cardInstances[id]!.definitionId,
    )?.successfulRunFollowups?.find(
      (f) => f.kind === "corp_hq_bottom_then_draw",
    );
    if (!rule) continue;
    if (
      rule.min !== 0 ||
      rule.max !== 2 ||
      rule.cost.kind !== "enter_maintenance" ||
      !canPayMaintenanceEntryCost(state, id)
    )
      throw Error("corp_hq_before_access_contract_invalid");
    (run.corpHqBeforeAccessDecidedSourceIds ??= []).push(id);
    const sequence: Sequence = {
      kind: "hq_before_access",
      sourceId: id,
      sourceDefinitionId: state.cardInstances[id]!.definitionId,
      runId: run.runId,
      stage: "choose",
    };
    state.corpHandArchiveSequence = sequence;
    choiceForCards(
      state,
      sequence,
      state.corp.hq,
      0,
      rule.max,
      "HQ-Karten in gewählter Reihenfolge unter R&D legen; leer lassen zum Passen",
      true,
    );
    state.pendingChoice!.options.push({
      id: "overload_zero",
      value: 0,
      label: "Ohne Karten überlasten",
      metadata: {
        optionKind: "overload_without_targets",
        maintenanceSourceCardId: id,
      },
    });
    return true;
  }
  return false;
}
export function finishCorpHandArchiveDraw(
  state: GameState,
  action: LegalAction,
  host?: CorpHandArchiveResumeHost,
  receipt?: CorpDrawCompletionReceipt,
) {
  const sequence = state.corpHandArchiveSequence;
  if (!sequence || state.pendingCorpDraw || state.pendingChoice)
    throw Error("corp_hand_archive_draw_continuation_invalid");
  if (sequence.kind === "draw_discard" && sequence.stage === "drawing") {
    const expected = sequence.drawTransaction;
    if (
      !Number.isSafeInteger(expected.drawnCount) ||
      expected.drawnCount < 0 ||
      (receipt
        ? receipt.transactionId !== expected.transactionId ||
          receipt.drawnCount !== expected.drawnCount
        : expected.transactionId !== state.stateVersion + 1)
    )
      throw Error("corp_hand_archive_draw_receipt_unbound");
    appendCorpDrawResult(state, action, {
      sourceCardId: sequence.sourceId,
      sourceDefinitionId: sequence.sourceDefinitionId,
      effectId: `corp_hand_archive.draw.${sequence.sourceId}.${expected.transactionId}`,
      drawnCount: expected.drawnCount,
    });
  }
  if (state.winner) {
    delete state.corpHandArchiveSequence;
    return;
  }
  if (sequence.kind === "rd_reorder_draw" && sequence.stage === "drawing") {
    const drawn = action.payload?.strategicPlanningGroupNetDrawCount;
    if (typeof drawn !== "number")
      throw Error("corp_rd_reorder_draw_result_missing");
    recordCorpRdReorderDrawResult(action, sequence, drawn);
    delete state.corpHandArchiveSequence;
    return;
  }
  if (sequence.kind === "draw_bottom" && sequence.stage === "drawing") {
    if (!state.corp.hq.length) throw Error("corp_draw_bottom_hq_missing");
    sequence.stage = "choose";
    choiceForCards(
      state,
      sequence,
      state.corp.hq,
      1,
      1,
      "Lege genau 1 HQ-Karte verdeckt ganz unter R&D",
    );
    return;
  }
  if (sequence.kind === "draw_discard" && sequence.stage === "drawing") {
    const count = Math.min(sequence.discardCount, state.corp.hq.length);
    if (!count) {
      delete state.corpHandArchiveSequence;
      return;
    }
    sequence.stage = "choose";
    choiceForCards(
      state,
      sequence,
      state.corp.hq,
      count,
      count,
      `Wirf ${count} Karte(n) aus HQ ab`,
    );
    return;
  }
  if (
    sequence.kind !== "hq_before_access" ||
    sequence.stage !== "drawing" ||
    state.run?.runId !== sequence.runId ||
    !host
  )
    throw Error("corp_hq_before_access_resume_invalid");
  delete state.corpHandArchiveSequence;
  host.beforeAccess();
}
export function accessTrashRecoveryTargets(state: GameState, ids: string[]) {
  return ids.flatMap((cardId) => {
    const card = state.cardInstances[cardId],
      d = card && definitionFor(state, cardId);
    return card?.zone.side === "corp" &&
      card.zone.zone === "archives" &&
      state.corp.archives.includes(cardId) &&
      (d?.type === "upgrade" ||
        (d?.type === "asset" && d.subtypes?.includes("node")))
      ? [{ cardId, definitionId: d.id }]
      : [];
  });
}
function recoverySources(state: GameState, targetId: string) {
  return state.corp.servers
    .flatMap((s) => s.root)
    .slice()
    .sort()
    .filter(
      (id) =>
        id !== targetId &&
        operational(state, id) &&
        canPayMaintenanceEntryCost(state, id) &&
        cardImplementationForDefinitionId(
          state.cardInstances[id]!.definitionId,
        )?.accessHooks?.some(
          (h) =>
            h.kind ===
            "recover_other_node_or_upgrade_trashed_by_runner_during_access",
        ),
    );
}
function nextRecoveryChoice(state: GameState): boolean {
  const seq = state.corpHandArchiveSequence;
  if (
    seq?.kind !== "access_recovery" ||
    state.run?.runId !== seq.runId ||
    !state.run.breach ||
    state.run.phase !== "access"
  )
    throw Error("corp_access_recovery_window_invalid");
  while (seq.targets.length) {
    const target = seq.targets[0]!;
    if (
      !accessTrashRecoveryTargets(state, [target.cardId]).some(
        (t) => t.definitionId === target.definitionId,
      )
    ) {
      seq.targets.shift();
      seq.decidedSources = [];
      continue;
    }
    const sourceId = recoverySources(state, target.cardId).find(
      (id) =>
        !seq.decidedSources.includes(id) &&
        corpGeneralCreditAvailability(state) >=
          corpAccessRecoveryRule(state.cardInstances[id]!.definitionId)!.cost
            .credits,
    );
    if (!sourceId) {
      seq.targets.shift();
      seq.decidedSources = [];
      continue;
    }
    seq.sourceId = sourceId;
    seq.sourceDefinitionId = state.cardInstances[sourceId]!.definitionId;
    const creditCost = corpAccessRecoveryRule(seq.sourceDefinitionId)!.cost
      .credits;
    state.pendingChoice = {
      choiceId: `${PREFIX}:access_recovery:${sourceId}:${state.stateVersion + 1}`,
      source: bindChoiceSource("corp_hand_archive.access_recovery", {
        sourceCardId: sourceId,
      }),
      sourceCardInstanceId: sourceId,
      sourceCardDefinitionId: seq.sourceDefinitionId,
      side: "corp",
      kind: "select_option",
      presentationKey: "corp_hand_archive_recovery",
      prompt: `Diese getrashte Karte für ${creditCost} Credits und Wartung nach HQ nehmen?`,
      options: [
        {
          id: "recover",
          label: `${creditCost} Credits und Wartung: Karte nach HQ`,
          value: target.cardId,
          metadata: {
            sourceCardInstanceId: sourceId,
            targetCardInstanceId: target.cardId,
            targetDefinitionId: target.definitionId,
            creditCost,
            maintenanceSourceCardId: sourceId,
          },
        },
        { id: "pass", label: "Passen" },
      ],
      minSelections: 1,
      maxSelections: 1,
      stateVersion: state.stateVersion + 1,
      visibility: "hidden_info_barrier",
    };
    return true;
  }
  return false;
}
/** Called only for real Runner access trash of targets that were installed. */
export function startCorpAccessRecovery(
  state: GameState,
  installedTrashedIds: string[],
  completeCurrentAccess: boolean,
): boolean {
  if (
    !state.run?.breach ||
    state.run.phase !== "access" ||
    state.pendingChoice ||
    state.corpHandArchiveSequence
  )
    return false;
  const targets = accessTrashRecoveryTargets(state, installedTrashedIds);
  const first = targets[0];
  if (!first) return false;
  state.corpHandArchiveSequence = {
    kind: "access_recovery",
    runId: state.run.runId,
    sourceId: first.cardId,
    sourceDefinitionId: first.definitionId,
    targets,
    decidedSources: [],
    completeCurrentAccess,
  };
  if (nextRecoveryChoice(state)) return true;
  delete state.corpHandArchiveSequence;
  return false;
}
export function resolveCorpHandArchiveChoice(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
  host: CorpHandArchiveResumeHost,
) {
  const seq = state.corpHandArchiveSequence,
    choice = state.pendingChoice;
  if (
    !seq ||
    !choice ||
    choice.side !== "corp" ||
    action.side !== "corp" ||
    choice.source !==
      bindChoiceSource(`${PREFIX}.${seq.kind}`, {
        sourceCardId: seq.sourceId,
      }) ||
    state.cardInstances[seq.sourceId]?.definitionId !== seq.sourceDefinitionId
  )
    throw Error("corp_hand_archive_choice_binding_invalid");
  const ids = selectedChoiceIds(player.selectedChoices);
  if (
    new Set(ids).size !== ids.length ||
    ids.some((id) => !choice.options.some((o) => o.id === id)) ||
    ids.length < choice.minSelections ||
    ids.length > choice.maxSelections
  )
    throw Error("corp_hand_archive_selection_invalid");
  if (seq.kind === "rd_reorder_draw") {
    if (
      !operational(state, seq.sourceId) ||
      state.activeSide !== "corp" ||
      state.timingPoint !== "corp_action.main" ||
      state.run
    )
      throw Error("corp_rd_reorder_draw_source_unavailable");
    resolveCorpRdReorderDraw(state, action, seq, ids);
    return;
  }
  if (seq.kind === "access_recovery") {
    const target = seq.targets[0]!;
    if (
      state.run?.runId !== seq.runId ||
      !accessTrashRecoveryTargets(state, [target.cardId]).some(
        (t) => t.definitionId === target.definitionId,
      ) ||
      !recoverySources(state, target.cardId).includes(seq.sourceId)
    )
      throw Error("corp_access_recovery_target_changed");
    if (ids[0] === "recover") {
      const rule = corpAccessRecoveryRule(seq.sourceDefinitionId)!;
      const offered = choice.options.find((o) => o.id === "recover");
      if (
        offered?.value !== target.cardId ||
        offered.metadata?.creditCost !== rule.cost.credits ||
        offered.metadata.maintenanceSourceCardId !== seq.sourceId
      )
        throw Error("corp_access_recovery_offer_changed");
      recoverCorpAccessTrash(state, seq.sourceId, target.cardId);
      publicResult(action, seq, 1);
      action.payload = {
        ...action.payload,
        accessRecoveryUsed: true,
        accessRecoveryCreditsPaid: rule.cost.credits,
        accessRecoveryTargetDefinitionId: target.definitionId,
      };
    } else if (ids[0] !== "pass")
      throw Error("corp_access_recovery_decision_invalid");
    else {
      publicResult(action, seq, 0);
      action.payload = {
        ...action.payload,
        accessRecoveryUsed: false,
        accessRecoveryCreditsPaid: 0,
        accessRecoveryTargetDefinitionId: target.definitionId,
      };
    }
    seq.decidedSources.push(seq.sourceId);
    delete state.pendingChoice;
    if (nextRecoveryChoice(state)) return;
    const complete = seq.completeCurrentAccess;
    delete state.corpHandArchiveSequence;
    if (complete) host.afterAccessTrash();
    return;
  }
  if (seq.kind === "archives_bottom") {
    const target = ids[0]!;
    if (!corpFaceupArchivesBottomTargets(state).includes(target))
      throw Error("corp_archives_bottom_target_changed");
    const targetDefinitionId = definitionFor(state, target).id;
    state.corp.archives = state.corp.archives.filter((id) => id !== target);
    state.corp.rd.push(target);
    Object.assign(state.cardInstances[target]!, {
      zone: { side: "corp", zone: "rd" },
      faceup: false,
      rezzed: false,
    });
    publicResult(action, seq, 1);
    action.payload = {
      ...action.payload,
      targetCardDefinitionId: targetDefinitionId,
    };
    delete state.pendingChoice;
    delete state.corpHandArchiveSequence;
    return;
  }
  const zeroOverload =
    seq.kind === "hq_before_access" && ids.includes("overload_zero");
  if (zeroOverload && ids.length !== 1)
    throw Error("corp_hq_zero_overload_selection_invalid");
  const cardIds = zeroOverload ? [] : ids;
  if (
    cardIds.some(
      (id) =>
        !state.corp.hq.includes(id) ||
        state.cardInstances[id]?.zone.side !== "corp" ||
        state.cardInstances[id]?.zone.zone !== "hq",
    )
  )
    throw Error("corp_hq_selected_target_changed");
  if (seq.kind === "draw_bottom") {
    const utility = cardImplementationForDefinitionId(
      seq.sourceDefinitionId,
    )?.corpUtility;
    if (
      seq.stage !== "choose" ||
      ids.length !== 1 ||
      utility?.kind !== "purge_virus_location_or_draw_then_bottom_hq" ||
      !state.corp.archives.includes(seq.sourceId) ||
      state.activeSide !== "corp" ||
      state.run ||
      state.timingPoint !== "corp_action.main"
    )
      throw Error("corp_draw_bottom_binding_changed");
    const id = ids[0]!;
    state.corp.hq = state.corp.hq.filter((cardId) => cardId !== id);
    state.corp.rd.push(id);
    Object.assign(state.cardInstances[id]!, {
      zone: { side: "corp", zone: "rd" },
      faceup: false,
      rezzed: false,
    });
    publicResult(action, seq, 1);
    delete state.pendingChoice;
    delete state.corpHandArchiveSequence;
    return;
  }
  if (seq.kind === "discard_gain_draw") {
    const source = {
      kind: "corp_discard_gain_draw",
      sourceCardId: seq.sourceId,
      sourceDefinitionId: seq.sourceDefinitionId,
      sourceAbilityId: seq.sourceAbilityId,
      turnSerial: seq.turnSerial,
    } as const;
    const effect = boundDiscardGainDrawRule(state, source);
    if (
      cardIds.length !== 1 ||
      !discardGainDrawTargets(state, effect).includes(cardIds[0]!)
    )
      throw Error("corp_discard_gain_draw_target_unbound");
    delete state.pendingChoice;
    delete state.corpHandArchiveSequence;
    discardHandCard(state, "corp", cardIds[0]!);
    const gain = gainCreditsForCardImplementation(state, {
      side: "corp",
      amount: effect.gainCredits,
      sourceCardId: seq.sourceId,
      sourceDefinitionId: seq.sourceDefinitionId,
      gainOrdinal: 1,
      kind: "standard",
      reason: "corp_hand_discard",
    });
    const replaced = state.pendingCorpCreditGainReplacement;
    publicResult(action, seq, 1);
    action.payload = {
      ...action.payload,
      ...gain.publicPayload,
      corpDiscardCreditsGained: gain.creditedAmount,
      corpDiscardCreditGainPending: replaced !== undefined,
    };
    if (replaced && effect.drawCount > 0) {
      if (replaced.continuation)
        throw Error("corp_discard_gain_draw_continuation_occupied");
      replaced.continuation = source;
    } else if (!replaced) resumeCorpDiscardGainDraw(state, action, source);
    return;
  }
  if (seq.kind === "draw_discard") {
    if (
      seq.stage !== "choose" ||
      ids.length !== Math.min(seq.discardCount, state.corp.hq.length)
    )
      throw Error("corp_draw_discard_amount_invalid");
    delete state.pendingChoice;
    delete state.corpHandArchiveSequence;
    const gain = discardCorpHandBatch(
      state,
      seq.sourceId,
      ids,
      seq.iceDiscardCreditBonus,
    );
    publicResult(action, seq, ids.length);
    action.payload = {
      ...action.payload,
      ...gain.publicPayload,
      corpDiscardCreditsGained: gain.creditedAmount,
      corpDiscardCreditGainPending:
        state.pendingCorpCreditGainReplacement !== undefined,
    };
    return;
  }
  if (
    state.run?.runId !== seq.runId ||
    seq.stage !== "choose" ||
    state.run.breach ||
    !operational(state, seq.sourceId) ||
    cardIds.length > 2
  )
    throw Error("corp_hq_before_access_binding_changed");
  const used = zeroOverload || cardIds.length > 0;
  if (used) {
    if (!canPayMaintenanceEntryCost(state, seq.sourceId))
      throw Error("corp_hq_before_access_cost_unavailable");
    payMaintenanceEntryCost(state, seq.sourceId);
    state.corp.hq = state.corp.hq.filter((id) => !cardIds.includes(id));
    for (const id of cardIds) {
      state.corp.rd.push(id);
      Object.assign(state.cardInstances[id]!, {
        zone: { side: "corp", zone: "rd" },
        faceup: false,
        rezzed: false,
      });
    }
  }
  delete state.pendingChoice;
  publicResult(action, seq, cardIds.length);
  action.payload = {
    ...action.payload,
    corpHqBottomUsed: used,
    corpHqBottomDrawPending: false,
  };
  if (!cardIds.length) {
    delete state.corpHandArchiveSequence;
    host.beforeAccess();
    return;
  }
  seq.stage = "drawing";
  drawCorpCards(state, cardIds.length, {
    kind: "corp_hand_archive",
    sourceCardId: seq.sourceId,
    sourceDefinitionId: seq.sourceDefinitionId,
  });
  action.payload.corpHqBottomDrawPending = state.pendingCorpDraw !== undefined;
  if (!state.pendingCorpDraw) finishCorpHandArchiveDraw(state, action, host);
}
