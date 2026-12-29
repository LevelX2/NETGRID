import { describe, expect, it } from "vitest";
import {
  applyAction,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../../packages/engine/src/index";
import {
  applyChoices,
  putCorpRootInRemote,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { fixture, apply, offered } from "./fixture";
import type { GameState } from "../../../packages/shared/src/index";

function replay(before: GameState, after: GameState) {
  const result = replayEvents(
    before,
    after.eventLog.slice(before.eventLog.length),
  );
  if (!result.ok) throw Error(JSON.stringify(result.errors));
  expect(hashState(result.state)).toBe(hashState(after));
}
describe("Made-to-Measure Blueprint", () => {
  it("draws exactly two, with no install or extra action, and repeats only on another own score", () => {
    const f = fixture();
    const after = applyChoices(f.state, "corp", ["draw"]);
    expect(after.corp.hq.slice(-2)).toEqual(f.state.corp.rd.slice(0, 2));
    expect(after.corp.hq.length).toBe(f.state.corp.hq.length + 2);
    expect(after.corp.clicks).toBe(0);
    expect(after.corp.credits).toBe(f.state.corp.credits);
    expect(after.pendingChoice).toBeUndefined();
    expect(after.randomCounter).toBe(f.state.randomCounter);
    replay(f.before, after);
    const second = putCorpRootInRemote(after, 697);
    after.cardInstances[second]!.advancementCounters = 4;
    const scored = apply(
      after,
      offered(
        after,
        "corp",
        (a) => a.type === "score_agenda" && a.source === second,
      ),
    );
    expect([
      scored.pendingChoice?.sourceCardInstanceId,
      scored.corp.scoreArea.includes(second),
    ]).toEqual([second, true]);
  });
  it.each([589, 671, 626])(
    "installs %s using normal costs and destinations with zero clicks",
    (id) => {
      const f = fixture([id]);
      const target = id === 589 ? "hq" : "new_remote";
      const option = f.state.pendingChoice!.options.find(
        (o) => o.value === f.cards[0] && o.metadata?.targetServerId === target,
      )!;
      expect(option).toBeDefined();
      const after = applyChoices(f.state, "corp", [option.id]);
      expect(after.corp.clicks).toBe(0);
      expect(after.corp.credits).toBe(
        f.state.corp.credits - (id === 589 ? 1 : 0),
      );
      expect(after.corp.rd).toEqual(f.state.corp.rd);
      expect(after.corp.hq).not.toContain(f.cards[0]);
      expect(after.cardInstances[f.cards[0]!]!.rezzed).toBe(false);
      expect(after.cardInstances[f.cards[0]!]!.zone.zone).toBe(
        id === 589 ? "serverIce" : "serverRoot",
      );
      expect(after.pendingChoice).toBeUndefined();
      expect(getPlayerView(f.state, "runner").pendingChoice).toBeUndefined();
      for (const side of ["corp", "runner"] as const) {
        const events = getPlayerView(after, side).publicEvents.slice(
          f.before.eventLog.length,
        );
        expect(JSON.stringify(events)).not.toContain(f.cards[0]);
      }
      replay(f.before, after);
    },
  );
  it.each([0, 1, 2])(
    "preserves normal deckout rules with %s R&D cards and no installable HQ",
    (count) => {
      const f = fixture([]);
      const removed = f.before.corp.rd.splice(count);
      f.before.corp.archives.push(...removed);
      for (const id of removed)
        f.before.cardInstances[id]!.zone = { side: "corp", zone: "archives" };
      const scored = apply(
        f.before,
        offered(f.before, "corp", (a) => a.type === "score_agenda"),
      );
      expect(scored.pendingChoice!.options.map((o) => o.id)).toEqual(["draw"]);
      const after = applyChoices(scored, "corp", ["draw"]);
      expect(after.corp.hq.length).toBe(count);
      expect(after.winner).toBe(count < 2 ? "runner" : null);
      replay(f.before, after);
    },
  );
  it("does not offer agendas, operations or unaffordable installations", () => {
    const f = fixture([588, 596, 652]);
    f.before.corp.credits = 0;
    const scored = apply(
      f.before,
      offered(f.before, "corp", (a) => a.type === "score_agenda"),
    );
    expect(scored.pendingChoice!.options.map((o) => o.id)).toEqual(["draw"]);
  });
  it("does not trigger when stolen or when a different agenda scores", () => {
    const f = fixture([]);
    let stolen = toRunnerTurnFromCorpMain(f.before);
    const initial = structuredClone(stolen);
    stolen = apply(
      stolen,
      offered(
        stolen,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === "r1",
      ),
    );
    stolen = apply(
      stolen,
      offered(stolen, "runner", (a) => a.type === "access_card"),
    );
    stolen = apply(
      stolen,
      offered(stolen, "runner", (a) => a.type === "steal_agenda"),
    );
    expect(stolen.runner.scoreArea).toContain(f.agenda);
    expect(stolen.corp.hq).toEqual(initial.corp.hq);
    expect(stolen.pendingChoice).toBeUndefined();
    replay(initial, stolen);

    const after = applyChoices(f.state, "corp", ["draw"]);
    const other = putCorpRootInRemote(after, 588);
    after.cardInstances[other]!.advancementCounters = 3;
    const scored = apply(
      after,
      offered(
        after,
        "corp",
        (a) => a.type === "score_agenda" && a.source === other,
      ),
    );
    expect(scored.pendingChoice).toBeUndefined();
    expect(scored.corp.hq).toEqual(after.corp.hq);
  });
  it("preserves normal Region payment, mandatory rez and replacement", () => {
    const f = fixture([]);
    const old = putCorpRootInRemote(f.before, 652);
    f.before.cardInstances[old]!.rezzed = true;
    f.before.cardInstances[old]!.faceup = true;
    const next = f.before.corp.rd.find(
      (id) => f.before.cardInstances[id]!.definitionId === 652,
    )!;
    f.before.corp.rd = f.before.corp.rd.filter((id) => id !== next);
    f.before.corp.hq.push(next);
    f.before.cardInstances[next]!.zone = { side: "corp", zone: "hq" };
    const scored = apply(
      f.before,
      offered(f.before, "corp", (a) => a.type === "score_agenda"),
    );
    const option = scored.pendingChoice!.options.find(
      (o) => o.value === next && o.metadata?.targetServerId === "r1",
    )!;
    expect(option.metadata!.creditCost).toBeGreaterThan(0);
    const after = applyChoices(scored, "corp", [option.id]);
    expect(after.corp.credits).toBe(
      scored.corp.credits - option.metadata!.creditCost!,
    );
    expect(after.cardInstances[next]!.rezzed).toBe(true);
    expect(after.corp.archives).toContain(old);
    expect(after.corp.clicks).toBe(0);
    replay(f.before, after);
  });
  it("uses the normal explicit Node replacement and legal Upgrade destinations", () => {
    const f = fixture([671, 626]);
    const old = putCorpRootInRemote(f.before, 594);
    const sourceServer = f.before.corp.servers.find((s) => s.id === "r1")!;
    sourceServer.root = sourceServer.root.filter((id) => id !== old);
    f.before.corp.servers.push({
      id: "r2",
      label: "Remote 2",
      kind: "remote",
      ice: [],
      root: [old],
    });
    f.before.cardInstances[old]!.zone = {
      side: "corp",
      zone: "serverRoot",
      serverId: "r2",
    };
    const scored = apply(
      f.before,
      offered(f.before, "corp", (a) => a.type === "score_agenda"),
    );
    expect(
      scored.pendingChoice!.options.some(
        (o) => o.value === f.cards[0] && o.metadata?.targetServerId === "hq",
      ),
    ).toBe(false);
    expect(
      scored.pendingChoice!.options.some(
        (o) => o.value === f.cards[1] && o.metadata?.targetServerId === "hq",
      ),
    ).toBe(true);
    expect(
      scored.pendingChoice!.options.some(
        (o) =>
          o.metadata?.targetServerId === "archives" && o.value === f.cards[1],
      ),
    ).toBe(false);
    const option = scored.pendingChoice!.options.find(
      (o) => o.value === f.cards[0] && o.metadata?.targetServerId === "r2",
    )!;
    expect(option.metadata?.secondaryAmount).toBe(1);
    const after = applyChoices(scored, "corp", [option.id]);
    expect(after.corp.archives).toContain(old);
    expect(after.corp.servers.find((s) => s.id === "r2")!.root).toEqual([
      f.cards[0],
    ]);
    replay(f.before, after);
  });
  it("resolves normal draw replacement without offering another installation", () => {
    const f = fixture([]);
    const replacement = putCorpRootInRemote(f.before, 29);
    const server = f.before.corp.servers.find((s) => s.id === "r1")!;
    server.root = server.root.filter((id) => id !== replacement);
    f.before.corp.servers.push({
      id: "r2",
      label: "Remote 2",
      kind: "remote",
      root: [replacement],
      ice: [],
    });
    f.before.cardInstances[replacement] = {
      ...f.before.cardInstances[replacement]!,
      faceup: true,
      rezzed: true,
      zone: { side: "corp", zone: "serverRoot", serverId: "r2" },
    };
    const scored = apply(
      f.before,
      offered(f.before, "corp", (a) => a.type === "score_agenda"),
    );
    const drawing = applyChoices(scored, "corp", ["draw"]);
    expect(drawing.pendingChoice!.source).toContain(
      "strategic_planning_group_draw",
    );
    expect(drawing.corp.hq).toHaveLength(0);
    const after = applyChoices(drawing, "corp", [
      drawing.pendingChoice!.options[0]!.id,
    ]);
    expect(after.corp.hq).toHaveLength(2);
    expect(after.pendingChoice).toBeUndefined();
    replay(f.before, after);
  });
  it.each(["side", "version", "option", "price", "target", "empty"])(
    "rejects %s drift atomically",
    (drift) => {
      const f = fixture([589]);
      const option = f.state.pendingChoice!.options.find(
        (o) => o.metadata?.targetServerId === "hq",
      )!;
      if (drift === "price") f.state.corp.credits = 0;
      if (drift === "target") f.state.corp.hq = [];
      const before = hashState(f.state);
      const action = offered(
        f.state,
        "corp",
        (a) => a.type === "resolve_choice",
      );
      const result = applyAction(f.state, {
        matchId: f.state.matchId,
        side: drift === "side" ? "runner" : "corp",
        actionId: action.actionId,
        clientKnownStateVersion:
          f.state.stateVersion - (drift === "version" ? 1 : 0),
        selectedChoices: {
          choiceId: f.state.pendingChoice!.choiceId,
          selectedOptionIds:
            drift === "empty" ? [] : [drift === "option" ? "bogus" : option.id],
        },
      });
      expect(result.ok).toBe(false);
      expect(hashState(result.state)).toBe(before);
      expect(result.state.corp.scoreArea).toContain(f.agenda);
    },
  );
});
