import { lastAdvanceFitsSecondTurn } from "../corp/score/score-agenda-window-comparison";
import { getLegalActions, validateGameState } from "@netgrid/engine";
import { expect, it } from "vitest";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { rankCorpPlans } from "./corp-plan-ranking";
import { validateCompetitionPriceReceipt } from "./corp-plan-comparison-explanation";
import { play, read, verifyReplay } from "./corp-fort.test-support";
import {
  corp,
  diagnose,
  meisterEMidgame,
  developmentPosition,
  chooseRunDefense,
  passRunnerAndDraw,
  retainHandStock,
} from "./meister-money-clicks.test-support";

function finalScoreWindow(counters: number, stock: number, debt: number) {
  const state = developmentPosition({
    cards: [567, 529],
    cash: 3,
    clicks: 1,
    corrosion: false,
    multiAccess: false,
    runnerCredits: 0,
  });
  RealEngineFixtureBuilder.forState(state).withCorpRemoteRoot("r1", 424, counters);
  const ice = state.corp.rd.filter((id) =>
    [449, 442, 477].includes(state.cardInstances[id]!.definitionId),
  );
  retainHandStock(state, ice.slice(0, stock));
  if (debt)
    state.actionEconomy = {
      ...state.actionEconomy,
      corpCreditForfeitDebt: { remaining: debt },
    };
  expect(state.corp.rd).toHaveLength(stock);
  expect(validateGameState(state).ok).toBe(true);
  return state;
}

it.each([
  { counters: 2, stock: 1, debt: 0, missing: 1, clicks: 1 },
  { counters: 1, stock: 1, debt: 0, missing: null, clicks: 3 },
  { counters: 2, stock: 2, debt: 0, missing: 0, clicks: 0 },
  { counters: 2, stock: 2, debt: 4, missing: 1, clicks: 2 },
])(
  "distinguishes cash from lost score actions at the actual deadline %j",
  ({ counters, stock, debt, missing, clicks }) => {
    const state = finalScoreWindow(counters, stock, debt);
    for (const reverse of [false, true]) {
      const { summary } = diagnose(state, "Maestro", corp, true, false, reverse);
      const receipt = summary.probe.search!.strategicChoice!;
      const { rows } = validateCompetitionPriceReceipt(receipt);
      const install = summary.legal.find(
        (a) => a.definition === 529 && a.target === "new_remote",
      )!;
      const row = rows!.find(
        (r) => receipt.bindings[r.index]!.action === install.id,
      )!;
      const after = receipt.options[row.index]!.outlook!.after;
      expect(after.horizon?.scoring).toMatchObject({
        status: "known",
        gainDebt: debt,
        free: 2,
        jointRez: 1,
        draws: stock,
        installed: [
          {
            points: 3,
            counters,
            advance: 5 - counters,
            afterScore: 0,
            creditShortfall: missing,
            kind: missing === 0 ? "second" : "none",
            effort: row.schedule!.effort,
            funding: row.schedule!.funding,
          },
        ],
        held: [],
      });
      expect(after.nextTurn).toBe(0);
      expect(after.secondTurn).toBe(missing === 0 ? 1 : 0);
      expect(row.schedule).toMatchObject({
        advance: 5 - counters,
        jointRez: 1,
        free: 2,
        draws: stock,
        shortfall: clicks,
        creditShortfall: missing,
        kind: missing === 0 ? "second" : "none",
      });
      if (missing === 1)
        expect(row.demand).toEqual({ target: 3, free: 2, shortfall: 1, price: 3 });
      else expect(row.demand).toBeUndefined();
    }
  },
);

it("uses the last credit before a real run and scores after the last mandatory draw", () => {
  const initial = finalScoreWindow(2, 1, 0);
  const fort = initial.corp.servers.find((s) => s.id === "r1")!;
  const agenda = fort.root[0]!;
  const credit = read(initial, "corp", "gain_credit");
  expect(diagnose(initial, "Oldboy").summary.choice).toBe(credit.actionId);
  for (const takeCredit of [true, false]) {
    releaseAiMatchRuntime(initial.matchId);
    try {
      // Only the cash path is a free choice. Force the alternative
      // placement and decline its optional rez to preserve all cash.
      let state = initial;
      if (takeCredit) {
        const first = diagnose(initial, "Maestro", corp, true, true);
        expect(first.summary.choice).toBe(credit.actionId);
        state = first.state;
      } else {
        const asset = initial.corp.hq.find(
          (id) => initial.cardInstances[id]!.definitionId === 529,
        )!;
        state = play(state, read(state, "corp", "install_card", asset, "new_remote"));
      }
      state = play(state, read(state, "corp", "end_turn"));
      state = play(state, read(state, "runner", "start_run", undefined, "r1"));
      const rez = chooseRunDefense(state);
      expect(rez.actionId).toBe(read(state, "corp", "rez_ice", fort.ice[0]).actionId);
      state = play(state, rez);
      if (!takeCredit) state = play(state, read(state, "corp", "decline_rez"));
      state = play(state, read(state, "runner", "continue_run"));
      expect(state.run).toBeUndefined();
      state = passRunnerAndDraw(state);
      expect(state.corp.rd).toHaveLength(0);
      expect(state.corp.credits).toBe(takeCredit ? 3 : 2);
      if (takeCredit) {
        for (const type of ["advance_card", "advance_card", "advance_card", "score_agenda"] as const) {
          const next = diagnose(state, "Maestro", corp, true, true);
          expect(next.summary.choice).toBe(read(state, "corp", type, agenda).actionId);
          state = next.state;
        }
        expect(state.corp.scoreArea).toContain(agenda);
      } else {
        for (let i = 0; i < 2; i++)
          state = play(state, read(state, "corp", "advance_card", agenda));
        expect(state.corp.clicks).toBe(1);
        expect(state.corp.credits).toBe(0);
        expect(getLegalActions(state, "corp").some(
          (a) => a.source === agenda &&
            (a.type === "advance_card" || a.type === "score_agenda"),
        )).toBe(false);
      }
      verifyReplay(initial, state);
    } finally {
      releaseAiMatchRuntime(initial.matchId);
    }
  }
});

it.each([
  { cash: 14, extra: 582, layer: 450, offered: true },
  { cash: 12, extra: 405, layer: 450, offered: false },
  { cash: 13, extra: 405, layer: 450, offered: true },
  { cash: 14, extra: 405, layer: 450, offered: true },
  { cash: 14, extra: 432, layer: 450, offered: false },
  { cash: 7, extra: 582, layer: 450, offered: false },
  { cash: 14, extra: 582, layer: 451, offered: true },
])(
  "Q distinguishes free placement from the controlled project behind layer one %j",
  ({ cash, extra, layer, offered }) => {
    const opening = developmentPosition({
      cash,
      clicks: 2,
      cards: [424, extra, 567, 529, layer],
    });
    opening.turnSerial = 12;
    opening.corpDevelopment.turnSerial = 12;
    expect(validateGameState(opening).ok).toBe(true);
    releaseAiMatchRuntime(opening.matchId);
    try {
      const first = diagnose(opening, "Maestro", corp, true, true);
      expect(
        first.summary.legal.find((a) => a.id === first.summary.choice),
      ).toMatchObject({
        type: "install_card",
        target: layer === 450 ? "hq" : "new_remote",
        definition: layer,
      });
      const prep = first.summary.probe.search!.strategicChoice!;
      const free = validateCompetitionPriceReceipt(prep).rows!;
      const chosen = free.find((row) => row.index === prep.selected)!;
      const fort = first.summary.legal.find(
        (a) => a.definition === layer && a.target === "r1",
      )!;
      const slotOne = prep.bindings.findIndex((b) => b.action === fort.id);
      const alternative = free.find((row) => row.index === slotOne)!;
      if (layer === 450) {
        expect(chosen.attack.exposure).toBeLessThan(
          alternative.attack.exposure,
        );
        if (extra === 432)
          expect([chosen.attack.terminal, alternative.attack.terminal]).toEqual(
            [false, true],
          );
      } else {
        expect(chosen.total).toBe(alternative.total);
        expect(chosen.schedule!.free).toBe(alternative.schedule!.free + 1);
      }
      verifyReplay(opening, first.state);
      const preview = first.summary.observation!;
      const agenda = opening.corp.hq.find(
        (id) => opening.cardInstances[id]!.definitionId === 424,
      )!;
      const isBoundProject = (p: (typeof preview.previews)[number]) =>
        p.option === slotOne && p.followUps[0]?.source === agenda &&
        p.followUps[0]?.server === "r1";
      const path = preview.previews.find(isBoundProject)!;
      const isBoundComparison = (p: (typeof preview.previews)[number]) => isBoundProject(p) && !!p.fortComparison;
      expect(preview.previews.filter(isBoundComparison).length).toBe(Number(offered && layer === 450));
      if (offered && layer === 450) {
        expect(path.path).toEqual(["install_card", "install_card"]);
        expect(path.incomeComparison).toBeUndefined();
        expect(path.fortComparison!.scope).toBe("same_copy");
        expect(path.value).toBeNull();
        expect(path.preferred).toBe(false);
        expect(typeof path.visit).toBe("number");
        expect(path.visit).toBeLessThanOrEqual(preview.searchLimit!);
      }
      releaseAiMatchRuntime(opening.matchId);
      const prepared = play(
        opening,
        getLegalActions(opening, "corp").find((a) => a.actionId === fort.id)!,
      );
      const second = diagnose(prepared, "Maestro", corp, true, true);
      verifyReplay(opening, second.state);
      const { summary } = second;
      const c = summary.probe.search!.strategicChoice!;
      const { rows, reason } = validateCompetitionPriceReceipt(c);
      const installed = summary.legal.find(
        (a) =>
          a.type === "install_card" &&
          a.definition === 424 &&
          a.target === "r1",
      )!;
      const actions = c.bindings.filter((b) => b.action === installed.id);
      expect(actions).toHaveLength(1);
      expect(actions.filter((a) => !a.directAction)).toHaveLength(
        Number(offered),
      );
      expect(c.actionReviews?.some((a) => a.action === installed.id)).toBe(
        true,
      );
      const actual = summary.legal.find((a) => a.id === summary.choice)!;
      if (layer === 451) {
        expect(actual.id).toBe(installed.id);
        expect(rows!.find((r) => r.index === c.selected)).toMatchObject({
          protected: true,
          schedule: { access: 0 },
        });
        return;
      }
      if (cash >= 12 && extra !== 432) {
        expect(actual).toMatchObject({
          type: "install_card",
          definition: 567,
          target: "hq",
        });
        expect(reason).toBe("change");
      } else {
        expect(actual.type).toBe("draw_card");
        expect(c.selected).toBe(c.reference);
      }
      if (!offered) {
        // A measured exposed installation is independent of the bound
        // scoring project. It cannot inherit its protection or win here.
        const slot = c.bindings.indexOf(actions[0]!);
        expect(c.options[slot]!.exposedInstall).toMatchObject({
          protected: false,
        });
        expect(actions[0]!.additionalScore).toBeFalsy();
        const exposed = rows!.find((row) => row.index === slot)!;
        expect(exposed.schedule!.access).toBeGreaterThan(0);
        expect(exposed.contested).toBeUndefined();
        expect(c.selected).not.toBe(slot);
        return;
      }
      expect(actions[0]).toMatchObject({
        additionalScore: true,
        root: c.bindings[c.reference]!.root,
        site: "r1",
      });
      const slot = c.bindings.indexOf(actions[0]!);
      expect(reason).toBe("change");
      expect(
        rows!.filter((r) => c.bindings[r.index]!.additionalScore),
      ).toHaveLength(extra === 405 ? 2 : 1);
      expect(rows!.some((r) => r.index === c.reference)).toBe(false);
      const project = rows!.find((r) => r.index === slot)!;
      expect(project).toMatchObject({
        protected: false,
        contested: { funded: true, next: false, theftWins: false },
        schedule: {
          kind: "second",
          advance: 5,
          jointRez: extra === 405 ? 7 : 2,
          access: 1,
        },
      });
      expect(project.schedule!.free).toBeGreaterThanOrEqual(5);
      const credit = rows!.find(
        (r) => r.economicOpportunity?.kind === "residual_credit",
      )!;
      expect(credit.economicOpportunity?.kind).toBe("residual_credit");
      expect(credit.total).toBeGreaterThan(project.total);
      // Only the difference within each comparison has the same baseline.
      expect(
        path.fortComparison!.install - path.fortComparison!.bestHold,
      ).toBeCloseTo(project.total - credit.total);
      expect(path.fortComparison!.schedule).toMatchObject({
        jointRez: project.schedule!.jointRez,
        access: project.schedule!.access,
        free: project.schedule!.free,
      });
      // Another agenda may compete now, but cannot inherit the first
      // project's staging receipt or retroactively improve its forecast.
      if (extra === 405) {
        const sibling = summary.legal.find(
          (a) => a.definition === 405 && a.target === "r1",
        )!;
        expect(sibling).toBeDefined();
        const other = c.bindings.findIndex((b) => b.action === sibling.id);
        const binding = c.bindings[other]!;
        expect(binding).toMatchObject({
          additionalScore: true,
          site: "r1",
          need: null,
        });
        expect(binding.root).toBe(binding.plan);
        expect(binding.root).not.toBe(actions[0]!.root);
        const alt = rows!.find((r) => r.index === other)!;
        expect(alt).toMatchObject({
          protected: false,
          schedule: {
            kind: "second",
            advance: 5,
            points: 2,
            jointRez: 7,
            access: 1,
          },
        });
        expect(alt.total).toBeGreaterThan(project.total);
        expect(credit.total).toBeGreaterThan(alt.total);
        expect(
          preview.previews.some(
            (p) =>
              p.fortComparison && p.followUps[0]?.source === sibling.source,
          ),
        ).toBe(false);
        const legal = getLegalActions(prepared, "corp").find(
          (a) => a.actionId === sibling.id,
        )!;
        const placed = play(prepared, legal);
        expect(placed.corp.servers.find((s) => s.id === "r1")!.root).toContain(
          sibling.source,
        );
        expect(placed.corp.hq).toContain(agenda);
        verifyReplay(opening, placed);
      }
    } finally {
      releaseAiMatchRuntime(opening.matchId);
    }
  },
);

it.each([
  { cash: 12, extra: 582, offered: false },
  { cash: 13, extra: 582, offered: true },
  { cash: 17, extra: 405, offered: false },
  { cash: 18, extra: 405, offered: true },
  { cash: 19, extra: 405, offered: true },
  { cash: 18, extra: 431, offered: true },
  { cash: 20, extra: 432, offered: false },
])(
  "O prices a last marker only after funding the joint defense %j",
  ({ cash, extra, offered }) => {
    const opening = meisterEMidgame({
      cash,
      cards: [424, extra, 493, 567, 442],
    });
    const agenda = opening.corp.hq.find(
      (id) => opening.cardInstances[id]!.definitionId === 424,
    )!;
    releaseAiMatchRuntime(opening.matchId);
    try {
      const covered = diagnose(opening, "Maestro", corp, true, true).state;
      const install = getLegalActions(covered, "corp").find(
        (a) =>
          a.type === "install_card" &&
          a.source === agenda &&
          a.payload?.serverId === "r1",
      )!;
      // Reproduce the unchosen second click without letting the controller
      // retain a commitment to a different second step.
      const state = play(covered, install);
      const marker = getLegalActions(state, "corp").find(
        (a) => a.type === "advance_card" && a.source === agenda,
      )!;
      const advanced = play(state, marker);
      expect(advanced.corp.credits).toBe(cash - 2);
      expect(advanced.cardInstances[agenda]!.advancementCounters).toBe(1);
      verifyReplay(opening, advanced);
      const step = diagnose(state, "Maestro", corp, true, true, cash === 19);
      const { summary } = step;
      verifyReplay(opening, step.state);
      const c = summary.probe.search!.strategicChoice!;
      const receipt = validateCompetitionPriceReceipt(c);
      const index = c.bindings.findIndex((b) => b.action === marker.actionId);
      expect(index).toBeGreaterThanOrEqual(0);
      expect(c.bindings[index]!.additionalScore === true).toBe(offered);
      expect(receipt.rows!.some((r) => r.index === index)).toBe(offered);
      const credit = receipt.rows!.find(
        (r) => r.economicOpportunity?.kind === "residual_credit",
      )!;
      expect(credit.schedule).toMatchObject({ kind: "second", advance: 5 });
      const selected = summary.legal.find((a) => a.id === summary.choice)!;
      if (extra === 432) {
        expect(selected).toMatchObject({
          type: "install_card",
          definition: 567,
          target: "hq",
        });
        const upgrade = receipt.rows!.find((r) => r.index === c.selected)!;
        expect(upgrade.optionalPlacement).toBe(true);
        expect(upgrade.total).toBeGreaterThanOrEqual(credit.total);
        expect(upgrade.attack.exposure).toBeLessThan(credit.attack.exposure);
      } else
        expect(selected.type).toBe(
          extra === 582 ? "play_operation" : "gain_credit",
        );
      if (extra === 432)
        expect(credit.attack).toMatchObject({ maximum: 7, terminal: true });
      if (!offered) return;
      expect(c.bindings[index]).toMatchObject({
        additionalScore: true,
        priority: "P4",
        site: "r1",
        fromFront: false,
      });
      const row = receipt.rows!.find((r) => r.index === index)!;
      const jointRez = extra === 582 ? 7 : 12;
      expect(row).toMatchObject({
        advanceProject: { onlyInstalled: true, counted: true },
        attack: {
          maximum: extra === 405 ? 5 : extra === 431 ? 6 : 3,
          terminal: false,
        },
        schedule: {
          advance: 4,
          free: cash - 2 - jointRez,
          jointRez,
          kind: "second",
          access: 1,
        },
      });
      expect(row.advanceProject!.schedule).toEqual(row.schedule);
      expect(row.total).toBe(credit.total);
      if (extra !== 582) {
        expect(credit.attack.exposure).toBeLessThan(
          receipt.rows!.find((r) => r.index === c.reference)!.attack.exposure,
        );
        const priorRanking = rankCorpPlans(
          receipt.rows!.filter((r) => !r.optionalPlacement),
          c.reference,
          undefined,
          undefined,
          undefined,
          true,
        );
        expect(priorRanking.economicTie).toEqual({
          selected: credit.index,
          reason: "safer_leader_keeps_liquidity_at_same_score_window",
        });
        expect(receipt.economicTie).toEqual(priorRanking.economicTie);
        expect(c.selected).toBe(credit.index);
        expect(summary.choice).toBe(c.bindings[credit.index]!.action);
        if (extra === 431) {
          // The HQ upgrade reduces exposure but loses the second-turn
          // score. Isolate the actual cost that broke the former tie.
          const upgrade = receipt.rows!.find((r) => {
            const move = summary.legal.find(
              (a) => a.id === c.bindings[r.index]!.action,
            )!;
            return move.definition === 567 && move.target === "hq";
          })!;
          expect(upgrade).toMatchObject({
            optionalPlacement: true,
            schedule: { kind: "none", free: 0, shortfall: 4, jointRez: 12 },
            demand: { target: 4, free: 0, price: 3 },
          });
          expect(upgrade.attack.exposure).toBeLessThan(credit.attack.exposure);
          expect(upgrade.total + upgrade.demand!.price).toBe(credit.total);
          const withoutDemand = rankCorpPlans(
            receipt.rows!.map((r) =>
              r === upgrade ? { ...r, total: r.total + r.demand!.price } : r,
            ),
            c.reference,
            undefined,
            undefined,
            undefined,
            true,
          );
          expect(withoutDemand.economicTie).toEqual({
            selected: upgrade.index,
            reason: "safer_measured_leader_over_credit",
          });
        }
        const invalid = structuredClone(c);
        delete invalid.bindings[index]!.additionalScore;
        expect(() => validateCompetitionPriceReceipt(invalid)).toThrow(
          "corp_explanation:competition_prices",
        );
        return;
      }
      expect(receipt.reason).toBe("tie");
      expect(c.selected).toBe(c.reference);
      const input = buildAiDecisionInput(state, "corp", {
        difficulty: "hard",
        profileId: "corp-maestro-v0.1-hard",
        ownDeckSnapshot: corp,
        actionNumber: state.stateVersion,
        decisionId: state.matchId + ":last-advance",
      });
      const card = input.playerView.servers
        .find((s) => s.id === "r1")!
        .root.find((a) => a.instanceId === agenda)!;
      const current = input.legalActions.find(
        (a) => a.actionId === marker.actionId,
      )!;
      const line = current.corpScoreDevelopmentQuote;
      if (!line?.complete) throw Error("missing development quote");
      expect(
        lastAdvanceFitsSecondTurn(input, current.actionId, "r1", card, 0),
      ).toBe(true);
      expect(
        lastAdvanceFitsSecondTurn(input, current.actionId, "r1", card, 1),
      ).toBe(false);
      for (const change of [
        { actionId: "other" },
        { stateVersion: state.stateVersion - 1 },
        { agendaCardId: "other" },
        { targetServerId: "r2" },
        { after: { ...line.after, advancement: 2 } },
      ]) {
        const replaced = {
          ...current,
          corpScoreDevelopmentQuote: { ...line, ...change },
        };
        expect(
          lastAdvanceFitsSecondTurn(
            { ...input, legalActions: [replaced] },
            current.actionId,
            "r1",
            card,
            0,
          ),
        ).toBe(false);
      }
    } finally {
      releaseAiMatchRuntime(opening.matchId);
    }
  },
);

it.each([
  { cash: 13, extra: 582, count: 1 },
  { cash: 17, extra: 405, count: 0 },
  { cash: 18, extra: 405, count: 2 },
])(
  "O checks each last marker behind the proposed placement %j",
  ({ cash, extra, count }) => {
    const opening = meisterEMidgame({
      cash,
      cards: [424, extra, 493, 567, 442],
    });
    releaseAiMatchRuntime(opening.matchId);
    try {
      const covered = diagnose(opening, "Maestro", corp, true, true).state;
      const second = diagnose(covered, "Maestro", corp, true, true);
      const c = second.summary.probe.search!.strategicChoice!;
      const rows = validateCompetitionPriceReceipt(c).rows!;
      const ends = second.summary.observation!.previews.filter(
        (p) =>
          p.path[0] === "install_card" &&
          p.path[1] === "advance_card" &&
          !c.bindings[p.option]?.directAction &&
          p.stop === "turn_complete",
      );
      expect(ends).toHaveLength(count);
      expect(new Set(ends.map((p) => p.followUps[0]!.source)).size).toBe(count);
      for (const p of ends) {
        const start = c.bindings[p.option]!;
        const install = getLegalActions(covered, "corp").find(
          (a) => a.actionId === start.action,
        )!;
        expect(install.source).toBe(p.followUps[0]!.source);
        expect(install.payload?.serverId).toBe("r1");
        const row = rows.find((r) => r.index === p.option)!;
        expect(row.endings!.map((e) => e.path[1])).toEqual(
          expect.arrayContaining([
            "advance_card",
            "gain_credit",
            "play_operation",
          ]),
        );
        expect(row.total).toBe(Math.max(...row.endings!.map((e) => e.total)));
      }
      verifyReplay(opening, second.state);
    } finally {
      releaseAiMatchRuntime(opening.matchId);
    }
  },
);

it.each([
  { first: 424, second: 405, layer: 451 },
  { first: 405, second: 424, layer: 451 },
  { first: 424, second: 405, layer: 449 },
])(
  "O attributes competing final markers to their own projects %j",
  ({ first, second, layer }) => {
    const opening = meisterEMidgame({
      installedRd: 442,
      cash: 18,
      cards: [first, second, 493, 567, 582],
    });
    RealEngineFixtureBuilder.forState(opening).withCorpIceOnServer("r2", layer);
    expect(validateGameState(opening).ok).toBe(true);
    let state = opening;
    for (const [definition, server] of [
      [first, "r1"],
      [second, "r2"],
    ] as const) {
      const place = getLegalActions(state, "corp").find(
        (a) =>
          a.type === "install_card" &&
          a.payload?.serverId === server &&
          state.cardInstances[a.source!]!.definitionId === definition,
      )!;
      state = play(state, place);
    }
    const decision = diagnose(state, "Maestro");
    const { summary } = decision;
    const c = summary.probe.search!.strategicChoice!;
    const rows = validateCompetitionPriceReceipt(c).rows!.filter(
      (r) => r.advanceProject,
    );
    expect(rows).toHaveLength(2);
    const guarded = layer === 451;
    const scored = guarded ? second : 424;
    for (const row of rows) {
      const binding = c.bindings[row.index]!;
      const move = summary.legal.find((a) => a.id === binding.action)!;
      expect(move.type).toBe("advance_card");
      expect(binding.site).toBe(move.definition === first ? "r1" : "r2");
      expect(!!binding.additionalScore).toBe(
        !guarded || move.definition === first,
      );
      expect(row.advanceProject).toMatchObject({
        counted: move.definition === scored,
        schedule: {
          points: move.definition === 424 ? 3 : 2,
          advance: 4,
          access: guarded && move.definition === second ? 0 : 1,
        },
      });
      expect(row.advanceProject!.onlyInstalled).toBeUndefined();
      expect(row.schedule!.points).toBe(scored === 424 ? 3 : 2);
    }
    const actual = summary.legal.find((a) => a.id === summary.choice)!;
    if (guarded)
      expect(actual).toMatchObject({
        type: "advance_card",
        definition: second,
      });
    else expect(actual.type).toBe("play_operation");
    verifyReplay(opening, decision.state);
  },
);
