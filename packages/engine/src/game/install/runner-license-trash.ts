import { returnActingSide } from "../../mechanics/acting-side";
import {
  isChoiceSourceOf,
  bindChoiceSource,
  readChoiceBindings,
} from "@netgrid/shared";
import { installFreeGripHardwareFromLicense } from "./install-card";
import type { InstallCardHost } from "./install-card";
import { runnerInstallAgendaCostPayable } from "./runner-install-agenda-cost";
import { runnerInstallCapabilitiesMet } from "./runner-install-capabilities";
import { recordLicensedActionDebt } from "../run/runner-license-encounter-break";
import { offerLicenseArchivesShuffle } from "./runner-rd-trash-license";
import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import type {
  CardInstanceId,
  GameState,
  LegalAction,
  PlayerAction,
  Side,
} from "@netgrid/shared";
import { selectedChoiceIds } from "../choices/choice-validation";
import {
  createRunnerInstalledTrashImminentEvent,
  openEventModificationWindow,
  resolveRunnerInstalledTrashImminentEvent,
} from "../damage/damage-core";
import { definitionFor } from "../state/card-server-lookup";
import type { TurnBasicExecutionHost } from "../turn/turn-basic-execution";

type DrawLicense = Pick<
  TurnBasicExecutionHost["draw"],
  "drawRunnerCards" | "applyRunnerDrawSummaryPayload"
>;

const SOURCE = "runner_license.corp_trash_breakers";
const HARDWARE_SOURCE = "runner_license.free_hardware";

export function isRunnerLicenseHardwareInstallChoice(source: string): boolean {
  return isChoiceSourceOf(source, HARDWARE_SOURCE);
}

function freeLicenseHardwareTargets(state: GameState) {
  return state.runner.grip.filter((id) => {
    const definition = definitionFor(state, id);
    return (
      definition.type === "hardware" &&
      definition.installCost != null &&
      runnerInstallCapabilitiesMet(state, definition) &&
      runnerInstallAgendaCostPayable(state, id)
    );
  });
}

function offerLicenseHardwareInstall(
  state: GameState,
  action: LegalAction,
  source: NonNullable<GameState["pendingRunnerLicenseCorpTrash"]>[number],
): void {
  state.pendingChoice = {
    choiceId: `runner_license_free_hardware_${state.stateVersion + 1}`,
    source: bindChoiceSource(HARDWARE_SOURCE, { resumeSide: state.activeSide }),
    sourceCardInstanceId: source.sourceCardInstanceId,
    sourceCardDefinitionId: source.sourceDefinitionId,
    side: "runner",
    kind: "select_option",
    presentationKey: "runner_license_hardware_install",
    prompt: "Optional Hardware aus der Hand kostenlos installieren.",
    options: [
      ...freeLicenseHardwareTargets(state).map((id) => {
        const card = definitionFor(state, id);
        return {
          id: `install:${id}`,
          label: card.title,
          value: id,
          metadata: {
            licenseFreeHardwareDefinitionId: card.id,
            licenseFreeHardwarePrintedCost: card.installCost!,
          },
        };
      }),
      { id: "decline", label: "Keine Hardware installieren", value: "decline" },
    ],
    minSelections: 1,
    maxSelections: 1,
    visibility: "hidden_info_barrier",
    stateVersion: state.stateVersion + 1,
  };
  state.activeSide = "runner";
  action.payload = {
    ...action.payload,
    corpTrashedLicenseSourceDefinitionId: source.sourceDefinitionId,
    licenseFreeHardwareInstallDecision: "offered",
  };
}

export function resolveRunnerLicenseHardwareInstallChoice(
  host: InstallCardHost,
  action: LegalAction,
  player: PlayerAction,
): void {
  const { state } = host;
  const choice = state.pendingChoice;
  const resume = readChoiceBindings(
    choice?.source,
    HARDWARE_SOURCE,
  )?.resumeSide;
  if (
    !choice ||
    !isRunnerLicenseHardwareInstallChoice(choice.source) ||
    action.side !== "runner" ||
    choice.side !== "runner" ||
    !choice.sourceCardDefinitionId ||
    !choice.sourceCardInstanceId ||
    !state.runner.heap.includes(choice.sourceCardInstanceId) ||
    state.cardInstances[choice.sourceCardInstanceId]?.definitionId !==
      choice.sourceCardDefinitionId ||
    engineCardByDefinitionId(choice.sourceCardDefinitionId)?.engine
      .runnerLicenseCorpTrash?.kind !==
      "runner_may_install_hardware_from_grip_free" ||
    !resume
  )
    throw Error("runner_license_free_hardware_choice_unbound");
  const selected = selectedChoiceIds(player.selectedChoices);
  const option = choice.options.find(({ id }) => id === selected[0]);
  if (
    selected.length !== 1 ||
    !option ||
    (option.id !== "decline" &&
      (typeof option.value !== "string" ||
        option.id !== `install:${option.value}` ||
        !freeLicenseHardwareTargets(state).includes(option.value)))
  )
    throw Error("runner_license_free_hardware_target_unbound");
  delete state.pendingChoice;
  returnActingSide(state, resume);
  action.payload = {
    ...action.payload,
    corpTrashedLicenseSourceDefinitionId: choice.sourceCardDefinitionId,
    licenseFreeHardwareInstallDecision:
      option.id === "decline" ? "decline" : "install",
  };
  if (option.id !== "decline") {
    const id = option.value as CardInstanceId;
    installFreeGripHardwareFromLicense(host, action, id);
    action.payload.licenseFreeHardwareInstalledDefinitionId = definitionFor(
      state,
      id,
    ).id;
  }
}

export function isRunnerLicenseTrashChoice(source: string): boolean {
  return isChoiceSourceOf(source, SOURCE);
}

/** This is called only by actual installed-to-heap trash transitions, never
 * hand discard, returning to hand or removing a card from the game. */
export function recordRunnerLicenseCorpTrash(
  state: GameState,
  id: CardInstanceId,
  actor: Side | "system",
): void {
  if (actor !== "corp") return;
  const definitionId = state.cardInstances[id]?.definitionId;
  if (
    !definitionId ||
    !engineCardByDefinitionId(definitionId)?.engine.runnerLicenseCorpTrash
  )
    return;
  (state.pendingRunnerLicenseCorpTrash ??= []).push({
    sourceCardInstanceId: id,
    sourceDefinitionId: definitionId,
  });
}

function eligibleBreakers(state: GameState) {
  return state.runner.rig.programs
    .filter((id) => {
      const source = state.cardInstances[id];
      const definition = definitionFor(state, id);
      return (
        source?.owner === "runner" &&
        (definition.subtypes.includes("icebreaker") ||
          !!engineCardByDefinitionId(definition.id)?.engine.icebreakerAbilities
            ?.length)
      );
    })
    .sort();
}

function completeLicenseDraw(
  action: LegalAction,
  definitionId: NonNullable<
    GameState["pendingRunnerLicenseCorpTrash"]
  >[number]["sourceDefinitionId"],
  stage: "pending" | "drawn",
  count: number,
) {
  action.payload = {
    ...action.payload,
    corpTrashedLicenseSourceDefinitionId: definitionId,
    licenseRunnerDrawStage: stage,
    licenseRunnerDrawnCount: count,
  };
}

export function resolveQueuedRunnerLicenseTrash(
  state: GameState,
  action: LegalAction,
  draw?: DrawLicense,
): void {
  const pop = () => {
    state.pendingRunnerLicenseCorpTrash!.shift();
    if (!state.pendingRunnerLicenseCorpTrash!.length)
      delete state.pendingRunnerLicenseCorpTrash;
  };
  while (state.pendingRunnerLicenseCorpTrash?.length && !state.winner) {
    const record = state.pendingRunnerLicenseCorpTrash[0]!;
    const instance = state.cardInstances[record.sourceCardInstanceId];
    const rule = engineCardByDefinitionId(record.sourceDefinitionId)?.engine
      .runnerLicenseCorpTrash;
    if (
      !instance ||
      instance.owner !== "runner" ||
      instance.definitionId !== record.sourceDefinitionId ||
      !rule
    )
      throw Error("runner_license_trash_source_unbound");
    if (rule.kind === "runner_draw_cards") {
      if (!draw) return;
      if (record.drawSequenceId !== undefined) {
        if (state.runnerDrawSequence?.sequenceId === record.drawSequenceId ||
            state.pendingFirstDamageRewards?.tagReturn?.draw?.sequenceId === record.drawSequenceId)
          return;
        completeLicenseDraw(
          action,
          record.sourceDefinitionId,
          "drawn",
          record.drawnCount ?? 0,
        );
        pop();
        continue;
      }
      if (
        state.pendingChoice ||
        state.eventModificationWindow ||
        state.runnerDrawSequence
      )
        return;
      const summary = draw.drawRunnerCards(state, rule.count);
      draw.applyRunnerDrawSummaryPayload(state, action, summary);
      const sequence = (state as GameState).runnerDrawSequence;
      if (sequence) {
        sequence.originActionId ||= action.actionId;
        record.drawSequenceId = sequence.sequenceId;
        record.drawnCount = sequence.drawnCardIds.length;
        completeLicenseDraw(
          action,
          record.sourceDefinitionId,
          "pending",
          summary.drawnCount,
        );
        return;
      }
      completeLicenseDraw(
        action,
        record.sourceDefinitionId,
        "drawn",
        summary.drawnCount,
      );
      pop();
      continue;
    }
    if (
      state.pendingChoice ||
      state.eventModificationWindow ||
      state.runnerDrawSequence
    )
      return;
    pop();
    if (rule.kind === "runner_forgo_actions") {
      recordLicensedActionDebt(
        state,
        action,
        record.sourceCardInstanceId,
        record.sourceDefinitionId,
        rule.amount,
        "corp_trash",
      );
      continue;
    }
    if (rule.kind === "remove_corp_bad_publicity") {
      const before = state.corp.badPublicity;
      const removed = Math.min(before, rule.count);
      state.corp.badPublicity -= removed;
      action.payload = {
        ...action.payload,
        corpTrashedLicenseSourceDefinitionId: record.sourceDefinitionId,
        badPublicityBefore: before,
        badPublicityAfter: state.corp.badPublicity,
      };
      (action.resolvedEffects ??= []).push({
        effectId: `${record.sourceCardInstanceId}:corp_trash_license_publicity:${state.stateVersion}`,
        kind: "remove_bad_publicity",
        visibility: "public",
        side: "corp",
        amount: removed,
        corpBadPublicityAfter: state.corp.badPublicity,
        reason: "corp_trashed_runner_license",
        sourceDefinitionId: record.sourceDefinitionId,
      });
      continue;
    }
    if (rule.kind === "runner_may_install_hardware_from_grip_free") {
      offerLicenseHardwareInstall(state, action, record);
      continue;
    }
    if (rule.kind === "corp_may_shuffle_archives_into_rd") {
      offerLicenseArchivesShuffle(
        state,
        action,
        record.sourceCardInstanceId,
        record.sourceDefinitionId,
      );
      continue;
    }
    const targets = eligibleBreakers(state);
    if (!targets.length) continue;
    const pairs =
      targets.length === 1
        ? [targets]
        : targets.flatMap((first, index) =>
            targets.slice(index + 1).map((second) => [first, second]),
          );
    state.pendingChoice = {
      choiceId: `runner_license_trash_${state.stateVersion + 1}_${record.sourceCardInstanceId}`,
      source: bindChoiceSource(SOURCE, { resumeSide: state.activeSide }),
      sourceCardInstanceId: record.sourceCardInstanceId,
      sourceCardDefinitionId: record.sourceDefinitionId,
      side: "corp",
      kind: "select_option",
      presentationKey: "runner_license_breaker_trash",
      prompt: "Optional Icebreaker als Folge des Lizenz-Trashs auswählen.",
      options: [
        ...pairs.map((ids, index) => {
          const definitions = ids.map((id) => definitionFor(state, id));
          return {
            id: `breakers_${index}`,
            label: definitions.map((d) => d.title).join(" + "),
            value: ids.join(","),
            metadata: {
              licenseTrashTargetDefinitionIds: definitions
                .map((d) => d.id)
                .join(","),
              licenseTrashPrintedInstallCredits: definitions.reduce(
                (sum, d) => sum + (d.installCost ?? 0),
                0,
              ),
              licenseTrashTargetCount: ids.length,
            },
          };
        }),
        { id: "decline", label: "Keine Icebreaker trashen", value: "decline" },
      ],
      minSelections: 1,
      maxSelections: 1,
      visibility: "public",
      stateVersion: state.stateVersion + 1,
    };
    state.activeSide = "corp";
    action.payload = {
      ...action.payload,
      corpTrashedLicenseSourceDefinitionId: record.sourceDefinitionId,
      licenseBreakerTrashOfferedCount: Math.min(2, targets.length),
    };
  }
}

export function resolveRunnerLicenseTrashChoice(
  state: GameState,
  action: LegalAction,
  playerAction: PlayerAction,
): void {
  const choice = state.pendingChoice;
  if (
    !choice ||
    !isRunnerLicenseTrashChoice(choice.source) ||
    choice.side !== "corp" ||
    action.side !== "corp" ||
    !choice.sourceCardInstanceId ||
    !choice.sourceCardDefinitionId ||
    engineCardByDefinitionId(choice.sourceCardDefinitionId)?.engine
      .runnerLicenseCorpTrash?.kind !== "corp_may_trash_two_icebreakers"
  )
    throw Error("runner_license_trash_choice_unbound");
  const selected = selectedChoiceIds(playerAction.selectedChoices);
  const option = choice.options.find((entry) => entry.id === selected[0]);
  const resume = readChoiceBindings(choice.source, SOURCE)?.resumeSide;
  if (selected.length !== 1 || !option || !resume)
    throw Error("runner_license_trash_option_unbound");
  delete state.pendingChoice;
  returnActingSide(state, resume);
  action.payload = {
    ...action.payload,
    choiceVisibility: "public",
    corpTrashedLicenseSourceDefinitionId: choice.sourceCardDefinitionId,
    licenseBreakerTrashDecision: option.id === "decline" ? "decline" : "trash",
  };
  if (option.id === "decline") return;
  const targets = String(option.value).split(",");
  const eligible = eligibleBreakers(state);
  if (
    targets.length !== Math.min(2, eligible.length) ||
    new Set(targets).size !== targets.length ||
    targets.some((id) => !eligible.includes(id))
  )
    throw Error("runner_license_trash_targets_changed");
  const event = createRunnerInstalledTrashImminentEvent(
    state,
    targets,
    "runner_license_breaker_trash",
    "ordered_batch",
    choice.sourceCardInstanceId,
    choice.sourceCardDefinitionId,
  );
  if (openEventModificationWindow(state, event, action)) return;
  resolveRunnerInstalledTrashImminentEvent(state, event, action, []);
}
