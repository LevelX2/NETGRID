import { getLegalActions, getPlayerView } from "@netgrid/engine";
import { expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { sanitizeServers } from "../../input-dto/servers";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";
import { simulationEngineRuntimeOptions } from "../../simulation/engine-selection";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { corpNextTurnScoreContinuationProjects } from "../score/score-project-signals";
import {
  apply,
  checkReplay,
  inputFor,
  setup,
  step,
  type Setup,
} from "./score-rez-timing.test-support";

function defend(x: Setup, expected: "decline_rez" | "rez_ice") {
  const { s, bound, deck } = setup(x);
  try {
    const input = inputFor(s, deck);
    const decision = chooseAiAction(input, simulationEngineRuntimeOptions(s, "corp"));
    const { action, plan } = expectCurrentPlanBinding(input, decision, {
      root: "corp.defend_servers",
      executor: "corp.defend_servers",
    });
    expect(action.type).toBe(expected);
    expect(plan.route).toMatchObject({
      actionType: expected,
      semanticActionType:
        expected === "rez_ice" ? "corp_window.rez" : "corp_window.decline_rez",
    });
    const approachedIceId = s.run!.approachedIceId!;
    expect(approachedIceId).toBeDefined();
    let after = apply(s, action);
    expect(after.cardInstances[approachedIceId]!.rezzed).toBe(expected === "rez_ice");
    for (let i = 0; i < 10 && after.run && !after.winner; i++) {
      const legal = getLegalActions(after, "runner");
      const next =
        legal.find((a) => a.type === "steal_agenda") ??
        legal.find((a) => a.type === "access_card") ??
        legal.find((a) => a.type === "continue_run");
      expect(next).toBeDefined();
      after = apply(after, next!);
    }
    expect(after.run).toBeFalsy();
    expect(after.lastSuccessfulRunId === s.run!.runId)
      .toBe(expected === "decline_rez");
    expect(after.runnerTurnRunHistory!.current!.includes(x.site ?? "hq"))
      .toBe(expected === "decline_rez");
    expect(after.corp.credits).toBe(x.cash - Number(expected === "rez_ice"));
    expect(getPlayerView(after, "runner").own.agendaPoints).toBe(
      expected === "rez_ice" ? 0 : (x.hq ?? 0),
    );
    if (x.playTemps) {
      after = step(after, "runner", "end_turn");
      after = step(after, "corp", "mandatory_draw");
      expect([after.corp.clicks, after.corp.credits]).toEqual([4, 1]);
      after = step(after, "corp", "gain_credit");
      expect(after.corp.credits).toBe(1);
      after = step(after, "corp", "gain_credit");
      expect(after.corp.credits).toBe(2);
      after = step(after, "corp", "advance_card", bound);
      after = step(after, "corp", "advance_card", bound);
      after = step(after, "corp", "score_agenda", bound);
      expect(after.winner).toBe("corp");
      expect(after.corp.scoreArea).toContain(bound);
    }
    checkReplay(s, after);
    return corpNextTurnScoreContinuationProjects(input, []).find(
      (project) => project.agendaInstanceId === bound,
    )?.continuationReserve;
  } finally {
    releaseAiMatchRuntime(s.matchId);
  }
}

it.each([
  [1, 0, "rez_ice", 0],
  [2, 0, "rez_ice", 0],
  [3, 0, "decline_rez", 0],
  [4, 0, "rez_ice", 0],
  [1, 1, "decline_rez", 1],
  [2, 1, "rez_ice", 1],
  [1, 2, "decline_rez", 2],
] as const)(
  "preserves the funded turn with %i cash and %i intercepted income",
  (cash, debt, action, minimum) => {
    expect(
      defend({ cash, debt, fresh: true, opening: true, hq: 4 }, action),
    ).toMatchObject({
      requiredCreditsBeforeNextCorpTurn: 3,
      requiredCreditsForSecondCorpTurn: minimum,
    });
  },
);

it.each([1, 2])(
  "counts both the action and the forfeited credit from Corporate Guard Temps with %i cash",
  (cash) => {
    const reserve = defend(
      { cash, playTemps: true },
      cash === 1 ? "decline_rez" : "rez_ice",
    );
    expect(reserve).toMatchObject({
      nextCorpTurnGuaranteedFlexibleClicks: 4,
      remainingAdvancementCounters: 2,
      certifiedCreditGainFromFreeClicks: 1,
      requiredCreditsBeforeNextCorpTurn: 1,
    });
  },
);

it("does not spend an unreachable reserve solely to stop an empty access", () => {
  defend({ cash: 1, opening: true, fresh: true, hq: 0 }, "decline_rez");
});

it("reserves net basic income for a winning agenda and rejects a stale gross gain or cash request", () => {
  expect(defend({ cash: 2, debt: 1 }, "decline_rez")).toMatchObject({
    certifiedCreditGainFromFreeClicks: 0,
    requiredCreditsBeforeNextCorpTurn: 2,
  });
  const { s, bound } = setup({ cash: 2, debt: 1 });
  const view = getPlayerView(s, "corp");
  const card = view.servers
    .flatMap((server) => server.root)
    .find((card) => card.instanceId === bound)!;
  const quote = card.scoreContinuationQuote;
  if (!quote?.complete) throw Error("missing agenda quote");
  for (const change of [
    {
      certifiedCreditGainFromFreeClicks: 1,
      creditsRequiredBeforeNextCorpTurn: 1,
    },
    { creditsRequiredBeforeNextCorpTurn: 1 },
  ]) {
    const servers = sanitizeServers({
      ...view,
      servers: view.servers.map((server) => ({
        ...server,
        root: server.root.map((root) =>
          root.instanceId === bound
            ? { ...root, scoreContinuationQuote: { ...quote, ...change } }
            : root,
        ),
      })),
    });
    expect(
      servers
        .flatMap((server) => server.root)
        .find((root) => root.instanceId === bound)?.scoreContinuationQuote,
    ).toMatchObject({ complete: false });
  }
});

it("does not publish a second window without matching clicks or enough R&D for both mandatory draws", () => {
  const { s } = setup({ cash: 1, opening: true, fresh: true, hq: 4 });
  const input = inputFor(s);
  for (const own of [
    { stackOrRdCount: 1 },
    { corpFutureFlexibleClicks: [2, 3] as [number, number] },
  ]) {
    const view = input.playerView;
    const project = corpNextTurnScoreContinuationProjects(
      {
        ...input,
        playerView: { ...view, own: { ...view.own, ...own } },
      },
      [],
    )[0];
    expect(
      project?.continuationReserve?.requiredCreditsBeforeNextCorpTurn,
    ).toBe(3);
    expect(project?.continuationReserve).not.toHaveProperty(
      "requiredCreditsForSecondCorpTurn",
    );
  }
});
