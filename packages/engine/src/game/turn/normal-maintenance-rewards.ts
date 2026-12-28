import { createChronicleFlowCursor, reportChronicleFlowCursor } from "../events/chronicle-flow-cursor";
import { returnActingSide } from "../../mechanics/acting-side";
import type {
  CardInstanceId,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import { CHRONICLE_START_SLOTS, RUNNER_DRAW_PROJECTION_SCHEMA_VERSION, type CompletionDrawPhase, type CompletionDrawProfile } from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { isInstalledRunnerCard } from "../../mechanics/maintenance-state";
import { runnerDirectDrawProjectionPayload } from "../../ability-engine/runner-draw-projection";
import { selectedChoiceIds } from "../choices/choice-validation";
import type { TurnBasicExecutionHost } from "./turn-basic-execution";

import { captureNormalMaintenanceFollowup, resumeNormalMaintenanceFollowup } from "./normal-maintenance-followup";

export const NORMAL_MAINTENANCE_DRAW_SOURCE =
  "maintenance.normal_completion_draw" as const;
type Reward = NonNullable<
  GameState["pendingNormalMaintenanceRewards"]
>["remaining"][number];

/** Called only after the normal state action has paid and removed its marker. */
export function recordNormalMaintenanceCompletion(
  state: GameState,
  targetCardId: CardInstanceId,
  paymentRewards: Reward[] = [],
): void {
  const target = state.cardInstances[targetCardId];
  const turnSerial = state.turnSerial;
  if (
    !target ||
    target.maintenance ||
    state.run ||
    state.activeSide !== target.controller ||
    state.timingPoint !== `${target.controller}_action.main` ||
    !Number.isSafeInteger(turnSerial) ||
    turnSerial! < 0
  )
    throw Error("normal_maintenance_completion_binding_invalid");
  if (state.normalMaintenanceThisTurn?.turnSerial !== turnSerial)
    state.normalMaintenanceThisTurn = {
      turnSerial: turnSerial!,
      controllers: [],
    };
  const entry = state.normalMaintenanceThisTurn!;
  const first = !entry.controllers.includes(target.controller);
  if (first) entry.controllers.push(target.controller);
  if (target.controller !== "runner") return;
  captureNormalMaintenanceFollowup(state, turnSerial!, first);
  const remaining = first
    ? [
        ...state.runner.rig.programs,
        ...state.runner.rig.hardware,
        ...state.runner.rig.resources,
      ]
        .slice()
        .sort()
        .flatMap((sourceCardId): Reward[] => {
          const card = state.cardInstances[sourceCardId]!;
          if (
            card.controller !== "runner" ||
            !card.rezzed ||
            !card.faceup ||
            card.maintenance ||
            !isInstalledRunnerCard(state, sourceCardId)
          )
            return [];
          const reward = cardImplementationForDefinitionId(
            card.definitionId,
          )?.normalMaintenanceReward;
          return reward
            ? [
                {
                  sourceCardId,
                  sourceDefinitionId: card.definitionId,
                  amount: reward.effect.amount,
                },
              ]
            : [];
        })
    : [];
  remaining.push(...paymentRewards);
  if (!remaining.length) return;
  if (state.pendingNormalMaintenanceRewards || state.pendingChoice)
    throw Error("normal_maintenance_reward_window_occupied");
  state.pendingNormalMaintenanceRewards = {
    turnSerial: turnSerial!,
    targetCardId,
    remaining,
  };
}

type CompletionKind = CompletionDrawProfile;

function reportCompletionDraw(state: GameState, action: LegalAction, reward: Reward, kind: CompletionKind, phase: CompletionDrawPhase) {
  if (!reward.chronicle) throw Error("completion_draw_chronicle_missing");
  const reports = action.completionDrawChronicle ??= {};
  const profile = reports[kind] ??= {};
  profile[phase] = reportChronicleFlowCursor(state, reward.chronicle);
}

function contract(kind: CompletionKind) {
  return kind === "maintenance"
    ? {
        key: "pendingNormalMaintenanceRewards" as const,
        source: NORMAL_MAINTENANCE_DRAW_SOURCE,
        presentation: "normal_maintenance_draw" as const,
        prefix: "normalMaintenance",
        prompt: "Nach normaler Wartung Karten ziehen?",
      }
    : {
        key: "pendingRunnerInstallationRewards" as const,
        source: "installation.first_reinstallation_draw" as const,
        presentation: "runner_installation_draw" as const,
        prefix: "runnerInstallation",
        prompt: "Nach Wiederinstallation Karten ziehen?",
      };
}

function targetPayload(state: GameState, kind: CompletionKind) {
  const c = contract(kind);
  const target = state.cardInstances[state[c.key]!.targetCardId]!;
  return target.faceup || target.rezzed
    ? { [c.prefix + "TargetDefinitionId"]: target.definitionId }
    : {};
}

function resultPayload(
  state: GameState,
  action: LegalAction,
  reward: Reward,
  status: "declined" | "pending" | "completed",
  drawnCount: number,
  kind: CompletionKind,
) {
  const c = contract(kind);
  reportCompletionDraw(state, action, reward, kind, "result");
  action.payload = {
    ...action.payload,
    ...targetPayload(state, kind),
    [c.prefix + "DrawSourceDefinitionId"]: reward.sourceDefinitionId,
    [c.prefix + "DrawStatus"]: status,
    [c.prefix + "DrawnCount"]: drawnCount,
  };
}

/** Both callers share the same draw, replacement, progress and result owner. */
export function resumeNormalMaintenanceRewards(
  state: GameState,
  action: LegalAction,
): void {
  resumeCompletionRewards(state, action, "maintenance");
  resumeCompletionRewards(state, action, "installation");
  resumeNormalMaintenanceFollowup(state, action);
}

function resumeCompletionRewards(
  state: GameState,
  action: LegalAction,
  kind: CompletionKind,
): void {
  const c = contract(kind);
  const pending = state[c.key];
  if (!pending) return;
  if (pending.turnSerial !== state.turnSerial)
    throw Error("completion_reward_turn_drift");
  if (state.winner) {
    delete state[c.key];
    return;
  }
  if (pending.drawing) {
    const interrupted = !!(
      state.pendingChoice ||
      state.runnerDrawSequence ||
      state.eventModificationWindow ||
      state.pendingAddTagContinuation
    );
    resultPayload(
      state,
      action,
      pending.drawing,
      interrupted ? "pending" : "completed",
      pending.drawing.drawnCount,
      kind,
    );
    if (interrupted) return;
    delete pending.drawing;
  }
  if (
    state.pendingChoice ||
    state.runnerDrawSequence ||
    state.eventModificationWindow ||
    state.pendingAddTagContinuation
  )
    return;
  const reward = pending.remaining[0];
  if (!reward) {
    if (pending.returnActiveSide)
      returnActingSide(state, pending.returnActiveSide);
    delete state[c.key];
    return;
  }
  const projection = runnerDirectDrawProjectionPayload(state, [reward.amount]);
  state.pendingChoice = {
    choiceId: `${kind}_completion_draw_${pending.turnSerial}_${reward.sourceCardId}_${state.stateVersion + 1}`,
    source: c.source,
    sourceCardInstanceId: reward.sourceCardId,
    sourceCardDefinitionId: reward.sourceDefinitionId,
    presentationKey: c.presentation,
    side: "runner",
    prompt: c.prompt,
    kind: "select_option",
    options: [
      {
        id: "draw",
        value: "draw",
        label: "Karten ziehen",
        metadata: { amount: reward.amount },
        runnerDrawProjection: {
          schemaVersion: RUNNER_DRAW_PROJECTION_SCHEMA_VERSION,
          projectedGrossDrawCount: projection.projectedGrossDrawCount,
          projectedPostDrawDispositionCount:
            projection.projectedPostDrawDispositionCount,
          projectedNetHandDelta: projection.projectedNetHandDelta,
          visibleDrawTaxSourceCount: projection.visibleDrawTaxSourceCount,
        },
      },
      { id: "decline", value: "decline", label: "Auf das Ziehen verzichten" },
    ],
    minSelections: 1,
    maxSelections: 1,
    visibility: "public",
    stateVersion: state.stateVersion + 1,
  };
  state.activeSide = "runner";
  reward.chronicle = createChronicleFlowCursor(state, CHRONICLE_START_SLOTS.choice);
  reportCompletionDraw(state, action, reward, kind, "opened");
  action.payload = {
    ...action.payload,
    ...targetPayload(state, kind),
    [c.prefix + "DrawOpenedSourceDefinitionId"]: reward.sourceDefinitionId,
    [c.prefix + "DrawOfferedAmount"]: reward.amount,
  };
}

export function resolveNormalMaintenanceDrawChoice(
  state: GameState,
  action: LegalAction,
  playerAction: PlayerAction,
  draw: Pick<
    TurnBasicExecutionHost["draw"],
    "drawRunnerCards" | "applyRunnerDrawSummaryPayload"
  >,
): void {
  const choice = state.pendingChoice;
  const kind =
    choice?.source === "installation.first_reinstallation_draw"
      ? "installation"
      : "maintenance";
  const c = contract(kind);
  const pending = state[c.key];
  const reward = pending?.remaining[0];
  const selected = selectedChoiceIds(playerAction.selectedChoices);
  if (
    !choice ||
    choice.source !== c.source ||
    !pending ||
    pending.drawing ||
    !reward ||
    !reward.chronicle ||
    reward.chronicle.originStateVersion !== choice.stateVersion ||
    pending.turnSerial !== state.turnSerial ||
    choice.side !== "runner" ||
    action.side !== "runner" ||
    playerAction.side !== "runner" ||
    choice.stateVersion !== state.stateVersion ||
    action.payload?.choiceId !== choice.choiceId ||
    choice.sourceCardInstanceId !== reward.sourceCardId ||
    choice.sourceCardDefinitionId !== reward.sourceDefinitionId ||
    selected.length !== 1 ||
    !["draw", "decline"].includes(selected[0]!) ||
    !choice.options.some((o) => o.id === selected[0] && o.selectable !== false)
  )
    throw Error("completion_draw_choice_binding_invalid");
  pending.remaining.shift();
  delete state.pendingChoice;
  action.payload = {
    ...action.payload,
    choiceVisibility: "public",
  };
  if (selected[0] === "decline") {
    resultPayload(state, action, reward, "declined", 0, kind);
    return;
  }
  pending.drawing = { ...reward, chronicle: reward.chronicle, drawnCount: 0 };
  const summary = draw.drawRunnerCards(state, reward.amount);
  pending.drawing.drawnCount = summary.drawnCount;
  if (state.runnerDrawSequence)
    pending.drawing.drawSequenceId = state.runnerDrawSequence.sequenceId;
  draw.applyRunnerDrawSummaryPayload(state, action, summary);
}
