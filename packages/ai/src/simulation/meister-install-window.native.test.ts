import { selectedInstallDevelopment } from "../corp/score/corp-score-defense-continuity";
import {
  compareCorpAgendaInstallWindow,
  developmentAfterInstall,
  secondTurnInstallReserve,
} from "../corp/score/score-agenda-window-comparison";
import { residentPlanPortfolioSnapshot } from "../plans/resident-plan-portfolio-memory";
import { getLegalActions, hashState, validateGameState } from "@netgrid/engine";
import { expect, it } from "vitest";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { validateCompetitionPriceReceipt } from "./corp-plan-comparison-explanation";
import { play, verifyReplay } from "./corp-fort.test-support";
import {
  corp,
  diagnose,
  meisterEMidgame,
  developmentPosition,
} from "./meister-money-clicks.test-support";

it.each([
  { cash: 10, bit: 1, provider: "action" },
  { cash: 11, bit: 1, provider: "action" },
  { cash: 10, bit: 2, provider: "economy" },
])(
  "checks the last-click agenda after a hosted withdrawal %j",
  ({ cash, bit, provider }) => {
    const covered = diagnose(meisterEMidgame({ cash: 12 }), "Maestro").state;
    RealEngineFixtureBuilder.forState(covered)
      .withCorpCredits(cash)
      .withCorpRemoteRoot("r2", 521, 0, { faceup: true, rezzed: true });
    const source = covered.corp.servers.find((s) => s.id === "r2")!.root[0]!;
    covered.cardInstances[source]!.counters = { bit };
    const { probe, observation } = diagnose(covered, "Maestro").summary;
    const choice = probe.search!.strategicChoice!;
    const paths = observation!.previews.filter(
      (p) =>
        p.path[0] === "activated_card_ability" &&
        p.path[1] === "install_card" &&
        p.followUps[0]?.server === "r1" &&
        observation!.hqAgendas.some((a) => a.source === p.followUps[0]?.source),
    );
    expect(paths).toHaveLength(1);
    const path = paths[0]!;
    expect(choice.options[path.option]).toMatchObject({
      provider,
      economyEffect: {
        source: "hosted_credit_pool",
        stockBefore: bit,
        withdrawn: bit,
        net: bit,
      },
    });
    const offer = getLegalActions(covered, "corp").find(
      (a) => a.actionId === choice.bindings[path.option]!.action,
    )!;
    expect(offer.source).toBe(source);
    const available = play(covered, offer);
    expect(available.corp).toMatchObject({ credits: cash + bit, clicks: 1 });
    verifyReplay(covered, available);
    const free = available.corp.credits - 7;
    if (free < 5) {
      expect(path.visit).toBe("excluded");
      expect(path.stop).toBe("corp_last_click_score_install_deferred");
      expect(path.incomeComparison).toBeUndefined();
    } else {
      expect(typeof path.visit).toBe("number");
      expect(path.incomeComparison).toMatchObject({
        scope: "same_copy",
        schedule: {
          kind: "second",
          advance: 5,
          jointRez: 7,
          free,
          shortfall: 0,
        },
      });
    }
  },
);

it.each([
  { cash: 12, multiple: false },
  { cash: 13, multiple: false },
  { cash: 16, multiple: true },
  { cash: 17, multiple: true },
  { cash: 18, multiple: true },
])(
  "N prices the actual last-click window after independent income, per agenda %j",
  ({ cash, multiple }) => {
    const opening = meisterEMidgame({
      cash,
      cards: [424, multiple ? 405 : 582, 493, 567, 442],
    });
    releaseAiMatchRuntime(opening.matchId);
    try {
      const covered = diagnose(opening, "Maestro", corp, true, true).state;
      const second = diagnose(covered, "Maestro", corp, true, true);
      const c = second.summary.probe.search!.strategicChoice!;
      const candidates = second.summary.observation!.previews.filter(
        (p) =>
          p.path.length === 2 &&
          ["gain_credit", "play_operation"].includes(p.path[0]!) &&
          p.path[1] === "install_card" &&
          p.followUps[0]!.server === "r1" &&
          second.summary.observation!.hqAgendas.some(
            (agenda) => agenda.source === p.followUps[0]!.source,
          ),
      );
      const reserve = multiple ? 12 : 7;
      const expected = multiple ? 2 : 1;
      expect(candidates).toHaveLength(2 * expected);
      validateCompetitionPriceReceipt(c);
      const last = diagnose(second.state, "Maestro", corp, true, true);
      const next = last.summary.probe.search!.strategicChoice!;
      const prices = validateCompetitionPriceReceipt(next).rows!;
      for (const prefix of ["gain_credit", "play_operation"]) {
        const after = candidates.filter((p) => p.path[0] === prefix);
        expect(new Set(after.map((p) => p.followUps[0]!.source)).size).toBe(
          expected,
        );
        for (const path of after) {
          const id = path.followUps[0]!.source;
          const head = c.bindings[path.option]!;
          const action = getLegalActions(covered, "corp").find(
            (a) => a.actionId === head.action,
          )!;
          expect(action.type).toBe(prefix);
          expect(head.need).toBeNull();
          const available = play(covered, action);
          const amount = available.corp.credits - reserve;
          if (amount < 5) {
            expect(path.visit).toBe("excluded");
            expect(path.incomeComparison).toBeUndefined();
            expect(path.stop).toBe("corp_last_click_score_install_deferred");
            continue;
          }
          expect(typeof path.visit).toBe("number");
          const comparison = path.incomeComparison!;
          expect(comparison).toMatchObject({
            scope: "same_copy",
            schedule: {
              kind: "second",
              advance: 5,
              access: 1,
              jointRez: reserve,
              free: amount,
              points: opening.cardInstances[id]!.definitionId === 424 ? 3 : 2,
              shortfall: 0,
              afterSaving: { access: 1 },
            },
          });
          expect(comparison.install).toBeLessThan(comparison.bestHold);
          expect(path.stop).toBe("contested_reference");
          // The rejected path has a measured price but cannot inflate the
          // earlier income command. The held branch still owns its value.
          expect(
            c
              .competition!.rows!.find((p) => p.index === path.option)!
              .endings!.some((e) => e.path[1] === "install_card"),
          ).toBe(false);
          const install = getLegalActions(available, "corp").find(
            (a) =>
              a.type === "install_card" &&
              a.source === id &&
              a.payload?.serverId === "r1",
          )!;
          const installed = play(available, install);
          expect(
            installed.corp.servers.find((s) => s.id === "r1")!.root,
          ).toContain(id);
          expect(installed.corp.clicks).toBe(0);
          verifyReplay(opening, installed);
          if (path.option === c.selected) {
            expect(hashState(available)).toBe(hashState(second.state));
            const live = prices.find(
              (p) => next.bindings[p.index]!.action === install.actionId,
            )!;
            expect(comparison.schedule).toEqual(live.schedule);
            if (!multiple) {
              // The preview prices the whole endpoint. A last click with
              // competing defense budgets quotes changes from one origin.
              const receipt = next.competition!;
              let origin = 0;
              if (receipt.basis === "delta") {
                if (!("originValue" in receipt) || receipt.originValue == null)
                  throw Error("Missing origin for a measured delta");
                origin = receipt.originValue;
              }
              expect(comparison.install).toBe(live.total + origin);
              const hold = prices.find((p) => p.index === next.selected)!;
              // Only the live comparison charges the outstanding liquidity demand.
              expect(hold.demand).toMatchObject({
                target: 5,
                shortfall: 3,
                price: 3,
              });
              expect(comparison.bestHold).toBe(
                hold.total + origin + hold.demand!.price,
              );
            }
          }
        }
      }
      verifyReplay(opening, last.state);
    } finally {
      releaseAiMatchRuntime(opening.matchId);
    }
  },
);

it("N keeps the risk veto when an exposed second-turn project beats its hold price", () => {
  const state = meisterEMidgame({
    cash: 13,
    cards: [424],
    clicks: 2,
    installedRd: 442,
  });
  const result = diagnose(state, "Maestro");
  const agenda = state.corp.hq.find((id) => state.cardInstances[id]!.definitionId === 424)!;
  const income = result.summary.legal.find((a) => a.type === "gain_credit")!;
  const c = result.summary.probe.search!.strategicChoice!;
  const previews = result.summary.observation!.previews;
  const isRiskTrial = (p: (typeof previews)[number]) => !!p.incomeComparison &&
    c.bindings[p.option]?.action === income.id && p.followUps[0]?.source === agenda && p.followUps[0]?.server === "r1";
  const price = previews.find(isRiskTrial)!;
  const trial = price.incomeComparison!;
  expect(trial.install).toBeGreaterThan(trial.bestHold);
  expect(trial.risk).toBe("no_score_next");
  expect(trial.schedule).toMatchObject({ kind: "second", access: 1 });
  expect(price.stop).toBe("contested_increased_risk");
  expect(price.preferred).toBe(false);
});

it.each([
  [424, 405],
  [405, 424],
])(
  "N prices each independently admitted sibling after income in the same fort, starting with %i",
  (a, b) => {
    const opening = meisterEMidgame({
      cash: 15,
      clicks: 2,
      installedRd: 442,
      remote: false,
      cards: [a, b, 493],
    });
    RealEngineFixtureBuilder.forState(opening).withCorpIceOnServer("r1", 451);
    expect(validateGameState(opening).ok).toBe(true);
    const projects = opening.corp.hq.filter((x) =>
      [424, 405].includes(opening.cardInstances[x]!.definitionId),
    );
    releaseAiMatchRuntime(opening.matchId);
    try {
      const first = diagnose(opening, "Maestro", corp, true, true, a === 405);
      const c = first.summary.probe.search!.strategicChoice!;
      const prices = validateCompetitionPriceReceipt(c).rows!;
      const previews = first.summary.observation!.previews;
      const isSiblingReceipt = (p: (typeof previews)[number]) =>
        p.stop === "turn_complete" && p.path[1] === "install_card" &&
        ["gain_credit", "play_operation"].includes(p.path[0]!) &&
        p.followUps[0]?.server === "r1" && projects.includes(p.followUps[0].source);
      const receipts = previews.filter(isSiblingReceipt);
      expect(receipts).toHaveLength(4);
      for (const type of ["gain_credit", "play_operation"]) {
        const paths = receipts.filter((p) => p.path[0] === type);
        expect(new Set(paths.map((p) => p.followUps[0]!.source))).toEqual(
          new Set(projects),
        );
        const slot = paths[0]!.option;
        const row = prices.find((r) => r.index === slot)!;
        const installs = row.endings!.filter(
          (e) => e.path[1] === "install_card",
        );
        expect(installs).toHaveLength(2);
        expect(row.endings!.some((e) => e.path[1] === "gain_credit")).toBe(
          true,
        );
        expect(row.total).toBe(Math.max(...installs.map((e) => e.total)));
        for (const path of paths) {
          const paid = play(
            opening,
            getLegalActions(opening, "corp").find(
              (m) => m.actionId === c.bindings[path.option]!.action,
            )!,
          );
          const offer = path.followUps[0]!;
          const placed = play(
            paid,
            getLegalActions(paid, "corp").find(
              (m) =>
                m.type === "install_card" &&
                m.source === offer.source &&
                m.payload?.serverId === offer.server,
            )!,
          );
          expect(placed.corp.credits).toBe(path.position!.after.cash);
          expect(
            placed.corp.servers.find((s) => s.id === "r1")!.root,
          ).toContain(offer.source);
          verifyReplay(opening, placed);
        }
      }
      const last = diagnose(
        first.state,
        "Maestro",
        corp,
        true,
        true,
        a === 405,
      );
      const operation = first.summary.legal.find(
        (m) => m.id === c.bindings[c.reference]!.action,
      )!;
      expect(operation).toMatchObject({ type: "play_operation", definition: 493 });
      const project = projects.find((id) => opening.cardInstances[id]!.definitionId === 424)!;
      const winning = prices.find((row) => row.index === c.selected)!;
      const income = prices.find((row) => row.index === c.reference)!;
      expect(winning.total).toBeGreaterThan(income.total);
      expect(winning.components.potential).toBeGreaterThan(income.components.potential);
      expect(winning.endings).toContainEqual(expect.objectContaining({
        path: ["install_card", "advance_card"], total: winning.total,
      }));
      expect(
        first.summary.legal.find((m) => m.id === first.summary.choice),
      ).toMatchObject({ type: "install_card", source: project, target: "r1" });
      expect(
        last.summary.legal.find((m) => m.id === last.summary.choice),
      ).toMatchObject({ type: "advance_card", source: project });
      expect(last.state.cardInstances[project]!.advancementCounters).toBe(1);
      verifyReplay(opening, last.state);
    } finally {
      releaseAiMatchRuntime(opening.matchId);
    }
  },
);

// Replay all three decisions on the same board. The starting fixture
// captures the relevant threat and budgets of decision 24. It does not
// supply a saved historical search or a forced choice to the controller.
it.each([
  { cash: 13, multiple: false },
  { cash: 16, multiple: true },
  { cash: 17, multiple: true },
  { cash: 18, multiple: true },
])(
  "K prices a longer install after the urgent R&D cover with its own joint reserve %j",
  ({ cash, multiple }) => {
    const opening = meisterEMidgame({
      cash,
      cards: [424, multiple ? 405 : 582, 493, 567, 442],
    });
    const sequence = (reverse: boolean) => {
      releaseAiMatchRuntime(opening.matchId);
      try {
        let state = opening;
        const records = [];
        for (let i = 0; i < 3; i++) {
          const { summary, state: next } = diagnose(
            state,
            "Maestro",
            corp,
            true,
            true,
            reverse,
          );
          const c = summary.probe.search!.strategicChoice!;
          const choice = summary.legal.find((a) => a.id === summary.choice)!;
          records.push({
            choice: summary.choice,
            receipt: c.competition,
            hash: hashState(next),
          });
          if (i === 0) {
            expect(choice).toMatchObject({
              type: "install_card",
              definition: 442,
              target: "rd",
            });
            expect(c).toMatchObject({
              block: "priority",
              protectedFortReview: true,
            });
          } else {
            const { rows } = validateCompetitionPriceReceipt(c);
            const projects = rows!.filter(
              (r) => c.bindings[r.index]!.additionalScore,
            );
            // The second agenda left in HQ requires another five credits
            // of joint defense. Without it only the R&D reserve is needed.
            const reserve = multiple ? 12 : 7;
            const funded = state.corp.credits >= reserve + 5;
            expect(projects).toHaveLength(funded ? (multiple ? 2 : 1) : 0);
            if (multiple && i === 1) {
              const support = summary.legal.find(
                (a) => a.definition === 567 && a.target === "hq",
              )!;
              const placement = rows!.find(
                (r) => c.bindings[r.index]!.action === support.id,
              )!;
              const credit = rows!.find(
                (r) => r.economicOpportunity?.kind === "residual_credit",
              )!;
              expect(placement.optionalPlacement).toBe(true);
              expect(placement.attack.maximum).toBeLessThanOrEqual(
                credit.attack.maximum,
              );
              if (cash === 16) {
                expect(choice.type).toBe("gain_credit");
                expect(placement.demand?.price).toBe(3);
                expect(credit.demand?.price).toBe(0);
                expect(credit.total - placement.total).toBe(3);
              } else {
                expect(choice.id).toBe(support.id);
                expect(placement.total).toBeGreaterThanOrEqual(credit.total);
              }
            } else if (!multiple) expect(choice.type).toBe("gain_credit");
            for (const project of projects) {
              const order = c.bindings[project.index]!;
              const install = summary.legal.find((a) => a.id === order.action)!;
              expect(install).toMatchObject({
                type: "install_card",
                target: "r1",
              });
              expect(project.index).not.toBe(c.selected);
              expect(project).toMatchObject({
                protected: false,
                attack: { terminal: false, maximum: multiple ? 5 : 3 },
                schedule: {
                  kind: "second",
                  points: install.definition === 424 ? 3 : 2,
                  advance: 5,
                  jointRez: reserve,
                  access: 1,
                  afterSaving: { access: 1 },
                  shortfall: 0,
                },
              });
              if (project.contested)
                expect(project.contested).toMatchObject({
                  funded: true,
                  next: false,
                });
              // The suggested line must also work as actual legal actions.
              let alternative = play(
                state,
                getLegalActions(state, "corp").find(
                  (a) => a.actionId === order.action,
                )!,
              );
              if (i === 1) {
                const endpoint = c.options[project.index]!.outlook!;
                const follow = endpoint.steps[1]!;
                expect(["gain_credit", "play_operation"]).toContain(
                  follow.type,
                );
                alternative = play(
                  alternative,
                  getLegalActions(alternative, "corp").find(
                    (a) =>
                      a.type === follow.type &&
                      (a.type !== "play_operation" ||
                        alternative.cardInstances[a.source]!.definitionId ===
                          493),
                  )!,
                );
                expect(alternative.corp.credits).toBe(follow.cashAfter);
              }
              expect(alternative.corp.clicks).toBe(0);
              expect(
                alternative.corp.servers.find((s) => s.id === "r1")!.root,
              ).toContain(install.source);
              expect(alternative.corp.credits - reserve).toBe(
                project.schedule!.free,
              );
              verifyReplay(opening, alternative);
            }
          }
          if (i === 1 && multiple) {
            // Exercise the last click after both HQ support and funding.
            const placed =
              cash === 16
                ? play(
                    state,
                    getLegalActions(state, "corp").find(
                      (a) =>
                        a.type === "install_card" &&
                        a.payload?.serverId === "hq" &&
                        state.cardInstances[a.source]!.definitionId === 567,
                    )!,
                  )
                : next;
            const actual = diagnose(
              placed,
              "Maestro",
              corp,
              true,
              true,
              reverse,
            );
            verifyReplay(opening, actual.state);
            records.push({
              choice: actual.summary.choice,
              hash: hashState(actual.state),
              receipt:
                actual.summary.probe.search!.strategicChoice!.competition,
            });
            releaseAiMatchRuntime(opening.matchId);
            state = play(
              state,
              getLegalActions(state, "corp").find(
                (a) => a.type === "gain_credit",
              )!,
            );
          } else state = next;
        }
        verifyReplay(opening, state);
        return records;
      } finally {
        releaseAiMatchRuntime(opening.matchId);
      }
    };
    expect(sequence(false)).toEqual(sequence(true));
  },
);

it.each([
  { clicks: 2, card: 424 },
  { clicks: 3, card: 431 },
])(
  "K prices only a second-turn timeline when the native next-turn deadline is missed %j",
  ({ clicks, card }) => {
    const state = developmentPosition({
      clicks,
      cards: [card, 493, 582, 567],
      multiAccess: false,
    });
    const { summary } = diagnose(state, "Maestro");
    const c = summary.probe.search!.strategicChoice!;
    const agenda = state.corp.hq.find((id) => state.cardInstances[id]!.definitionId === card)!;
    const offer = summary.legal.find((a) => a.type === "install_card" && a.source === agenda && a.target === "r1")!;
    const isBoundProject = (b: (typeof c.bindings)[number]) => !!b.additionalScore && b.action === offer.id;
    const slot = c.bindings.findIndex(isBoundProject);
    const project = validateCompetitionPriceReceipt(c).rows!.find(
      (r) => r.index === slot,
    )!;
    expect(project).toMatchObject({
      protected: false,
      contested: { funded: true, next: false, theftWins: false },
      schedule: { kind: "second", access: 1, afterSaving: { access: 1 } },
    });
    expect(project.schedule!.advance).toBeGreaterThan(3);
    expect(c.selected).not.toBe(slot);
    const input = buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      profileId: "corp-maestro-v0.1-hard",
      ownDeckSnapshot: corp,
      actionNumber: state.stateVersion,
      decisionId: state.matchId + ":later",
    });
    const action = input.legalActions.find(
      (a) => a.actionId === c.bindings[slot]!.action,
    )!;
    expect(
      compareCorpAgendaInstallWindow(input, action, 0, "score"),
    ).toMatchObject({
      knowledge: "unknown",
      reason: "native_score_continuation_not_bounded",
    });
    expect(developmentAfterInstall(input, action)).toBeUndefined();
    expect(secondTurnInstallReserve(input, action)).toBe(card === 424 ? 5 : 6);
    const quote = action.corpScoreDevelopmentQuote!;
    if (!quote.complete) throw Error("missing install segment");
    for (const changed of [
      { stateVersion: state.stateVersion - 1 },
      { agendaCardId: "other" },
      { actionId: "other" },
      { targetServerId: "hq" },
      { serverId: "r2" },
      { outcome: { kind: "revalidate", reason: "observation" } as const },
    ]) {
      expect(
        secondTurnInstallReserve(input, {
          ...action,
          corpScoreDevelopmentQuote: { ...quote, ...changed },
        }),
      ).toBeUndefined();
    }
    expect(
      secondTurnInstallReserve(input, {
        ...action,
        payload: {
          ...action.payload,
          agendaInstallScoreHorizonQuoteExpiresAtStateVersion:
            state.stateVersion - 1,
        },
      }),
    ).toBeUndefined();
  },
);

it.each([
  { cash: 4 },
  { breaker: true },
  { cards: [424, 432, 493, 567] },
  { cards: [424, 432, 493, 567], clicks: 1 },
  { cards: [424, 432, 493, 567], clicks: 2 },
])("F keeps the bounds on funding and terminal access %j", (params) => {
  const state = developmentPosition({ ...params, multiAccess: false });
  const { summary } = diagnose(state, "Maestro");
  const receipt = summary.probe.search!.strategicChoice!;
  expect(
    summary.legal.some(
      (a) =>
        a.target === "r1" &&
        a.mode === "root" &&
        a.definition === (params.cards?.[0] ?? 424),
    ),
  ).toBe(true);
  expect(receipt.bindings.some((b) => b.additionalScore)).toBe(false);
});

it("F accepts a funded four-advance line with just two clicks, with a binding to the current quote", () => {
  const state = developmentPosition({
    multiAccess: false,
    cards: [432, 493, 582, 567],
    clicks: 2,
  });
  const { summary } = diagnose(state, "Maestro");
  const receipt = summary.probe.search!.strategicChoice!;
  const agenda = state.corp.hq.find((id) => state.cardInstances[id]!.definitionId === 432)!;
  const offer = summary.legal.find((a) => a.type === "install_card" && a.source === agenda && a.target === "r1")!;
  const isBoundProject = (b: (typeof receipt.bindings)[number]) => !!b.additionalScore && b.action === offer.id;
  const slot = receipt.bindings.findIndex(isBoundProject);
  expect(receipt.options[slot]!.outlook!.steps.map((s) => s.type)).toEqual([
    "install_card",
    "advance_card",
  ]);
  expect(
    validateCompetitionPriceReceipt(receipt).rows!.find(
      (r) => r.index === slot,
    ),
  ).toMatchObject({
    protected: false,
    contested: { next: true, funded: true },
  });
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    profileId: "corp-maestro-v0.1-hard",
    ownDeckSnapshot: corp,
    actionNumber: state.stateVersion,
    decisionId: state.matchId + ":timing",
  });
  const action = input.legalActions.find(
    (a) => a.actionId === receipt.bindings[slot]!.action,
  )!;
  expect(
    compareCorpAgendaInstallWindow(input, action, 0, "score"),
  ).toMatchObject({
    knowledge: "unknown",
    reason: "native_score_continuation_not_bounded",
  });
  expect(developmentAfterInstall(input, action)).toMatchObject({
    serverId: "r1",
    advancesDue: 1,
  });
  const quote = action.corpScoreDevelopmentQuote!;
  for (const changed of [
    { stateVersion: state.stateVersion - 1 },
    { agendaCardId: "other" },
    { actionId: "other" },
    { targetServerId: "hq" },
    { serverId: "r2" },
  ]) {
    expect(
      developmentAfterInstall(input, {
        ...action,
        corpScoreDevelopmentQuote: { ...quote, ...changed },
      }),
    ).toBeUndefined();
  }
  expect(
    developmentAfterInstall(input, {
      ...action,
      payload: {
        ...action.payload,
        agendaInstallScoreHorizonQuoteExpiresAtStateVersion:
          state.stateVersion - 1,
      },
    }),
  ).toBeUndefined();
});

it.each([
  { cash: 5, breaker: false, allowed: true, extra: false },
  { cash: 4, breaker: false, allowed: false, extra: false },
  { cash: 13, breaker: true, allowed: false, extra: false },
  { cash: 13, breaker: false, allowed: false, extra: true },
])(
  "F rechecks the last advance in its own Runner window %j",
  ({ cash, breaker, allowed, extra }) => {
    const opening = developmentPosition({
      multiAccess: false,
      cash,
      breaker,
      multiple: extra,
    });
    const agenda = opening.corp.hq.find(
      (id) => opening.cardInstances[id]!.definitionId === 424,
    )!;
    // The installment and first counter deliberately bypass the planner here.
    // This fresh decision cannot inherit a quote or a previous reservation.
    const installed = play(
      opening,
      getLegalActions(opening, "corp").find(
        (a) =>
          a.source === agenda &&
          a.type === "install_card" &&
          a.payload?.serverId === "r1",
      )!,
    );
    const position = play(
      installed,
      getLegalActions(installed, "corp").find(
        (a) => a.source === agenda && a.type === "advance_card",
      )!,
    );
    const { summary, state } = diagnose(position, "Maestro");
    const advance = summary.legal.find(
      (a) => a.type === "advance_card" && a.source === agenda,
    )!;
    if (allowed) {
      expect(summary.choice).toBe(advance.id);
      expect(summary.owner).toBe("corp.score_agenda");
      expect(state.corp.credits).toBe(3);
      expect(state.cardInstances[agenda]!.advancementCounters).toBe(2);
      expect(diagnose(position, "Oldboy").summary.choice).not.toBe(advance.id);
    } else {
      expect(summary.choice).not.toBe(advance.id);
      expect(state.cardInstances[agenda]!.advancementCounters).toBe(1);
      expect(
        summary.probe.independentActions!.reviews.find(
          (d) => d.actionId === advance.id,
        ),
      ).toMatchObject(
        extra
          ? { owner: "existing", reason: "current_or_strategic_owner_route" }
          : {
              owner: "corp.score_agenda",
              reason: "corp_score_protection_required:r1",
            },
      );
    }
    verifyReplay(opening, state);
  },
);

it("F reserves clicks only for the selected install and its immediate, requoted follow-up", () => {
  const opening = developmentPosition({
    cards: [424, 493, 502],
    hqMulti: true,
  });
  releaseAiMatchRuntime(opening.matchId);
  try {
    const { state } = diagnose(opening, "Maestro", corp, true, true);
    const input = buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      profileId: "corp-maestro-v0.1-hard",
      ownDeckSnapshot: corp,
      actionNumber: state.stateVersion,
      decisionId: state.matchId + ":continuation",
    });
    const previous = residentPlanPortfolioSnapshot(input)!;
    const lease = previous.turnPlanExecutionLease!;
    const agenda = opening.corp.hq.find(
      (id) => opening.cardInstances[id]!.definitionId === 424,
    )!;
    const advance = input.legalActions.find(
      (a) => a.type === "advance_card" && a.source === agenda,
    )!;
    expect(selectedInstallDevelopment(input, previous)).toMatchObject({
      actionId: advance.actionId,
      developmentClicks: 2,
    });
    expect(selectedInstallDevelopment(input, undefined)).toBeUndefined();
    expect(
      selectedInstallDevelopment(input, {
        ...previous,
        turnPlanExecutionLease: {
          ...lease,
          currentBinding: { ...lease.currentBinding, actionId: "different" },
        },
      }),
    ).toBeUndefined();
    expect(
      selectedInstallDevelopment(
        {
          ...input,
          playerView: {
            ...input.playerView,
            stateVersion: state.stateVersion + 1,
          },
        },
        previous,
      ),
    ).toBeUndefined();
    expect(
      selectedInstallDevelopment(
        {
          ...input,
          legalActions: input.legalActions.filter(
            (a) => a.actionId !== advance.actionId,
          ),
        },
        previous,
      ),
    ).toBeUndefined();
  } finally {
    releaseAiMatchRuntime(opening.matchId);
  }
});

it("F leaves the real immediate counterplay visible even after rezzing the Data Wall", () => {
  const opening = developmentPosition({
    cards: [424, 493, 502],
    hqMulti: true,
  });
  releaseAiMatchRuntime(opening.matchId);
  try {
    let next = opening;
    for (let i = 0; i < 3; i++)
      next = diagnose(next, "Maestro", corp, true, true).state;
    const agenda = opening.corp.hq.find(
      (id) => opening.cardInstances[id]!.definitionId === 424,
    )!;
    const root = next.corp.servers.find((s) => s.id === "r1")!.root;
    expect(root).toContain(agenda);
    expect(next.cardInstances[agenda]!.advancementCounters).toBe(2);
    // Controlled opponent reply, including the paid rez. No assumption
    // about a real Runner's choice enters the preceding Corp decision.
    for (const [side, type] of [
      ["corp", "end_turn"],
      ["runner", "start_run"],
      ["corp", "rez_ice"],
      ["runner", "break_subroutine"],
      ["runner", "continue_run"],
      ["runner", "continue_run"],
      ["runner", "access_card"],
      ["runner", "steal_agenda"],
    ] as const) {
      const action = getLegalActions(next, side).find(
        (a) =>
          a.type === type &&
          (type !== "start_run" || a.payload?.serverId === "r1"),
      )!;
      next = play(next, action);
    }
    expect(next.runner.scoreArea).toContain(agenda);
    expect(next.runner.credits).toBe(opening.runner.credits);
    expect(next.runner.clicks).toBe(3);
    expect(next.corp.credits).toBe(10);
    verifyReplay(opening, next);
  } finally {
    releaseAiMatchRuntime(opening.matchId);
  }
});

it("F leaves the ordinary score owner and the non-independent comparison unchanged", () => {
  const state = developmentPosition();
  for (const bot of ["Oldboy", "Maestro"] as const) {
    const { summary } = diagnose(state, bot, corp, false);
    const install = summary.legal.find(
      (a) => a.definition === 424 && a.target === "r1",
    )!;
    expect(summary.choice).not.toBe(install.id);
    expect(
      summary.dispositions.find((d) => d.actionId === install.id),
    ).toMatchObject({
      ownerModuleId: "corp.score_agenda",
      evidenceCode: "corp_score_protection_required:r1",
    });
  }
});
