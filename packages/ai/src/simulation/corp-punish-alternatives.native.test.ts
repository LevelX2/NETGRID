import { afterEach, describe, expect, it } from "vitest";
import {
  buildEngineDeck,
  classicFormatProfile,
  createDeckSnapshot,
} from "@netgrid/decks";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  quoteCorpActionRisk,
  quoteCorpPunishRoute,
  validateGameState,
} from "@netgrid/engine";
import type { GameState, LegalAction } from "@netgrid/shared";
import { RUNTIME_CARDS } from "../ai-hints";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { sanitizeCorpPunishRouteQuoteSet } from "../input-dto";
import {
  withDecisionLocalCorpPunishRouteQuotes,
  buildBoundedCorpPunishRouteRequests,
} from "../corp/punish/punish-route-quote-input";
import type { PunishState } from "../corp/punish/punish-types";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import type { ObservedCorpProbe } from "../plans/corp-decision-observation";
import { residentPlanPortfolioSnapshot } from "../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { maestroDecisionOptions } from "../runtime/maestro";
import { createMaestroQuote } from "../runtime/maestro-forecast";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { decideCorp } from "./corp-bot-decision.test-support";
import { play, read, verifyReplay } from "./corp-fort.test-support";
import { simulationEngineRuntimeOptions } from "./engine-selection";
import { standardSnapshot } from "./rd-express.test-support";

const matchId = "punish-live-offers";
const execute = "corp.execute_punish_sequence";
const grid = 511,
  accounts = 497,
  receivable = 493,
  budget = 727;
const expensive = 351,
  cheap = 602,
  cybernetics = 339;
afterEach(() => releaseAiMatchRuntime(matchId));

function scene(
  hand: number[],
  cash: number,
  clicks: number,
  {
    runner = 5,
    hardware = [] as number[],
    resources = [] as number[],
    extras = [] as number[],
    score = false,
    tags = 1,
  } = {},
) {
  const profile = classicFormatProfile("unlimited");
  const counts = new Map<number, number>();
  const ids = [...hand, ...extras, 491, 461, ...Array<number>(6).fill(402)];
  for (const id of ids) counts.set(id, (counts.get(id) ?? 0) + 1);
  counts.set(404, 45 - ids.length);
  const deck = createDeckSnapshot(
    {
      ...standardSnapshot("standard_corp_original_speed_v10"),
      deckId: matchId,
      createdAt: "2026-12-27",
      updatedAt: "2026-12-27",
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
    { profile, cardsById: RUNTIME_CARDS, requireAiSupported: true },
    { rulesBaselineId: profile.rulesBaselineIds[0]! },
  );
  const start = createGameAfterSetup({
    matchId,
    seed: "public-punish-offers",
    rulesFormatId: "unlimited",
    corpDeck: buildEngineDeck(deck),
    runnerDeck: {
      ...buildEngineDeck(standardSnapshot("standard_runner_rd_express")),
      cards: [
        ...[expensive, cheap, cybernetics, 170, ...resources].map((id) => ({
          id,
          quantity: 1,
        })),
        { id: 251, quantity: 41 - resources.length },
      ],
    },
  });
  const state = play(start, read(start, "corp", "mandatory_draw"));
  const board = RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withRunnerGripSize(0)
    .withCorpCredits(cash)
    .withRunnerCredits(runner)
    .withRunnerTags(tags)
    .withRezzedCorpIceOnServer("rd", 461);
  function take(from: string[], definition: number) {
    const index = from.findIndex(
      (k) => state.cardInstances[k]!.definitionId === definition,
    );
    expect(index).toBeGreaterThanOrEqual(0);
    return from.splice(index, 1)[0]!;
  }
  for (const id of hand) {
    const card = take(state.corp.rd, id);
    state.corp.hq.push(card);
    state.cardInstances[card]!.zone = { side: "corp", zone: "hq" };
  }
  for (const id of hardware) {
    const card = take(state.runner.stack, id);
    state.runner.rig.hardware.push(card);
    Object.assign(state.cardInstances[card]!, {
      zone: { side: "runner", zone: "rig" },
      faceup: true,
      rezzed: true,
    });
  }
  for (let i = 0; i < 5; i++) {
    const card = take(state.runner.stack, 251);
    state.runner.grip.push(card);
    state.cardInstances[card]!.zone = { side: "runner", zone: "grip" };
  }
  for (const id of resources) board.withRunnerResourceInstalled(id);
  if (score)
    board.withCorpRemoteRoot("r1", 402, 3).withRezzedCorpIceOnServer("r1", 491);
  state.corp.clicks = clicks;
  expect(validateGameState(state).ok).toBe(true);
  return { game: { state }, deck };
}

function playChoice(
  state: GameState,
  action: LegalAction,
  selectedChoices: NonNullable<ReturnType<typeof decideCorp>["choices"]>,
) {
  expect(action.type).toBe("resolve_choice");
  expect(action.expiresAtStateVersion).toBe(state.stateVersion);
  expect(selectedChoices.choiceId).toBe(state.pendingChoice!.choiceId);
  const r = applyAction(state, {
    matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    selectedChoices,
  });
  if (!r.ok) throw Error(r.error.code);
  expect(validateGameState(r.state).ok).toBe(true);
  return r.state;
}

function giveDonor(state: GameState) {
  const { grip, stack } = state.runner;
  const index = stack.findIndex(
    (k) => state.cardInstances[k]!.definitionId === 170,
  );
  const donor = stack[index]!,
    other = grip[0]!;
  stack[index] = other;
  grip[0] = donor;
  state.cardInstances[other]!.zone = { side: "runner", zone: "stack" };
  state.cardInstances[donor]!.zone = { side: "runner", zone: "grip" };
  expect(validateGameState(state).ok).toBe(true);
}

function answerDamage(state: GameState, replace: boolean) {
  const reply = read(state, "runner", "resolve_choice");
  const choice = state.pendingChoice!;
  expect(choice.source).toBe("v121.replacement.damage");
  const options = choice.options.filter((o) =>
    replace
      ? o.metadata?.optionKind === "play_identity_donor"
      : o.id === "pass",
  );
  expect(options).toHaveLength(1);
  return playChoice(state, reply, {
    choiceId: choice.choiceId,
    selectedOptionIds: [options[0]!.id],
  });
}

function binding(
  input: ReturnType<typeof buildAiDecisionInput>,
  action: string,
) {
  const port = residentPlanPortfolioSnapshot(input)!;
  const leaf = port.instances.find(
    (p) => p.instanceId === port.executorInstanceId,
  )!;
  const root = port.instances.find(
    (p) => p.instanceId === leaf.parentInstanceId,
  )!;
  expect(leaf.moduleId).toBe(execute);
  expect(root.moduleId).toBe("corp.punish_campaign");
  expect(root.openNeedIds).toContain(leaf.parentNeedId);
  for (const plan of [leaf, root]) {
    const { signal } = plan.moduleState as PunishState;
    expect(signal.executionAlternatives).toBeUndefined();
    expect(signal.displacedActionIds).toBeUndefined();
    expect(signal.actionIds).toEqual([action]);
    expect(signal.routeContract).toMatchObject({
      currentHeadActionId: action,
      quoteStateVersion: input.playerView.stateVersion,
      executionNeedId: leaf.parentNeedId,
    });
  }
  return (leaf.moduleState as PunishState).signal.routeContract!;
}

function payGrant(s: ReturnType<typeof scene>) {
  const state = s.game.state;
  RealEngineFixtureBuilder.forState(state).withCorpRemoteRoot("r2", 117, 1, {
    rezzed: true,
    faceup: true,
  });
  const id = state.corp.servers.find((x) => x.id === "r2")!.root[0]!;
  s.game.state = play(
    state,
    getLegalActions(state, "corp").find(
      (a) => a.source === id && a.type === "activated_card_ability",
    )!,
  );
  expect(s.game.state.corpTemporaryInstallRezCredits?.remaining).toBe(3);
}

function activeTrace(s: ReturnType<typeof scene>) {
  RealEngineFixtureBuilder.forState(s.game.state).withCorpRemoteRoot(
    "r2",
    522,
    0,
    { rezzed: true, faceup: true },
  );
  expect(validateGameState(s.game.state).ok).toBe(true);
  return s.game.state.corp.servers.find((x) => x.id === "r2")!.root[0]!;
}

function campaign(d: ReturnType<typeof decideCorp>) {
  const root = residentPlanPortfolioSnapshot(d.input)!.instances.find(
    (p) => p.instanceId === d.plan.rootPlanInstanceId,
  )!;
  expect(root.moduleId).toBe("corp.punish_campaign");
  return (root.moduleState as PunishState).signal;
}

describe.each(["Oldboy", "H"] as const)(
  "%s – executable punish orders",
  (player) => {
    it.each([
      { copies: 2, cash: 3, clicks: 3, money: 1 },
      { copies: 2, cash: 2, clicks: 4, money: 2 },
      { copies: 3, cash: 2, clicks: 3, money: 1 },
    ])(
      "preserves both hits with $copies copies and $cash credits",
      ({ copies, cash, clicks, money }) => {
        const s = scene(Array<number>(copies).fill(budget), cash, clicks);
        const before = s.game.state;
        const spent = new Set<string>();
        for (let i = 0; i < money + 2; i++) {
          const { action, plan, input } = decideCorp(s, player);
          expect(plan.priority?.effectiveClass).toBe("P1");
          if (i < money && copies === 2) {
            expect(action.type).toBe("gain_credit");
          } else {
            expect(action.payload?.cardImplementationEffectKind).toBe(
              i < money ? "gain_credits" : "damage",
            );
            expect(spent.has(action.source)).toBe(false);
            spent.add(action.source);
            if (i >= money) binding(input, action.actionId);
          }
          s.game.state = play(s.game.state, action);
        }
        expect(s.game.state.winner).toBe("corp");
        verifyReplay(before, s.game.state);
      },
    );

    it("does not claim a forced win by paying with the second hit", () => {
      const s = scene([budget, budget], 2, 3);
      const d = decideCorp(s, player);
      expect(d.plan.priority?.effectiveClass).not.toBe("P1");
      expect(play(s.game.state, d.action).winner).toBeNull();
    });

    it.each([5, 15])(
      "compares income, credit denial and both useful X values with %i opposing credits",
      (runner) => {
        const s = scene([grid, accounts, receivable], 5, 1, {
          runner,
          hardware: [expensive, cheap, cybernetics],
        });
        const probe: ObservedCorpProbe = { ownerDecisions: [] };
        const d = decideCorp(s, player, probe);
        const { heads, strategicChoice: choice } = probe.search!;
        const useful = d.input.legalActions.filter(
          (a) =>
            a.type === "play_operation" &&
            a.payload?.hardwareTrashByCounterTrashCount !== 0,
        );
        expect(useful).toHaveLength(4);
        const punish = heads.filter((h) => h.module === execute);
        expect(punish).toHaveLength(3);
        expect(d.plan.dispositions).toContainEqual(
          expect.objectContaining({
            evidenceCode: "corp_punish_hardware_no_target_selected",
          }),
        );
        expect(new Set(punish.map((h) => h.need)).size).toBe(1);
        expect(new Set(punish.map((h) => h.plan)).size).toBe(1);
        for (const a of useful) {
          expect(heads).toContainEqual(
            expect.objectContaining({
              actionId: a.actionId,
              priority: "P4",
              searched: true,
            }),
          );
          if (player === "H") {
            const slot = choice!.bindings.findIndex(
              (b) => b.action === a.actionId,
            );
            expect(slot).toBeGreaterThanOrEqual(0);
            const option = choice!.options[slot]!;
            expect(option.outlook).toBeDefined();
            const x = a.payload?.hardwareTrashByCounterTrashCount;
            if (x)
              expect(option.punish?.route?.outcome).toMatchObject({
                hardwareLost: x,
                hardwareInstallCost: x === 1 ? 4 : 6,
              });
            if (s.game.state.cardInstances[a.source]!.definitionId === accounts)
              expect(option.punish?.route?.outcome?.creditsLost).toBe(runner);
          }
        }
        if (player === "H") {
          expect(choice!.block).toBeNull();
          const compared = choice!.competition!.rows!.map(
            (row) => choice!.bindings[row.index]!.action,
          );
          // Extra comparisons such as a residual credit must not replace a
          // priced operation. Bind both original offers independently of order.
          const income = useful.find(
            (a) =>
              s.game.state.cardInstances[a.source]!.definitionId === receivable,
          )!;
          const zero = d.input.legalActions.find(
            (a) =>
              a.type === "play_operation" &&
              s.game.state.cardInstances[a.source]!.definitionId === grid &&
              a.payload?.hardwareTrashByCounterTrashCount === 0,
          )!;
          const operationIds = d.input.legalActions
            .filter((a) => a.type === "play_operation")
            .map((a) => a.actionId);
          expect(
            compared.filter((id) => operationIds.includes(id)).sort(),
          ).toEqual([income.actionId, zero.actionId].sort());
          expect(choice!.bindings[choice!.selected]!.action).toBe(
            d.action.actionId,
          );
        }
        if (d.plan.selectedPlan?.moduleId === execute)
          binding(d.input, d.action.actionId);
        const after = play(s.game.state, d.action);
        expect(after.runner.credits).toBe(runner === 15 ? 0 : runner);
        expect(after.corp.credits).toBe(runner === 15 ? 4 : 9);
        verifyReplay(s.game.state, after);
      },
    );

    it.each([true, false])(
      "targets the greater visible loss even with reversed installation order = %s",
      (reverse) => {
        const hardware = reverse
          ? [cheap, expensive, cybernetics]
          : [expensive, cheap, cybernetics];
        const s = scene([grid], 1, 1, { hardware });
        const before = s.game.state;
        const d = decideCorp(s, player);
        expect(d.action.payload?.hardwareTrashByCounterTrashCount).toBe(1);
        const order = binding(d.input, d.action.actionId);
        const target = d.input.playerView.opponent.rig!.find(
          (card) => card.definitionId === expensive,
        )!.instanceId;
        expect(order.order![0]!.hardware?.selected).toEqual([target]);
        s.game.state = play(before, d.action);
        const { action, choices, input, plan } = decideCorp(s, player);
        expect(plan.executionOrigin).toMatchObject({
          rootPlanInstanceId: d.plan.rootPlanInstanceId,
          leafPlanInstanceId: d.plan.leafExecutorInstanceId,
          windowKind: "mandatory_choice",
          windowId: input.playerView.pendingChoice!.choiceId,
        });
        expect(choices?.selectedOptionIds).toEqual([`target_${target}`]);
        expect(buildBoundedCorpPunishRouteRequests(input)).toEqual([]);
        const after = playChoice(s.game.state, action, choices!);
        expect(
          after.runner.rig.hardware.map(
            (id) => after.cardInstances[id]!.definitionId,
          ),
        ).toEqual([cheap, cybernetics]);
        verifyReplay(before, after);
      },
    );

    it.each([
      { cash: 4, surcharge: 0, money: 1 },
      { cash: 5, surcharge: 0, money: 0 },
      { cash: 8, surcharge: 2, money: 1 },
    ])(
      "pays both operations with general credits ($cash available, surcharge $surcharge)",
      ({ cash, surcharge, money }) => {
        const s = scene(
          surcharge ? [514, budget] : [514, budget, 117],
          cash,
          3,
          { runner: 1, resources: surcharge ? [1264] : [] },
        );
        if (!surcharge) payGrant(s);
        const before = s.game.state;
        const [first, second] = before.corp.hq;
        const prices = [3 + surcharge, 2 + surcharge];
        if (money) {
          const d = decideCorp(s, player);
          expect(d.plan.priority?.effectiveClass).toBe("P1");
          expect(d.action.type).toBe("gain_credit");
          const signal = campaign(d);
          expect(signal).toMatchObject({
            feasible: true,
            phase: "fund",
            routeContract: {
              horizon: "fund",
              fundingGap: 1,
              fundingActionIds: expect.arrayContaining([d.action.actionId]),
              totalCorpCredits: 5 + 2 * surcharge,
            },
          });
          expect(signal.routeContract?.currentHeadActionId).toBeUndefined();
          expect(signal.actionIds).toBeUndefined();
          s.game.state = play(before, d.action);
        }
        for (const [i, id] of [first, second].entries()) {
          const d = decideCorp(s, player);
          expect(d.plan.priority?.effectiveClass).toBe("P1");
          expect(d.action.source).toBe(id);
          const route = binding(d.input, d.action.actionId);
          expect(
            route.order?.map((x) => [
              x.sourceCardInstanceId,
              x.credits,
              x.operationSurcharge,
            ]),
          ).toEqual(
            [
              [first, prices[0], surcharge || undefined],
              [second, prices[1], surcharge || undefined],
            ].slice(i),
          );
          expect(route.order?.some((x) => "currentLegalAction" in x)).toBe(
            false,
          );
          s.game.state = play(s.game.state, d.action);
        }
        expect(s.game.state.corp.credits).toBe(surcharge ? 0 : 3);
        expect(s.game.state.winner).toBe("corp");
        verifyReplay(before, s.game.state);
      },
    );

    it("does not rank the income mode as an available hit before the tag and binds each real command after the bid", () => {
      const s = scene([514, budget, 522], 6, 3, { runner: 0, tags: 0 });
      const source = activeTrace(s);
      const before = s.game.state;
      const trace = decideCorp(s, player);
      const [burn, last] = before.corp.hq;
      const initial = binding(trace.input, trace.action.actionId);
      expect(trace.action.source).toBe(source);
      const offers = trace.input.legalActions.filter(
        (a) => a.type === "play_operation",
      );
      expect(
        offers.map((a) => [a.source, a.payload?.cardImplementationEffectKind]),
      ).toEqual([[last, "gain_credits"]]);
      expect(initial.order?.map((x) => x.sourceCardInstanceId)).toEqual([
        source,
        burn,
        last,
      ]);
      expect(initial.order![2]!.sourceCapabilityId).not.toBe(
        offers[0]!.abilityRef!.sourceAbilityId,
      );
      expect(initial.outcome).toMatchObject({ damage: 7, tags: 1 });
      expect(initial.totalCorpCredits).toBe(5);
      const pending = play(before, trace.action);
      s.game.state = pending;
      const bid = decideCorp(s, player);
      expect(bid.plan.engineWindowAction?.reasonCode).toBe(
        "corp_punish_priced_trace_continuation",
      );
      expect(bid.plan.rootPlanInstanceId).toBe(trace.plan.rootPlanInstanceId);
      expect(bid.plan.leafExecutorInstanceId).toBe(
        trace.plan.leafExecutorInstanceId,
      );
      expect(bid.choices?.selectedOptionIds).toEqual([
        `bid_${initial.traceBidBinding!.amount}`,
      ]);
      const paid = playChoice(pending, bid.action, bid.choices!);
      const reply = read(paid, "runner", "resolve_choice");
      const choice = paid.pendingChoice!;
      expect(choice.options.map((o) => o.id)).toEqual(["bid_0"]);
      s.game.state = playChoice(paid, reply, {
        choiceId: choice.choiceId,
        selectedOptionIds: ["bid_0"],
      });
      expect(s.game.state.runner.tags).toBe(1);
      for (const [index, step] of initial.order!.slice(1).entries()) {
        const next = decideCorp(s, player);
        expect(next.plan.rootPlanInstanceId).toBe(
          trace.plan.rootPlanInstanceId,
        );
        expect(next.plan.leafExecutorInstanceId).not.toBe(
          trace.plan.leafExecutorInstanceId,
        );
        const actual = binding(next.input, next.action.actionId);
        expect(actual.traceBidBinding).toBeUndefined();
        expect(actual.order?.map((x) => x.sourceCardInstanceId)).toEqual(
          initial.order!.slice(index + 1).map((x) => x.sourceCardInstanceId),
        );
        expect(next.action.source).toBe(step.sourceCardInstanceId);
        expect(next.action.abilityRef?.sourceAbilityId).toBe(
          step.sourceCapabilityId,
        );
        const balance = s.game.state.corp.credits;
        s.game.state = play(s.game.state, next.action);
        expect(s.game.state.corp.credits).toBe(balance - step.credits);
      }
      expect(s.game.state.winner).toBe("corp");
      expect(s.game.state.corp.credits).toBe(
        before.corp.credits - initial.totalCorpCredits,
      );
      verifyReplay(before, s.game.state);
    });

    it("does not pledge installation credits for a second hit", () => {
      const s = scene([514, budget, 117], 3, 3, { runner: 1 });
      payGrant(s);
      const d = decideCorp(s, player);
      expect(d.plan.priority?.effectiveClass).toBe("P3");
      expect(binding(d.input, d.action.actionId).order).toHaveLength(1);
      const after = play(s.game.state, d.action);
      expect(after.winner).toBeNull();
      expect(after.corp.credits).toBe(3);
      verifyReplay(s.game.state, after);
    });

    it("funds one damage order and rechecks the free balance after the click", () => {
      const s = scene([514, 117], 2, 2, { runner: 1 });
      payGrant(s);
      const before = s.game.state;
      const probe: ObservedCorpProbe = { ownerDecisions: [] };
      const d = decideCorp(s, player, probe);
      expect(d.action.type).toBe("gain_credit");
      expect(campaign(d).routeContract).toMatchObject({
        horizon: "fund",
        fundingGap: 1,
        totalCorpCredits: 3,
      });
      if (player === "H") {
        const ch = probe.search!.strategicChoice!;
        const selected = ch.options[ch.selected]!;
        expect(selected.punishment?.orders).toMatchObject([
          { use: "funding", general: 2, shortfall: 1, status: "short" },
        ]);
        expect(selected.outlook?.steps[0]?.punishment).toMatchObject({
          status: "reviewed",
          window: {
            general: 3,
            routes: [{ status: "present", shortfall: 0, required: 3 }],
          },
        });
      }
      s.game.state = play(before, d.action);
      const next = decideCorp(s, player);
      expect(binding(next.input, next.action.actionId).fundingGap).toBe(0);
      const after = play(s.game.state, next.action);
      expect(after.corp.credits).toBe(3);
      expect(after.runner.grip).toHaveLength(1);
      verifyReplay(before, after);
    });

    it("cannot use a grant to raise X above one", () => {
      const s = scene([grid, 117], 1, 1, {
        runner: 1,
        hardware: [cheap, expensive],
      });
      payGrant(s);
      const before = s.game.state;
      const d = decideCorp(s, player);
      expect(
        d.input.legalActions
          .filter((a) => a.type === "play_operation")
          .map((a) => a.payload?.xValue)
          .sort(),
      ).toEqual([0, 1]);
      expect(d.action.payload?.xValue).toBe(1);
      const visible = d.input.playerView.opponent
        .rig!.filter((c) => c.type === "hardware")
        .map((c) => c.instanceId);
      expect(visible).toHaveLength(2);
      const hardware = binding(d.input, d.action.actionId).order![0]!.hardware!;
      expect(hardware.count).toBe(1);
      expect(hardware.eligible.slice().sort()).toEqual(visible.sort());
      s.game.state = play(before, d.action);
      expect(s.game.state.corp.credits).toBe(3);
      expect(s.game.state.pendingChoice?.minSelections).toBe(1);
      const target = decideCorp(s, player);
      const after = playChoice(s.game.state, target.action, target.choices!);
      expect(after.runner.rig.hardware).toEqual([
        before.runner.rig.hardware[0],
      ]);
      verifyReplay(before, after);
    });

    it.each([0, 1])(
      "rejects removing a score lock only for an immediate Runner win, gap %i",
      (gap) => {
        const s = scene([514], 4, 1, { resources: [1292] });
        const st = s.game.state;
        st.runnerBonusAgendaPoints = st.agendaPointsToWin - gap;
        expect(validateGameState(st).ok).toBe(true);
        const probe: ObservedCorpProbe = { ownerDecisions: [] };
        const d = decideCorp(s, player, probe);
        const trash = getLegalActions(st, "corp").find(
          (a) => a.type === "trash_resource",
        )!;
        const after = play(st, trash);
        expect(after.winner).toBe(gap ? null : "runner");
        expect(
          d.plan.dispositions.some(
            (x) =>
              x.actionId === trash.actionId &&
              x.evidenceCode ===
                "removing_runner_agenda_lock_would_immediately_lose",
          ),
        ).toBe(!gap);
        if (!gap) expect(d.action.actionId).not.toBe(trash.actionId);
        if (player === "H")
          expect(
            probe.search!.strategicChoice!.bindings.some(
              (b) => b.action === trash.actionId,
            ),
          ).toBe(!!gap);
        verifyReplay(st, after);
      },
    );

    it.each([false, true])(
      "re-quotes the remaining physical hit after a private damage decision, replace = %s",
      (replace) => {
        const s = scene([budget, budget], 4, 2, { score: true });
        const before = s.game.state;
        giveDonor(before);
        const first = decideCorp(s, player);
        const promised = binding(first.input, first.action.actionId);
        expect(first.plan.priority?.effectiveClass).toBe("P1");
        expect(promised).toMatchObject({
          totalCorpCredits: 4,
          totalClicks: 2,
          outcome: { damage: 6 },
          order: [
            {
              sourceCardInstanceId: first.action.source,
              credits: 2,
              clicks: 1,
            },
            { sourceCardDefinitionId: budget, credits: 2, clicks: 1 },
          ],
        });
        const remaining = promised.order![1]!.sourceCardInstanceId;
        expect(remaining).not.toBe(first.action.source);
        const response = play(before, first.action);
        const observed = answerDamage(response, replace);
        s.game.state = observed;
        expect(observed.corp.credits).toBe(2);
        expect(observed.corp.clicks).toBe(1);
        expect(observed.runner.grip).toHaveLength(replace ? 4 : 2);
        const next = decideCorp(s, player);
        const port = residentPlanPortfolioSnapshot(next.input)!;
        const parent = port.instances.find(
          (p) => p.instanceId === first.plan.rootPlanInstanceId,
        )!;
        const reassessed = (parent.moduleState as PunishState).signal;
        const fresh = reassessed.routeContract!;
        expect(port.transitions).toContainEqual(
          expect.objectContaining({
            instanceId: first.plan.leafExecutorInstanceId,
            reason: "invalidated",
            detailCode: "proposal_not_renewed",
          }),
        );
        expect(parent.openNeedIds).not.toContain(promised.executionNeedId);
        expect(parent.openNeedIds).toContain(fresh.executionNeedId);
        expect(fresh).toMatchObject({
          quoteStateVersion: observed.stateVersion,
          totalCorpCredits: 2,
          totalClicks: 1,
          currentSourceInstanceId: remaining,
          outcome: { damage: 3 },
        });
        expect(fresh.currentHeadActionId).not.toBe(first.action.actionId);
        expect(next.input.legalActions).toContainEqual(
          expect.objectContaining({
            actionId: fresh.currentHeadActionId,
            source: remaining,
            expiresAtStateVersion: observed.stateVersion,
          }),
        );
        expect(reassessed.visibleTerminalProjection).toBe(!replace);
        if (replace) {
          expect(reassessed.terminalCondition).toBeUndefined();
          expect(next.plan.selectedPlan?.moduleId).toBe("corp.score_agenda");
          expect(next.action.type).toBe("advance_card");
          expect(next.action.actionId).not.toBe(fresh.currentHeadActionId);
          const after = play(observed, next.action);
          expect(after.winner).toBeNull();
          expect(after.corp.hq).toContain(remaining);
          expect(after.runner.grip).toHaveLength(4);
          verifyReplay(before, after);
        } else {
          expect(next.plan.priority?.effectiveClass).toBe("P1");
          expect(next.plan.rootPlanInstanceId).toBe(
            first.plan.rootPlanInstanceId,
          );
          expect(next.action.actionId).toBe(fresh.currentHeadActionId);
          expect(binding(next.input, next.action.actionId)).toEqual(fresh);
          const hit = play(observed, next.action);
          const after = hit.pendingChoice ? answerDamage(hit, false) : hit;
          expect(after.corp.credits).toBe(0);
          expect(after.winner).toBe("corp");
          expect(after.eventLog.at(-1)?.publicPayload.gameEndReason).toBe(
            "flatline",
          );
          verifyReplay(before, after);
        }
      },
    );

    it.each([514, budget])(
      "keeps a private grip response invisible for %i until the damage action",
      (id) => {
        const a = scene([id, id], id === budget ? 4 : 6, 2, { score: true });
        const b = structuredClone(a);
        const state = b.game.state;
        giveDonor(state);
        expect(getPlayerView(state, "corp")).toEqual(
          getPlayerView(a.game.state, "corp"),
        );
        const leftProbe: ObservedCorpProbe = { ownerDecisions: [] };
        const rightProbe: ObservedCorpProbe = { ownerDecisions: [] };
        const left = decideCorp(a, player, leftProbe);
        releaseAiMatchRuntime(matchId);
        const right = decideCorp(b, player, rightProbe);
        expect(leftProbe.search?.strategicChoice?.options).toEqual(
          rightProbe.search?.strategicChoice?.options,
        );
        expect(leftProbe.ownerDecisions).toEqual(rightProbe.ownerDecisions);
        expect(left.input).toEqual(right.input);
        expect(left.action).toEqual(right.action);
        expect(left.action.type).toBe("play_operation");
        if (id === budget)
          expect(left.action.payload?.cardImplementationEffectKind).toBe(
            "damage",
          );
        for (const action of getLegalActions(state, "corp").filter(
          (x) => x.type === "play_operation",
        )) {
          const risks = [state, a.game.state].map((v) =>
            quoteCorpActionRisk(v, action, {
              includeAgendaContinuations: true,
            }),
          );
          expect(risks[0]).toEqual(risks[1]);
          if (action.payload?.cardImplementationEffectKind !== "gain_credits")
            expect(risks[0]).toMatchObject({
              complete: false,
              reason: "information_boundary",
            });
          else expect(risks[0]?.complete).toBe(true);
        }
        expect(play(state, right.action).pendingChoice?.side).toBe("runner");
        expect(play(a.game.state, left.action).pendingChoice).toBeUndefined();
      },
    );
  },
);

it("persists only the quote selected by a free comparison, including the non-default X", () => {
  const s = scene([grid, accounts], 2, 1, {
    hardware: [cheap, expensive, cybernetics],
  });
  const state = s.game.state;
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: s.deck,
    actionNumber: 1,
    decisionId: "punish:alternate",
  });
  const context = createMaestroQuote(state, input, s.deck)({ kind: "context" });
  if (context.kind !== "context") throw Error("missing comparison");
  const probe: ObservedCorpProbe = { ownerDecisions: [] };
  const decision = chooseAiAction(input, {
    ...simulationEngineRuntimeOptions(state, "corp"),
    corpAgendaProbe: { strategy: probe },
    corpStrategyRequest: {
      ...context.value,
      evaluate: ({ alternatives }) =>
        alternatives.map((o) =>
          Number(o.punish?.route?.outcome?.hardwareLost === 1),
        ),
    },
  });
  const choice = probe.search!.strategicChoice!;
  expect(choice.block).toBeNull();
  expect(choice.selected).not.toBe(choice.reference);
  const action = getLegalActions(state, "corp").find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action.payload?.hardwareTrashByCounterTrashCount).toBe(1);
  const order = binding(input, action.actionId);
  expect(order.outcome?.hardwareLost).toBe(1);
  const paid = play(state, action);
  s.game.state = paid;
  expect(paid.pendingChoice?.minSelections).toBe(1);
  const t = decideCorp(s, "H");
  expect(t.choices?.selectedOptionIds).toEqual(
    order.order![0]!.hardware!.selected!.map((id) => `target_${id}`),
  );
  const after = playChoice(paid, t.action, t.choices!);
  expect(
    after.runner.rig.hardware.map((k) => after.cardInstances[k]!.definitionId),
  ).toEqual([cheap, cybernetics]);
  expect(after.corp.credits).toBe(state.corp.credits - 1);
  verifyReplay(state, after);
});

it("keeps all four continuations on one trace, and loses the second hit after spending its source on income", () => {
  const s = scene([514, budget, 522], 7, 2, { runner: 1, tags: 0 });
  const source = activeTrace(s);
  const probe: ObservedCorpProbe = { ownerDecisions: [] };
  const d = decideCorp(s, "H", probe);
  const ch = probe.search!.strategicChoice!;
  const trace = d.input.legalActions.find(
    (a) => a.source === source && a.type === "activated_card_ability",
  )!;
  expect(ch.bindings.filter((b) => b.action === trace.actionId)).toHaveLength(
    1,
  );
  const slot = ch.bindings.findIndex((b) => b.action === trace.actionId);
  const option = ch.options[slot]!;
  expect(option.provider).toBe("execution");
  const orders = option.punishment!.orders;
  expect(orders).toHaveLength(4);
  expect(
    orders.map((o) => [
      o.damage.effectiveDamage.minimum,
      o.required,
      o.missingClicks,
      o.status,
    ]),
  ).toEqual(
    expect.arrayContaining([
      [0, 0, 0, "present"],
      [4, 3, 0, "present"],
      [3, 2, 0, "present"],
      [7, 5, 1, "late"],
    ]),
  );
  for (const order of orders) {
    expect(order.steps[0]?.kind).toBe("trace_tag");
    expect(JSON.stringify(order)).not.toMatch(
      /actionId|sourceCard|routeId|priority|campaignId/,
    );
  }
  expect(
    ch.actionReviews?.find((r) => r.action === trace.actionId)?.reason,
  ).toBe("unpriced_punish_effect");
  const gain = d.input.legalActions.find(
    (a) => a.payload?.cardImplementationEffectKind === "gain_credits",
  )!;
  const other =
    ch.options[ch.bindings.findIndex((b) => b.action === gain.actionId)]!;
  const next = other.outlook?.steps[0]?.punishment;
  if (next?.status !== "reviewed") throw Error("missing campaign review");
  expect(
    next.window.routes
      .map((o) => [o.damage.effectiveDamage.minimum, o.missingClicks])
      .sort(),
  ).toEqual([
    [0, 0],
    [4, 1],
  ]);
  expect(probe.ownerDecisions).toContainEqual(
    expect.objectContaining({
      module: "corp.punish_campaign",
      reason: "same_current_command",
      retained: false,
    }),
  );
});

it("hands only the selected continuation to the executor after comparing a shared source", () => {
  const s = scene([514, accounts, 522], 7, 3, { runner: 1, tags: 0 });
  const source = activeTrace(s);
  const before = s.game.state;
  const probe: ObservedCorpProbe = { ownerDecisions: [] };
  const d = decideCorp(s, "H", probe);
  const ch = probe.search!.strategicChoice!;
  const orders = ch.options[ch.selected]!.punishment!.orders;
  expect(orders).toHaveLength(3);
  expect(orders.some((o) => o.outcome?.creditsLost === 1)).toBe(true);
  expect(d.action.source).toBe(source);
  const bound = binding(d.input, d.action.actionId);
  expect(bound.order?.map((x) => x.sourceCardInstanceId)).toEqual([
    source,
    before.corp.hq[0],
  ]);
  expect(bound.outcome?.damage).toBe(4);
  expect(play(before, d.action).pendingChoice?.kind).toBe("bid_amount");
});

it("reopens a lower-priority payable order as an executable alternative with its own quote", () => {
  const s = scene([514, accounts], 4, 2, { runner: 1 });
  const probe: ObservedCorpProbe = { ownerDecisions: [] };
  const d = decideCorp(s, "H", probe);
  const ch = probe.search!.strategicChoice!;
  const orders = ch.options.filter((o) => o.provider === "execution");
  expect(orders).toHaveLength(2);
  expect(orders.some((o) => o.punish?.route?.outcome?.creditsLost === 1)).toBe(
    true,
  );
  expect(orders.some((o) => o.punish?.route?.outcome?.damage === 4)).toBe(true);
  expect(d.plan.priority?.effectiveClass).toBe("P3");
  expect(
    binding(d.input, d.action.actionId).order?.[0]?.sourceCardDefinitionId,
  ).toBe(514);
  expect(probe.ownerDecisions).toContainEqual(
    expect.objectContaining({ reason: "campaign_priority", retained: false }),
  );
});

it("executes a deliberately preferred credit loss under its own parent instead of the higher-ranked hit", () => {
  const s = scene([514, accounts], 4, 2, { runner: 1 });
  const before = s.game.state;
  const input = buildAiDecisionInput(before, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: s.deck,
    actionNumber: 1,
    decisionId: "punish:displaced",
  });
  const options = simulationEngineRuntimeOptions(before, "corp");
  const mode = maestroDecisionOptions(
    input,
    createMaestroQuote(before, input, s.deck),
    (corpAgendaProbe) =>
      chooseAiAction(input, {
        ...options,
        persistTacticalPlanMemory: false,
        corpAgendaProbe,
      }),
  );
  const probe: ObservedCorpProbe = { ownerDecisions: [] };
  const decision = chooseAiAction(input, {
    ...options,
    ...mode,
    corpAgendaProbe: { strategy: probe },
    corpStrategyRequest: {
      ...mode.corpStrategyRequest!,
      // Control only the comparison. The heads, scheduler, binding and
      // transition are the production path for this position.
      compete: (...args) => {
        const measured = mode.corpStrategyRequest!.compete!(...args);
        expect(measured.receipt.reason).toBe("unpriced_punish_effect");
        const [, , facts, reference] = args;
        const slot = facts.alternatives.findIndex(
          (o) =>
            o.provider === "execution" &&
            o.punish?.route?.outcome?.creditsLost === 1,
        );
        expect(slot).toBeGreaterThanOrEqual(0);
        expect(slot).not.toBe(reference);
        Object.assign(measured.receipt, { reason: "change", leaders: [slot] });
        return measured;
      },
    },
  });
  const a = getLegalActions(before, "corp").find(
    (a) => a.actionId === decision.actionId,
  )!;
  const chosen = probe.search!.strategicChoice!;
  expect(chosen.bindings[chosen.selected]!.action).toBe(a.actionId);
  expect(
    decision.decisionDebug!.planFirstDecision!.priority?.effectiveClass,
  ).toBe("P4");
  const route = binding(input, a.actionId);
  expect(route.order?.map((x) => x.sourceCardDefinitionId)).toEqual([accounts]);
  expect(route.outcome?.creditsLost).toBe(1);
  const after = play(before, a);
  expect(after.runner.credits).toBe(0);
  expect(after.runner.grip).toEqual(before.runner.grip);
  verifyReplay(before, after);
});

it("rejects a stale surcharge on a later operation and a fabricated spendable balance", () => {
  const s = scene([514, budget], 9, 2, { runner: 1, resources: [1264] });
  const input = buildAiDecisionInput(s.game.state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: s.deck,
  });
  const { playerView: view } = withDecisionLocalCorpPunishRouteQuotes(
    input,
    (request) => quoteCorpPunishRoute(s.game.state, request),
  );
  const route = view.corpPunishRouteQuoteSet!.routes.find(
    (r) => r.steps.length === 2,
  )!;
  const second = route.steps[1]!;
  expect(second.operationSurcharge).toBe(2);
  expect(sanitizeCorpPunishRouteQuoteSet(view)).toBeDefined();
  delete second.operationSurcharge;
  expect(sanitizeCorpPunishRouteQuoteSet(view)).toBeUndefined();
  second.operationSurcharge = 2;
  route.responsePaymentEnvelope.corpCreditsAvailable++;
  expect(sanitizeCorpPunishRouteQuoteSet(view)).toBeUndefined();
});

it("charges the operation surcharge exactly once in the X limit and the target count", () => {
  const s = scene([grid], 3, 1, {
    resources: [1264],
    hardware: [cheap, expensive],
  });
  const before = s.game.state;
  const probe: ObservedCorpProbe = { ownerDecisions: [] };
  const d = decideCorp(s, "H", probe);
  const options = d.input.legalActions.filter(
    (a) => a.type === "play_operation",
  );
  expect(options.map((a) => a.payload?.xValue).sort()).toEqual([0, 1]);
  const x = options.find((a) => a.payload?.xValue === 1)!;
  const ch = probe.search!.strategicChoice!;
  expect(
    ch.options[ch.bindings.findIndex((b) => b.action === x.actionId)]!
      .punishment?.orders,
  ).toMatchObject([
    {
      required: 3,
      steps: [{ credits: 3, surcharge: 2, targets: 1, eligible: 2 }],
    },
  ]);
  const after = play(
    before,
    getLegalActions(before, "corp").find((a) => a.actionId === x.actionId)!,
  );
  expect(after.corp.credits).toBe(0);
  expect(after.pendingChoice?.minSelections).toBe(1);
  verifyReplay(before, after);
});

it.each([9, 10])(
  "compares the real source return with a conditional draw at %i credits",
  (cash) => {
    const s = scene([496, 495, 513], cash, 1, {
      tags: 0,
      resources: [1264],
      extras: Array<number>(6).fill(514),
    });
    const before = s.game.state;
    const probe: ObservedCorpProbe = { ownerDecisions: [] };
    const d = decideCorp(s, "H", probe);
    const choice = probe.search!.strategicChoice!;
    const draw = d.input.legalActions.find((a) => a.type === "draw_card")!;
    const offer =
      choice.options[
        choice.bindings.findIndex((b) => b.action === draw.actionId)
      ]!;
    expect(offer.outlook?.stop).toBe("information_boundary");
    if (cash === 9) expect(offer.punishment?.draw).toBeUndefined();
    else
      expect(offer.punishment?.draw).toMatchObject({
        hits: 6,
        population: 41,
        attempts: 1,
        costs: [{ clicks: 3, credits: 10 }],
        missing: ["damage"],
        nextMandatory: 1,
      });
    expect(choice.options[choice.selected]!.punishment?.direct).toMatchObject({
      kind: "resource",
      effect: "return",
      requiresTag: false,
      tags: 0,
    });
    expect(d.action.source).toBe(before.runner.rig.resources[0]);
    const after = play(before, d.action);
    expect(after.runner.grip).toContain(d.action.source);
    expect(after.corp.credits).toBe(cash - 6);
    verifyReplay(before, after);
  },
);

it("reports the lost source on a declined replacement as well as a fresh preparation", () => {
  const s = scene([525, 525], 7, 2, { tags: 0 });
  const before = s.game.state;
  RealEngineFixtureBuilder.forState(before).withCorpRemoteRoot("r2", 525, 0, {
    rezzed: true,
    faceup: true,
  });
  const probe: ObservedCorpProbe = { ownerDecisions: [] };
  const d = decideCorp(s, "H", probe);
  const ch = probe.search!.strategicChoice!;
  const old = before.corp.servers.find((x) => x.id === "r2")!.root[0]!;
  const installs = getLegalActions(before, "corp").filter(
    (a) => a.type === "install_card",
  );
  expect(installs).toHaveLength(2);
  for (const a of installs) {
    const replaces = a.payload?.replacedRootCardId === old;
    const i = ch.bindings.findIndex((b) => b.action === a.actionId);
    expect(ch.options[i]!.punishment?.direct).toMatchObject({
      kind: "prepare",
      tagSource: true,
      replacesSame: replaces,
    });
    expect(probe.ownerDecisions).toContainEqual(
      expect.objectContaining({
        action: a.actionId,
        retained: !replaces,
        reason: replaces ? "punish_replaces_same_source" : "punish_preparation",
      }),
    );
  }
  expect(d.action.payload?.serverId).toBe("new_remote");
  const after = play(before, d.action);
  expect(after.corp.servers.find((x) => x.id === "r2")!.root).toContain(old);
  verifyReplay(before, after);
});

it("keeps a possible roll separate from a guaranteed damage order", () => {
  const s = scene([551, 551], 9, 2, { tags: 5 });
  const before = s.game.state;
  RealEngineFixtureBuilder.forState(before).withCorpRemoteRoot("r2", 551, 0, {
    rezzed: true,
    faceup: true,
  });
  const probe: ObservedCorpProbe = { ownerDecisions: [] };
  const d = decideCorp(s, "H", probe);
  const ch = probe.search!.strategicChoice!;
  expect(d.action.payload?.randomTagThresholdDamage).toBe(true);
  expect(ch.options[ch.selected]!.punishment).toMatchObject({
    direct: { kind: "roll", tags: 5, hits: 5, faces: 6, possible: 10, grip: 5 },
    orders: [],
  });
  expect(ch.options[ch.selected]!.outlook?.stop).toBe("information_boundary");
  expect(probe.ownerDecisions).toContainEqual(
    expect.objectContaining({
      reason: "punish_activation_already_available",
      retained: false,
    }),
  );
  expect(d.plan.priority?.effectiveClass).not.toBe("P1");
  verifyReplay(before, play(before, d.action));
});
