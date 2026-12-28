import { expect, it } from "vitest";
import { getLegalActions, getPlayerView } from "@netgrid/engine";
import { DEMO_DECKS } from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import {
  expectComparedRunnerActions,
  applyNativeAuditAction,
} from "../../test-fixtures/runner-plan-audit.test-support";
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
    const actions = getLegalActions(state, "runner");
    const decline = actions.find((a) => a.type === "decline_trash")!;
    const native = actions.filter((a) => a.type === "trash_accessed_card");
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
    const planning = plan!.turnPlanning!;
    const price =
      planningCardByDefinitionId(target)!.engine.characteristics.numeric
        .trashCost!;
    expect(normal.payload?.accessTrashTotalCost).toBe(price);
    // Check admission before search and the concrete paths retained by search separately.
    const all = [...native, decline];
    const accessHeads = planning.heads.filter(
      (h) => h.moduleId === "runner.convert_run_window",
    );
    expect(accessHeads.map((h) => h.actionId).sort()).toEqual(
      all.map((a) => a.actionId).sort(),
    );
    expect(new Set(accessHeads.map((h) => h.invocationKey)).size).toBe(
      all.length,
    );
    expectComparedRunnerActions(
      result,
      "runner.convert_run_window",
      target === 521 ? all : [normal, decline],
    );
    // Distinct strings alone can hide a wrong physical resource. Bind
    // each current offer to its actual consumed source, or no source for cash.
    expect(projected).toHaveLength(native.length);
    for (const offer of projected) {
      const expectedSource = native.find((a) => a.actionId === offer.actionId)
        ?.payload?.hiddenResourceSourceCardId;
      const sourceBindings = bindTurnPlanChoices(offer, undefined)?.filter(
        (binding) =>
          binding.choiceId === "action_parameter:hiddenResourceSourceCardId",
      );
      expect(sourceBindings).toEqual(
        expectedSource === undefined
          ? []
          : [
              {
                choiceId: "action_parameter:hiddenResourceSourceCardId",
                role: "route_defining",
                value: { kind: "string", value: expectedSource },
              },
            ],
      );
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
      const paid = applyNativeAuditAction(state, original);
      expect(paid.runner.heap.filter((id) => id === source)).toHaveLength(1);
      expect(paid.runner.rig.resources).toEqual(
        state.runner.rig.resources.filter((id) => id !== source),
      );
      expect(paid.runner.credits).toBe(state.runner.credits - 4);
      expect(paid.pendingChoice?.options.map((o) => o.id)).toEqual([card]);
      const resolved = applyNativeAuditAction(
        paid,
        offered(paid, "runner", (a) => a.type === "resolve_choice"),
        {
          choiceId: paid.pendingChoice!.choiceId,
          selectedOptionIds: [card],
        },
      );
      expect(resolved.corp.archives.filter((id) => id === card)).toHaveLength(
        1,
      );
      expect(resolved.runner.credits).toBe(paid.runner.credits);
      expect(resolved.runner.clicks).toBe(state.runner.clicks);
      expect(resolved.runner.rig.resources).toEqual(paid.runner.rig.resources);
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
    expect(
      planning.heads.filter((h) => h.selectedInLine).map((h) => h.actionId),
    ).toEqual([normal.actionId]);
    expect(
      planning.consideredLines?.find(
        (l) => l.lineId === planning.selectedLine.lineId,
      )?.firstActionId,
    ).toBe(normal.actionId);
    const after = applyNativeAuditAction(state, normal);
    expect(after.corp.archives.filter((id) => id === card)).toHaveLength(1);
    expect(after.runner.rig.resources).toEqual(state.runner.rig.resources);
    expect(after.runner.credits).toBe(state.runner.credits - price);
    const skipped = applyNativeAuditAction(state, decline);
    expect(skipped.corp.archives).not.toContain(card);
    expect(skipped.runner.credits).toBe(state.runner.credits);
    expect(skipped.runner.rig.resources).toEqual(state.runner.rig.resources);
  },
);
