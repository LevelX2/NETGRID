import { applyAction, hashState, replayEvents } from "@netgrid/engine";
import { expect, it } from "vitest";
import {
  apply,
  cardCounterAmount,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  dreffVariableAccessFixture,
  dreffRunnerDeck,
  pumpVariableDecoder,
  variableAccessFixture,
  variableRunnerDeck,
} from "../../../../../tests/cards/variable-access-code/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { publicInstallationOf } from "../../../../engine/src/game/state/public-installation";

it.each([6, 5])(
  "chooses a real route at %i credits before two separate one-credit pumps",
  (credits) => {
    const f = variableAccessFixture({
      credits,
      scenarioKey: `after-pump-${credits}`,
    });
    const state = pumpVariableDecoder(f.encounter, f.primary);
    const input = buildAiDecisionInput(state, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: "rip-variable-access-code",
        side: "runner",
        cards: variableRunnerDeck,
      },
    });
    const decision = chooseAiAction(input);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    expect(
      decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("runner.convert_run_window");
    expect(
      input.playerView.run?.encounteredIce?.effectiveRunQuote
        ?.breakSubroutineAdditionalCostPerSubroutine,
    ).toBe(3);
    const chosen = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    );
    const stop = input.legalActions.find((a) => a.type === "continue_run");
    expect(stop?.payload?.encounterWillEndRun).toBe(true);
    const pass = input.legalActions.find((a) => a.type === "break_subroutine");
    if (credits === 6) {
      expect(pass?.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0)).toBe(4);
      expect(chosen?.actionId).toBe(pass?.actionId);
    } else {
      expect(pass).toBeUndefined();
      expect(chosen?.actionId).toBe(stop?.actionId);
    }
    expect(chosen).toBeDefined();
    const actual = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: chosen!.actionId,
      clientKnownStateVersion: state.stateVersion,
      idempotencyKey: "rip-ai-break",
      ...(decision.selectedChoices
        ? { selectedChoices: decision.selectedChoices }
        : {}),
    });
    if (!actual.ok) throw Error(actual.error.message);
    expect(cardCounterAmount(actual.state, f.primary, "rip")).toBe(
      credits === 6 ? 2 : 3,
    );
    if (credits === 6) {
      expect(actual.state.runner.credits).toBe(0);
      const passed = apply(
        actual.state,
        "runner",
        (a) => a.type === "continue_run",
      );
      expect(passed.run).toBeDefined();
      expect(cardCounterAmount(passed, f.primary, "rip")).toBe(3);
      const alternative = apply(
        state,
        "runner",
        (a) => a.actionId === stop?.actionId,
      );
      expect(alternative.run).toBeUndefined();
      expect(alternative.runner.credits).toBe(4);
      expect(cardCounterAmount(alternative, f.primary, "rip")).toBe(3);
    } else {
      expect(actual.state.run).toBeUndefined();
      expect(actual.state.runner.credits).toBe(3);
    }
  },
);

it.each([6, 5])(
  "prices the complete two-pump passage before committing %i credits",
  (credits) => {
    const f = variableAccessFixture({
      credits,
      scenarioKey: `before-pump-${credits}`,
    });
    const state = f.encounter;
    const input = buildAiDecisionInput(state, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: "rip-variable-code-preparation",
        side: "runner",
        cards: variableRunnerDeck,
      },
    });
    const decision = chooseAiAction(input);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    const chosen = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    );
    const continueAction = input.legalActions.find(
      (a) => a.type === "continue_run",
    );
    const pump = input.legalActions.find(
      (a) => a.type === "pump_breaker" && a.source === f.primary,
    );
    expect(pump?.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0)).toBe(1);
    expect(continueAction?.payload?.encounterWillEndRun).toBe(true);
    expect(chosen?.actionId).toBe(
      (credits === 6 ? pump : continueAction)?.actionId,
    );
    const transition = (actionId: string) => {
      const result = applyAction(state, {
        matchId: state.matchId,
        side: "runner",
        actionId,
        clientKnownStateVersion: state.stateVersion,
        idempotencyKey: "rip-ai-compare",
      });
      if (!result.ok) throw Error(result.error.message);
      return result.state;
    };
    if (!chosen || !pump || !continueAction) throw Error("missing alternative");
    const chosenState = transition(chosen.actionId);
    const otherState = transition(
      (credits === 6 ? continueAction : pump).actionId,
    );
    const [pumped, stopped] =
      credits === 6 ? [chosenState, otherState] : [otherState, chosenState];
    expect(stopped.run).toBeUndefined();
    expect(stopped.runner.credits).toBe(credits);
    expect(cardCounterAmount(stopped, f.primary, "rip")).toBe(2);
    expect(pumped.run).toBeDefined();
    expect(pumped.runner.credits).toBe(credits - 1);
    expect(cardCounterAmount(pumped, f.primary, "rip")).toBe(2);
    const secondPump = apply(
      pumped,
      "runner",
      (a) => a.type === "pump_breaker" && a.source === f.primary,
    );
    const after = buildAiDecisionInput(secondPump, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: "rip-variable-code-after-pump",
        side: "runner",
        cards: variableRunnerDeck,
      },
    });
    expect(
      after.legalActions.some(
        (a) => a.type === "break_subroutine" && a.source === f.primary,
      ),
    ).toBe(credits === 6);
  },
);

it.each([
  { credits: 6, contest: true },
  { credits: 5, contest: true },
  { credits: 6, contest: false },
])(
  "values and executes the temporary route with $credits credits and terminal contest $contest",
  ({ credits, contest }) => {
    const f = dreffVariableAccessFixture({ credits, contest });
    const shouldBreak = credits === 6 && contest;
    const state = pumpVariableDecoder(f.encounter, f.primary);
    const input = buildAiDecisionInput(state, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: "dreff-variable-code",
        side: "runner",
        cards: dreffRunnerDeck,
      },
    });
    expect(state.run?.encounteredIceId).toBe(f.ice);
    const slot = state.specialZones?.setAside.indexOf(f.ice) ?? -1;
    expect(slot).toBeGreaterThanOrEqual(0);
    expect(input.playerView.run?.encounteredIce).toMatchObject({
      instanceId: `hs${slot.toString(36)}`,
      definitionId: state.cardInstances[f.ice]!.definitionId,
      rezzed: false,
      effectiveRunQuote: {
        iceGeometry: { kind: "temporary" },
        breakSubroutineAdditionalCostPerSubroutine: 3,
      },
    });
    expect(JSON.stringify(input)).not.toContain(f.ice);
    expect(JSON.stringify(input)).not.toContain(f.secret);
    expect(JSON.stringify(input)).not.toContain(f.otherCopy);
    const decision = chooseAiAction(input);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    const trace = decision.decisionDebug?.planFirstDecision;
    expect(trace?.selectedPlan?.moduleId).toBe("runner.convert_run_window");
    expect(trace?.route).toMatchObject({
      actionId: decision.actionId,
      stateVersion: state.stateVersion,
    });
    if (contest)
      expect(input.playerView.servers.find((s) => s.id === "r1")?.root).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            instanceId: publicInstallationOf(state, f.agenda!),
            type: "agenda",
            known: true,
            agendaPoints: 3,
          }),
        ]),
      );
    expect(input.playerView.own.agendaPoints).toBe(contest ? 5 : 0);
    const stop = input.legalActions.find((a) => a.type === "continue_run");
    const pass = input.legalActions.find((a) => a.type === "break_subroutine");
    expect(stop?.payload?.encounterWillEndRun).toBe(true);
    if (!stop) throw Error("missing stop");
    if (credits === 6) expect(pass?.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0)).toBe(4);
    else expect(pass).toBeUndefined();
    expect(decision.actionId).toBe(
      shouldBreak ? pass?.actionId : stop.actionId,
    );
    const play = (actionId: string) => {
      const result = applyAction(state, {
        matchId: state.matchId,
        side: "runner",
        actionId,
        clientKnownStateVersion: state.stateVersion,
        idempotencyKey: "dreff-rip-" + actionId,
      });
      if (!result.ok) throw Error(result.error.message);
      return result.state;
    };
    if (!decision.actionId) throw Error("missing decision action");
    const chosen = play(decision.actionId);
    const stopped = shouldBreak ? play(stop.actionId) : chosen;
    expect(stopped.run).toBeUndefined();
    expect(stopped.runner.scoreArea).not.toContain(f.agenda);
    expect(stopped.winner).toBeNull();
    expect(stopped.runner.credits).toBe(credits - 2);
    expect(stopped.corp.archives).toContain(f.ice);
    const checkReplay = (result: typeof state) => {
      const replay = replayEvents(
        f.before,
        result.eventLog.slice(f.before.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(result));
    };
    checkReplay(stopped);
    if (pass) {
      const broken = shouldBreak ? chosen : play(pass.actionId);
      expect(broken.runner.credits).toBe(0);
      expect(cardCounterAmount(broken, f.primary, "rip")).toBe(2);
      let passed = apply(broken, "runner", (a) => a.type === "continue_run");
      expect(cardCounterAmount(passed, f.primary, "rip")).toBe(3);
      if (passed.run?.phase !== "access")
        passed = apply(passed, "runner", (a) => a.type === "continue_run");
      expect(passed.run).toMatchObject({ phase: "access", successful: true });
      expect(passed.corp.archives).toContain(f.ice);
      let accessed = apply(passed, "runner", (a) => a.type === "access_card");
      expect(accessed.run?.accessedCardId).not.toBe(f.agenda);
      accessed = apply(accessed, "runner", (a) => a.type === "decline_trash");
      if (!contest) {
        expect(accessed.run).toBeUndefined();
        expect(accessed.runner.scoreArea).toEqual(stopped.runner.scoreArea);
        expect(accessed.winner).toBeNull();
        checkReplay(accessed);
        return;
      }
      accessed = apply(accessed, "runner", (a) => a.type === "access_card");
      expect(accessed.run?.accessedCardId).toBe(f.agenda);
      const won = apply(
        accessed,
        "runner",
        (a) => a.type === "steal_agenda" && a.source === f.agenda,
      );
      expect(won.runner.scoreArea).toContain(f.agenda);
      expect(won.winner).toBe("runner");
      checkReplay(won);
    }
  },
);
