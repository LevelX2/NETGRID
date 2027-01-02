import { buildEngineDeck } from "@netgrid/decks";
import { createGameAfterSetup, validateGameState } from "@netgrid/engine";
import { expect, it } from "vitest";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { actions, play, read, verifyReplay } from "./corp-fort.test-support";
import { validateCompetitionPriceReceipt } from "./corp-plan-comparison-explanation";
import { diagnose, runner } from "./meister-money-clicks.test-support";
import { standardSnapshot } from "./rd-express.test-support";

const golden = standardSnapshot("standard_corp_trq22_a3_2");

// Independent Golden Loop position. Exchange equally valuable scored
// agendas between the sides to change just the research difficulty.
function goldenPosition({
  runnerCredits = 5,
  clicks = 3,
  harder = false,
  debt = 0,
  later = false,
} = {}) {
  const opening = createGameAfterSetup({
    matchId: "meister-E-golden",
    seed: "meister-golden",
    rulesFormatId: "unlimited",
    corpDeck: buildEngineDeck(golden),
    runnerDeck: buildEngineDeck(runner),
  });
  opening.traceRulesProfile = "modern_open";
  const state = play(opening, read(opening, "corp", "mandatory_draw"));
  state.turnSerial = 24;
  state.corpDevelopment.turnSerial = 24;
  state.corp.clicks = clicks;
  RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCredits(0)
    .withRunnerCredits(runnerCredits)
    .withRezzedCorpIceOnServer("hq", 73)
    .withRezzedCorpIceOnServer("rd", 459)
    .withCorpIceOnServer("r1", 477)
    .withRunnerProgramInstalled(252)
    .withRunnerProgramInstalled(141)
    .withRunnerProgramInstalled(226);
  state.runner.memoryUsed = 3;
  function take(definition: number) {
    const i = state.corp.rd.findIndex(
      (id) => state.cardInstances[id]!.definitionId === definition,
    );
    expect(i).toBeGreaterThanOrEqual(0);
    return state.corp.rd.splice(i, 1)[0]!;
  }
  function score(side: "corp" | "runner", cards: number[]) {
    for (const definition of cards) {
      const id = take(definition);
      state[side].scoreArea.push(id);
      const card = state.cardInstances[id]!;
      card.zone = { side, zone: "scoreArea" };
      card.rezzed = card.faceup = true;
    }
  }
  score("corp", [413, 414, harder ? 413 : 414]);
  score("runner", [413, 401, 414, harder ? 414 : 413]);
  const cards = later
    ? [516, 477, 73, 401, 459, 73]
    : [516, 524, 477, 524, 73, 401];
  for (const definition of cards) {
    const id = take(definition);
    state.corp.hq.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "hq" };
  }
  if (debt)
    state.actionEconomy = {
      ...state.actionEconomy,
      corpCreditForfeitDebt: { remaining: debt },
    };
  expect(validateGameState(state).errors).toEqual([]);
  return state;
}

function creditReview(summary: ReturnType<typeof diagnose>["summary"]) {
  const credit = summary.legal.find((a) => a.type === "gain_credit")!;
  const choice = summary.probe.search!.strategicChoice!;
  const slots = choice.actionReviews!.find((a) => a.action === credit.id)!.slots;
  expect(slots.length).toBeGreaterThan(0);
  const visits = summary.observation!.previews.filter(
    (p) => slots.includes(p.option) && typeof p.visit === "number",
  );
  expect(visits.length).toBeGreaterThan(0);
  return { choice, credit, slots, visits };
}

it.each([
  { runnerCredits: 5, later: false },
  { runnerCredits: 9, later: false },
  { runnerCredits: 9, later: true },
])(
  "prices a free credit through the actual score before the Runner acts ($runnerCredits, later hand $later)",
  (settings) => {
    const start = goldenPosition(settings);
    const agenda = start.corp.hq.find(
      (id) => start.cardInstances[id]!.definitionId === 401,
    )!;
    const install = read(start, "corp", "install_card", agenda, "r1");
    expect(install.payload?.agendaInstallScoreHorizonQuoteAdvancementRequirement)
      .toBe(1);
    // The local recommendation is still available for an independent bot.
    const old = diagnose(start, "Oldboy", golden).summary;
    const former = settings.runnerCredits === 5 ? "gain_credit" : "draw_card";
    expect(old.choice).toBe(read(start, "corp", former).actionId);
    for (const reverse of [false, true]) {
      releaseAiMatchRuntime(start.matchId);
      try {
        const first = diagnose(start, "Maestro", golden, true, true, reverse);
        const { choice, credit, slots, visits } = creditReview(first.summary);
        const creditSlot = slots.find(
          (i) => choice.options[i]?.outlook?.after.points === 4,
        )!;
        expect(creditSlot).toBeDefined();
        expect(choice.bindings[creditSlot]!.action).toBe(credit.id);
        expect(choice.options[creditSlot]).toMatchObject({
          role: "economy",
          funding: { kind: "liquidity" },
          outlook: {
            stop: "turn_complete",
            before: { points: 3 },
            after: { points: 4, cash: 0 },
            steps: [
              { type: "gain_credit", clicksAfter: 2, cashAfter: 1 },
              { type: "install_card", clicksAfter: 1, cashAfter: 1 },
              { type: "advance_card", clicksAfter: 0, cashAfter: 0 },
              { type: "score_agenda", clicksAfter: 0, cashAfter: 0 },
            ],
          },
        });
        const end = visits.find(
          (p) =>
            p.option === creditSlot &&
            p.stop === "turn_complete" &&
            p.path.at(-1) === "score_agenda" &&
            p.followUps[0]?.server === "r1" &&
            p.followUps.every((a) => a.source === agenda),
        )!;
        expect(end).toBeDefined();
        const rows = validateCompetitionPriceReceipt(choice).rows!;
        const row = rows.find((r) => r.index === creditSlot)!;
        expect(Number.isFinite(row.total)).toBe(true);
        expect(choice.bindings[creditSlot]!.need).toBeNull();
        const price = row.endings!.find((e) => e.visit === end.visit)!;
        expect(price.excluded).toBeUndefined();
        expect(price.total).toBe(row.total);
        expect(rows.find((r) => r.index === choice.selected)!.total).toBe(
          row.total,
        );
        if (settings.later) {
          expect(choice.competition).toMatchObject({
            measuredSearch: "rd",
            tieBreak: { method: "completed_score", selected: creditSlot },
          });
          const altered = {
            ...choice,
            options: choice.options.map((o, i) =>
              i === creditSlot
                ? { ...o, outlook: { ...o.outlook!, steps: o.outlook!.steps.slice(0, -1) } }
                : o,
            ),
          };
          expect(() => validateCompetitionPriceReceipt(altered)).toThrow(
            "funded_search_anchor",
          );
        }
        const firstInstall = !settings.later;
        expect(first.summary.choice).toBe(
          firstInstall
            ? read(start, "corp", "install_card", agenda, "new_remote").actionId
            : credit.id,
        );
        let state = first.state;
        const follow = [
          firstInstall ? "gain_credit" : "install_card",
          "advance_card",
          "score_agenda",
        ] as const;
        for (const type of follow) {
          const next = diagnose(state, "Maestro", golden, true, true, reverse);
          expect(
            next.summary.legal.find((a) => a.id === next.summary.choice),
          ).toMatchObject({
            type,
            ...(type !== "gain_credit" ? { source: agenda } : {}),
          });
          if (type !== "gain_credit")
            expect(next.summary.owner).toBe("corp.score_agenda");
          state = next.state;
        }
        expect(state.corp.scoreArea).toContain(agenda);
        expect(state.corp.hq).toHaveLength(5);
        expect(state.corp.clicks).toBe(0);
        expect(state.corp.credits).toBe(0);
        expect(state.randomCounter).toBe(start.randomCounter);
        verifyReplay(start, state);
      } finally {
        releaseAiMatchRuntime(start.matchId);
      }
    }
  },
);

it.each([{ clicks: 2 }, { harder: true }, { debt: 1 }])(
  "does not credit a score past the funding or action boundary %j",
  (settings) => {
    const start = goldenPosition(settings);
    const agenda = start.corp.hq.find(
      (id) => start.cardInstances[id]!.definitionId === 401,
    )!;
    const { summary } = diagnose(start, "Maestro", golden);
    const { visits, slots, choice } = creditReview(summary);
    expect(visits.some((p) => p.path.includes("score_agenda"))).toBe(false);
    for (const slot of slots) {
      const forecast = choice.options[slot]!.outlook!;
      expect(forecast.after.points).toBe(forecast.before.points);
    }

    // Controlled legal prefix, independent of which action won the comparison.
    const cash = play(start, read(start, "corp", "gain_credit"));
    expect(cash.corp.credits).toBe(settings.debt ? 0 : 1);
    const install = read(cash, "corp", "install_card", agenda, "r1");
    expect(install.payload?.agendaInstallScoreHorizonQuoteAdvancementRequirement)
      .toBe(settings.harder ? 2 : 1);
    const site = play(cash, install);
    const advances = actions(site, "corp", "advance_card", agenda);
    expect(advances).toHaveLength(settings.harder ? 1 : 0);
    const end = settings.harder ? play(site, advances[0]!) : site;
    expect(actions(end, "corp", "score_agenda", agenda)).toHaveLength(0);
    verifyReplay(start, end);
  },
);
