import { createGameAfterSetup, validateGameState } from "@netgrid/engine";
import { buildEngineDeck } from "@netgrid/decks";
import { planningCardFactsByDefinitionId } from "@netgrid/cards/planning";
import { expect, it } from "vitest";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { assessCorpScoreProtection } from "../runtime/corp-score-protection-assessment";
import { knownCorpRdDefinitionCounts } from "../corp/defense/corp-central-defense-facts-adapter";
import {
  diagnose,
  runner,
  standardSnapshot,
} from "./meister-money-clicks.test-support";
import { play, read } from "./corp-fort.test-support";

const trq = standardSnapshot(
  "standard_corp_trq20_a2_3",
  523,
  undefined,
  "1.0.0",
);
it.each([0, 457, 90])(
  "tests actual stock knowledge and fort ranking (HQ layer %s)",
  (hqLayer) => {
    let state = createGameAfterSetup({
      matchId: "meister-trq20-fort-comparison",
      seed: "meister-trq20-fort",
      rulesFormatId: "unlimited",
      corpDeck: buildEngineDeck(trq),
      runnerDeck: buildEngineDeck(runner),
    });
    state = play(state, read(state, "corp", "mandatory_draw"));
    const board = RealEngineFixtureBuilder.forState(state)
      .withCorpHqSize(0)
      .withCorpCredits(23)
      .withRunnerCredits(5)
      .withCorpIceOnServer("r2", 464)
      .withCorpIceOnServer("r3", 459)
      .withCorpIceOnServer("rd", 449)
      .withCorpCardInHq(465)
      .withRunnerProgramInstalled(226);
    if (hqLayer) board.withCorpIceOnServer("hq", hqLayer);
    state.runner.memoryUsed = 1;
    state.corp.clicks = 1;
    expect(validateGameState(state)).toMatchObject({ ok: true });
    const input = buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      profileId: "corp-maestro-v0.1-hard",
      ownDeckSnapshot: trq,
    });
    const stock = [...knownCorpRdDefinitionCounts(input)!].flatMap(
      ([id, copies]) => {
        const card = planningCardFactsByDefinitionId(id);
        if (card?.type !== "ice" || !copies) return [];
        const quote = assessCorpScoreProtection({
          serverIce: [
            {
              instanceId: `deck-effect-projection:${id}`,
              definitionId: id,
              known: true,
              rezzed: true,
              ...(card.strength !== undefined
                ? { strength: card.strength }
                : {}),
              subtypes: card.subtypes.slice(),
            },
          ],
          runnerRig: input.playerView.opponent.rig!,
          runnerCredits: input.playerView.opponent.credits,
          maximumRunnerAccessSuccessProbability: {
            numerator: 0,
            denominator: 1,
          },
        });
        return [
          {
            id,
            copies,
            rez: card.rezCost,
            knowledge: quote.knowledge,
            ...(quote.knowledge === "known"
              ? { access: quote.runnerAccessSuccessProbability }
              : { reason: quote.unknownReason }),
          },
        ];
      },
    );
    const d = diagnose(state, "Maestro", trq);
    const c = d.summary.probe.search?.strategicChoice;
    if (!hqLayer) {
      const unknown = stock.filter((s) => s.knowledge === "unknown");
      expect(unknown.map((s) => s.id).sort((a, b) => a - b)).toEqual([
        460, 476,
      ]);
      const proposed = c?.competition?.rows?.filter((r) =>
        ["new", "remote"].includes(c.options[r.index]?.site ?? ""),
      );
      expect(proposed).toHaveLength(3);
      for (const row of proposed!) {
        expect(row.fort).toMatchObject({
          status: "protected",
          reason: "priced",
          demand: "second_agenda",
          missing: (6 * 5) / (41 * 40),
        });
        if (row.fort?.status !== "protected")
          throw Error("Missing exact second-agenda price");
        expect(row.fort.reserves).toBeUndefined();
        expect(row.fort.scarcity).toBeCloseTo((3 * 6 * 5) / (41 * 40), 12);
      }
    }
    if (hqLayer === 90) {
      const competition = c?.competition;
      const remoteRows = competition?.rows?.filter((r) =>
        ["new", "remote"].includes(c?.options[r.index]?.site ?? ""),
      );
      expect(remoteRows).toHaveLength(3);
      if (!competition || !("tieBreak" in competition))
        throw Error("Missing funded comparison");
      expect(competition.tieBreak?.method).toBe("funded_turn");
      for (const row of remoteRows!) {
        expect(row.fort).toMatchObject({
          status: "protected",
          reason: "priced",
          demand: "second_agenda",
          missing: (6 * 5) / (40 * 39),
        });
        expect(competition?.tieBreak?.linearLeaders).not.toContain(row.index);
      }
      expect(d.summary.legal.find((a) => a.id === d.summary.choice)?.type).toBe(
        "gain_credit",
      );
    }
    if (hqLayer === 457) {
      const remoteRows = c?.competition?.rows?.filter((r) =>
        ["new", "remote"].includes(c.options[r.index]?.site ?? ""),
      );
      expect(remoteRows).toHaveLength(3);
      for (const row of remoteRows!)
        expect(row.fort).toMatchObject({
          status: "protected",
          reason: "priced",
          demand: "covered",
          missing: 0,
        });
      if (!c?.competition || !("tieBreak" in c.competition))
        throw Error("Missing funded comparison");
      expect(c.competition.tieBreak?.method).toBe("funded_turn");
      expect(d.summary.legal.find((a) => a.id === d.summary.choice)?.type).toBe(
        "gain_credit",
      );
    }
  },
);
