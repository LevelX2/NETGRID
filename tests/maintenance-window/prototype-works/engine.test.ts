import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../../packages/engine/src/index";
import {
  fixture,
  advance,
  place,
  apply,
  offered,
  nextCorpTurn,
  openNextCorpTurn,
  installNew,
} from "./fixture";
import { cardSpec } from "../../../packages/cards/src/specs/maintenance-window/mw_c50_prototype-works.card-spec";

it("keeps the approved printing and cannot advance itself", () => {
  const f = fixture();
  expect(cardSpec.identity.cardDefinitionId).toBe(721);
  expect(cardSpec.printings[0]).toMatchObject({
    printingId: "maintenance_window_mw-c50",
    collectorNumber: "MW-C50",
    rarity: "rare",
  });
  expect(
    getLegalActions(f.state, "corp").some(
      (a) => a.type === "advance_card" && a.source === f.source,
    ),
  ).toBe(false);
});
it("puts two credits on rez even after a basic advance, spends only those credits on basic actions and refills at next start", () => {
  const f = fixture();
  let s = f.state;
  Object.assign(s.cardInstances[f.source]!, { rezzed: false, faceup: false });
  delete s.cardInstances[f.source]!.counters;
  const before = structuredClone(s);
  s = apply(s, advance(s, f.agenda));
  s = apply(
    s,
    offered(s, "corp", (a) => a.type === "rez_card" && a.source === f.source),
  );
  const balance = s.corp.credits;
  expect(s.cardInstances[f.source]!.counters?.bit).toBe(2);
  for (const remaining of [1, 0]) {
    const offer = advance(s, f.agenda);
    expect(offer.costs).toEqual([{ clicks: 1, credits: 0 }]);
    s = apply(s, offer);
    expect([
      s.cardInstances[f.source]!.counters?.bit ?? 0,
      s.cardInstances[f.agenda]!.advancementCounters,
    ]).toEqual([
      remaining,
      before.cardInstances[f.agenda]!.advancementCounters + 3 - remaining,
    ]);
    expect(s.corp.credits).toBe(balance);
  }
  expect(advance(s, f.agenda).costs).toEqual([{ clicks: 1, credits: 1 }]);
  s = nextCorpTurn(s);
  expect(s.cardInstances[f.source]!.counters?.bit).toBe(2);
  expect(
    replayEvents(before, s.eventLog.slice(before.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(s) });
});
it.each(["decline", "agenda", "bank"] as const)(
  "turn start only, exact costs, concealed target, bound voluntary branch: %s",
  (choice) => {
    const f = fixture();
    const before = structuredClone(f.state);
    let s = openNextCorpTurn(f.state);
    const target = choice === "decline" ? "decline" : f[choice];
    expect(s.pendingChoice?.source).toBe("corp_start.overload_advance");
    expect(getPlayerView(s, "runner").pendingChoice).toBeUndefined();
    const clicked = s.corp.clicks,
      credits = s.corp.credits;
    const count = s.cardInstances[f.agenda]!.advancementCounters;
    const bankCount = s.cardInstances[f.bank]!.advancementCounters;
    const action = getLegalActions(s, "corp").find(
      (a) => a.type === "resolve_choice",
    )!;
    expect(
      applyAction(s, {
        matchId: s.matchId,
        side: "corp",
        actionId: action.actionId,
        clientKnownStateVersion: s.stateVersion,
        selectedChoices: {
          choiceId: s.pendingChoice!.choiceId,
          selectedOptionIds: [f.source],
        },
      }).ok,
    ).toBe(false);
    s = place(s, target);
    expect(s.corp.clicks).toBe(clicked - (choice === "decline" ? 0 : 1));
    expect(s.corp.credits).toBe(credits - (choice === "decline" ? 0 : 2));
    expect(Boolean(s.cardInstances[f.source]!.maintenance)).toBe(
      choice !== "decline",
    );
    expect(s.cardInstances[f.source]!.counters?.bit).toBe(2);
    expect(s.cardInstances[f.agenda]!.advancementCounters).toBe(
      count + (choice === "agenda" ? 2 : 0),
    );
    expect(s.cardInstances[f.bank]!.advancementCounters).toBe(
      bankCount + (choice === "bank" ? 2 : 0),
    );
    expect(s.corpDevelopment!.basicAdvanceCount).toBe(0);
    const log = JSON.stringify(
      getPlayerView(s, "runner").publicEvents.slice(before.eventLog.length),
    );
    expect(log).not.toContain(f.agenda);
    expect(log).not.toContain(f.bank);
    s = apply(
      s,
      offered(s, "corp", (a) => a.type === "mandatory_draw"),
    );
    expect(
      getLegalActions(s, "corp").some(
        (a) => a.type === "activated_card_ability" && a.source === f.source,
      ),
    ).toBe(false);
    expect(
      replayEvents(before, s.eventLog.slice(before.eventLog.length)),
    ).toMatchObject({ ok: true, actualFinalStateHash: hashState(s) });
  },
);
it("neither early offers nor losing clicks occur if the source is first rezzed mid-turn", () => {
  const f = fixture(),
    added = installNew(f.state, 721);
  const s = apply(
    added.state,
    offered(
      added.state,
      "corp",
      (a) => a.type === "rez_card" && a.source === added.id,
    ),
  );
  expect(s.cardInstances[added.id]!.counters?.bit).toBe(2);
  expect(s.pendingChoice).toBeUndefined();
  expect(
    getLegalActions(s, "corp").some(
      (a) => a.type === "activated_card_ability" && a.source === added.id,
    ),
  ).toBe(false);
});
