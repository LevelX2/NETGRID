import { isChoiceSourceOf } from "@netgrid/shared";
import type { CardDefinitionId, CardInstanceId, GameState } from "@netgrid/shared";
import { createGameAfterSetup, getLegalActions } from "../index";
import { CARD_DEFINITIONS_BY_ID } from "../card-definitions";
import {
  apply,
  applyChoice,
  installRunnerProgramForTest,
  installRunnerHardwareForTest,
  installRunnerResourceForTest,
  putCorpIceOnServer,
  putRunnerCardOnTopOfStack,
  toRunnerTurn,
} from "./mechanic-smoke-fixtures";

/** A controlled legal opening on the Runner's turn, before any run. */
export function mysteryBoxInstalledPosition(
  protection: "joan" | "umbrella" | "backup" | "none",
  memoryLimit = 12,
  hasInstallable = true,
  /** One unrezzed piece of ICE on R&D, so the run also passes its movement window. */
  iceOnRd?: CardDefinitionId,
) {
  let state = toRunnerTurn(
    createGameAfterSetup({
      seed: `box-${protection}-${memoryLimit}`,
      corpDeck: {
        id: "mystery-box-corp",
        name: "Unopposed access fixture",
        side: "corp",
        identity: 3,
        cards: iceOnRd
          ? [
              { id: 432, quantity: 42 },
              { id: iceOnRd, quantity: 3 },
            ]
          : [{ id: 432, quantity: 45 }],
      },
      runnerDeck: {
        id: "mystery-box-regression",
        name: "Mystery Box regression",
        side: "runner",
        identity: 587,
        cards: [
          { id: 255, quantity: 4 },
          { id: 250, quantity: 3 },
          { id: 398, quantity: 3 },
          { id: 223, quantity: 8 },
          { id: 150, quantity: 3 },
          { id: 309, quantity: 14 },
          { id: 343, quantity: 1 },
          { id: 358, quantity: 5 },
          { id: 369, quantity: 4 },
        ],
      },
    }),
  );
  state.runner.credits = 20;
  state.runner.memoryLimit = memoryLimit;
  const box = installRunnerProgramForTest(state, 255);
  const guard =
    protection === "joan"
      ? installRunnerProgramForTest(state, 250)
      : protection === "umbrella"
        ? installRunnerResourceForTest(state, 398)
        : protection === "backup"
          ? installRunnerHardwareForTest(state, 343)
          : undefined;
  const filler =
    protection === "umbrella" && memoryLimit === 2
      ? installRunnerProgramForTest(state, 250)
      : undefined;
  if (protection === "umbrella") state.cardInstances[guard!]!.faceup = false;
  const target = putRunnerCardOnTopOfStack(state, 223);
  if (!hasInstallable) {
    // Synthetic opening only: five existing nonprogram instances, no draw,
    // shuffle, or card movement presented as a native action.
    const top = state.runner.stack
      .filter(
        (id) =>
          CARD_DEFINITIONS_BY_ID[state.cardInstances[id]!.definitionId]
            ?.type !== "program",
      )
      .slice(0, 5);
    if (top.length !== 5)
      throw Error("Mystery Box zero fixture lacks five nonprograms");
    state.runner.stack = [
      ...top,
      ...state.runner.stack.filter((id) => !top.includes(id)),
    ];
  }
  if (iceOnRd) putCorpIceOnServer(state, "rd", iceOnRd);
  return { state, box, guard, target, filler };
}

/** All actions after the controlled opening run through the native engine. */
export function mysteryBoxRevealPosition(
  protection: "joan" | "umbrella" | "backup" | "none",
  memoryLimit = 12,
  hasInstallable = true,
) {
  let { state, ...opening } = mysteryBoxInstalledPosition(
    protection,
    memoryLimit,
    hasInstallable,
  );
  const initial = structuredClone(state);
  const start = state.eventLog.length;
  state = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "rd",
  );
  const runStarted = state;
  state = apply(
    state,
    "runner",
    (a) => a.type === "activated_card_ability" && a.payload?.cardId === opening.box,
  );
  return { state, initial, runStarted, start, ...opening };
}

export function mysteryBoxPosition(
  protection: "joan" | "umbrella" | "backup" | "none",
  memoryLimit = 12,
) {
  const { state, ...fixture } = mysteryBoxRevealPosition(
    protection,
    memoryLimit,
  );
  return { ...fixture, state: applyChoice(state, "corp", "done") };
}

export function chooseBoxProgram(
  state: GameState,
  target: CardInstanceId,
): GameState {
  return applyChoice(state, "runner", `card_${target}`);
}

export function preventBoxTrash(
  state: GameState,
  guard: CardInstanceId,
  box: CardInstanceId,
  sourceIndex = 0,
): GameState {
  let current = state;
  const wanted = () =>
    current.eventModificationWindow?.candidates.find(
      (c) =>
        c.sourceRef.instanceId === guard &&
        (c.microtechBackupTargetIds !== undefined ||
          c.trashPreventionSourceIndex === sourceIndex),
    );
  for (
    let step = 0;
    step < 5 &&
    !current.pendingChoice?.options.some((o) => o.id === wanted()?.candidateId);
    step++
  ) {
    const pass = current.pendingChoice?.options.find(
      (o) => o.metadata?.optionKind === "allow_trash",
    );
    if (!wanted() || !pass)
      throw Error("Requested Box protection is not offered");
    current = applyChoice(current, "runner", pass.id);
  }
  const source = current.pendingChoice?.options.find(
    (o) => o.id === wanted()?.candidateId,
  );
  if (!source)
    throw Error(
      `Missing native Box prevention source: ${JSON.stringify(state.pendingChoice)}`,
    );
  let next = applyChoice(current, "runner", source.id);
  if (
    isChoiceSourceOf(
      next.pendingChoice?.source,
      "v120.event_modification.trash_targets",
    )
  ) {
    const target = next.pendingChoice.options.find((o) => o.id === box);
    if (!target) throw Error("Missing native Box prevention target");
    next = applyChoice(next, "runner", target.id);
  }
  return next;
}

export function canUseBox(state: GameState, box: CardInstanceId): boolean {
  return getLegalActions(state, "runner").some(
    (a) => a.type === "activated_card_ability" && a.payload?.cardId === box,
  );
}
