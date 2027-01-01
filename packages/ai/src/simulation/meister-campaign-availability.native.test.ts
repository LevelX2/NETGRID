import { afterEach, expect, it } from "vitest";
import { createGameAfterSetup, validateGameState } from "@netgrid/engine";
import { buildEngineDeck } from "@netgrid/decks";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { corpRootExit } from "../plans/corp-root-availability";
import { addRezzedCorpRootForTest } from "../../../engine/src/test-fixtures/index-test-helpers";
import { exactCorpHand } from "../../../engine/src/test-fixtures/corp-draw-discard-fixture";
import { putCorpIceCopyOnServer } from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { actions, play, read, verifyReplay } from "./corp-fort.test-support";
import {
  diagnose,
  runner,
  standardSnapshot,
} from "./meister-money-clicks.test-support";

const deck = standardSnapshot("standard_corp_manhunt_pressure_bureau");
const matchId = "meister-E-campaign";
const bbs = 521;
const city = 525;
afterEach(() => releaseAiMatchRuntime(matchId));

function board(hand: number[], cash: number, clicks: number) {
  const start = createGameAfterSetup({
    matchId,
    seed: "campaign-sites",
    rulesFormatId: "unlimited",
    corpDeck: buildEngineDeck(deck),
    runnerDeck: buildEngineDeck(runner),
  });
  const state = play(start, read(start, "corp", "mandatory_draw"));
  state.turnSerial = state.corpDevelopment.turnSerial = 10;
  state.corp.clicks = clicks;
  state.corp.credits = cash;
  exactCorpHand(state, hand);
  for (const id of [487, 456]) putCorpIceCopyOnServer(state, "rd", id);
  putCorpIceCopyOnServer(state, "hq", 487);
  return state;
}

it.each([10, 2])(
  "keeps a payout only while its source and the offered replacement still exist (%i hosted)",
  (bits) => {
    const root = board([514, 516, 514, 464, 402, city], 4, 2);
    RealEngineFixtureBuilder.forState(root)
      .withRunnerCredits(8)
      .withCorpRemoteRoot("r1", bbs, 0, { faceup: true, rezzed: true });
    putCorpIceCopyOnServer(root, "hq", 491);
    const old = root.corp.servers.find((s) => s.id === "r1")!.root[0]!;
    root.cardInstances[old]!.counters = { bit: bits };
    expect(validateGameState(root).errors).toEqual([]);
    const card = root.corp.hq.find(
      (i) => root.cardInstances[i]!.definitionId === city,
    )!;
    const replace = read(root, "corp", "install_card", card, "r1");
    const separate = read(root, "corp", "install_card", card, "new_remote");
    const take = read(root, "corp", "activated_card_ability", old);
    const { summary, state } = diagnose(root, "Maestro", deck);
    const c = summary.probe.search!.strategicChoice!;
    function option(id: string) {
      const index = c.bindings.findIndex((b) => b.action === id);
      expect(index).toBeGreaterThanOrEqual(0);
      return c.options[index]!;
    }
    const swap = option(replace.actionId),
      keep = option(separate.actionId);
    expect(swap.provider).toBe("punish");
    expect(keep.provider).toBe("punish");
    expect(swap.forecast.steps.map((s) => s.use)).not.toContain(
      "activated_card_ability",
    );
    expect(keep.forecast.steps.map((s) => s.use)).toEqual([
      "install_card",
      "activated_card_ability",
    ]);
    expect(keep.outlook?.after.cash).toBe(6);
    expect(swap.outlook?.receipts?.payouts).toBe(0);
    const exchanged = play(root, replace);
    expect(
      actions(exchanged, "corp", "activated_card_ability", old),
    ).toHaveLength(0);
    const placed = play(root, separate);
    const collected = play(
      placed,
      read(placed, "corp", "activated_card_ability", old),
    );
    expect(collected.corp.credits).toBe(6);
    expect(collected.corp.archives.includes(old)).toBe(bits === 2);
    const paid = play(root, take);
    const swaps = actions(paid, "corp", "install_card", card, "r1");
    expect(swaps).toHaveLength(bits === 2 ? 0 : 1);
    const reverse = play(
      paid,
      read(
        paid,
        "corp",
        "install_card",
        card,
        bits === 2 ? "new_remote" : "r1",
      ),
    );
    expect(reverse.corp.credits).toBe(6);
    verifyReplay(root, collected);
    verifyReplay(root, reverse);
    const secondActions = (first: string) =>
      summary
        .lines!.filter((l) => l.firstActionId === first && l.steps.length > 1)
        .map(
          (l) =>
            summary.heads!.find(
              (h) => h.candidateId === l.steps[1]!.candidateId,
            )!.actionId,
        );
    expect(secondActions(replace.actionId)).not.toContain(take.actionId);
    expect(secondActions(take.actionId).includes(replace.actionId)).toBe(
      bits !== 2,
    );
    if (bits === 10) {
      expect(summary.choice).toBe(take.actionId);
      expect(state.corp.credits).toBe(6);
      expect(state.cardInstances[old]!.counters?.bit).toBe(8);
    }
    verifyReplay(root, state);
  },
);

it("binds two different asset replacements and the full removal for an agenda in a two-slot remote", () => {
  const root = board([514, 516, 402, city], 4, 2);
  addRezzedCorpRootForTest(root, 573, "r1", "plaza");
  const first = addRezzedCorpRootForTest(root, bbs, "r1", "first");
  const second = addRezzedCorpRootForTest(root, bbs, "r1", "second");
  root.cardInstances[first]!.counters = { bit: 2 };
  root.cardInstances[second]!.counters = { bit: 10 };
  expect(validateGameState(root).errors).toEqual([]);
  const input = buildAiDecisionInput(root, "corp", {
    difficulty: "hard",
    profileId: "corp-maestro-v0.1-hard",
    ownDeckSnapshot: deck,
  });
  const changes = input.legalActions.filter(
    (a) => a.payload?.serverId === "r1" && a.payload.rootReplacement,
  );
  expect(changes).toHaveLength(3);
  for (const a of changes) {
    const native = actions(root, "corp", "install_card", a.source, "r1").find(
      (b) => b.actionId === a.actionId,
    )!;
    const expected =
      a.payload?.rootReplacement === "asset_to_agenda"
        ? [first, second]
        : [native.payload?.replacedRootCardId];
    expect(corpRootExit(input, a)).toEqual({
      instanceIds: expected,
      serverId: "r1",
      removesServer: false,
    });
    const applied = play(root, native);
    expect(
      applied.corp.archives.filter((id) => id === first || id === second),
    ).toEqual(expected);
    verifyReplay(root, applied);
  }
  const payout = input.legalActions.find(
    (a) => a.source === first && a.type === "activated_card_ability",
  )!;
  expect(corpRootExit(input, payout)).toEqual({
    instanceIds: [first],
    serverId: "r1",
    removesServer: false,
  });
  const emptied = play(
    root,
    read(root, "corp", "activated_card_ability", first),
  );
  expect(emptied.corp.servers.find((s) => s.id === "r1")?.root).toContain(
    second,
  );
  expect(
    actions(emptied, "corp", "activated_card_ability", second),
  ).toHaveLength(1);
  verifyReplay(root, emptied);
});

it("does not anticipate a withdrawal with only the install click left", () => {
  const root = board([516, 514, 419, 408, bbs, 408], 3, 1);
  RealEngineFixtureBuilder.forState(root)
    .withCorpIceOnServer("r1", 464)
    .withRunnerCredits(8);
  const { summary } = diagnose(root, "Maestro", deck);
  const c = summary.probe.search!.strategicChoice!;
  const places = summary.legal.filter(
    (a) => a.definition === bbs && a.type === "install_card",
  );
  expect(places).toHaveLength(2);
  for (const place of places) {
    const o = c.options[c.bindings.findIndex((b) => b.action === place.id)]!;
    expect(o.outlook?.steps.map((s) => s.type)).toEqual(["install_card"]);
    expect(o.outlook?.after.cash).toBe(3);
  }
});

it("stops a replacement at a fresh decision if no post-action quote is available", () => {
  const root = board([514, 516, 514, 464, city], 4, 2);
  RealEngineFixtureBuilder.forState(root).withCorpRemoteRoot("r1", bbs, 0, {
    faceup: true,
    rezzed: true,
  });
  const old = root.corp.servers.find((s) => s.id === "r1")!.root[0]!;
  root.cardInstances[old]!.counters = { bit: 10 };
  const { input, summary } = diagnose(root, "Maestro", deck);
  const a = input.legalActions.find(
    (a) =>
      a.payload?.serverId === "r1" &&
      a.payload.rootReplacement === "asset_to_asset",
  )!;
  expect(a.payload?.corpActionRiskProjectionJson).toBeUndefined();
  expect(corpRootExit(input, a)).toBe("recheck");
  const openings = summary.lines!.filter((l) => l.firstActionId === a.actionId);
  expect(openings.length).toBeGreaterThan(0);
  expect(openings.every((l) => l.steps.length === 1)).toBe(true);
});

it("searches the first withdrawal for both hand and direct installations at break-even", () => {
  const root = board([516, 514, 419, 408, bbs, 408], 3, 2);
  RealEngineFixtureBuilder.forState(root)
    .withCorpIceOnServer("r1", 464)
    .withRunnerCredits(8);
  expect(validateGameState(root).errors).toEqual([]);
  const card = root.corp.hq.find(
    (i) => root.cardInstances[i]!.definitionId === bbs,
  )!;
  const { summary } = diagnose(root, "Maestro", deck);
  const c = summary.probe.search!.strategicChoice!;
  for (const [site, provider] of [
    ["r1", "hand"],
    ["new_remote", "action"],
  ] as const) {
    const place = read(root, "corp", "install_card", card, site);
    const i = c.bindings.findIndex((b) => b.action === place.actionId);
    expect(i).toBeGreaterThanOrEqual(0);
    expect(
      summary.probe.resources?.campaigns?.find((c) => c.site === site)?.result,
    ).toBe("campaign_break_even");
    const option = c.options[i]!;
    expect(option.provider).toBe(provider);
    const installed = play(root, place);
    const active = play(installed, read(installed, "corp", "rez_card", card));
    const paid = play(
      active,
      read(active, "corp", "activated_card_ability", card),
    );
    expect(paid.corp.credits).toBe(5);
    expect(paid.corp.hq).toHaveLength(5);
    expect(paid.cardInstances[card]!.counters?.bit).toBe(14);
    expect(option.outlook?.steps.map((s) => s.type)).toEqual([
      "install_card",
      "rez_card",
      "activated_card_ability",
    ]);
    expect(option.outlook?.steps.at(-1)?.activation).toBe("payout");
    expect(option.outlook?.after.cash).toBe(paid.corp.credits);
    expect(
      c.actionReviews?.find((r) => r.action === place.actionId)?.reason,
    ).toBe("priced");
    verifyReplay(root, paid);
  }
});

it.each([false, true])(
  "rechecks the measured activation against the proposed money click with live plan memory (reversed %s)",
  (reverse) => {
    const root = board([514, 516, 514, 464, bbs], 0, 3);
    root.runner.credits = 1;
    expect(validateGameState(root).errors).toEqual([]);
    const card = root.corp.hq.find(
      (i) => root.cardInstances[i]!.definitionId === bbs,
    )!;
    const choose = (w: typeof root) =>
      diagnose(w, "Maestro", deck, true, true, reverse);
    const placed = choose(root);
    expect(placed.summary.choice).toBe(
      read(root, "corp", "install_card", card, "new_remote").actionId,
    );
    const atStart = placed.summary.probe.search!.strategicChoice!;
    const offer =
      atStart.options[
        atStart.bindings.findIndex((b) => b.action === placed.summary.choice)
      ]!;
    expect(offer.provider).toBe("economy");
    expect(offer.outlook?.steps.map((s) => s.type)).toEqual([
      "install_card",
      "rez_card",
      "activated_card_ability",
      "activated_card_ability",
    ]);
    const active = choose(placed.state);
    const c = active.summary.probe.search!.strategicChoice!;
    expect(c.competition).toMatchObject({
      continuation: { outcome: "confirmed" },
    });
    expect(active.summary.choice).toBe(
      read(placed.state, "corp", "rez_card", card).actionId,
    );
    let current = active.state;
    for (const credits of [2, 4]) {
      const taken = choose(current);
      expect(taken.summary.choice).toBe(
        read(current, "corp", "activated_card_ability", card).actionId,
      );
      current = taken.state;
      expect(current.corp.credits).toBe(credits);
      expect(current.cardInstances[card]!.counters?.bit).toBe(16 - credits);
    }
    expect(current.corp.credits).toBe(offer.outlook?.after.cash);
    expect(current.corp.clicks).toBe(0);
    verifyReplay(root, current);
  },
);
