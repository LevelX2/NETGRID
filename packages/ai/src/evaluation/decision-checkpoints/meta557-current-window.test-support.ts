import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  applyAction,
  hashGameState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import type {
  GameState,
  LegalAction,
  PlayerAction,
  PublicGameEvent,
  Side,
} from "@netgrid/shared";
import { expect } from "vitest";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { AiDecisionChronicle } from "../../input-dto";
import {
  exportAiRuntimeCheckpoint,
  restoreAiRuntimeCheckpoint,
} from "./runtime-checkpoint";

type CurrentWindowModel = {
  schemaVersion: "meta557-current-window-model-v1";
  actorSide: Side;
  state: GameState;
  actorContext: Parameters<typeof buildAiDecisionInput>[2];
  publicDecisionContext?: PublicGameEvent[];
};

const matches = new Set<string>();

export function releaseMeta557Windows() {
  for (const matchId of matches) releaseAiMatchRuntime(matchId);
  matches.clear();
}

export function meta557Window(
  kind:
    | "mixed-etr"
    | "staged-codebreaker"
    | "staged-encounter"
    | "root-discount"
    | "empty-install"
    | "empty-install-second-half"
    | "tesseract-install"
    | "hard-stop-install"
    | "unowned-funded-liquidity"
    | "install-income-order"
    | "install-income-order-tight",
) {
  const model = JSON.parse(
    readFileSync(
      new URL(
        kind === "root-discount"
          ? "../../../../../data/scenarios/ai-decision-checkpoints/meta557-root-discount.model.json"
          : `./fixtures/meta557-${kind}.model.json`,
        import.meta.url,
      ),
      "utf8",
    ),
  ) as CurrentWindowModel;
  assert.equal(model.schemaVersion, "meta557-current-window-model-v1");
  assert.ok(model.actorSide === "runner" || model.actorSide === "corp");
  expect(validateGameState(model.state)).toEqual({ ok: true, errors: [] });
  matches.add(model.state.matchId);
  const context = model.publicDecisionContext;
  const chronicle = context
    ? new (class extends AiDecisionChronicle {
        override project(state: GameState, side: Side): PublicGameEvent[] {
          assert.equal(side, model.actorSide);
          return structuredClone(context).concat(super.project(state, side));
        }
      })()
    : undefined;
  const inputFor = (state: GameState) => {
    expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
    const before = hashGameState(state);
    const input = buildAiDecisionInput(state, model.actorSide, {
      ...model.actorContext,
      ...(chronicle ? { chronicle } : {}),
    });
    expect(hashGameState(state)).toBe(before);
    return input;
  };
  return {
    state: model.state,
    inputFor,
    input: inputFor(model.state),
    actorContext: model.actorContext,
  };
}

/** Restore a checkpoint produced by this current frame, without applying its head. */
export function restoreMeta557Window(
  input: ReturnType<typeof buildAiDecisionInput>,
) {
  const before = JSON.stringify(input);
  const selected = chooseAiAction(input);
  expect(selected).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const checkpoint = exportAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
  );
  assert.ok(checkpoint.residentPlanPortfolio?.rootForegroundInstanceId);
  assert.ok(input.matchId);
  releaseAiMatchRuntime(input.matchId);
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    checkpoint,
    { preserveLiveCommitment: true },
  );
  expect(JSON.stringify(input)).toBe(before);
  return selected;
}

export function applyMeta557Step(
  state: GameState,
  action: LegalAction,
  selectedChoices?: PlayerAction["selectedChoices"],
) {
  expect(action.expiresAtStateVersion).toBe(state.stateVersion);
  const applied = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!applied.ok) throw new Error(JSON.stringify(applied.error));
  expect(validateGameState(applied.state)).toEqual({ ok: true, errors: [] });
  return applied.state;
}

export function expectMeta557Replay(initial: GameState, final: GameState) {
  const replay = replayEvents(
    initial,
    final.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok, JSON.stringify(replay.errors)).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashGameState(final));
}
