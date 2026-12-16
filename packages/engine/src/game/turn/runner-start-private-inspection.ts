import { RandomPurposeCode } from "@netgrid/shared";
import { shuffleStateIds } from "../state/draw-random";
import { ensureRunnerTurnFlags } from "../state/turn-flags-counters";
import type {
  CardInstanceId,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { selectedChoiceIds } from "../choices/choice-validation";
import { definitionFor } from "../state/card-server-lookup";

const SELECT = "runner_start.private_inspection_hq_select";
const VIEW = "runner_start.private_inspection_view";
const STACK_VIEW = "runner_start.private_inspection_stack_view";
export const RUNNER_START_RD_VIEW = "runner_start.private_inspection_rd_view";
export const RUNNER_START_RD_SHUFFLE =
  "runner_start.private_inspection_rd_shuffle";
export const isRunnerStartInspectionChoice = (source?: string) =>
  source === SELECT ||
  source === VIEW ||
  source === STACK_VIEW ||
  source === RUNNER_START_RD_VIEW ||
  source === RUNNER_START_RD_SHUFFLE;

function inspection(state: GameState, id: CardInstanceId) {
  const card = state.cardInstances[id];
  if (
    !card?.faceup ||
    card.controller !== "runner" ||
    !state.runner.rig.resources.includes(id)
  )
    return;
  const rule = cardImplementationForDefinitionId(
    card.definitionId,
  )?.runnerStartPrivateInspection;
  if (!rule) return;
  const copies = state.runner.rig.resources
    .filter((copy) => {
      const other = state.cardInstances[copy];
      return (
        other?.faceup &&
        other.controller === "runner" &&
        other.definitionId === card.definitionId
      );
    })
    .sort();
  return { copies, rule, definitionId: card.definitionId };
}
export function runnerStartInspectionRepresentative(
  state: GameState,
  id: CardInstanceId,
) {
  return inspection(state, id)?.copies[0] === id;
}
export function startRunnerPrivateInspection(
  state: GameState,
  sourceId: CardInstanceId,
): boolean {
  const data = inspection(state, sourceId);
  if (!data || data.copies[0] !== sourceId) return false;
  if (
    data.rule.kind === "look_runner_stack_per_source" ||
    data.rule.kind === "look_corp_rd_per_source"
  ) {
    const rd = data.rule.kind === "look_corp_rd_per_source";
    const ids = (rd ? state.corp.rd : state.runner.stack).slice(
      0,
      data.copies.length * data.rule.cardsPerSource,
    );
    if (!ids.length) return false;
    state.pendingChoice = {
      source: rd ? RUNNER_START_RD_VIEW : STACK_VIEW,
      choiceId: `runner_${rd ? "rd" : "stack"}_inspection_${state.stateVersion + 1}`,
      side: "runner",
      kind: "select_cards",
      sourceCardInstanceId: sourceId,
      sourceCardDefinitionId: data.definitionId,
      prompt: rd
        ? "Oberste F&E-Karten in Stapelreihenfolge ansehen"
        : "Oberste Stackkarten in Stapelreihenfolge ansehen",
      options: [
        ...ids.map((id) => ({
          id: `card_${id}`,
          value: id,
          label: definitionFor(state, id).title,
          selectable: false,
          publicLabel: rd ? "Verdeckte F&E-Karte" : "Verdeckte Stackkarte",
        })),
        { id: "done", value: "done", label: "Fertig", publicLabel: "Fertig" },
      ],
      minSelections: 1,
      maxSelections: 1,
      visibility: "hidden_info_barrier",
      stateVersion: state.stateVersion + 1,
    };
    return true;
  }
  const count = Math.min(
    state.corp.hq.length,
    data.copies.length * data.rule.cardsPerSource,
  );
  if (!count) return false;
  state.pendingChoice = {
    source: SELECT,
    choiceId: `runner_hq_inspection_${state.stateVersion + 1}`,
    sourceCardInstanceId: sourceId,
    sourceCardDefinitionId: data.definitionId,
    side: "corp",
    kind: "select_cards",
    prompt: "HQ-Karten wählen, die der Runner sehen darf",
    options: state.corp.hq.map((id) => ({
      id: `card_${id}`,
      value: id,
      label: definitionFor(state, id).title,
    })),
    minSelections: count,
    maxSelections: count,
    visibility: "hidden_info_barrier",
    stateVersion: state.stateVersion + 1,
  };
  return true;
}
export function resolveRunnerStartInspection(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
): boolean {
  const c = state.pendingChoice;
  const source = c?.sourceCardInstanceId;
  const data = source && inspection(state, source);
  if (
    !c ||
    !source ||
    !data ||
    data.definitionId !== c.sourceCardDefinitionId ||
    !isRunnerStartInspectionChoice(c.source) ||
    (c.source === STACK_VIEW) !==
      (data.rule.kind === "look_runner_stack_per_source") ||
    (c.source === RUNNER_START_RD_VIEW ||
      c.source === RUNNER_START_RD_SHUFFLE) !==
      (data.rule.kind === "look_corp_rd_per_source") ||
    data.copies[0] !== source ||
    c.stateVersion !== state.stateVersion ||
    c.side !== action.side ||
    player.side !== c.side ||
    player.selectedChoices?.choiceId !== c.choiceId ||
    action.payload?.choiceId !== c.choiceId ||
    state.activeSide !== "runner" ||
    state.timingPoint !== "runner_action.main"
  )
    throw Error("stale_runner_start_private_inspection");
  const keys = selectedChoiceIds(player.selectedChoices);
  let count: number;
  if (c.source === RUNNER_START_RD_SHUFFLE) {
    const preview = state.runnerTurnFlags?.privateRdPreview;
    const price =
      data.rule.kind === "look_corp_rd_per_source"
        ? data.rule.corpShuffleCreditCost
        : undefined;
    const [decision] = keys;
    if (
      c.side !== "corp" ||
      price !== 1 ||
      keys.length !== 1 ||
      (decision !== "shuffle" && decision !== "decline") ||
      !preview ||
      preview.stateVersion !== c.stateVersion ||
      preview.rngCursor !== state.randomCounter ||
      !preview.cardIds.length ||
      preview.cardIds.length !==
        Math.min(
          state.corp.rd.length,
          data.copies.length * data.rule.cardsPerSource,
        ) ||
      !preview.cardIds.every((id, index) => state.corp.rd[index] === id) ||
      !c.options.some((o) => o.id === decision) ||
      (decision === "shuffle" && state.corp.credits < price)
    )
      throw Error("runner_start_rd_inspection_shuffle_stale");
    const shuffled = decision === "shuffle";
    if (shuffled) {
      const previousCursor = state.randomCounter;
      state.corp.credits -= price;
      state.corp.rd = shuffleStateIds(state, state.corp.rd, [
        RandomPurposeCode.CorpShuffleAfterRunnerRdInspection,
        data.definitionId,
        c.stateVersion,
      ]);
      const flags = ensureRunnerTurnFlags(state);
      if (state.corp.rd.length > 1) delete flags.privateRdPreview;
      else if (flags.privateRdPreview)
        flags.privateRdPreview.stateVersion = state.stateVersion + 1;
      // This random operation changes R&D only; previously valid Stack knowledge stays valid.
      if (flags.privateStackPreview?.rngCursor === previousCursor)
        flags.privateStackPreview.rngCursor = state.randomCounter;
    }
    delete state.pendingChoice;
    action.payload = {
      ...action.payload,
      sourceDefinitionId: data.definitionId,
      runnerRdInspectionDecision: shuffled ? "shuffled" : "declined",
      runnerInspectionCount: preview.cardIds.length,
      runnerRdShuffleCreditsPaid: shuffled ? price : 0,
      runnerRdShuffleDeckCount: state.corp.rd.length,
    };
    return true;
  }
  if (c.source === SELECT) {
    const ids = keys.flatMap((key) => {
      const opt = c.options.find((o) => o.id === key);
      return typeof opt?.value === "string" ? [opt.value] : [];
    });
    count = Math.min(
      state.corp.hq.length,
      data.copies.length * data.rule.cardsPerSource,
    );
    if (
      ids.length !== count ||
      new Set(ids).size !== count ||
      count !== c.maxSelections ||
      ids.some(
        (id) =>
          !state.corp.hq.includes(id) ||
          state.cardInstances[id]?.zone.zone !== "hq",
      )
    )
      throw Error("runner_start_private_inspection_hq_invalid");
    state.pendingChoice = {
      ...c,
      source: VIEW,
      choiceId: `runner_private_inspection_${state.stateVersion + 1}`,
      side: "runner",
      prompt: "Gezeigte HQ-Karten ansehen",
      options: [
        ...ids.map((id) => ({
          id: `card_${id}`,
          value: id,
          label: definitionFor(state, id).title,
          selectable: false,
          publicLabel: "Verdeckte HQ-Karte",
        })),
        { id: "done", value: "done", label: "Fertig", publicLabel: "Fertig" },
      ],
      minSelections: 1,
      maxSelections: 1,
      stateVersion: state.stateVersion + 1,
    };
  } else {
    if (keys.length !== 1 || keys[0] !== "done")
      throw Error("runner_start_private_inspection_confirm_invalid");
    const inspected = c.options.filter((o) => o.selectable === false);
    count = inspected.length;
    if (c.source === STACK_VIEW || c.source === RUNNER_START_RD_VIEW) {
      const rd = c.source === RUNNER_START_RD_VIEW;
      const prefix = (rd ? state.corp.rd : state.runner.stack).slice(
        0,
        data.copies.length * data.rule.cardsPerSource,
      );
      if (
        prefix.length !== inspected.length ||
        inspected.some((o, i) => o.value !== prefix[i])
      )
        throw Error("runner_start_inspection_order_stale");
      const flags = ensureRunnerTurnFlags(state);
      if (rd)
        flags.privateRdPreview = {
          cardIds: prefix,
          stateVersion: state.stateVersion + 1,
          rngCursor: state.randomCounter,
        };
      else
        flags.privateStackPreview = {
          cardIds: prefix,
          stateVersion: state.stateVersion + 1,
          actionOrdinal: flags.runnerActionOrdinal ?? 0,
          rngCursor: state.randomCounter,
        };
    }
    delete state.pendingChoice;
    if (
      c.source === RUNNER_START_RD_VIEW &&
      data.rule.kind === "look_corp_rd_per_source" &&
      state.corp.credits >= data.rule.corpShuffleCreditCost
    ) {
      const creditCost = data.rule.corpShuffleCreditCost;
      state.pendingChoice = {
        source: RUNNER_START_RD_SHUFFLE,
        choiceId: `corp_rd_shuffle_after_inspection_${state.stateVersion + 1}`,
        side: "corp",
        kind: "select_option",
        presentationKey: "corp_shuffle_rd_after_runner_inspection",
        prompt: "1 Credit ausgeben und F&E mischen?",
        sourceCardDefinitionId: data.definitionId,
        sourceCardInstanceId: source,
        minSelections: 1,
        maxSelections: 1,
        stateVersion: state.stateVersion + 1,
        visibility: "public",
        options: [
          {
            id: "shuffle",
            label: "F&E mischen",
            value: "shuffle",
            metadata: { creditCost, amount: count },
          },
          { id: "decline", label: "Nicht mischen", value: "decline" },
        ],
      };
    }
  }
  action.payload = {
    ...action.payload,
    hiddenZoneBarrier: true,
    hiddenZoneAction: "runner_start_private_inspection",
    sourceDefinitionId: data.definitionId,
    runnerInspectionCount: count,
    runnerInspectionStatus: c.source === SELECT ? "shown" : "done",
    ...(c.source === STACK_VIEW ? { runnerInspectionZone: "stack" } : {}),
    ...(c.source === RUNNER_START_RD_VIEW
      ? {
          runnerInspectionZone: "rd",
          runnerRdInspectionShuffleOffered:
            state.pendingChoice?.source === RUNNER_START_RD_SHUFFLE,
        }
      : {}),
  };
  return c.source !== SELECT && !state.pendingChoice;
}
