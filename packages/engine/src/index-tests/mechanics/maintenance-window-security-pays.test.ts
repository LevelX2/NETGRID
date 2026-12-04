import { describe, expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import {
  apply,
  applyChoices,
  onrV1Game,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  addCorpCardToHqForTest,
  addRezzedCorpIceForTest,
  addRezzedCorpRootForTest,
} from "../../test-fixtures/index-test-helpers";

function fixture() {
  const state = apply(
    onrV1Game("security-pays"),
    "corp",
    (a) => a.type === "mandatory_draw",
  );
  state.corp.credits = 5;
  const operation = addCorpCardToHqForTest(state, 690, "security_pays");
  return { state, operation };
}
function play(state: ReturnType<typeof fixture>["state"], operation: string) {
  return apply(
    state,
    "corp",
    (a) => a.type === "play_operation" && a.source === operation,
  );
}

describe("Security Pays", () => {
  it.each([
    "none",
    "rezzed",
    "hq",
    "archives",
    "root",
    "unrezzed",
    "revealed",
    "multiple",
  ])("applies the paid gain with %s ICE", (mode) => {
    const { state, operation } = fixture();
    if (mode === "hq") addCorpCardToHqForTest(state, 465, "hand_ice");
    if (mode === "archives") {
      const ice = addCorpCardToHqForTest(state, 465, "archived_ice");
      state.corp.hq = state.corp.hq.filter((id) => id !== ice);
      state.corp.archives.push(ice);
      state.cardInstances[ice]!.zone = { side: "corp", zone: "archives" };
    }
    if (mode === "root") {
      const root = addRezzedCorpRootForTest(state, 541, "r1", "unrezzed_root");
      state.cardInstances[root]!.rezzed = false;
      state.cardInstances[root]!.faceup = false;
    }
    if (["rezzed", "unrezzed", "revealed", "multiple"].includes(mode)) {
      const ice = addRezzedCorpIceForTest(state, 465, "hq", "secret_ice");
      if (mode !== "rezzed") state.cardInstances[ice]!.rezzed = false;
      if (mode === "unrezzed" || mode === "multiple")
        state.cardInstances[ice]!.faceup = false;
    }
    if (mode === "multiple") {
      const ice = addRezzedCorpIceForTest(state, 465, "r2", "second_ice");
      state.cardInstances[ice]!.rezzed = false;
      state.cardInstances[ice]!.faceup = false;
    }
    const before = structuredClone(state);
    const bonus = ["unrezzed", "revealed", "multiple"].includes(mode) ? 1 : 0;
    const offered = getLegalActions(state, "corp").find(
      (a) => a.type === "play_operation" && a.source === operation,
    );
    expect(offered?.payload?.gainCreditsAmount).toBe(4 + bonus);
    const after = play(state, operation);
    expect(after.corp.credits).toBe(5 - 1 + 4 + bonus);
    expect(after.corp.clicks).toBe(before.corp.clicks - 1);
    expect(validateGameState(after)).toEqual({ ok: true, errors: [] });
    expect(
      replayEvents(before, after.eventLog.slice(before.eventLog.length)),
    ).toMatchObject({ ok: true, actualFinalStateHash: hashState(after) });
    if (mode === "unrezzed" || mode === "multiple") {
      expect(JSON.stringify(getPlayerView(after, "runner"))).not.toContain(
        "secret_ice_465",
      );
      expect(
        JSON.stringify(after.eventLog.at(-1)?.publicPayload),
      ).not.toContain("secret_ice_465");
    }
  });
  it("rechecks the installed ICE condition for each played copy", () => {
    const { state, operation } = fixture();
    const second = addCorpCardToHqForTest(state, 690, "second_security_pays");
    const ice = addRezzedCorpIceForTest(state, 465, "rd", "changed_ice");
    state.cardInstances[ice]!.rezzed = false;
    state.cardInstances[ice]!.faceup = false;
    const first = play(state, operation);
    expect(first.corp.credits).toBe(9);
    first.cardInstances[ice]!.rezzed = true;
    first.cardInstances[ice]!.faceup = true;
    const after = play(first, second);
    expect(after.corp.credits).toBe(12);
  });
  it("revalidates costs and stale actions without partial gains", () => {
    const { state, operation } = fixture();
    const offered = getLegalActions(state, "corp").find(
      (a) => a.type === "play_operation" && a.source === operation,
    )!;
    const request = {
      matchId: state.matchId,
      side: "corp" as const,
      actionId: offered.actionId,
      clientKnownStateVersion: state.stateVersion,
    };
    expect(
      applyAction(state, {
        ...request,
        clientKnownStateVersion: state.stateVersion - 1,
      }).ok,
    ).toBe(false);
    state.corp.credits = 0;
    const beforeHash = hashState(state);
    expect(applyAction(state, request).ok).toBe(false);
    expect(hashState(state)).toBe(beforeHash);
    expect(
      getLegalActions(state, "corp").some(
        (a) => a.type === "play_operation" && a.source === operation,
      ),
    ).toBe(false);
  });
  it("resumes after the first investment choice and opens a second gain choice", () => {
    const { state, operation } = fixture();
    const ice = addRezzedCorpIceForTest(state, 465, "hq", "secret_ice");
    state.cardInstances[ice]!.rezzed = false;
    state.cardInstances[ice]!.faceup = false;
    addRezzedCorpRootForTest(state, 541, "r1", "investment_firm");
    const before = structuredClone(state);
    let next = play(state, operation);
    expect(next.pendingChoice?.options.some((o) => o.id === "redirect_0")).toBe(
      true,
    );
    next = applyChoices(next, "corp", ["redirect_0"]);
    expect(next.corp.credits).toBe(8);
    expect(next.pendingChoice?.options.some((o) => o.id === "redirect_0")).toBe(
      true,
    );
    next = applyChoices(next, "corp", ["redirect_0"]);
    expect(next.corp.credits).toBe(9);
    expect(next.pendingChoice).toBeUndefined();
    expect(
      replayEvents(before, next.eventLog.slice(before.eventLog.length)),
    ).toMatchObject({ ok: true, actualFinalStateHash: hashState(next) });
  });
});
