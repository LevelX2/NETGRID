import assert from "node:assert/strict";
import { test } from "node:test";
import type { VisibleCard } from "../../packages/shared/src/index";
import {
  CARD_DEFINITIONS_BY_ID,
  createCorpTurnForecast,
  getPlayerView,
  hashState,
  validateGameState,
} from "../../packages/engine/src/index.ts";
import { buildAiDecisionInput } from "../../packages/ai/src/runtime/ai-decision-input";
import { agendaOfferBehindIce } from "../../packages/ai/src/plans/corp-agenda-after-ice";
import { assessCorpAgendaProtectionWindow } from "../../packages/ai/src/corp/defense/agenda-install-risk-projection";
import { corpFundedCentralProtectionReserve } from "../../packages/ai/src/corp/defense/corp-server-protection-reserve";
import { corpConditionalScoreCreditReserve } from "../../packages/ai/src/corp/score/score-protection-needs";
import {
  simulateAiGame,
  compareCorpFirstClick,
  evaluateDeterministicCorpStrategy,
  type CorpStrategicInput,
} from "../../packages/ai/src/simulation";
import type { AiSimulationAppliedActionCapture as Capture } from "../../packages/ai/src/simulation/ai-simulation-config";
import { knownCorpRdDefinitionCounts } from "../../packages/ai/src/corp/defense/corp-central-defense-facts-adapter";
import { ordinaryDrawSamples } from "../../packages/ai/src/simulation/corp-draw-samples";
import { priceProtectionDraw } from "../../packages/ai/src/simulation/corp-draw-linear";
import {
  compareDrawWindows,
  type DrawComparison,
} from "../../packages/ai/src/simulation/corp-draw-comparison";
import { G2_REFERENCE } from "../corp-g2-native.mts";
import { start } from "../corp-linear-full-dev01.mts";
import { prepare } from "../corp-paired-decks.mts";

function trial() {
  const inputs = new Map<number, CorpStrategicInput>();
  const frames = new Map<number, Capture>();
  const comparisons: DrawComparison[] = [];
  const blocked = new Map<number, string[]>();
  const game = simulateAiGame({
    replayPolicy: "always",
    ...start,
    maxActions: 51,
    deckSnapshots: {
      corp: prepare(start.corp).snapshot,
      runner: prepare(start.runner).snapshot,
    },
    corpStrategyCapture(batch) {
      assert(batch.drawComparisons);
      comparisons.push(...batch.drawComparisons);
      for (const { index, domain } of batch.windows) {
        if (!domain || (index !== 21 && index !== 50)) continue;
        blocked.set(
          index,
          domain.admission.excluded
            .filter(
              (x) =>
                x.owner === "corp.score_agenda" &&
                x.reason === "corp_score_protection_required:new_remote" &&
                !domain.search.heads.some((h) => h.actionId === x.actionId),
            )
            .map((x) => x.actionId),
        );
      }
      assert.equal(
        batch.windows.filter((w) => w.domain?.search.strategicChoice?.values)
          .length,
        inputs.size,
      );
    },
    corpStrategyExperiment: {
      ...G2_REFERENCE,
      firstClick: true,
      drawFunding: true,
      explainDecisions: true,
      evaluate(input) {
        const c = compareCorpFirstClick(input);
        inputs.set(c.version, input);
        return c.values ?? evaluateDeterministicCorpStrategy(input);
      },
    },
    diagnosticAppliedActionCapture(c) {
      if (c.actionIndex === 21 || c.actionIndex === 50)
        frames.set(c.actionIndex, c);
    },
  });
  assert(game.replayOk);
  assert.deepEqual(game.errors, []);
  return { frames, inputs, comparisons, blocked };
}

test("one-click funding uses the deck population, not the next card or its observed outcome", async (t) => {
  const { inputs, frames, comparisons, blocked } = trial();
  const early = inputs.get(21)!;
  const late = inputs.get(50)!;
  await t.test(
    "the private comparison includes every ICE, even if it missed the funding threshold",
    () => {
      assert.deepEqual(
        comparisons.map((c) => [c.index, c.version]),
        [
          [21, 21],
          [50, 50],
        ],
      );
      const [earlyPair, latePair] = comparisons;
      assert(earlyPair && latePair);
      const a = earlyPair.linear,
        b = latePair.linear;
      assert(a.status === "known" && b.status === "known");
      assert.equal(a.preference, "gain_credit");
      assert.equal(a.quoted, 46);
      // Five copies expose an additional winning attack. Twenty additional
      // exposed points summed across copies, one credit of buffer lost.
      assert.equal(a.contributions?.threat, (-5 * 238) / 46);
      assert.equal(a.contributions?.exposure, (-20 * 13) / 46);
      assert.equal(a.contributions?.liquidity, -1);
      assert(Math.abs(a.margin + 1 + (5 * 238 + 20 * 13) / 46) < 1e-9);
      assert(Math.abs(a.withoutThreat.margin + 1 + (20 * 13) / 46) < 1e-9);
      assert.equal(b.quoted, 43);
      assert.equal(b.preference, "gain_credit");
      assert.equal(b.margin, -6);
      assert.equal(b.contributions?.liquidity, -6);
      assert.equal(b.withoutThreat.margin, -6);
      assert.equal(earlyPair!.counts.unreachable, 18);
      assert.equal(earlyPair!.otherCards, 28);
      assert.equal(earlyPair!.reservedCounts.unreachable, 18);
      const population = (index: number) => {
        const state = frames.get(index)!.stateBefore;
        const copies = new Map<number, number>();
        for (const id of state.corp.rd) {
          const definition = state.cardInstances[id]!.definitionId;
          if (CARD_DEFINITIONS_BY_ID[definition]!.type === "ice")
            copies.set(definition, (copies.get(definition) ?? 0) + 1);
        }
        return [...copies].sort(([a], [b]) => a - b);
      };
      const cases = (
        rows: DrawComparison["cases"],
        valid: (row: DrawComparison["cases"][number]) => boolean,
      ) =>
        rows
          .map((c): [number, number] => [
            c.definitionId,
            valid(c) ? c.copies : 0,
          ])
          .sort(([a], [b]) => a - b);
      const earlyValid = (c: DrawComparison["cases"][number]) =>
        c.withIce.status === "unreachable" &&
        c.withIce.reason === "no_agenda_click" &&
        "hq" in c.withIce &&
        c.withIce.hq.status === "known" &&
        c.withIce.hq.expectedPoints === 1 &&
        c.withIce.hq.maximumPoints === 3 &&
        c.withoutIce.status === "reached" &&
        c.vsKeep === null;
      assert.deepEqual(cases(earlyPair.cases, earlyValid), population(21));
      assert.equal(latePair!.counts.unchanged, 17);
      assert.deepEqual(
        cases(
          latePair.cases,
          (c) =>
            c.vsKeep?.accessReduction === 0 &&
            c.vsCredit?.extraCreditsBeforeRez === 1,
        ),
        population(50),
      );
      assert(!JSON.stringify(comparisons).includes("drawsample"));
      assert(!JSON.stringify([...inputs.values()]).includes("vsKeep"));
    },
  );
  await t.test(
    "reprices the same offers with optional operation income and forced discards",
    () => {
      const [early, late] = comparisons;
      assert(early && late);
      const a = early.income,
        b = late.income;
      assert(a.status === "known" && b.status === "known");
      assert.equal(a.change, 0);
      assert.equal(a.quoted, 46);
      assert.equal(
        a.cases.reduce((count, row) => count + row.copies, 0),
        7,
      );
      assert(a.cases.every((row) => row.gain === 0));
      assert.equal(b.quoted, 43);
      assert.equal(b.cashOnly.margin, -6);
      assert.equal(b.preference, "gain_credit");
      assert(Math.abs(b.margin + 6 - (3 * 9 + 3 * 3) / 43) < 1e-9);
      assert(Math.abs(b.withoutThreat.margin - b.margin) < 1e-9);
      const played = b.cases.map((row) => {
        assert(row.status === "known" && row.choice.status === "known");
        const best = row.choice.leaders[0]!;
        const route = row.options[best.index]!;
        assert(
          route.lane === "play_operation" && route.price.status === "expected",
        );
        return [
          row.copies,
          row.net,
          row.gain,
          route.price.weight,
          route.price.holdRequiresDiscard,
        ];
      });
      assert.deepEqual(
        played.sort((x, y) => Number(x[1]) - Number(y[1])),
        [
          [3, 1, 3, 42 * 41, 42 * 41],
          [3, 2, 9, 42, 0],
        ],
      );
      assert(
        !JSON.stringify([...inputs.values()]).includes("holdRequiresDiscard"),
      );
    },
  );
  await t.test(
    "a final credit is optional on both sides, including redraws with forced discard",
    () => {
      const [early, late] = comparisons;
      assert(early && late);
      for (const [row, gain] of [
        [early, 0],
        [late, 3],
      ] as const) {
        const price = row.remainingClicks;
        assert(row.income.status === "known" && price.status === "known");
        assert.equal(price.quoted, row.remaining);
        assert.equal(price.creditGain, gain);
        assert.equal(price.drawGain, gain);
        assert.equal(price.margin, row.income.margin);
        assert.equal(price.change, 0);
        assert.equal(price.preference, "gain_credit");
        assert.deepEqual(price.withoutThreat, row.income.withoutThreat);
      }
      const result = late.remainingClicks;
      assert(result.credit.status === "known");
      assert.deepEqual(
        result.credit.leaders.map((l) => [l.at, l.extraCredit]),
        [["hq", true]],
      );
      const mixed = result.cases.flatMap((row) =>
        row.options.flatMap(({ price }) => {
          if (price.status !== "expected") return [];
          assert.deepEqual(price.extraCreditWeight, {
            chosen: price.weight,
            tied: 0,
          });
          return [[price.weight, price.holdRequiresDiscard]];
        }),
      );
      assert.deepEqual(
        mixed.sort(([a], [b]) => a! - b!),
        [
          [42, 0],
          [42 * 41, 42 * 41],
        ],
      );
      // Every offer already includes its own range of unallocated clicks.
      // Only the private report may include the repriced alternatives.
      for (const input of inputs.values()) {
        for (const { forecast } of input.alternatives) {
          assert.deepEqual(Object.keys(forecast.remainingClicks).sort(), [
            "maximum",
            "minimum",
          ]);
        }
      }
      assert(
        !/"(creditOptions|extraCreditWeight|drawGain)":/.test(
          JSON.stringify([...inputs.values()]),
        ),
      );
    },
  );
  await t.test(
    "paying earlier adds no second entry for an already legal install or operation",
    () => {
      for (const [row, ice, income] of [
        [comparisons[0]!, 18, 7],
        [comparisons[1]!, 17, 6],
      ] as const) {
        const before = row.beforePayment;
        assert(before.status === "known");
        assert.equal(before.margin, row.remainingClicks.margin);
        assert.equal(before.drawGain, 0);
        assert.equal(before.credit.gain, 0);
        assert.equal(before.change, 0);
        assert.deepEqual(before.credit.probes, [
          { before: "agenda", status: "already_offered", options: [] },
        ]);
        const count = { agenda: 0, ice: 0, operation: 0 };
        for (const c of before.cases) {
          assert.equal(c.gain, 0);
          for (const p of c.probes) {
            assert.equal(p.status, "already_offered");
            assert.deepEqual(p.options, []);
            count[p.before] += c.copies;
          }
        }
        assert.deepEqual(count, {
          agenda: row.remaining,
          ice,
          operation: income,
        });
      }
      assert.equal(comparisons[0]!.beforePayment.cashControl, null);
      const full = comparisons[1]!.beforePayment.cashControl!;
      assert.equal(full.change, 0);
      assert.equal(full.withPayment.preference, "gain_credit");
      assert(full.withPayment.status === "known");
      assert(Math.abs(full.withPayment.margin + 6 - 18 / 43) < 1e-9);
      assert(
        !/"(beforePayment|cashControl)":/.test(
          JSON.stringify([...inputs.values()]),
        ),
      );
    },
  );
  await t.test(
    "the wider funding comparison can skip income, or use every click, without entering the chooser",
    () => {
      const first = comparisons[0]!.financing,
        late = comparisons[1]!.financing;
      assert(first.status === "known" && late.status === "known");
      assert.deepEqual([first.quoted, late.quoted], [46, 43]);
      assert.deepEqual(
        [first.preference, late.preference],
        ["direct", "direct"],
      );
      assert.deepEqual(
        [first.directGain, first.drawGain, first.change],
        [2, 0, -2],
      );
      assert.deepEqual(
        [late.directGain, late.drawGain, late.change],
        [0, 0, 0],
      );
      const leader = first.direct.leaders[0]!;
      assert.deepEqual(
        leader.steps?.map((s) => [s.kind, s.cashAfter, s.clicksLeft]),
        [["agenda", 8, 1]],
      );
      assert(leader.price.status === "known");
      assert(
        leader.protection?.status === "known" &&
          !leader.protection.funded &&
          leader.protection.access === 1,
      );
      const agenda = leader.steps?.[0];
      assert(agenda?.kind === "agenda");
      for (const index of [21, 50]) {
        const view = getPlayerView(frames.get(index)!.stateBefore, "corp");
        const copies: VisibleCard[] = view.own.gripOrHq.filter(
          (c) => c.definitionId === agenda.definitionId,
        );
        assert.equal(copies.length, 1);
        const install = view.legalActions.find(
          (a) =>
            a.type === "install_card" &&
            a.source === copies[0]!.instanceId &&
            a.payload?.serverId === "new_remote",
        );
        assert(install && blocked.get(index)?.includes(install.actionId));
      }
      assert.deepEqual(
        [leader.price.reserve, leader.price.attack.rez, leader.price.balance],
        [4, 4, 0],
      );
      const cash = first.direct.starts.find((s) => s.first.kind === "credit");
      assert(
        cash?.status === "known" &&
          cash.affordable &&
          !cash.protectedInTime &&
          cash.behind === 2,
      );
      assert.deepEqual(
        late.direct.leaders[0]!.steps?.map((s) => s.kind),
        ["credit", "credit", "credit"],
      );
      assert(
        late.direct.starts.every((s) => s.status === "known" && !s.affordable),
      );
      assert.equal(
        late.margin,
        comparisons[1]!.beforePayment.cashControl!.withPayment.margin,
      );
      const mixed = late.cases.find((c) => c.definitionId === 507)!;
      assert.equal(mixed.leaders[0]!.price.status, "expected");
      assert.equal(mixed.leaders[0]!.steps, null);
      assert(
        !/"(financing|directGain)":/.test(JSON.stringify([...inputs.values()])),
      );
      assert(!JSON.stringify([first, late]).includes("drawsample"));
    },
  );
  await t.test(
    "a single unknown legal continuation blocks the price even alongside a measured one",
    () => {
      const row = comparisons[0]!.linear;
      assert(row.status === "known");
      const [first, ...others] = row.cases;
      assert(first && first.choice.status === "known");
      const result = priceProtectionDraw(row.remaining, row.creditOptions, [
        {
          ...first,
          options: [
            ...first.options,
            { lane: "keep", price: { status: "open", reason: "defense" } },
          ],
        },
        ...others,
      ]);
      assert(result.status === "open");
      assert.equal(result.covered, row.remaining);
      assert.equal(result.quoted, row.remaining - first.copies);
      assert.equal(result.reason, "open_draw_path");
      assert.equal(result.preference, null);
      assert.equal(result.margin, null);
    },
  );
  await t.test(
    "the same reserve of four excludes a fifth credit of rez, then the whole immediate route",
    () => {
      const a = compareCorpFirstClick(early),
        b = compareCorpFirstClick(late);
      const first = a.protection?.[0],
        second = b.protection?.[0];
      assert(first?.status === "sampled" && second?.status === "sampled");
      assert.equal(first.installed, false);
      assert.equal(first.target, 4);
      assert.equal(first.exposure, 39);
      assert.equal(first.marginWithoutUse, 0);
      assert.deepEqual(first.counts, {
        met: 7,
        progress: 0,
        no_install: 0,
        short: 1,
        no_improvement: 10,
        open: 0,
      });
      assert.equal(first.otherCards, 28);
      assert.deepEqual(first.metShare, { lower: 7 / 46, upper: 7 / 46 });
      // 3 points x 13 per prevented access. Five copies consume the last
      // two free buffer credits, two others leave them intact.
      assert.equal(first.optionValue, (5 * (39 - 3 - 2) + 2 * (39 - 3)) / 46);
      assert.equal(first.window.no_click, 7);
      assert.equal(first.immediateValue, 0);
      assert.equal(a.abstain, "agenda_window");
      assert.equal(a.values, null);
      for (const row of [a, b])
        assert.deepEqual(
          row.rows.find((r) => r.command === "draw_card")!.quote?.protection
            ?.reserve,
          { central: 0, action: 0, advancement: 4, afterScore: 0 },
        );
      assert.equal(frames.get(21)!.legalAction.type, "draw_card");
      assert.equal(second.marginWithoutUse, -6);
      assert.equal(second.counts.short, 17);
      assert.equal(second.remaining, 43);
      assert.equal(second.counts.met, 0);
      assert.deepEqual(b.values, [6, 0]);
      assert.equal(frames.get(50)!.legalAction.type, "gain_credit");
      assert.deepEqual(
        compareCorpFirstClick({
          ...late,
          alternatives: [...late.alternatives].reverse(),
        }).values,
        [0, 6],
      );
      assert.equal(compareCorpFirstClick(inputs.get(22)!).abstain, "tie");
    },
  );
  await t.test(
    "the last click must defend the installed agenda and R&D with a single allocation",
    () => {
      const original = comparisons[0]!.financing.direct;
      const [virizz] = original.lastClick;
      assert(virizz && original.lastClick.length === 1);
      assert.equal(virizz.status, "unprotected");
      assert.deepEqual(virizz.protectedAfter, []);
      assert(
        virizz.followUps.some((i) => {
          const row = original.options[i]!;
          const card = row.steps?.at(-1);
          return (
            card?.kind === "ice" &&
            card.definitionId === 489 &&
            row.canHold === false &&
            row.protection?.status === "known" &&
            row.protection.shortBy === null
          );
        }),
      );

      // Counterfactual only. Exchange physical copies within the same deck,
      // then rebuild the side-safe input. Do not rank a draw on this sample.
      function withQuandary(credits: number) {
        const state = structuredClone(frames.get(21)!.stateBefore);
        const { hq, rd } = state.corp;
        const i = hq.findIndex(
          (id) => state.cardInstances[id]!.definitionId === 489,
        );
        const j = rd.findIndex(
          (id) => state.cardInstances[id]!.definitionId === 473,
        );
        assert(i >= 0 && j >= 0);
        const a = state.cardInstances[hq[i]!]!,
          b = state.cardInstances[rd[j]!]!;
        [a.zone, b.zone] = [b.zone, a.zone];
        [hq[i], rd[j]] = [rd[j]!, hq[i]!];
        state.corp.credits = credits;
        assert(validateGameState(state).ok);
        const input = buildAiDecisionInput(state, "corp", {
          ownDeckSnapshot: prepare(start.corp).snapshot,
          difficulty: "hard",
        });
        const agenda = input.playerView.own.gripOrHq.find(
          (c) => c.definitionId === 411,
        );
        assert(agenda);
        const { financing } = compareDrawWindows(
          {
            input,
            agenda: agenda.instanceId,
            target: "new_remote",
            maximum: { numerator: 0, denominator: 1 },
          },
          createCorpTurnForecast(state, true),
          [],
        );
        assert.equal(financing.preference, null);
        const { options, lastClick } = financing.direct;
        const [check] = lastClick;
        assert(check && lastClick.length === 1);
        assert.equal(check.status, "can_protect");
        assert(check.protectedAfter.length);
        return { options, ...check };
      }

      for (const credits of [8, 9]) {
        const split = withQuandary(credits);
        assert.deepEqual(split.withoutWinningAccess, []);
        assert.deepEqual(split.withoutExposedPoints, []);
        for (const i of split.protectedAfter) {
          const { price } = split.options[i]!;
          assert(
            price.status === "known" &&
              price.attack.terminal &&
              price.attack.rez === 2 &&
              price.targetAccess?.numerator === 0,
          );
        }
        // The local check succeeds even on the row that actually pays for R&D.
        assert(
          split.followUps.some((i) => {
            const { price, protection } = split.options[i]!;
            return (
              price.status === "known" &&
              price.attack.rez === 4 &&
              !price.attack.terminal &&
              price.targetAccess?.numerator === 1 &&
              protection?.status === "known" &&
              protection.funded &&
              !split.protectedAfter.includes(i)
            );
          }),
        );
      }
      const both = withQuandary(10);
      assert.deepEqual(both.withoutExposedPoints, both.protectedAfter);
      assert.deepEqual(both.withoutWinningAccess, both.protectedAfter);
      const { price } = both.options[both.protectedAfter[0]!]!;
      assert(price.status === "known");
      assert.deepEqual(
        [price.reserve, price.attack.rez, price.balance],
        [4, 6, 0],
      );
    },
  );
  await t.test(
    "one additional click reaches the same new fort and leaves the development budget intact",
    () => {
      // Controlled change to a synthetic position, not a played continuation.
      const state = structuredClone(frames.get(21)!.stateBefore);
      state.corp.clicks++;
      assert(validateGameState(state).ok);
      const input = buildAiDecisionInput(state, "corp", {
        ownDeckSnapshot: prepare(start.corp).snapshot,
        difficulty: "hard",
      });
      const agenda = input.playerView.own.gripOrHq.find(
        (c) => c.type === "agenda" && c.agendaPoints === 3,
      );
      const draw = input.legalActions.find((a) => a.type === "draw_card");
      const population = knownCorpRdDefinitionCounts(input);
      assert(agenda && draw && population);
      const samples = ordinaryDrawSamples(
        state,
        input,
        draw.actionId,
        population,
      );
      const funding = compareCorpFirstClick(early).rows.find(
        (r) => r.command === "draw_card",
      )!.quote?.protection?.funding;
      assert(funding?.status === "sampled");
      assert.equal(funding.cases.length, samples.length);
      const project = {
        input,
        agenda: agenda.instanceId,
        target: "new_remote" as const,
        maximum: { numerator: 0, denominator: 1 },
      };
      const comparison = compareDrawWindows(
        project,
        createCorpTurnForecast(state),
        samples,
      );
      assert(comparison.linear.status === "open");
      assert.equal(comparison.linear.reason, "incomplete_draw_population");
      assert.equal(comparison.linear.preference, null);
      const complete = (credits: number) => {
        const setup = structuredClone(state);
        setup.corp.credits = credits;
        assert(validateGameState(setup).ok);
        const first = buildAiDecisionInput(setup, "corp", {
          ownDeckSnapshot: prepare(start.corp).snapshot,
          difficulty: "hard",
        });
        const offer = first.legalActions.find((a) => a.type === "draw_card");
        const counts = knownCorpRdDefinitionCounts(first);
        assert(offer && counts);
        return compareDrawWindows(
          { ...project, input: first },
          createCorpTurnForecast(setup),
          ordinaryDrawSamples(setup, first, offer.actionId, counts, "all"),
        ).linear;
      };
      const countInstalls = (result: DrawComparison["linear"]) =>
        result.cases.reduce(
          (n, c) =>
            n +
            (c.choice.status === "known" &&
            c.choice.leaders.some((x) => x.lane === "install")
              ? c.copies
              : 0),
          0,
        );
      const regular = complete(8),
        enriched = complete(12);
      assert.equal(regular.quoted, 46);
      assert.equal(enriched.quoted, 46);
      assert.equal(countInstalls(regular), 0);
      assert.equal(countInstalls(enriched), 7);
      assert(
        regular.cases.some((c) =>
          c.options.some(
            (o) => o.price.status === "known" && "defense" in o.price,
          ),
        ),
      );
      for (const row of [regular, enriched]) {
        assert(row.status === "known");
        for (const { options } of row.cases)
          for (const { price } of options) {
            assert(price.status === "known");
            assert.equal(
              price.balance + price.reserve + price.attack.rez,
              row === regular ? 8 : 12,
            );
          }
      }
      const copyCount = (
        match: (row: (typeof comparison.cases)[number]) => boolean,
      ) => comparison.cases.filter(match).reduce((n, c) => n + c.copies, 0);
      assert.equal(
        copyCount((c) => c.vsKeep?.reservedAccessReduction === 1),
        7,
      );
      assert.equal(
        copyCount(
          (c) =>
            c.vsKeep?.accessReduction === 1 &&
            c.vsKeep.reservedAccessReduction === 0,
        ),
        1,
      );
      assert.equal(
        copyCount((c) => c.vsKeep?.accessReduction === 0),
        10,
      );
      assert.equal(
        copyCount((c) => c.vsCredit?.reservedAccessReduction === 1),
        7,
      );
      assert.equal(comparison.counts.improved, 8);
      assert.equal(comparison.reservedCounts.improved, 7);
      assert.equal(comparison.reservedCounts.unchanged, 11);
      const sample = samples[0]!;
      const branch = sample.branch!;
      assert.throws(
        () =>
          compareDrawWindows(project, createCorpTurnForecast(state), [
            {
              ...sample,
              branch: {
                ...branch,
                forecast: {
                  ...branch.forecast,
                  version: branch.forecast.version + 1,
                },
              },
            },
          ]),
        /sample_binding/,
      );
      const unknown = compareDrawWindows(
        project,
        createCorpTurnForecast(state),
        samples.map((s) => ({ ...s, branch: null })),
      );
      assert.equal(unknown.counts.open, 18);
      assert(
        unknown.cases.every((c) => c.vsKeep === null && c.vsCredit === null),
      );
      assert.equal(comparison.counts.unchanged, 10);
      assert.throws(
        () =>
          compareDrawWindows(
            { ...project, agenda: "wrong_copy" },
            createCorpTurnForecast(state),
            samples,
          ),
        /comparison_binding/,
      );
      let funded = 0;
      for (const [i, { branch, id, copies }] of samples.entries()) {
        const before: (typeof funding.cases)[number] = funding.cases[i]!;
        if (!before.use) continue;
        assert.equal(copies, before.copies);
        assert.equal(before.use.agendaWindow, "no_click");
        assert(branch);
        const install = branch.input.legalActions.find(
          (a) =>
            a.type === "install_card" &&
            a.source === id &&
            a.payload?.serverId === "new_remote",
        );
        assert(install);
        const ice = branch.forecast.start(install.actionId);
        assert(ice.known);
        const { fort, move } = agendaOfferBehindIce(
          branch.input,
          install,
          ice.view,
          ice.continuations,
          agenda.instanceId,
        );
        assert(move);
        const placed = move.project();
        assert(placed.known && placed.runnerWindow.complete);
        assert.equal(placed.view.own.clicks, 0);
        const view = placed.runnerWindow.projectedView;
        const card: VisibleCard | undefined = view.servers
          .find((s) => s.id === fort)
          ?.root.find((c) => c.instanceId === agenda.instanceId);
        assert(
          card &&
            card.advancementRequirement === 4 &&
            !card.advancementCounters,
        );
        const projected = {
          ...branch.input,
          playerView: { ...view, legalActions: [], publicEvents: [] },
          legalActions: [],
        };
        assert.equal(
          corpFundedCentralProtectionReserve(
            projected,
            undefined,
            card.agendaPoints,
          ),
          0,
        );
        assert.equal(
          corpConditionalScoreCreditReserve(projected, card, false),
          0,
        );
        const protection = assessCorpAgendaProtectionWindow(
          branch.input,
          view,
          fort,
          {
            hardClickReserve: 0,
            creditBreakdown: [
              {
                reserveId: "remaining_advancement:" + agenda.instanceId,
                credits: 4,
              },
            ],
          },
          { numerator: 0, denominator: 1 },
          placed.view.own.clicks,
        );
        assert(protection.knowledge === "known" && protection.fundedProtection);
        assert.equal(protection.totalSelectedRezCost, before.rez);
        assert.equal(protection.creditsAfterDefense, before.use.afterCash);
        funded += copies;
      }
      assert.equal(funded, 7);
    },
  );
  await t.test(
    "identical samples after reversing hidden order, no source mutation or instance leakage",
    () => {
      const frame = frames.get(21)!;
      const state = frame.stateBefore;
      const initial = hashState(state);
      const input = frame.input;
      const population = knownCorpRdDefinitionCounts(input);
      assert(population);
      const reversed = structuredClone(state);
      reversed.corp.rd.reverse();
      assert.notEqual(state.corp.rd[0], reversed.corp.rd[0]);
      assert.deepEqual(
        getPlayerView(state, "corp"),
        getPlayerView(reversed, "corp"),
      );
      const action = frame.legalAction.actionId;
      const samples = ordinaryDrawSamples(state, input, action, population);
      assert.equal(samples.length, 9);
      const evidence = ({ id, copies, branch }: (typeof samples)[number]) => ({
        id,
        copies,
        input: branch?.input,
      });
      assert.deepEqual(
        samples.map(evidence),
        ordinaryDrawSamples(reversed, input, action, population).map(evidence),
      );
      const agenda = input.playerView.own.gripOrHq.find(
        (c) => c.type === "agenda" && c.agendaPoints === 3,
      )!;
      const from = (s: typeof state) =>
        compareDrawWindows(
          {
            input,
            agenda: agenda.instanceId,
            target: "new_remote",
            maximum: { numerator: 0, denominator: 1 },
          },
          createCorpTurnForecast(s),
          ordinaryDrawSamples(s, input, action, population, "all"),
        );
      assert.deepEqual(from(state), from(reversed));
      assert.equal(hashState(state), initial);
      assert(!JSON.stringify(early).includes("drawsample"));
      assert.throws(
        () => ordinaryDrawSamples(state, input, action, new Map()),
        /population/,
      );
      const invalid = new Map(population);
      invalid.set(-1, NaN);
      assert.throws(
        () => ordinaryDrawSamples(state, input, action, invalid),
        /population/,
      );
      assert.throws(
        () => ordinaryDrawSamples(reversed, input, "other", population),
        /binding/,
      );
    },
  );
  await t.test(
    "no inferred price for a missing payment or an open defense case",
    () => {
      const idx = early.alternatives.findIndex(
        (o) =>
          o.firstClick?.kind === "resource" &&
          o.firstClick.type === "draw_card",
      );
      const offer = early.alternatives[idx]!,
        q = offer.firstClick;
      assert(
        q?.kind === "resource" && q.protection?.funding?.status === "sampled",
      );
      const p = q.protection;
      const originalInstalled = p.installed;
      assert(typeof originalInstalled === "boolean");
      const change = (
        funding: NonNullable<typeof p.funding>,
        installed = originalInstalled,
      ) =>
        compareCorpFirstClick({
          ...early,
          alternatives: early.alternatives.map((o, i) =>
            i !== idx
              ? o
              : {
                  ...offer,
                  firstClick: {
                    ...q,
                    protection: { ...p, funding, installed },
                  },
                },
          ),
        });
      for (const status of [
        "no_time",
        "payment_source",
        "unknown_inventory",
      ] as const) {
        const c = change({ status });
        assert.equal(c.values, null);
        assert.equal(
          c.protection?.[0]?.optionValue,
          status === "no_time" ? 0 : null,
        );
      }
      const cases = q.protection.funding.cases;
      // Sensitivity of the price only. The native two-ICE test checks an
      // actually installed target and real payments independently.
      const window = (agendaWindow: "installed" | "projected" | "open") =>
        change(
          {
            status: "sampled",
            cases: cases.map((row) =>
              row.use ? { ...row, use: { ...row.use, agendaWindow } } : row,
            ),
          },
          agendaWindow === "installed",
        );
      assert.deepEqual(window("installed").values, [0, 242 / 46]);
      for (const state of ["projected", "open"] as const) {
        const result = window(state);
        assert.equal(result.values, null);
        const estimate = result.protection?.[0];
        assert(estimate?.status === "sampled");
        assert.equal(estimate.immediateValue, null);
      }
      const noHelp = change({
        status: "sampled",
        cases: cases.map((row) => ({
          copies: row.copies,
          status: "no_improvement",
        })),
      });
      assert.equal(noHelp.abstain, "tie");
      assert.equal(noHelp.values, null);
      const c = change({
        status: "sampled",
        cases: cases.map((row, i) =>
          i === 0 ? { copies: row.copies, status: "open" } : row,
        ),
      });
      const result = c.protection?.[0];
      assert(result?.status === "sampled");
      assert.equal(result.optionValue, null);
      assert.equal(c.values, null);
      assert.deepEqual(result.metShare, { lower: 7 / 46, upper: 9 / 46 });
      assert.throws(
        () =>
          change({
            status: "sampled",
            cases: [...cases, { status: "open", copies: 46 }],
          }),
        /copy_binding/,
      );
    },
  );
});
