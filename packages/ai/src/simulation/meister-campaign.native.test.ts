import {
  ensureSpecialZones,
  removeFromAllZones,
} from "../../../engine/src/game/state/zone-mutation";
import { getLegalActions, validateGameState } from "@netgrid/engine";
import { expect, it } from "vitest";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { campaignIceProtection } from "../corp/defense/corp-server-protection-reserve";
import { lateCorpCampaignRezActions } from "../runtime/plan-first/corp";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { createMaestroQuote } from "../runtime/maestro-forecast";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { rankCorpPlans } from "./corp-plan-ranking";
import { validateCompetitionPriceReceipt } from "./corp-plan-comparison-explanation";
import { play, verifyReplay } from "./corp-fort.test-support";
import {
  corp,
  positions,
  fixture,
  diagnose,
} from "./meister-money-clicks.test-support";

it("C compares the carried campaign with all measured leaders in both offer orders", () => {
  const initial = fixture(positions[2]);
  const run = (reverse: boolean) => {
    releaseAiMatchRuntime(initial.matchId);
    const installed = diagnose(initial, "Maestro", corp, true, true, reverse);
    const next = diagnose(
      installed.state,
      "Maestro",
      corp,
      true,
      true,
      reverse,
    );
    const receipt = next.summary.probe.search!.strategicChoice!;
    const c = receipt.competition!;
    expect(c).toMatchObject({
      reason: "reference",
      economicTie: {
        reason: "conditional_net_credit_advantage_on_equal_board",
      },
    });
    expect(validateCompetitionPriceReceipt(receipt)).toMatchObject({
      partial: false,
      reason: "reference",
    });
    const reference = c.rows!.find((r) => r.index === receipt.reference)!;
    const top = c.rows!.filter(
      (r) => r.total === Math.max(...c.rows!.map((x) => x.total)),
    );
    expect(top.filter((r) => r.economicOpportunity)).toHaveLength(3);
    expect(top).toContain(reference);
    expect(reference.economicOpportunity?.kind).toBe("deferred_campaign");
    // Check the older strict-leader rule separately. The larger search now
    // reaches the campaign's payoff, so that rule must not decide this turn.
    // Lower only liquidity by one point in this controlled ranking input.
    const weaker = {
      ...reference,
      total: reference.total - 1,
      components: {
        ...reference.components,
        liquidity: reference.components.liquidity - 1,
      },
    };
    const former = [
      weaker,
      ...c.rows!.filter(
        (r) =>
          r.economicOpportunity?.kind === "residual_credit" ||
          r.economicOpportunity?.kind === "credit_diversion_setup",
      ),
    ].sort((a, b) => a.index - b.index);
    expect(former).toHaveLength(3);
    const isolated = rankCorpPlans(
      former,
      weaker.index,
      undefined,
      undefined,
      undefined,
      true,
    );
    expect(isolated.economicTie?.reason).toBe(
      "strict_leader_known_credit_over_unpriced_setup",
    );
    expect(next.summary.choice).toBe(receipt.bindings[reference.index]!.action);
    expect(next.state.corp.credits).toBe(installed.state.corp.credits - 6);
    const continued = diagnose(
      next.state,
      "Maestro",
      corp,
      true,
      true,
      reverse,
    );
    verifyReplay(initial, continued.state);
    return {
      selected: next.summary.choice,
      rows: c.rows,
      after: next.summary.after,
      continued: continued.summary.after,
    };
  };
  try {
    expect(run(false)).toEqual(run(true));
  } finally {
    releaseAiMatchRuntime(initial.matchId);
  }
});

it("C records a one-click completed comparison after the actual campaign install", () => {
  const initial = fixture(positions[3]);
  releaseAiMatchRuntime(initial.matchId);
  try {
    const installed = diagnose(initial, "Maestro", corp, true, true);
    const next = diagnose(installed.state, "Maestro", corp, true, true);
    expect(
      validateCompetitionPriceReceipt(
        next.summary.probe.search!.strategicChoice!,
      ),
    ).toMatchObject({ partial: false });
    verifyReplay(initial, next.state);
  } finally {
    releaseAiMatchRuntime(initial.matchId);
  }
});

it("C retains the reference among fully measured tied leaders after installation with fewer alternatives", () => {
  const initial = fixture(positions[2]);
  const unused = initial.corp.hq.find(
    (id) => initial.cardInstances[id]!.definitionId === 477,
  )!;
  expect(unused).toBeDefined();
  removeFromAllZones(initial, unused);
  ensureSpecialZones(initial).removedFromGame.push(unused);
  Object.assign(initial.cardInstances[unused]!, {
    zone: { side: "special", zone: "removed_from_game", visibility: "public" },
    faceup: true,
    rezzed: false,
  });
  expect(validateGameState(initial).ok).toBe(true);
  releaseAiMatchRuntime(initial.matchId);
  try {
    const installed = diagnose(initial, "Maestro", corp, true, true);
    const next = diagnose(installed.state, "Maestro", corp, true, true);
    const r = next.summary.probe.search!.strategicChoice!;
    const c = r.competition!;
    expect(c).toMatchObject({
      comparisonScope: "completed_search",
      reason: "reference",
      economicTie: {
        reason: "conditional_net_credit_advantage_on_equal_board",
      },
    });
    const ref = c.rows!.find((row) => row.index === r.reference)!;
    const top = c.rows!.filter(
      (row) => row.total === Math.max(...c.rows!.map((x) => x.total)),
    );
    expect(top.filter((r) => r.economicOpportunity)).toHaveLength(3);
    expect(top.filter((r) => r.optionalPlacement)).toHaveLength(1);
    expect(top.filter((r) => r.economicOpportunity === undefined)).toHaveLength(
      2,
    );
    expect(top).toContain(ref);
    expect(validateCompetitionPriceReceipt(r)).toMatchObject({
      partial: false,
      reason: "reference",
    });
    expect(
      next.summary.legal.find((a) => a.id === next.summary.choice)?.type,
    ).toBe("rez_card");
    verifyReplay(initial, next.state);
  } finally {
    releaseAiMatchRuntime(initial.matchId);
  }
});

it.each([
  { credits: 12, runnerGain: false, gap: 5, admit: true },
  { credits: 12, runnerGain: true, gap: 5, admit: false },
  { credits: 16, runnerGain: true, gap: 1, admit: false },
  { credits: 17, runnerGain: true, gap: 0, admit: true },
  { credits: 17, runnerGain: true, breaker: true, admit: false },
])(
  "prices a deferred ICE stop and central reserve before a late campaign ($credits/$runnerGain/$breaker)",
  ({ credits, runnerGain, gap, admit, breaker }) => {
    const initial = fixture(positions[3]);
    releaseAiMatchRuntime(initial.matchId);
    initial.corp.credits = credits;
    if (breaker) {
      RealEngineFixtureBuilder.forState(initial).withRunnerProgramInstalled(
        141,
      );
      initial.runner.memoryUsed += 1;
      expect(validateGameState(initial)).toEqual({ ok: true, errors: [] });
    }
    const fromHq = (definitionId: number) =>
      initial.corp.hq.find(
        (id) => initial.cardInstances[id]!.definitionId === definitionId,
      )!;
    const source = fromHq(523);
    const ice = fromHq(477);
    let state = initial;
    for (const [card, serverId] of [
      [source, "new_remote"],
      [ice, "r1"],
    ] as const) {
      state = play(
        state,
        getLegalActions(state, "corp").find(
          (a) =>
            a.type === "install_card" &&
            a.source === card &&
            a.payload?.serverId === serverId,
        )!,
      );
    }
    state = play(
      state,
      getLegalActions(state, "corp").find((a) => a.type === "end_turn")!,
    );
    for (let i = 0; i < 4; i++) {
      state = play(
        state,
        getLegalActions(state, "runner").find(
          (a) => a.type === (runnerGain ? "gain_credit" : "draw_card"),
        )!,
      );
    }
    const input = buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: corp,
      profileId: "corp-maestro-v0.1-hard",
    });
    const fort = input.playerView.servers.find((s) => s.id === "r1")!;
    const rez = getLegalActions(state, "corp").find(
      (a) => a.type === "rez_card" && a.source === source,
    )!;
    const quote = campaignIceProtection(input, fort, 6);
    expect(quote).toMatchObject({
      status: breaker ? "contestable" : gap ? "shortfall" : "funded",
      ...(gap ? { gap } : {}),
      ...(!breaker ? { iceCredits: 6, reserved: 5 } : {}),
      campaignCost: 6,
      available: credits - 6,
      stateVersion: state.stateVersion,
    });
    const eligible = lateCorpCampaignRezActions(input);
    expect(eligible.includes(rez.actionId)).toBe(admit);
    if (admit) {
      state = play(state, rez);
      expect(state.corp.credits).toBe(credits - 6);
    }
    expect(state.cardInstances[ice]!.rezzed).toBe(false);
    verifyReplay(initial, state);
    releaseAiMatchRuntime(initial.matchId);
  },
);

it("C waits on exposed paid campaign only with the actual scheduled-controller capability", () => {
  const initial = fixture(positions[4]);
  releaseAiMatchRuntime(initial.matchId);
  const placed = diagnose(initial, "Maestro", corp, true, true);
  try {
    const source = placed.summary.legal.find(
      (a) => a.id === placed.summary.choice,
    )!.source!;
    expect(placed.state.cardInstances[source]!.rezzed).toBe(false);
    expect(placed.state.corp.clicks).toBe(0);
    const immediate = diagnose(placed.state, "Maestro");
    expect(immediate.state.cardInstances[source]!.rezzed).toBe(true);
    const wait = diagnose(
      placed.state,
      "Maestro",
      corp,
      true,
      false,
      false,
      true,
    );
    expect(
      wait.summary.legal.find((a) => a.id === wait.summary.choice)?.type,
    ).toBe("end_turn");
    expect(wait.state.cardInstances[source]!.rezzed).toBe(false);
    expect(wait.state.corp.credits).toBe(placed.state.corp.credits);
    verifyReplay(placed.state, wait.state);
  } finally {
    releaseAiMatchRuntime(initial.matchId);
  }
});

it("C keeps the same controller scheduling capability across a certified native preview", () => {
  const initial = fixture(positions[2]);
  const input = buildAiDecisionInput(initial, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: corp,
  });
  const install = input.legalActions.find(
    (a) =>
      a.type === "install_card" &&
      a.payload?.serverId === "new_remote" &&
      initial.cardInstances[a.source!]?.definitionId === 523,
  )!;
  expect(install).toBeDefined();
  const projected = (enabled: boolean) => {
    const controller = enabled
      ? { ...input, corpLateCampaignWindowAvailable: true as const }
      : input;
    const quote = createMaestroQuote(initial, controller, corp);
    const step = quote({ kind: "start", head: install.actionId });
    expect(step).toMatchObject({
      kind: "step",
      value: { known: true, terminal: false },
    });
    const result = quote({
      kind: "position",
      head: install.actionId,
      path: [],
    });
    if (result.kind !== "position") throw Error("Missing certified projection");
    return result.value;
  };
  const enabled = projected(true),
    disabled = projected(false);
  expect(enabled.corpLateCampaignWindowAvailable).toBe(true);
  expect(disabled.corpLateCampaignWindowAvailable).toBeUndefined();
  expect(enabled.playerView).toEqual(disabled.playerView);
  expect(enabled.legalActions).toEqual(disabled.legalActions);
  const native = play(
    initial,
    getLegalActions(initial, "corp").find(
      (a) => a.actionId === install.actionId,
    )!,
  );
  expect(native.stateVersion).toBe(enabled.playerView.stateVersion);
  expect(native.corp.credits).toBe(enabled.playerView.own.credits);
  const direct = diagnose(native, "Maestro", corp, true, false, false, true);
  expect(
    direct.summary.probe.resources?.campaigns?.find(
      (c) => c.definition === 523 && c.phase === "rez",
    )?.result,
  ).toBe("campaign_wait_for_paid_runner_window");
});
