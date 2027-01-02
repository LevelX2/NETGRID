import { getLegalActions, validateGameState } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { expect, it } from "vitest";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { validateCompetitionPriceReceipt } from "./corp-plan-comparison-explanation";
import { rankCorpPlans } from "./corp-plan-ranking";
import { play, verifyReplay } from "./corp-fort.test-support";
import {
  corp,
  diagnose,
  meisterEMidgame,
  developmentPosition,
  finalChoice,
  passRunnerAndDraw,
} from "./meister-money-clicks.test-support";

function firstFortWithSecondSite(
  cash: number,
  ice: number,
  exposed = 424,
  other = 405,
) {
  const opening = meisterEMidgame({
    cards: [exposed, other, 493, 567, 442],
    cash,
  });
  RealEngineFixtureBuilder.forState(opening).withCorpIceOnServer("r2", ice);
  expect(validateGameState(opening).ok).toBe(true);
  const held = (card: number) =>
    opening.corp.hq.find(
      (source) => opening.cardInstances[source]!.definitionId === card,
    )!;
  let state = opening;
  for (const [card, site] of [
    [442, "rd"],
    [exposed, "r1"],
  ] as const) {
    state = play(
      state,
      getLegalActions(state, "corp").find(
        (a) =>
          a.type === "install_card" &&
          a.source === held(card) &&
          a.payload?.serverId === site,
      )!,
    );
  }
  return { opening, held, start: state };
}

function stealFirstRemote(state: GameState) {
  for (const type of [
    "start_run",
    "rez_ice",
    "break_subroutine",
    "continue_run",
    "continue_run",
    "access_card",
    "steal_agenda",
  ]) {
    const action = getLegalActions(
      state,
      type === "rez_ice" ? "corp" : "runner",
    ).find(
      (a) =>
        a.type === type &&
        (type !== "start_run" || a.payload?.serverId === "r1"),
    )!;
    state = play(state, action);
  }
  return state;
}

it.each([
  { exposed: 424, other: 405, reverse: false, steal: false },
  { exposed: 405, other: 424, reverse: true, steal: false },
  { exposed: 424, other: 405, reverse: true, steal: true },
])(
  "M compares two real advances after a free protected second install %j",
  ({ exposed, other, reverse, steal }) => {
    const { opening, held, start } = firstFortWithSecondSite(
      18,
      451,
      exposed,
      other,
    );
    releaseAiMatchRuntime(opening.matchId);
    try {
      let state = start;
      const free = () => {
        const result = diagnose(state, "Maestro", corp, true, true, reverse);
        state = result.state;
        return result.summary;
      };
      free();
      expect(state.corp.servers.find((s) => s.id === "r2")!.root).toContain(
        held(other),
      );
      free();
      state = passRunnerAndDraw(state);
      const seek = free();
      expect(seek.probe.search!.strategicChoice!.block).toBeNull();
      expect(seek.legal.find((a) => a.id === seek.choice)?.type).toBe(
        "draw_card",
      );
      const result = free();
      const c = result.probe.search!.strategicChoice!;
      const receipt = validateCompetitionPriceReceipt(c);
      expect(receipt.reason).toBe("change");
      expect(
        c.bindings.filter((b) =>
          result.legal.some(
            (a) => a.id === b.action && a.type === "advance_card",
          ),
        ),
      ).toHaveLength(2);
      expect(c.bindings[c.reference]).toMatchObject({
        site: "r1",
        priority: "P3",
      });
      expect(c.bindings[c.selected]).toMatchObject({
        site: "r2",
        priority: "P4",
        reopenedForAdvance: true,
        action: result.choice,
        root: result.plan,
        plan: result.plan,
      });
      expect(result.owner).toBe("corp.score_agenda");
      const advances = receipt.rows!.filter((row) => row.advanceProject);
      expect(advances).toHaveLength(2);
      for (const row of advances) {
        const chosen = row.index === c.selected;
        const agenda = chosen ? other : exposed;
        const id = c.bindings[row.index]!.action;
        expect(result.legal.find((a) => a.id === id)).toMatchObject({
          type: "advance_card",
          source: held(agenda),
        });
        // For the exposed two-point agenda the protected three-point
        // alternative still sets the price. Its clock cannot count twice.
        const betterProtectedProject = !chosen && exposed === 405 && other === 424;
        if (betterProtectedProject) {
          expect(row.schedule).toMatchObject({ points: 3, access: 0 });
        } else {
          expect(row.schedule).toEqual(row.advanceProject!.schedule);
        }
        expect(row.advanceProject).toMatchObject({
          counted: !betterProtectedProject,
          schedule: {
            kind: "next",
            advance: 3,
            access: chosen ? 0 : 1,
            points: agenda === 424 ? 3 : 2,
            free: 4,
            jointRez: 11,
          },
        });
        expect(c.options[row.index]!.outlook!.steps.map((s) => s.type)).toEqual(
          ["advance_card", "advance_card"],
        );
      }
      expect(advances.find((row) => row.index === c.selected)!.attack).toEqual(
        advances.find((row) => row.index === c.reference)!.attack,
      );
      expect(state.cardInstances[held(other)]!.advancementCounters).toBe(1);
      free();
      expect(state.cardInstances[held(other)]!.advancementCounters).toBe(2);
      expect(state.cardInstances[held(exposed)]!.advancementCounters).toBe(0);
      free();
      if (steal) {
        state = stealFirstRemote(state);
        expect(state.runner.scoreArea).toContain(held(exposed));
      }
      state = passRunnerAndDraw(state);
      for (let i = 0; i < 4; i++) {
        const current = free();
        expect(current.probe.search!.strategicChoice!.block).toBe("priority");
        expect(
          current.legal.find((a) => a.id === current.choice),
        ).toMatchObject({
          type: i < 3 ? "advance_card" : "score_agenda",
          source: held(other),
        });
      }
      expect(state.corp.scoreArea).toContain(held(other));
      verifyReplay(opening, state);
    } finally {
      releaseAiMatchRuntime(opening.matchId);
    }
  },
);

it.each([
  { cash: 17, ice: 451, compare: true },
  { cash: 16, ice: 451, compare: false },
  { cash: 18, ice: 449, compare: false },
])(
  "M requires the full reserve and real cover to replace exposure pressure %j",
  ({ cash, ice, compare }) => {
    const { opening, held, start } = firstFortWithSecondSite(cash, ice);
    // Force the placement here, including when L would have refused it.
    let state = play(
      start,
      getLegalActions(start, "corp").find(
        (a) =>
          a.type === "install_card" &&
          a.source === held(405) &&
          a.payload?.serverId === "r2",
      )!,
    );
    releaseAiMatchRuntime(opening.matchId);
    try {
      state = passRunnerAndDraw(
        diagnose(state, "Maestro", corp, true, true).state,
      );
      const first = diagnose(state, "Maestro", corp, true, true);
      const second = diagnose(first.state, "Maestro", corp, true, true);
      expect(
        second.summary.legal.filter((a) => a.type === "advance_card"),
      ).toHaveLength(2);
      const c = second.summary.probe.search!.strategicChoice!;
      if (compare) {
        expect(validateCompetitionPriceReceipt(c).reason).toBe("change");
        expect(
          c.competition!.rows!.find((r) => r.index === c.selected)!
            .advanceProject!.schedule,
        ).toMatchObject({ free: 3, advance: 3, kind: "next", access: 0 });
      } else {
        expect(c.block).toBeNull();
        validateCompetitionPriceReceipt(c);
        expect(c.bindings.some((b) => b.reopenedForAdvance)).toBe(false);
      }
      expect(c.bindings[c.selected]!.site).toBe(compare ? "r2" : "r1");
      verifyReplay(opening, second.state);
    } finally {
      releaseAiMatchRuntime(opening.matchId);
    }
  },
);

it.each([
  { cash: 18, ice: 451, place: true },
  { cash: 17, ice: 451, place: true },
  { cash: 13, ice: 451, place: false },
  { cash: 18, ice: 449, place: false },
])(
  "L requires a funded independent second fort after the first agenda is exposed %j",
  ({ cash, ice, place }) => {
    const { opening, held, start } = firstFortWithSecondSite(cash, ice);
    let state = start;
    releaseAiMatchRuntime(opening.matchId);
    try {
      const first = diagnose(state, "Maestro", corp, true, true);
      const c = first.summary.probe.search!.strategicChoice!;
      const offered = first.summary.legal.find((a) => a.type === "install_card" && a.source === held(405) && a.target === "r2")!;
      const prices = validateCompetitionPriceReceipt(c).rows!;
      const isBoundSecondProject = (r: (typeof prices)[number]) => !!r.additionalProject && c.bindings[r.index]!.action === offered.id;
      const extra = prices.find(isBoundSecondProject)!;
      expect(c.bindings[extra.index]!.site).toBe("r2");
      expect(extra.protected).toBe(place);
      const timeline = extra.additionalProject!.schedule;
      expect(timeline.points).toBe(2);
      expect(timeline.advance).toBe(5);
      expect(timeline.jointRez).toBe(ice === 451 ? 11 : 7);
      expect(timeline.access).toBe(ice === 451 ? 0 : 1);
      expect(timeline.free).toBe(cash - 1 - timeline.jointRez);
      expect(timeline.kind).toBe(cash === 13 ? "none" : "second");
      expect(extra.index === c.selected).toBe(place);
      if (ice === 451 && (cash === 13 || cash === 17)) {
        // Keep the native entries and the common origin fixed. Isolate
        // only the ranking without the second project, then check the full
        // live choice with that legal, independently funded route present.
        const { summary } = first;
        const prior = prices.find((r) => r.index === c.reference)!;
        const basic = summary.legal.find((a) => a.type === "gain_credit")!;
        const safe = prices.find((r) => c.bindings[r.index]!.action === basic.id)!;
        expect(c.block).toBeNull();
        expect(c.bindings[prior.index]!.action).toBe(
          summary.legal.find((a) => a.source === held(493) && a.type === "play_operation")!.id,
        );
        expect(prior.attack).toMatchObject({ maximum: 5, exposure: 5, rez: 12, terminal: false });
        expect(safe.attack).toMatchObject({ maximum: 5, exposure: 13 / 3, rez: 12, terminal: false });
        expect(extra.attack).toMatchObject({ maximum: 3, exposure: 3, rez: 11, terminal: false });
        expect(extra.total).toBeGreaterThan(safe.total);
        expect(safe.total).toBeGreaterThan(prior.total);
        const without = rankCorpPlans(
          prices.filter((r) => r !== extra), c.reference, 7,
          undefined, undefined, true, false, undefined, true,
        );
        expect(without).toMatchObject({ reason: "change", leaders: [safe.index] });
        expect(c.selected).toBe(place ? extra.index : safe.index);
        expect(c.bindings[c.selected]).toMatchObject({
          root: summary.plan, plan: summary.plan, action: summary.choice, need: null,
        });
        expect(first.state.randomCounter).toBe(start.randomCounter);
      }
      state = first.state;
      if (!place) {
        expect(state.corp.hq).toContain(held(405));
        if (cash === 13) {
          expect(timeline.shortfall).toBe(3);
          expect(c.competition).toMatchObject({
            reason: "change",
            switchExcluded: [{ index: extra.index, reason: "unfunded" }],
          });
          expect(first.summary.owner).toBe("corp.economy");
          expect(first.summary.route).toMatchObject({
            actionType: "gain_credit",
            actionId: first.summary.choice,
            stateVersion: start.stateVersion,
            stepId: first.summary.step,
            planInstanceId: c.bindings[c.selected]!.plan,
          });
          expect(state.corp.credits).toBe(start.corp.credits + 1);
          expect(state.corp.clicks).toBe(0);
          expect(state.corp.hq).toContain(held(493));
          const missing = structuredClone(c);
          if (!missing.competition || !("switchExcluded" in missing.competition))
            throw Error("missing comparison");
          delete missing.competition.switchExcluded;
          expect(() => validateCompetitionPriceReceipt(missing)).toThrow(
            "corp_explanation:switch_risk",
          );
        }
      } else {
        expect(state.corp.servers.find((s) => s.id === "r2")!.root).toContain(
          held(405),
        );
        expect(extra.additionalProject!.counted).toBe(true);
        // The Runner steals the first agenda. Maestro must be able to
        // carry the second one to a real score after two access windows.
        state = diagnose(state, "Maestro", corp, true, true).state;
        state = stealFirstRemote(state);
        expect(state.runner.scoreArea).toContain(held(424));
        for (let turn = 0; turn < 2; turn++) {
          state = passRunnerAndDraw(state);
          for (
            let i = 0;
            i < 6 &&
            state.timingPoint === "corp_action.main" &&
            !state.corp.scoreArea.includes(held(405));
            i++
          )
            state = diagnose(state, "Maestro", corp, true, true).state;
        }
        expect(state.corp.scoreArea).toContain(held(405));
      }
      verifyReplay(opening, state);
    } finally {
      releaseAiMatchRuntime(opening.matchId);
    }
  },
);

it("H never borrows a different agenda's reserve or a defense disproved by Corrosion", () => {
  const cards = [424, 405, 493, 582, 567];
  const tight = diagnose(finalChoice(cards, 6), "Maestro");
  const c = tight.summary.probe.search!.strategicChoice!;
  const { rows } = validateCompetitionPriceReceipt(c);
  const installs = rows!.filter((r) => r.contested);
  const exposedSites = rows!.filter((r) => c.options[r.index]!.exposedInstall);
  expect(exposedSites).toHaveLength(2);
  for (const row of exposedSites)
    expect(row.schedule).toMatchObject({ kind: "none", free: 1, access: 1 });
  expect(installs).toHaveLength(2);
  for (const row of installs)
    expect(row).toMatchObject({
      protected: false,
      contested: { funded: false },
      schedule: { kind: "none", free: 0 },
    });
  expect(
    tight.summary.legal.find((a) => a.id === tight.summary.choice),
  ).toMatchObject({ type: "play_operation", definition: 493 });
  const exposed = diagnose(finalChoice(cards, 13, true), "Maestro");
  const r = exposed.summary.probe.search!.strategicChoice!;
  expect(
    exposed.summary.legal.filter(
      (a) =>
        a.target === "r1" && (a.definition === 405 || a.definition === 424),
    ),
  ).toHaveLength(2);
  const prices = validateCompetitionPriceReceipt(r).rows!;
  expect(prices.filter(row => row.schedule)).toHaveLength(4);
  const open = prices.filter(row => r.bindings[row.index]!.additionalScore);
  expect(open).toHaveLength(2);
  for (const row of open) {
    expect(r.bindings[row.index]).toMatchObject({
      additionalScore: true,
      site: "r1",
    });
    expect(row.index).not.toBe(r.selected);
    expect(row).toMatchObject({
      protected: false,
      schedule: { kind: "second", access: 1, afterSaving: { access: 1 } },
    });
  }
  const legacy = diagnose(finalChoice(cards), "Maestro", corp, false);
  expect(
    legacy.summary.probe.search!.strategicChoice!.competition,
  ).toMatchObject({ reason: "different_projects", rows: null });
});

it("F prices the exposed route without requiring a switch, even with two agendas", () => {
  for (const cards of [
    [424, 493, 582, 567],
    [424, 405, 493, 582, 567],
  ]) {
    const state = developmentPosition({ multiAccess: false, cards });
    for (const reverse of [false, true]) {
      const { summary } = diagnose(
        state,
        "Maestro",
        corp,
        true,
        false,
        reverse,
      );
      const receipt = summary.probe.search!.strategicChoice!;
      expect(receipt.block).toBeNull();
      const { rows } = validateCompetitionPriceReceipt(receipt);
      const sites = receipt.bindings.filter((b) => b.additionalScore);
      expect(sites).toHaveLength(cards.includes(405) ? 2 : 1);
      expect(sites.map((s) => s.action)).not.toContain(summary.choice);
      for (const card of cards.filter((c) => c === 424 || c === 405)) {
        const action = summary.legal.find(
          (a) => a.definition === card && a.target === "r1",
        )!;
        const slot = receipt.bindings.findIndex((b) => b.action === action.id);
        expect(receipt.bindings[slot]?.additionalScore).toBe(true);
        expect(
          receipt.options[slot]!.outlook!.steps.map((s) => s.type),
        ).toEqual(["install_card", "advance_card", "advance_card"]);
        expect(rows!.find((r) => r.index === slot)).toMatchObject({
          protected: false,
          contested: { funded: true, next: true },
          schedule: { points: card === 424 ? 3 : 2, advance: 3 },
          attack: { maximum: cards.includes(405) ? 5 : 3, terminal: false },
        });
      }
    }
  }
});
