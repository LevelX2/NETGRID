import { afterEach, expect, it } from "vitest";
import { createGameAfterSetup, getLegalActions } from "@netgrid/engine";
import { DEMO_DECKS } from "@netgrid/shared";
import {
  keepOnlyCorpHqCards,
  moveCorpCardCopyToHq,
  moveRunnerCardCopyToGrip,
  toRunnerTurnFromCorpMain,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { chooseAiAction, releaseAiMatchRuntime } from "../../index";
import {
  apply,
  nativeInput,
  offered,
} from "../../../../../tests/maintenance-window/final-support/fixture";

const INCOME = 651;
const AGENDA = 656;
const PANORAMA = 701;
let matchId: string;
afterEach(() => releaseAiMatchRuntime(matchId));

it("does not replace a repairable unique income source when central pressure is available at match point", () => {
  let state = createGameAfterSetup({
    seed: "native-repair-instead-of-replace",
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards,
        { id: INCOME, quantity: 2 },
        { id: PANORAMA, quantity: 1 },
      ],
    },
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [...DEMO_DECKS.demo_corp_001.cards, { id: AGENDA, quantity: 3 }],
    },
  });
  matchId = state.matchId;
  state = apply(
    state,
    offered(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  // Score the public match-point premise using actual scoring transitions.
  keepOnlyCorpHqCards(state, []);
  const agendas = Array.from({ length: 3 }, () =>
    moveCorpCardCopyToHq(state, AGENDA),
  );
  for (const target of agendas) {
    state = apply(
      state,
      offered(
        state,
        "corp",
        (a) =>
          a.type === "install_card" &&
          a.source === target &&
          a.payload?.serverId === "new_remote",
      ),
    );
    state.cardInstances[target]!.advancementCounters = 4;
    state = apply(
      state,
      offered(
        state,
        "corp",
        (a) => a.type === "score_agenda" && a.source === target,
      ),
    );
  }
  // Controlled HQ size. Its actual hidden identities are irrelevant to the repair comparison.
  for (const id of state.corp.rd.splice(0, 5)) {
    state.corp.hq.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "hq" };
  }
  state = toRunnerTurnFromCorpMain(state);
  const source = moveRunnerCardCopyToGrip(state, INCOME);
  const panorama = moveRunnerCardCopyToGrip(state, PANORAMA);
  state = apply(
    state,
    offered(
      state,
      "runner",
      (a) => a.type === "install_card" && a.source === source,
    ),
  );
  const spare = moveRunnerCardCopyToGrip(state, INCOME);
  // Controlled already-overloaded copy and current pool after an earlier run.
  state.cardInstances[source]!.maintenance = true;
  RealEngineFixtureBuilder.forState(state)
    .withRunnerCredits(14)
    .withRunnerClicks(3);

  const input = nativeInput(state, "runner");
  const repair = input.legalActions.find(
    (a) => a.type === "repair_card" && a.source === source,
  )!;
  const replacement = input.legalActions.find(
    (a) => a.type === "install_card" && a.source === spare,
  )!;
  expect(repair.maintenanceIncomeRepairQuote?.currentCost).toEqual({
    clicks: 1,
    credits: 3,
  });
  expect(replacement.costs).toEqual([{ clicks: 1, credits: 4 }]);
  const decision = chooseAiAction(input);
  expect(decision.actionId).not.toBe(replacement.actionId);
  const selected = offered(
    state,
    "runner",
    (a) => a.actionId === decision.actionId,
  );
  expect(selected).toMatchObject({ type: "install_card", source: panorama });
  const disposition =
    decision.decisionDebug?.planFirstDecision?.dispositions.find(
      (d) => d.actionId === replacement.actionId,
    );
  expect(disposition?.disposition).toBe("explicitly_nonproductive");

  const developed = apply(state, selected, decision.selectedChoices);
  const next = chooseAiAction(nativeInput(developed, "runner"));
  const multiaccess = offered(
    developed,
    "runner",
    (a) => a.actionId === next.actionId,
  );
  expect(multiaccess).toMatchObject({
    source: panorama,
    type: "activated_card_ability",
    payload: { serverId: "hq" },
  });
  let running = apply(developed, multiaccess, next.selectedChoices);
  while (running.run && !running.run.breach) {
    running = apply(
      running,
      offered(
        running,
        running.activeSide,
        (a) => a.type === "continue_run" || a.type === "decline_rez",
      ),
    );
  }
  expect(running.runner.credits).toBe(10);
  expect(running.run?.breach?.queue).toHaveLength(3);
  expect(running.cardInstances[source]!.maintenance).toBe(true);
  expect(running.runner.grip).toContain(spare);

  const repaired = apply(state, repair);
  expect(repaired.runner.credits).toBe(11);
  const gain = getLegalActions(repaired, "runner").find(
    (a) =>
      a.type === "activated_card_ability" &&
      a.source === source &&
      a.payload?.gainCreditsAmount === 2,
  );
  expect(gain).toBeDefined();
  const afterIncome = apply(repaired, gain!);
  expect(afterIncome.runner.credits).toBe(13);
  expect(afterIncome.runner.grip).toContain(spare);
});
