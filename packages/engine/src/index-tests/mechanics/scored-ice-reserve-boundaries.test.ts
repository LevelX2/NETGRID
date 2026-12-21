import { afterEach, expect, it, vi } from "vitest";
import { cardSpec as hourglass } from "../../../../cards/src/specs/maintenance-window/mw_c44_hourglass.card-spec";
import {
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import {
  apply,
  applyChoices,
  moveCorpCardToHq,
  toRunnerTurnFromCorpMain,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  scoredIceReserveFixture,
  scoreReserve,
  nextReserveTurn,
} from "../../test-fixtures/scored-ice-reserve-fixture";
import { removeFromAllZones } from "../../game/state/zone-mutation";
import { definitionFor } from "../../game/state/card-server-lookup";
import { reservedIceIds } from "../../game/install/corp-ice-reserve";
import { publicIceReserveChanges } from "../../game/events/public-ice-reserve-context";
import * as registry from "../../card-implementations/registry";
import type { GameState } from "@netgrid/shared";
import { corpBoardRunProjection } from "../../game/view/corp-board-run-projection";
import {
  prepareIceReserve,
  approachIceReserve,
  deployIceReserve,
} from "../../test-fixtures/ice-reserve-fixture";

const hourglassPrice = hourglass.engine.characteristics.numeric.rezCost;
it.each([
  [hourglassPrice, 0],
  [hourglassPrice - 1, 1],
])("projects automatic ICE credits (%i) before paying cash", (bits, cash) => {
  const f = scoredIceReserveFixture(705, [656]);
  const state = scoreReserve(f.state, f.source);
  const agenda = moveCorpCardToHq(state, 656);
  removeFromAllZones(state, agenda);
  state.corp.scoreArea.push(agenda);
  Object.assign(state.cardInstances[agenda]!, {
    zone: { side: "corp", zone: "scoreArea" },
    faceup: true,
    counters: { bit: bits },
    scoredAtStateVersion: state.stateVersion,
  });
  state.corp.credits = cash;
  const before = hashState(state);
  const q = JSON.parse(
    String(getLegalActions(state, "corp")[0]!.payload?.corpIceReserveQuoteJson),
  );
  expect(
    q.targets.find(
      (t: { serverId: string; targetId: string }) =>
        t.serverId === "hq" && t.targetId === f.targets[0],
    ),
  ).toMatchObject({ complete: true, rezCredits: cash });
  expect(hashState(state)).toBe(before);
  if (cash > 0) {
    state.corp.credits = cash - 1;
    const short = JSON.parse(
      String(
        getLegalActions(state, "corp")[0]!.payload?.corpIceReserveQuoteJson,
      ),
    );
    expect(
      short.targets.find(
        (t: { serverId: string; targetId: string }) =>
          t.serverId === "hq" && t.targetId === f.targets[0],
      ),
    ).toMatchObject({ complete: false, reason: "ice_rez_unfunded" });
  }
});

afterEach(() => vi.restoreAllMocks());
function installOuterLayers(
  state: GameState,
  excluded: string[],
  count: number,
) {
  for (let i = 0; i < count; i++) {
    const id = Object.values(state.cardInstances).find(
      (c) =>
        c.definitionId === 491 &&
        !excluded.includes(c.instanceId) &&
        c.zone.zone !== "serverIce",
    )!.instanceId;
    removeFromAllZones(state, id);
    state.corp.hq.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "hq" };
    state = apply(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === id &&
        a.payload?.serverId === "hq",
    );
  }
  return state;
}
it.each([
  ["installed", 0],
  ["installed", 5],
  ["corp_score_area", 0],
  ["corp_score_area", 5],
] as const)(
  "combines action preparation at %s with start-turn deployment and discount %i",
  (availability, discount) => {
    const sourceDefinition = availability === "installed" ? 1229 : 1243;
    const original = registry.cardImplementationForDefinitionId;
    vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
      (id) => {
        const impl = original(id);
        return id === sourceDefinition
          ? {
              ...impl!,
              corpIceReserve: {
                ...impl!.corpIceReserve!,
                availability,
                preparation: "action",
                prepareActions: 2,
                capacity: 2,
                installWindow: "start_of_owner_turn",
                installDiscount: discount,
              },
            }
          : impl;
      },
    );
    const f = scoredIceReserveFixture(491, [1229]);
    let state = installOuterLayers(f.state, f.targets, 3);
    const source =
      availability === "installed" ? moveCorpCardToHq(state, 1229) : f.source;
    if (availability === "installed") {
      state = apply(
        state,
        "corp",
        (a) =>
          a.type === "install_card" &&
          a.source === source &&
          a.payload?.serverId === "new_remote",
      );
      state = apply(
        state,
        "corp",
        (a) => a.type === "rez_card" && a.source === source,
      );
    } else state = scoreReserve(state, source);
    expect(state.pendingChoice).toBeUndefined();
    const before = structuredClone(state);
    for (const id of f.targets.slice(0, 2)) {
      const a = getLegalActions(state, "corp").find(
        (a) =>
          a.payload?.corpIceReserveAction === "prepare" &&
          a.source === source &&
          a.payload.targetCardId === id,
      )!;
      const q = JSON.parse(String(a.payload?.corpIceReserveQuoteJson));
      expect(q).toMatchObject({
        availability,
        prepareActions: 2,
        capacity: 2,
        currentClicks: 2,
      });
      expect(
        q.targets.find((t: { serverId: string }) => t.serverId === "hq"),
      ).toMatchObject({
        complete: true,
        installCredits: Math.max(0, 3 - discount),
      });
      const clicks = state.corp.clicks;
      state = apply(state, "corp", (o) => o.actionId === a.actionId);
      expect(state.corp.clicks).toBe(clicks - 2);
    }
    expect(
      getLegalActions(state, "corp").some(
        (a) =>
          a.payload?.corpIceReserveAction === "prepare" && a.source === source,
      ),
    ).toBe(false);
    state = nextReserveTurn(state);
    const option = state.pendingChoice!.options.find(
      (o) => o.value === f.targets[0] && o.metadata?.targetServerId === "hq",
    )!;
    const price = Math.max(0, 3 - discount),
      credits = state.corp.credits;
    expect(option.metadata?.creditCost).toBe(price);
    const q = JSON.parse(
      String(
        getLegalActions(state, "corp")[0]!.payload?.corpIceReserveQuoteJson,
      ),
    );
    expect(
      q.targets.find((t: { optionId: string }) => t.optionId === option.id),
    ).toMatchObject({ complete: true, currentCredits: price });
    state = applyChoices(state, "corp", [option.id]);
    expect(state.corp.credits).toBe(credits - price);
    expect(state.corp.servers.find((s) => s.id === "hq")!.ice.at(-1)).toBe(
      f.targets[0],
    );
    expect(reservedIceIds(state, source)).toEqual([f.targets[1]]);
    expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
    const replay = replayEvents(
      before,
      state.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
  },
);
it("offers every stocked target when capacity two is combined with the existing run window", () => {
  const original = registry.cardImplementationForDefinitionId;
  vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
    (id) => {
      const impl = original(id);
      return id === 1229
        ? {
            ...impl!,
            corpIceReserve: { ...impl!.corpIceReserve!, capacity: 2 },
          }
        : impl;
    },
  );
  const f = scoredIceReserveFixture(491, [1229]),
    source = moveCorpCardToHq(f.state, 1229);
  let state = prepareIceReserve(f.state, source, f.targets[0]!);
  state = apply(
    state,
    "corp",
    (a) =>
      a.payload?.corpIceReserveAction === "prepare" &&
      a.source === source &&
      a.payload.targetCardId === f.targets[1],
  );
  state = approachIceReserve(state);
  expect(
    state
      .pendingChoice!.options.filter((o) => o.value !== "decline")
      .map((o) => o.value)
      .sort(),
  ).toEqual(f.targets.slice(0, 2).sort());
  state = deployIceReserve(state, f.targets[1]!);
  expect(reservedIceIds(state, source)).toEqual([f.targets[0]]);
  expect(state.corp.servers.find((s) => s.id === "hq")!.ice[0]).toBe(
    f.targets[1],
  );
});
it("orders two scored copies independently, consumes each only once and keeps a declined copy", () => {
  const f = scoredIceReserveFixture();
  let state = applyChoices(scoreReserve(f.state, f.source), "corp", [
    f.targets[0]!,
  ]);
  const second = moveCorpCardToHq(state, 1243);
  state = applyChoices(scoreReserve(state, second), "corp", [f.targets[1]!]);
  const before = structuredClone(state);
  state = nextReserveTurn(state);
  expect(state.pendingChoice?.source).toMatch(/^corp_start.order:/);
  const order = state.pendingChoice!.options.find((o) => o.value === second)!;
  state = applyChoices(state, "corp", [order.id]);
  expect(state.pendingChoice?.sourceCardInstanceId).toBe(second);
  state = applyChoices(state, "corp", ["decline"]);
  expect(state.pendingChoice?.sourceCardInstanceId).toBe(f.source);
  const option = state.pendingChoice!.options.find(
    (o) => o.value === f.targets[0] && o.metadata?.targetServerId === "hq",
  )!;
  state = applyChoices(state, "corp", [option.id]);
  expect(state.pendingChoice).toBeUndefined();
  expect(reservedIceIds(state, f.source)).toEqual([]);
  expect(reservedIceIds(state, second)).toEqual([f.targets[1]]);
  const replay = replayEvents(
    before,
    state.eventLog.slice(before.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(state));
});
it("rederives all receivers after outer installation and does not grant HQ-only placement", () => {
  const f = scoredIceReserveFixture(1223, [89, 622]);
  let state = f.state;
  const inner = moveCorpCardToHq(state, 89),
    relative = moveCorpCardToHq(state, 622);
  for (const id of [inner, relative]) {
    state = apply(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === id &&
        a.payload?.serverId === "hq",
    );
    // Authored initial receiver board; actual reserve installation and rez follow below.
    Object.assign(state.cardInstances[id]!, { faceup: true, rezzed: true });
  }
  state = applyChoices(scoreReserve(state, f.source), "corp", [f.targets[0]!]);
  state = nextReserveTurn(state);
  const options = state.pendingChoice!.options.filter(
    (o) => o.value === f.targets[0] && o.metadata?.targetServerId === "hq",
  );
  expect(options).toHaveLength(1);
  expect(options[0]!.metadata?.iceInstallIndex).toBe(2);
  const q = JSON.parse(
    String(getLegalActions(state, "corp")[0]!.payload?.corpIceReserveQuoteJson),
  );
  const target = q.targets.find(
    (t: { optionId: string }) => t.optionId === options[0]!.id,
  );
  expect(target.complete).toBe(true);
  state = applyChoices(state, "corp", [options[0]!.id]);
  expect(state.pendingChoice).toBeUndefined();
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  state = toRunnerTurnFromCorpMain(state);
  state = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  );
  state = apply(
    state,
    "corp",
    (a) => a.type === "rez_ice" && a.source === f.targets[0],
  );
  expect(target.after).toEqual(corpBoardRunProjection(state));
  const minotaur = target.after.servers
    .find((s: { id: string }) => s.id === "hq")
    .ice.find((c: { instanceId: string }) => c.instanceId === inner);
  expect(minotaur.effectiveRunQuote.subroutines.length).toBeGreaterThan(0);
});
it("retains normal agenda difficulty modifiers for this Asset agenda", () => {
  const f = scoredIceReserveFixture(491, [586]);
  let state = apply(
    f.state,
    "corp",
    (a) =>
      a.type === "install_card" &&
      a.source === f.source &&
      a.payload?.serverId === "new_remote",
  );
  const server = state.cardInstances[f.source]!.zone;
  if (server.side !== "corp" || server.zone !== "serverRoot")
    throw Error("fixture_fort_missing");
  const region = moveCorpCardToHq(state, 586);
  state = apply(
    state,
    "corp",
    (a) =>
      a.type === "install_card" &&
      a.source === region &&
      a.payload?.serverId === server.serverId,
  );
  expect(state.cardInstances[region]!.rezzed).toBe(true);
  for (let i = 0; i < 2; i++)
    state = apply(
      state,
      "corp",
      (a) => a.type === "advance_card" && a.source === f.source,
    );
  expect(
    getLegalActions(state, "corp").some(
      (a) => a.type === "score_agenda" && a.source === f.source,
    ),
  ).toBe(false);
  state = apply(
    state,
    "corp",
    (a) => a.type === "advance_card" && a.source === f.source,
  );
  state = apply(
    state,
    "corp",
    (a) => a.type === "score_agenda" && a.source === f.source,
  );
  expect(state.pendingChoice?.source).toBe("corp.ice_reserve_score");
});
it.each(["none", "hq", "archives"] as const)(
  "offers only eligible ICE with %s as the only stocked source",
  (pickZone) => {
    const f = scoredIceReserveFixture();
    // Author only source zones; the actual score and resolution use LegalActions.
    for (const id of [...f.state.corp.hq, ...f.state.corp.archives]) {
      if (definitionFor(f.state, id).type !== "ice") continue;
      removeFromAllZones(f.state, id);
      f.state.corp.rd.push(id);
      f.state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
    }
    const candidate = f.targets[0]!;
    if (pickZone !== "none") {
      removeFromAllZones(f.state, candidate);
      f.state.corp[pickZone].push(candidate);
      f.state.cardInstances[candidate]!.zone = { side: "corp", zone: pickZone };
    }
    let state = scoreReserve(f.state, f.source);
    if (pickZone === "none") {
      expect(state.pendingChoice).toMatchObject({
        source: "corp.ice_reserve_score",
        minSelections: 0,
        maxSelections: 0,
        options: [],
      });
      state = applyChoices(state, "corp", []);
      expect(state.pendingChoice).toBeUndefined();
      expect(reservedIceIds(state, f.source)).toEqual([]);
      return;
    }
    expect(state.pendingChoice).toMatchObject({
      minSelections: 0,
      maxSelections: 1,
      options: [
        { id: candidate, metadata: { iceReserveSourceZone: pickZone } },
      ],
    });
    state = applyChoices(state, "corp", [candidate]);
    expect(reservedIceIds(state, f.source)).toEqual([candidate]);
    expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  },
);
it("does not prepare a stolen agenda", () => {
  const f = scoredIceReserveFixture();
  let state = apply(
    f.state,
    "corp",
    (a) =>
      a.type === "install_card" &&
      a.source === f.source &&
      a.payload?.serverId === "new_remote",
  );
  const server = state.cardInstances[f.source]!.zone;
  if (server.side !== "corp" || server.zone !== "serverRoot")
    throw Error("fixture_fort_missing");
  state = toRunnerTurnFromCorpMain(state);
  const before = structuredClone(state);
  state = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === server.serverId,
  );
  for (
    let i = 0;
    i < 12 &&
    !getLegalActions(state, "runner").some((a) => a.type === "steal_agenda");
    i++
  ) {
    if (state.pendingChoice)
      state = applyChoices(state, state.pendingChoice.side, [
        state.pendingChoice.options.find(
          (o) => o.value === f.source || o.id === f.source,
        )!.id,
      ]);
    else if (
      getLegalActions(state, "runner").some((a) => a.type === "access_card")
    )
      state = apply(state, "runner", (a) => a.type === "access_card");
    else if (
      getLegalActions(state, "corp").some((a) => a.type === "decline_rez")
    )
      state = apply(state, "corp", (a) => a.type === "decline_rez");
    else state = apply(state, "runner", (a) => a.type === "continue_run");
  }
  state = apply(state, "runner", (a) => a.type === "steal_agenda");
  expect(state.runner.scoreArea).toContain(f.source);
  expect(state.pendingChoice?.source).not.toBe("corp.ice_reserve_score");
  expect(reservedIceIds(state, f.source)).toEqual([]);
  expect(state.cardInstances[f.targets[0]!]!.faceup).toBe(false);
  const replay = replayEvents(
    before,
    state.eventLog.slice(before.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(state));
});
it("returns stock on any score-area departure through the common movement and public-result owners", () => {
  const f = scoredIceReserveFixture();
  const before = applyChoices(
    scoreReserve(f.state, f.source),
    "corp",
    f.targets.slice(0, 2),
  );
  const after = structuredClone(before);
  removeFromAllZones(after, f.source);
  after.runner.scoreArea.push(f.source);
  Object.assign(after.cardInstances[f.source]!, {
    controller: "runner",
    zone: { side: "runner", zone: "scoreArea" },
  });
  const changes = publicIceReserveChanges(
    before,
    after,
    getLegalActions(before, "corp")[0]!,
  );
  expect(changes).toEqual(
    f.targets.slice(0, 2).map(() => ({
      status: "score_returned",
      sourceDefinitionId: 1243,
      targetDefinitionId: 491,
    })),
  );
  expect(after.corp.archives).toEqual(
    expect.arrayContaining(f.targets.slice(0, 2)),
  );
  expect(reservedIceIds(after, f.source)).toEqual([]);
  expect(validateGameState(after)).toEqual({ ok: true, errors: [] });
  for (const side of ["corp", "runner"] as const)
    expect(JSON.stringify(getPlayerView(after, side))).not.toContain(
      '"iceReserve":',
    );
});
