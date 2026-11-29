import { describe, expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../../packages/engine/src/index";
import {
  DEMO_DECKS,
  type GameState,
  type LegalAction,
  type Side,
} from "../../../packages/shared/src/index";
import {
  applyChoices,
  moveCorpCardToHq,
  putCorpIceOnServer,
  putCorpRootInRemote,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

import { networkExpansionFixture as fixture, offered } from "./fixture";
function replay(before: GameState, after: GameState) {
  const r = replayEvents(before, after.eventLog.slice(before.eventLog.length));
  expect(r.ok).toBe(true);
  if (r.ok) expect(hashState(r.state)).toBe(hashState(after));
}
describe("scored optional HQ ice installation on distinct forts", () => {
  it("does not advertise the empty fort vacated by the scored agenda", () => {
    const f = fixture(),
      view = getPlayerView(f.state, "corp");
    expect(
      f.state.pendingChoice!.options.some(
        (o) => o.metadata?.targetServerId === "r1",
      ),
    ).toBe(false);
    expect(
      f.state.pendingChoice!.options.every(
        (o) =>
          o.metadata?.targetServerId === "new_remote" ||
          view.servers.some((s) => s.id === o.metadata?.targetServerId),
      ),
    ).toBe(true);
  });
  it("pays both normal install prices, installs at most two ice on different forts and spends only the scoring action", () => {
    const f = fixture();
    let s = f.state;
    const credits = s.corp.credits,
      clicks = s.corp.clicks;
    const first = s.pendingChoice!.options.find(
      (o) => o.value === f.first && o.metadata?.targetServerId === "hq",
    )!;
    expect(first.metadata?.creditCost).toBe(1);
    s = applyChoices(s, "corp", [first.id]);
    expect(s.corp.credits).toBe(credits - 1);
    expect(s.corp.servers.find((x) => x.id === "hq")!.ice).toContain(f.first);
    expect(
      s.pendingChoice!.options.some((o) => o.metadata?.targetServerId === "hq"),
    ).toBe(false);
    const second = s.pendingChoice!.options.find(
      (o) => o.value === f.second && o.metadata?.targetServerId === "rd",
    )!;
    s = applyChoices(s, "corp", [second.id]);
    expect(s.corp.credits).toBe(credits - 2);
    expect(s.corp.clicks).toBe(clicks);
    expect(s.pendingChoice).toBeUndefined();
    expect(s.corp.servers.find((x) => x.id === "rd")!.ice).toContain(f.second);
    expect(s.cardInstances[f.first]!.rezzed).toBe(false);
    expect(s.corp.scoreArea).toContain(f.agenda);
    replay(f.before, s);
  });
  it("can decline before either installation", () => {
    const f = fixture();
    const s = applyChoices(f.state, "corp", []);
    expect(s.pendingChoice).toBeUndefined();
    expect(s.corp.hq).toEqual(f.state.corp.hq);
    expect(s.corp.credits).toBe(f.state.corp.credits);
    replay(f.before, s);
  });
  it("allows two different newly created forts and exposes no HQ option titles to the runner", () => {
    const f = fixture();
    let s = f.state;
    expect(getPlayerView(s, "runner").pendingChoice).toBeUndefined();
    for (const id of [f.first, f.second]) {
      const o = s.pendingChoice!.options.find(
        (o) => o.value === id && o.metadata?.targetServerId === "new_remote",
      )!;
      s = applyChoices(s, "corp", [o.id]);
    }
    const a = s.cardInstances[f.first]!.zone,
      b = s.cardInstances[f.second]!.zone;
    expect(a.zone).toBe("serverIce");
    expect(b.zone).toBe("serverIce");
    if (a.zone === "serverIce" && b.zone === "serverIce")
      expect(a.serverId).not.toBe(b.serverId);
    replay(f.before, s);
  });
  it("revalidates a formerly affordable choice before creating a fort or moving a card", () => {
    const f = fixture(),
      o = f.state.pendingChoice!.options.find(
        (o) => o.value === f.first && o.metadata?.targetServerId === "hq",
      )!;
    f.state.corp.credits = 0;
    const before = hashState(f.state),
      a = offered(f.state, "corp", (a) => a.type === "resolve_choice");
    const r = applyAction(f.state, {
      matchId: f.state.matchId,
      side: "corp",
      actionId: a.actionId,
      clientKnownStateVersion: f.state.stateVersion,
      selectedChoices: {
        choiceId: f.state.pendingChoice!.choiceId,
        selectedOptionIds: [o.id],
      },
    });
    expect(r.ok).toBe(false);
    expect(hashState(r.state)).toBe(before);
  });
});
