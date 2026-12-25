import { afterEach, expect, it } from "vitest";
import {
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
} from "@netgrid/engine";
import { DEMO_DECKS } from "@netgrid/shared";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  nativeInput,
  apply,
  offered,
} from "../../../../../tests/maintenance-window/final-support/fixture";
import { assertReplay } from "../../../../../tests/maintenance-window/repair-reactive-group/fixture";
import {
  moveRunnerCardToGrip,
  putCorpIceOnServer,
  toRunnerTurn,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";

afterEach(resetResidentPlanPortfolioMemory);
it.each([false, true])(
  "values only the passage-qualified successful-run counter, ICE present: %s",
  (withIce) => {
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: "generic-review-687",
        corpDeck: DEMO_DECKS.demo_corp_001,
        runnerDeck: {
          ...DEMO_DECKS.demo_runner_001,
          cards: [
            ...DEMO_DECKS.demo_runner_001.cards,
            { id: 687, quantity: 3 },
          ],
        },
      }),
    );
    const source = moveRunnerCardToGrip(state, 687);
    state.runner.credits = 10;
    state = apply(
      state,
      offered(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === source,
      ),
    );
    if (withIce) putCorpIceOnServer(state, "archives", 589);
    const before = state;
    const runOffer = offered(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "archives",
    );
    const targets = evaluateRunnerRunTargets({ input: nativeInput(state, "runner") });
    const target = targets.find((t) => t.actionId === runOffer.actionId)!;
    const { futureSetupValue, purgeTaxValue } = target.installedRunPayoff;
    if (withIce) {
      expect(futureSetupValue).toBeGreaterThan(0);
      expect(purgeTaxValue).toBeGreaterThan(0);
    } else {
      expect(futureSetupValue).toBe(0);
      expect(purgeTaxValue).toBe(0);
    }
    state = apply(state, runOffer);
    let passed = false;
    for (let n = 0; state.run && n < 30; n++) {
      const input = nativeInput(state, "runner");
      if (state.run.hasPassedIce) {
        passed = true;
        expect(getPlayerView(state, "runner").run?.hasPassedIce).toBe(true);
        expect(input.playerView.run?.hasPassedIce).toBe(true);
      }
      const actions = getLegalActions(state, state.activeSide);
      const action = [
        "decline_rez",
        "resolve_subroutine",
        "continue_run",
        "access_card",
        "steal_agenda",
        "decline_trash",
      ]
        .map((type) => actions.find((a) => a.type === type))
        .find(Boolean);
      if (!action) throw Error(`Unresolved native run: ${state.timingPoint}`);
      state = apply(state, action);
    }
    expect(state.run).toBeUndefined();
    expect(passed).toBe(withIce);
    expect(state.purgeableRunnerVirusCounters?.corp?.chaos ?? 0).toBe(
      withIce ? 1 : 0,
    );
    assertReplay(before, state);
  },
);
