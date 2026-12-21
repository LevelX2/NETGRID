import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { canonicalCapabilityId } from "@netgrid/cards/planning";
import { validateCorpAccessRecoveryQuote } from "../../actions/corp-access-recovery-facts";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import {
  corpFaceupNonAgendaArchives,
  corpHandArchiveFunction,
} from "../../actions/corp-hand-archive-facts";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";

export function currentCorpHandArchiveChoiceFacts(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const c = input.playerView.pendingChoice;
  const fail = () => {
    throw unresolvedChoiceFailure(
      input,
      action,
      "Bind the current private hand/archive choice to its exact installed source and complete known own-card options.",
    );
  };
  if (
    input.side !== "corp" ||
    !c ||
    !c.source.startsWith("corp_hand_archive.") ||
    exactCurrentChoiceAction(input, c)?.actionId !== action.actionId
  )
    return fail();
  const mode = c.source.slice("corp_hand_archive.".length).split(":")[0];
  const source = (
    mode === "draw_bottom"
      ? input.playerView.own.heapOrArchives
      : input.playerView.servers.flatMap((s) => s.root)
  ).find((x) => x.instanceId === c.sourceCardInstanceId);
  if (
    !source?.known ||
    !source.definitionId ||
    source.definitionId !== c.sourceCardDefinitionId ||
    source.controller !== "corp" ||
    source.owner !== "corp" ||
    c.source.split(":")[1] !== source.instanceId
  )
    return fail();
  const engine = planningCardByDefinitionId(source.definitionId)!.engine;
  if (
    ![
      "draw_discard",
      "discard_gain_draw",
      "draw_bottom",
      "rd_reorder_draw",
      "archives_bottom",
      "hq_before_access",
      "access_recovery",
    ].includes(mode!)
  )
    return fail();
  if (mode === "access_recovery") {
    const hooks = engine.accessHooks?.filter(
      (h) =>
        h.kind ===
        "recover_other_node_or_upgrade_trashed_by_runner_during_access",
    );
    const hook = hooks?.length === 1 ? hooks[0] : undefined;
    const quote = validateCorpAccessRecoveryQuote(action);
    if (
      !input.playerView.run ||
      c.kind !== "select_option" ||
      source.maintenance ||
      !source.rezzed ||
      !engine.accessHooks?.some(
        (h) =>
          h.kind ===
          "recover_other_node_or_upgrade_trashed_by_runner_during_access",
      )
    )
      return fail();
    const recover = c.options.find((o) => o.id === "recover"),
      pass = c.options.find((o) => o.id === "pass"),
      m = recover?.metadata,
      target = input.playerView.own.heapOrArchives.find(
        (x) => x.instanceId === recover?.value,
      );
    if (
      !recover ||
      !pass ||
      c.options.length !== 2 ||
      !target?.known ||
      !target.definitionId ||
      !hook ||
      !quote ||
      quote.stateVersion !== input.playerView.stateVersion ||
      quote.runId !== input.playerView.run?.runId ||
      quote.sourceCardInstanceId !== source.instanceId ||
      quote.sourceDefinitionId !== source.definitionId ||
      quote.capabilityId !==
        canonicalCapabilityId(source.definitionId, hook.capabilityKey) ||
      quote.targetCardInstanceId !== target.instanceId ||
      quote.targetDefinitionId !== target.definitionId ||
      quote.creditCost !== hook.cost.credits ||
      m?.creditCost !== quote.creditCost ||
      m.maintenanceSourceCardId !== source.instanceId ||
      m.sourceCardInstanceId !== source.instanceId ||
      target.instanceId !== m.targetCardInstanceId ||
      target.definitionId !== m.targetDefinitionId ||
      (target.type !== "upgrade" &&
        !(target.type === "asset" && target.subtypes?.includes("node")))
    )
      return fail();
    return {
      choice: c,
      source,
      mode,
      cards: [{ option: recover, card: target }],
      recoveryQuote: quote,
    };
  }
  const ability = corpHandArchiveFunction(source.definitionId),
    effect = ability?.effects[0];
  if (mode === "rd_reorder_draw") {
    if (
      effect?.kind !== "corp_rd_top_reorder_then_draw" ||
      input.playerView.run ||
      !source.rezzed ||
      source.maintenance
    )
      return fail();
    if (
      c.kind !== "select_cards" ||
      c.selectionOrdering !== "ordered" ||
      c.options.length < 2 ||
      c.options.length !==
        Math.min(effect.maxLookCount, input.playerView.own.stackOrRdCount) ||
      c.minSelections !== c.options.length ||
      c.maxSelections !== c.options.length
    )
      return fail();
  }
  if (
    c.kind !== "select_cards" ||
    (mode === "draw_bottom" &&
      (source.type !== "operation" ||
        input.playerView.run ||
        engine.corpUtility?.kind !==
          "purge_virus_location_or_draw_then_bottom_hq" ||
        c.minSelections !== 1 ||
        c.maxSelections !== 1 ||
        c.options.length !== input.playerView.own.gripOrHq.length ||
        input.playerView.own.gripOrHq.some(
          (card) => !c.options.some((o) => o.value === card.instanceId),
        ))) ||
    (mode === "draw_discard" && effect?.kind !== "corp_draw_then_discard") ||
    (mode === "archives_bottom" &&
      effect?.kind !== "corp_faceup_archives_card_to_rd_bottom") ||
    (mode === "hq_before_access" &&
      (!input.playerView.run ||
        !engine.successfulRunFollowups?.some(
          (f) => f.kind === "corp_hq_bottom_then_draw",
        )))
  )
    return fail();
  if (mode === "discard_gain_draw") {
    if (
      effect?.kind !== "corp_discard_then_gain_draw" ||
      !source.rezzed ||
      source.maintenance ||
      input.playerView.run ||
      c.minSelections !== 1 ||
      c.maxSelections !== 1 ||
      !["any_hq_card", "ice_in_hq"].includes(effect.target)
    )
      return fail();
    const eligible = input.playerView.own.gripOrHq.filter(
      (card) => effect.target === "any_hq_card" || card.type === "ice",
    );
    if (
      eligible.length !== c.options.length ||
      eligible.some(
        (card) =>
          !c.options.some(
            (option) =>
              option.value === card.instanceId &&
              option.metadata?.targetDefinitionId === card.definitionId,
          ),
      )
    )
      return fail();
  }
  if (mode === "draw_discard") {
    if (
      effect?.kind !== "corp_draw_then_discard" ||
      !source.rezzed ||
      source.maintenance ||
      input.playerView.run ||
      c.minSelections !==
        Math.min(effect.discardCount, input.playerView.own.gripOrHq.length) ||
      c.maxSelections !== c.minSelections ||
      c.options.length !== input.playerView.own.gripOrHq.length
    )
      return fail();
    if (effect.iceDiscardCreditBonus !== undefined)
      for (const option of c.options) {
        const m = option.metadata;
        if (
          m?.discardCreditGainUnknown === true
            ? m.discardCreditGain !== undefined
            : typeof m?.discardCreditGain !== "number" ||
              !Number.isSafeInteger(m.discardCreditGain) ||
              m.discardCreditGain < 0
        )
          return fail();
      }
  }
  const pool =
    mode === "archives_bottom"
      ? corpFaceupNonAgendaArchives(input)
      : input.playerView.own.gripOrHq;
  const zeroOptions = c.options.filter(
    (option) => option.metadata?.optionKind === "overload_without_targets",
  );
  if (
    mode === "hq_before_access"
      ? zeroOptions.length !== 1 ||
        zeroOptions[0]!.id !== "overload_zero" ||
        zeroOptions[0]!.value !== 0 ||
        zeroOptions[0]!.metadata?.maintenanceSourceCardId !== source.instanceId
      : zeroOptions.length !== 0
  )
    return fail();
  const cards = c.options
    .filter((o) => o.selectable !== false && !zeroOptions.includes(o))
    .map((option) => {
      const card =
        mode === "rd_reorder_draw"
          ? option.card
          : pool.find((x) => x.instanceId === option.value);
      if (
        !card?.known ||
        !card.definitionId ||
        card.owner !== "corp" ||
        card.instanceId !== option.value
      )
        return fail();
      return { option, card };
    });
  if (
    cards.length < c.minSelections ||
    (mode === "hq_before_access" &&
      (c.selectionOrdering !== "ordered" ||
        c.minSelections !== 0 ||
        c.maxSelections !== 2 ||
        cards.length !== input.playerView.own.gripOrHq.length))
  )
    return fail();
  return { choice: c, source, mode, cards };
}
export function currentCorpHandArchiveChoicePrice(
  input: AiDecisionInput,
  action: LegalAction,
  selectedOptionIds?: readonly string[],
) {
  if (
    input.side !== "corp" ||
    !input.playerView.pendingChoice?.source.startsWith("corp_hand_archive.")
  )
    return;
  const q = currentCorpHandArchiveChoiceFacts(input, action);
  if (q.mode === "access_recovery") {
    if (!selectedOptionIds) return;
    if (
      selectedOptionIds.length !== 1 ||
      !["recover", "pass"].includes(selectedOptionIds[0]!)
    )
      throw unresolvedChoiceFailure(
        input,
        action,
        "Price only the exact Hand-bound optional recovery decision.",
      );
    return {
      credits:
        selectedOptionIds[0] === "recover" ? q.recoveryQuote!.creditCost : 0,
    };
  }
  return {
    credits: 0,
  };
}
