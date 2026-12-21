import { addRezzedCorpIceForTest } from "../../../../engine/src/test-fixtures/index-test-helpers";
import { afterEach, expect, it } from "vitest";
import { createGameAfterSetup, getLegalActions } from "@netgrid/engine";
import { type GameState } from "@netgrid/shared";
import { removeEverywhere } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  apply,
  offer,
  assertReplay,
  choose,
  endTurn,
  play,
} from "../../../../../tests/maintenance-window/incident-log/fixture";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  runnerDeck,
  corpDeck,
  observeTopOperation,
  decide,
  inputFor,
} from "../remote-contest/runner-maintenance.test-support";

afterEach(resetResidentPlanPortfolioMemory);
function respond(state: GameState) {
  const input = inputFor(state);
  const decision = decide(state);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(plan.route).toMatchObject({
    stateVersion: state.stateVersion,
    actionId: action.actionId,
    planInstanceId: plan.leafExecutorInstanceId,
    stepId: plan.selectedStep!.stepId,
  });
  return apply(state, action, decision.selectedChoices);
}

// Controlled R&D observation. After the access the AI has free choice of its
// last action. Corp decisions deliberately repeat the original damage line.
it.each([true, false])(
  "second maintenance shield changes survival, repair=%s",
  (repair) => {
    let s = createGameAfterSetup({
      seed: "runner-last-shield",
      runnerDeck,
      corpDeck,
      agendaPointsToWin: 7,
      traceRulesProfile: "modern_open",
    });
    s = apply(
      s,
      offer(s, "corp", (a) => a.type === "mandatory_draw"),
    );
    s = endTurn(s, "corp");
    function copies(id: number) {
      return Object.values(s.cardInstances)
        .filter((c) => c.definitionId === id)
        .map((c) => c.instanceId);
    }
    const [hit1, hit2] = copies(727);
    const delivery = copies(728)[0]!;
    const agenda = copies(724)[0]!;
    const [worn, ready] = copies(733);
    for (const id of [...s.corp.hq]) {
      removeEverywhere(s, id);
      s.corp.rd.push(id);
      s.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
    }
    for (const id of [hit1!, delivery]) {
      removeEverywhere(s, id);
      s.corp.hq.push(id);
      s.cardInstances[id]!.zone = { side: "corp", zone: "hq" };
    }
    removeEverywhere(s, hit2!);
    s.corp.rd.unshift(hit2!);
    s.cardInstances[hit2!]!.zone = { side: "corp", zone: "rd" };
    removeEverywhere(s, agenda);
    s.corp.scoreArea.push(agenda);
    Object.assign(s.cardInstances[agenda]!, {
      zone: { side: "corp", zone: "scoreArea" },
      faceup: true,
      rezzed: true,
    });

    for (const id of [worn!, ready!]) {
      removeEverywhere(s, id);
      s.runner.rig.hardware.push(id);
      Object.assign(s.cardInstances[id]!, {
        zone: { side: "runner", zone: "rig" },
        faceup: true,
        rezzed: true,
        ...(id === worn ? { maintenance: true } : {}),
      });
    }
    for (const id of [...s.runner.grip]) {
      removeEverywhere(s, id);
      s.runner.stack.push(id);
      s.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
    }
    for (const id of [...copies(710).slice(0, 3), copies(711)[0]!]) {
      removeEverywhere(s, id);
      s.runner.grip.push(id);
      Object.assign(s.cardInstances[id]!, {
        zone: { side: "runner", zone: "grip" },
        faceup: true,
        rezzed: true,
      });
    }
    s.runner.clicks = 2;
    s.runner.credits = 2; // The last action can repair or draw, no competing installation.
    s.corp.credits = 16;
    const traceIce = addRezzedCorpIceForTest(s, 622, "hq", "trace-condition");
    s.cardInstances[traceIce]!.counters = { strain: 1 };
    const initial = s;
    s = observeTopOperation(s);
    expect(s.runner.clicks).toBe(1);
    expect(
      getLegalActions(s, "runner").some(
        (a) => a.type === "repair_card" && a.source === worn,
      ),
    ).toBe(true);
    s = repair
      ? respond(s)
      : apply(
          s,
          offer(s, "runner", (a) => a.type === "draw_card"),
        );
    expect(!!s.cardInstances[worn!]!.maintenance).toBe(!repair);
    expect(s.runner.credits).toBe(repair ? 1 : 2);
    s = endTurn(s, "runner");
    s = choose(play(s), "trace");
    s = choose(s, "bid_6");
    s = choose(s, "bid_0");
    expect(s.runner.tags).toBe(1);
    s = respond(s);
    expect(s.runner.grip).toHaveLength(repair ? 4 : 5);
    for (let i = 0; i < 2; i++) {
      s = apply(
        s,
        offer(
          s,
          "corp",
          (a) =>
            a.type === "play_operation" &&
            s.cardInstances[a.source]?.definitionId === 727 &&
            a.payload?.cardImplementationEffectKind === "damage",
        ),
      );
      if (s.pendingChoice) s = respond(s);
      if (!i) expect(s.runner.grip).toHaveLength(repair ? 3 : 2);
    }
    expect(s.runner.grip).toHaveLength(0);
    if (repair) expect(s.winner).toBeFalsy();
    else expect(s.gameEndReason).toBe("flatline");
    assertReplay(initial, s);
  },
);
