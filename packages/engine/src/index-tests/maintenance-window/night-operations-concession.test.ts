import { describe, expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  validateGameState,
} from "../../index";
import {
  moveRunnerCardCopyToGrip,
  putCorpRootInRemote,
  removeEverywhere,
  scoreCorpAgendaForTest,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  CONCESSION,
  EXTRACTION,
  NETWORKED_CENTER,
  RESEARCH_BUNKER,
  WASHINGTON,
  COMPETITOR,
  concessionFixture,
  concessionIncome,
  scoreConcession,
  apply,
  offer,
  assertReplay,
  endTurn,
} from "../../test-fixtures/night-operations-concession";

// Existing owners: activated source validation -> action costs -> gain_credits;
// effectiveAgendaDifficulty and normalized subtype modifiers own all discounts.
describe("Night Operations Concession", () => {
  it("only offers income after scoring and pays each action once, without an automatic payout", () => {
    const f = concessionFixture();
    expect(concessionIncome(f.state)).toHaveLength(0);
    let state = apply(
      f.state,
      offer(
        f.state,
        "corp",
        (a) =>
          a.type === "install_card" &&
          a.source === f.source &&
          a.payload?.serverId === "new_remote",
      ),
    );
    expect(concessionIncome(state)).toHaveLength(0);
    expect(
      JSON.stringify(getPlayerView(state, "runner").servers),
    ).not.toContain("Night Operations Concession");
    state.cardInstances[f.source]!.advancementCounters = 3;
    const before = state;
    const cash = state.corp.credits;
    const clicks = state.corp.clicks;
    state = apply(
      state,
      offer(
        state,
        "corp",
        (a) => a.type === "score_agenda" && a.source === f.source,
      ),
    );
    expect(state.corp.credits).toBe(cash);
    expect(state.corp.clicks).toBe(clicks);
    expect(getPlayerView(state, "corp").own.agendaPoints).toBe(1);
    expect(state.corp.scoreArea).toContain(f.source);
    expect(state.cardInstances[f.source]?.zone).toEqual({ side: "corp", zone: "scoreArea" });
    expect(concessionIncome(state)).toHaveLength(1);
    expect(concessionIncome(state)[0]?.source).toBe(f.source);
    state = apply(state, concessionIncome(state)[0]!);
    expect(state.corp.credits).toBe(cash + 2);
    expect(state.corp.clicks).toBe(clicks - 1);
    expect(concessionIncome(state)[0]?.source).toBe(f.source);
    state = apply(state, concessionIncome(state)[0]!);
    expect(state.corp.credits).toBe(cash + 4);
    expect(state.corp.clicks).toBe(clicks - 2);
    expect(concessionIncome(state)).toHaveLength(0);
    state = endTurn(state, "corp");
    expect(concessionIncome(state)).toHaveLength(0);
    state = endTurn(state, "runner");
    expect(state.corp.credits).toBe(cash + 4);
    expect(concessionIncome(state)).toHaveLength(1);
    assertReplay(before, state);
  });

  it("keeps copies independent and rejects stale, wrong-side, wrong-window and missing-source actions atomically", () => {
    const f = scoreConcession();
    const second = scoreCorpAgendaForTest(f.state, CONCESSION);
    const before = structuredClone(f.state);
    expect(concessionIncome(before)).toHaveLength(2);
    const action = concessionIncome(before).find((a) => a.source === second)!;
    const after = apply(before, action);
    expect(after.corp.credits).toBe(before.corp.credits + 2);
    expect(after.corp.clicks).toBe(before.corp.clicks - 1);
    assertReplay(before, after);
    const request = {
      matchId: before.matchId,
      side: "corp" as const,
      actionId: action.actionId,
      clientKnownStateVersion: before.stateVersion,
    };
    expect(applyAction(before, { ...request, side: "runner" }).ok).toBe(false);
    expect(applyAction(after, request).ok).toBe(false);
    const noClicks = structuredClone(before);
    noClicks.corp.clicks = 0;
    const outsideWindow = endTurn(before, "corp");
    const removed = structuredClone(before);
    removeEverywhere(removed, second);
    removed.corp.archives.push(second);
    removed.cardInstances[second]!.zone = { side: "corp", zone: "archives" };
    for (const invalid of [noClicks, outsideWindow, removed]) {
      const hash = hashState(invalid);
      expect(
        applyAction(invalid, {
          ...request,
          clientKnownStateVersion: invalid.stateVersion,
        }).ok,
      ).toBe(false);
      expect(hashState(invalid)).toBe(hash);
    }
    expect(validateGameState(after).ok).toBe(true);
  });

  it.each([
    [0, undefined, true, 3],
    [1, undefined, true, 2],
    [0, NETWORKED_CENTER, true, 2],
    [1, NETWORKED_CENTER, true, 1],
    [2, NETWORKED_CENTER, true, 0],
    [3, NETWORKED_CENTER, true, 0],
    [1, NETWORKED_CENTER, false, 2],
    [0, RESEARCH_BUNKER, true, 3],
    [1, WASHINGTON, true, 1],
  ] as const)(
    "shares Gray-Ops discounts and the zero floor: %s global, %s region, local %s",
    (globalCount, region, local, expected) => {
      const { state } = concessionFixture();
      const source = putCorpRootInRemote(state, CONCESSION);
      for (let n = 0; n < globalCount; n++)
        scoreCorpAgendaForTest(state, EXTRACTION);
      if (region) {
        const regionId = putCorpRootInRemote(state, region);
        Object.assign(state.cardInstances[regionId]!, {
          rezzed: true,
          faceup: true,
        });
        if (!local) {
          removeEverywhere(state, regionId);
          state.corp.servers.push({
            id: "r2",
            kind: "remote",
            label: "Remote 2",
            ice: [],
            root: [regionId],
          });
          state.cardInstances[regionId]!.zone = {
            side: "corp",
            zone: "serverRoot",
            serverId: "r2",
          };
        }
      }
      const visible = getPlayerView(state, "corp")
        .servers.find((s) => s.id === "r1")!
        .root.find((c) => c.instanceId === source)!;
      expect(visible).toMatchObject({
        subtypes: ["gray_ops"],
        advancementRequirement: expected,
      });
      if (expected > 0) {
        state.cardInstances[source]!.advancementCounters = expected - 1;
        expect(
          getLegalActions(state, "corp").some(
            (a) => a.type === "score_agenda" && a.source === source,
          ),
        ).toBe(false);
      }
      state.cardInstances[source]!.advancementCounters = expected;
      const after = apply(
        state,
        offer(
          state,
          "corp",
          (a) => a.type === "score_agenda" && a.source === source,
        ),
      );
      expect(after.corp.scoreArea).toContain(source);
      expect(after.corp.credits).toBe(state.corp.credits);
      expect(concessionIncome(after)).toHaveLength(1);
      assertReplay(state, after);
    },
  );

  it("steals only the point, enables Desperate Competitor in that Runner turn and expires the condition", () => {
    const f = concessionFixture();
    const source = putCorpRootInRemote(f.state, CONCESSION);
    const competitor = moveRunnerCardCopyToGrip(f.state, COMPETITOR);
    let state = endTurn(f.state, "corp");
    const before = state;
    const cash = state.runner.credits;
    const canPlay = () =>
      getLegalActions(state, "runner").some(
        (a) => a.type === "play_event" && a.source === competitor,
      );
    expect(canPlay()).toBe(false);
    state = apply(
      state,
      offer(
        state,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === "r1",
      ),
    );
    for (let i = 0; state.run && i < 20; i++) {
      state = apply(
        state,
        offer(state, state.activeSide, (a) =>
          ["continue_run", "access_card", "steal_agenda"].includes(a.type),
        ),
      );
    }
    expect(state.run).toBeUndefined();
    expect(state.runner.scoreArea).toContain(source);
    expect(getPlayerView(state, "runner").own.agendaPoints).toBe(1);
    expect(state.runner.credits).toBe(cash);
    expect(
      getLegalActions(state, "runner").some((a) => a.source === source),
    ).toBe(false);
    expect(canPlay()).toBe(true);
    const played = apply(
      state,
      offer(
        state,
        "runner",
        (a) => a.type === "play_event" && a.source === competitor,
      ),
    );
    expect(getPlayerView(played, "runner").own.agendaPoints).toBe(2);
    assertReplay(before, played);
    state = endTurn(endTurn(state, "runner"), "corp");
    expect(canPlay()).toBe(false);
    expect(concessionIncome(state)).toHaveLength(0);
    assertReplay(before, state);
  });
});
