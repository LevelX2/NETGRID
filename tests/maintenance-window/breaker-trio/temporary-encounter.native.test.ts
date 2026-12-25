import { hiddenVisibleCardId } from "../../../packages/engine/src/game/view/hidden-card-slot";
import { afterEach, expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  hashState,
} from "../../../packages/engine/src/index";
import {
  onrV1Game,
  toRunnerTurn,
  applyChoice,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  addRezzedCorpRootForTest,
  addCorpCardToHqForTest,
  addInstalledRunnerProgramForTest,
} from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../../packages/ai/src/input-dto";
import { releaseAiMatchRuntime } from "../../../packages/ai/src/runtime/match-runtime-memory";
import { apply, offer, assertReplay } from "../repair-reactive-group/fixture";
import { input } from "../repair-reactive-group/ai-fixture";

const matches = new Set<string>();
afterEach(() => {
  for (const id of matches) releaseAiMatchRuntime(id);
  matches.clear();
});

it.each([
  [664, 491],
  [629, 491],
  [664, 100],
] as const)(
  "keeps native temporary encounter offers with breaker %s and ICE %s",
  (breakerDefinitionId, iceDefinitionId) => {
    let state = toRunnerTurn(
      onrV1Game(`geometry-${breakerDefinitionId}-${iceDefinitionId}`),
    );
    matches.add(state.matchId);
    state.corp.credits = 20;
    state.runner.credits = 20;
    addRezzedCorpRootForTest(state, 570, "r1", "dreff");
    const ice = addCorpCardToHqForTest(state, iceDefinitionId, "temporary");
    const breaker = addInstalledRunnerProgramForTest(
      state,
      breakerDefinitionId,
      "breaker",
    );
    const before = structuredClone(state);
    state = apply(
      state,
      offer(
        state,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === "r1",
      ),
    );
    const option = state.pendingChoice!.options.find((o) => o.value === ice)!;
    if (breakerDefinitionId === 664 && iceDefinitionId === 491) {
      expect(
        JSON.parse(option.metadata!.temporaryEncounterBreakQuoteJson!),
      ).toMatchObject({ status: "breakable", requiredCredits: 1 });
    }
    state = applyChoice(state, "corp", option.id);
    if (state.activeSide === "corp" && !state.pendingChoice)
      state = apply(
        state,
        offer(state, "corp", (a) => a.type === "continue_run"),
      );
    expect(state.cardInstances[ice]).toMatchObject({
      rezzed: false,
      zone: { side: "special", zone: "set_aside" },
    });
    for (const side of ["runner", "corp"] as const)
      expect(
        getPlayerView(state, side).run!.encounteredIce!.effectiveRunQuote!
          .iceGeometry,
      ).toEqual({ kind: "temporary" });
    expect(getLegalActions(state, "runner").length).toBeGreaterThan(0);
    if (breakerDefinitionId === 664 && iceDefinitionId === 491) {
      for (const type of ["break_subroutine"] as const) {
        const ai = input(state),
          dto = buildAiDecisionInputDto(ai),
          decision = chooseAiAction({ ...ai, ...dto });
        const action = ai.legalActions.find(
          (a) => a.actionId === decision.actionId,
        )!;
        expect(action).toMatchObject({ type, source: breaker });
        expect(decision).toMatchObject({
          fallbackUsed: false,
          timeoutUsed: false,
        });
        expect(
          decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
        ).toBe("runner.convert_run_window");
        state = apply(state, action, decision.selectedChoices);
      }
      expect(state.runner.credits).toBe(before.runner.credits - 1);
      expect(state.run!.brokenSubroutineIndexes).toEqual([0]);
    }
    const hash = hashState(state);
    expect(state.run?.encounteredIceId).toBe(ice);
    expect(state.specialZones?.setAside).toContain(ice);
    expect(getPlayerView(state, "runner").run!.encounteredIce!.instanceId).toBe(
      hiddenVisibleCardId(state, ice),
    );
    expect(hashState(state)).toBe(hash);
    assertReplay(before, state);
  },
);
