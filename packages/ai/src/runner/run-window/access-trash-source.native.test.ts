import { expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { DEMO_DECKS } from "@netgrid/shared";
import {
  createMechanicFixtureGameAfterSetup,
  moveRunnerCardCopyToGrip,
  putCorpCardOnTopOfRd,
  toRunnerTurn,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  apply,
  nativeInput,
  offered,
} from "../../../../../tests/maintenance-window/final-support/fixture";
import { chooseAiAction, releaseAiMatchRuntime } from "../../index";
import { bindTurnPlanChoices } from "../../plans/turn-planning-contracts";

function access(target: number) {
  const runner = DEMO_DECKS.demo_runner_001;
  const corp = DEMO_DECKS.demo_corp_001;
  let state = toRunnerTurn(
    createMechanicFixtureGameAfterSetup({
      seed: "access-trash-source-" + target,
      runnerDeck: {
        ...runner,
        cards: [...runner.cards, { id: 203, quantity: 2 }],
      },
      corpDeck: {
        ...corp,
        cards: [...corp.cards, { id: target, quantity: 1 }],
      },
    }),
  );
  state.runner.credits = 16;
  const card = putCorpCardOnTopOfRd(state, target);
  const sources = [];
  for (let n = 0; n < 2; n++) {
    const source = moveRunnerCardCopyToGrip(state, 203);
    state = apply(
      state,
      offered(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === source,
      ),
    );
    sources.push(source);
  }
  state = apply(
    state,
    offered(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "rd",
    ),
  );
  const approach = getLegalActions(state, "runner").find(
    (a) => a.type === "continue_run",
  );
  if (approach) state = apply(state, approach);
  state = apply(
    state,
    offered(state, "runner", (a) => a.type === "access_card"),
  );
  return { state, card, sources };
}

it.each([578, 521])(
  "keeps the normal trash and each consumed resource distinct at access to %i",
  (target) => {
    const { state, card, sources } = access(target);
    const input = nativeInput(state, "runner");
    const native = getLegalActions(state, "runner").filter(
      (a) => a.type === "trash_accessed_card",
    );
    const normal = native.find(
      (a) => a.payload?.accessTrashTotalCost !== undefined,
    )!;
    expect(native).toHaveLength(3);
    const projected = input.legalActions.filter(
      (a) => a.type === "trash_accessed_card",
    );
    const result = chooseAiAction(input);
    releaseAiMatchRuntime(state.matchId);
    const plan = result.decisionDebug?.planFirstDecision;
    // Distinct strings alone can hide a wrong physical resource. Bind
    // each current offer to its actual consumed source, or no source for cash.
    expect(projected).toHaveLength(native.length);
    for (const offer of projected) {
      const expectedSource = native.find((a) => a.actionId === offer.actionId)?.payload?.hiddenResourceSourceCardId;
      const sourceBindings = bindTurnPlanChoices(offer, undefined)?.filter(
        (binding) => binding.choiceId === "action_parameter:hiddenResourceSourceCardId",
      );
      expect(sourceBindings).toEqual(expectedSource === undefined ? [] : [{
        choiceId: "action_parameter:hiddenResourceSourceCardId",
        role: "route_defining",
        value: { kind: "string", value: expectedSource },
      }]);
    }
    for (const source of sources) {
      const original = native.find(
        (a) => a.payload?.hiddenResourceSourceCardId === source,
      )!;
      expect(original.visibility).toBe("private_to_actor");
      expect(() =>
        bindTurnPlanChoices(
          { ...original, executionParameters: {} },
          undefined,
        ),
      ).toThrow();
      expect(() =>
        bindTurnPlanChoices(
          {
            ...original,
            executionParameters: { hiddenResourceSourceCardId: card },
          },
          undefined,
        ),
      ).toThrow();
      for (const actions of [
        input.legalActions,
        input.playerView.legalActions,
      ]) {
        expect(
          actions.find((a) => a.actionId === original.actionId)?.payload,
        ).toMatchObject({
          hiddenResourceCurrentAccessTrash: true,
          hiddenResourceSourceCardId: source,
        });
      }
      const paid = apply(state, original);
      expect(paid.runner.heap).toContain(source);
      expect(paid.pendingChoice?.options.map((o) => o.id)).toEqual([card]);
      const resolved = apply(
        paid,
        offered(paid, "runner", (a) => a.type === "resolve_choice"),
        {
          choiceId: paid.pendingChoice!.choiceId,
          selectedOptionIds: [card],
        },
      );
      expect(resolved.corp.archives).toContain(card);
      expect(resolved.runner.credits).toBe(state.runner.credits - 4);
    }
    expect(
      getPlayerView(state, "corp").opponent.rig?.some(
        (c) => c.definitionId === 203,
      ),
    ).not.toBe(true);
    expect(result.actionId).toBe(normal.actionId);
    expect(plan).toMatchObject({
      selectedPlan: { moduleId: "runner.convert_run_window" },
      route: { actionId: normal.actionId, stateVersion: state.stateVersion },
      executionOrigin: {
        windowKind: "access",
        stateVersion: state.stateVersion,
      },
    });
    const planning = plan!.turnPlanning!;
    expect(
      planning.heads.filter((h) => h.selectedInLine).map((h) => h.actionId),
    ).toEqual([normal.actionId]);
    expect(
      planning.consideredLines?.find(
        (l) => l.lineId === planning.selectedLine.lineId,
      )?.firstActionId,
    ).toBe(normal.actionId);
    const after = apply(state, normal);
    expect(after.corp.archives).toContain(card);
    expect(after.runner.rig.resources).toEqual(state.runner.rig.resources);
    expect(after.runner.credits).toBe(
      state.runner.credits - Number(normal.payload!.accessTrashTotalCost),
    );
    const replay = replayEvents(
      state,
      after.eventLog.slice(state.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(after));
  },
);
