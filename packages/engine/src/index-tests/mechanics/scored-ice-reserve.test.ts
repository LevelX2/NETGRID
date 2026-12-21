import { expect, it } from "vitest";
import type {
  CorpIceReserveQuote,
  GameState,
  PlayerAction,
} from "@netgrid/shared";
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
  moveCorpCardCopyToHq,
  moveCorpCardToHq,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  scoredIceReserveFixture,
  scoreReserve,
  nextReserveTurn,
} from "../../test-fixtures/scored-ice-reserve-fixture";
import { removeFromAllZones } from "../../game/state/zone-mutation";
import {
  toPublicEvent,
  toPublicEventForSide,
} from "../../game/view/public-event-view";
import { definitionFor } from "../../game/state/card-server-lookup";
import { reservedIceIds } from "../../game/install/corp-ice-reserve";

it.each([0, 1, 2])(
  "scores and stores exactly %s inactive ICE without exposing unselected Archives",
  (count) => {
    const f = scoredIceReserveFixture(),
      before = structuredClone(f.state);
    let state = scoreReserve(f.state, f.source);
    expect(state.pendingChoice).toMatchObject({
      source: "corp.ice_reserve_score",
      minSelections: 0,
      maxSelections: 2,
    });
    const runner = JSON.stringify(getPlayerView(state, "runner"));
    expect(runner).not.toContain(f.targets[0]);
    state = applyChoices(state, "corp", f.targets.slice(0, count));
    expect(reservedIceIds(state, f.source)).toEqual(
      f.targets.slice(0, count).sort(),
    );
    expect(state.pendingChoice).toBeUndefined();
    for (const id of f.targets.slice(0, count)) {
      expect(state.cardInstances[id]).toMatchObject({
        faceup: true,
        rezzed: false,
        zone: { side: "special", zone: "set_aside" },
      });
      expect(state.corp.archives).not.toContain(id);
      expect(getLegalActions(state, "corp").some((a) => a.source === id)).toBe(
        false,
      );
    }
    expect(state.cardInstances[f.targets[2]!]!.faceup).toBe(false);
    expect(JSON.stringify(getPlayerView(state, "runner"))).not.toContain(
      f.targets[2],
    );
    expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
    const replay = replayEvents(
      before,
      state.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
  },
);

it.each([0, 1, 2, 3])(
  "installs outermost with normal cost minus two at %s existing ICE, separately from rez",
  (count) => {
    const f = scoredIceReserveFixture();
    let state = f.state;
    for (let i = 0; i < count; i++) {
      const id = Object.values(state.cardInstances).find(
        (c) =>
          c.definitionId === 491 &&
          !f.targets.includes(c.instanceId) &&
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
    const before = structuredClone(state);
    state = scoreReserve(state, f.source);
    state = applyChoices(state, "corp", f.targets.slice(0, 2));
    state = nextReserveTurn(state);
    expect(state.pendingChoice?.source).toBe("corp_start.ice_reserve");
    const option = state.pendingChoice!.options.find(
      (o) => o.value === f.targets[0] && o.metadata?.targetServerId === "hq",
    )!;
    expect(option.metadata).toMatchObject({
      creditCost: Math.max(0, count - 2),
      iceInstallIndex: count,
      installDiscount: 2,
    });
    const credits = state.corp.credits,
      clicks = state.corp.clicks;
    state = applyChoices(state, "corp", [option.id]);
    expect(state.corp.credits).toBe(credits - Math.max(0, count - 2));
    expect(state.corp.clicks).toBe(clicks);
    expect(state.corp.servers.find((s) => s.id === "hq")!.ice.at(-1)).toBe(
      f.targets[0],
    );
    expect(state.cardInstances[f.targets[0]!]!.rezzed).toBe(false);
    expect(state.cardInstances[f.targets[0]!]!.publiclyKnownInstallation).toBe(
      true,
    );
    expect(reservedIceIds(state, f.source)).toEqual([f.targets[1]]);
    expect(state.pendingChoice).toBeUndefined();
    expect(state.phase).toBe("corp_draw_phase");
    state = apply(state, "corp", (a) => a.type === "mandatory_draw");
    expect(
      getLegalActions(state, "corp").some(
        (a) =>
          a.payload?.corpIceReserveAction === "prepare" &&
          a.source === f.source,
      ),
    ).toBe(false);
    const replay = replayEvents(
      before,
      state.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
  },
);
it("rejects excess, duplicate and stale choices without partial movement and preserves stock on decline", () => {
  const f = scoredIceReserveFixture();
  let state = scoreReserve(f.state, f.source);
  const a = getLegalActions(state, "corp").find(
    (a) => a.type === "resolve_choice",
  )!;
  for (const ids of [f.targets, [f.targets[0]!, f.targets[0]!]]) {
    const r = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: a.actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: {
        choiceId: state.pendingChoice!.choiceId,
        selectedOptionIds: ids,
      },
    });
    expect(r.ok).toBe(false);
    expect(reservedIceIds(state, f.source)).toEqual([]);
  }
  state = applyChoices(state, "corp", f.targets.slice(0, 2));
  const stale = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: a.actionId,
    clientKnownStateVersion: a.expiresAtStateVersion,
  });
  expect(stale.ok).toBe(false);
  state = nextReserveTurn(state);
  const credits = state.corp.credits;
  state = applyChoices(state, "corp", ["decline"]);
  expect(state.corp.credits).toBe(credits);
  expect(reservedIceIds(state, f.source)).toHaveLength(2);
  expect(state.pendingChoice).toBeUndefined();
});
it("returns only remaining stock on source departure, without trashing installed ICE", () => {
  const f = scoredIceReserveFixture();
  let state = applyChoices(
    scoreReserve(f.state, f.source),
    "corp",
    f.targets.slice(0, 2),
  );
  state = nextReserveTurn(state);
  const option = state.pendingChoice!.options.find(
    (o) =>
      o.value === f.targets[0] && o.metadata?.targetServerId === "new_remote",
  )!;
  state = applyChoices(state, "corp", [option.id]);
  removeFromAllZones(state, f.source);
  state.corp.archives.push(f.source);
  state.cardInstances[f.source]!.zone = { side: "corp", zone: "archives" };
  expect(state.corp.archives).toContain(f.targets[1]);
  expect(state.cardInstances[f.targets[1]!]!.faceup).toBe(true);
  expect(state.cardInstances[f.targets[0]!]!.zone.zone).toBe("serverIce");
  expect(reservedIceIds(state, f.source)).toEqual([]);
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
});

type ReserveZone = "hq" | "archives" | "rd";

/** Author the offered zones before scoring; all scoring/selection is native. */
function moveCorpFixtureCard(state: GameState, id: string, zone: ReserveZone) {
  removeFromAllZones(state, id);
  state.corp[zone].push(id);
  Object.assign(state.cardInstances[id]!, {
    zone: { side: "corp", zone },
    faceup: false,
    rezzed: false,
  });
}

function mixedScorePool() {
  const f = scoredIceReserveFixture(491, [705, 89]);
  const fourth = Object.values(f.state.cardInstances).find(
    (card) => card.definitionId === 491 && !f.targets.includes(card.instanceId),
  )!.instanceId;
  const hq = f.targets.slice(0, 2);
  const archives = [f.targets[2]!, fourth];
  const hiddenHq = Object.values(f.state.cardInstances).find(
    (card) => card.definitionId === 705,
  )!.instanceId;
  const hiddenArchives = Object.values(f.state.cardInstances).find(
    (card) => card.definitionId === 89,
  )!.instanceId;
  for (const id of [...hq, hiddenHq]) moveCorpFixtureCard(f.state, id, "hq");
  for (const id of [...archives, hiddenArchives])
    moveCorpFixtureCard(f.state, id, "archives");
  return { ...f, hq, archives, hiddenHq, hiddenArchives };
}

it.each([
  { hqCount: 0, archivesCount: 0 },
  { hqCount: 1, archivesCount: 0 },
  { hqCount: 0, archivesCount: 1 },
  { hqCount: 2, archivesCount: 0 },
  { hqCount: 0, archivesCount: 2 },
  { hqCount: 1, archivesCount: 1 },
])(
  "scores Delta and stores $hqCount HQ and $archivesCount Archives ICE in one optional choice",
  ({ hqCount, archivesCount }) => {
    const f = mixedScorePool();
    const before = structuredClone(f.state);
    let state = scoreReserve(f.state, f.source);
    const corpChoice = getPlayerView(state, "corp").pendingChoice;
    expect(corpChoice).toMatchObject({
      source: "corp.ice_reserve_score",
      minSelections: 0,
      maxSelections: 2,
    });
    const hqOption = corpChoice!.options.find((o) => o.id === f.hq[0])!;
    const archivesOption = corpChoice!.options.find(
      (o) => o.id === f.archives[0],
    )!;
    expect(hqOption.label).toBe(archivesOption.label);
    expect(hqOption.id).not.toBe(archivesOption.id);
    expect(hqOption.metadata?.iceReserveSourceZone).toBe("hq");
    expect(archivesOption.metadata?.iceReserveSourceZone).toBe("archives");
    const quote = JSON.parse(
      String(
        getLegalActions(state, "corp").find(
          (action) => action.type === "resolve_choice",
        )!.payload?.corpIceReserveQuoteJson,
      ),
    ) as CorpIceReserveQuote;
    expect(quote).toMatchObject({ context: "score_prepare", capacity: 2 });
    expect(quote.targets).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ optionId: hqOption.id, sourceZone: "hq" }),
        expect.objectContaining({
          optionId: archivesOption.id,
          sourceZone: "archives",
        }),
      ]),
    );

    const runnerBefore = JSON.stringify(getPlayerView(state, "runner"));
    const publicOpening = state.eventLog.at(-1)!.publicPayload;
    expect(publicOpening.iceReserveChanges).toContainEqual({
      status: "preparation_opened",
      sourceDefinitionId: 1243,
      preparation: { sources: "hq_or_archives", capacity: 2 },
    });
    for (const id of [...f.hq, ...f.archives, f.hiddenHq, f.hiddenArchives]) {
      expect(runnerBefore).not.toContain(id);
      expect(JSON.stringify(publicOpening)).not.toContain(id);
    }

    const chosen = [
      ...f.hq.slice(0, hqCount),
      ...f.archives.slice(0, archivesCount),
    ];
    state = applyChoices(state, "corp", chosen);
    expect(state.pendingChoice).toBeUndefined();
    expect(reservedIceIds(state, f.source)).toEqual([...chosen].sort());
    for (const id of chosen) {
      expect(state.corp.hq).not.toContain(id);
      expect(state.corp.archives).not.toContain(id);
      expect(state.cardInstances[id]).toMatchObject({
        faceup: true,
        rezzed: false,
        zone: { side: "special", zone: "set_aside" },
      });
      expect(getLegalActions(state, "corp").some((a) => a.source === id)).toBe(
        false,
      );
    }
    const result = state.eventLog.at(-1)!.publicPayload;
    expect(result.iceReserveChanges).toEqual(
      chosen.length
        ? chosen.map(() => ({
            status: "score_prepared",
            sourceDefinitionId: 1243,
            targetDefinitionId: 491,
          }))
        : [{ status: "preparation_declined", sourceDefinitionId: 1243 }],
    );
    // No origin metadata or private candidate identities in the public replay
    // envelope or the opponent's received state, even for unique hidden ICE.
    const replayEventsForWindow = state.eventLog.slice(before.eventLog.length);
    const publicReplay = JSON.stringify({
      publicEvents: replayEventsForWindow.map(toPublicEvent),
      runnerEvents: replayEventsForWindow.map((event) =>
        toPublicEventForSide(event, "runner"),
      ),
    });
    const runnerAfter = JSON.stringify(getPlayerView(state, "runner"));
    for (const id of [
      ...f.hq,
      ...f.archives,
      f.hiddenHq,
      f.hiddenArchives,
    ].filter((id) => !chosen.includes(id))) {
      expect(state.cardInstances[id]!.faceup).toBe(false);
      expect(runnerAfter).not.toContain(id);
      expect(publicReplay).not.toContain(id);
    }
    for (const id of [f.hiddenHq, f.hiddenArchives]) {
      const title = definitionFor(state, id).title;
      expect(runnerBefore).not.toContain(title);
      expect(runnerAfter).not.toContain(title);
      expect(publicReplay).not.toContain(title);
    }
    expect(runnerAfter).not.toContain("iceReserveSourceZone");
    expect(publicReplay).not.toContain("iceReserveSourceZone");
    expect(publicReplay).not.toContain('"privatePayload":');
    expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
    const replay = replayEvents(before, replayEventsForWindow);
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
  },
);

it("does not accept duplicate mixed picks, a forged choice, an ineligible zone or a non-ICE", () => {
  const f = mixedScorePool();
  const inRd = Object.values(f.state.cardInstances).find(
    (card) =>
      card.definitionId === 491 &&
      ![...f.hq, ...f.archives].includes(card.instanceId),
  )!.instanceId;
  moveCorpFixtureCard(f.state, inRd, "rd");
  const inHqNonIce = moveCorpCardCopyToHq(f.state, 1243);
  const state = scoreReserve(f.state, f.source);
  const legal = getLegalActions(state, "corp").find(
    (action) => action.type === "resolve_choice",
  )!;
  const choice = state.pendingChoice!;
  expect(choice.options.some((option) => option.id === inRd)).toBe(false);
  expect(choice.options.some((option) => option.id === inHqNonIce)).toBe(false);
  const before = hashState(state);
  const command: PlayerAction = {
    matchId: state.matchId,
    side: "corp",
    actionId: legal.actionId,
    clientKnownStateVersion: state.stateVersion,
    selectedChoices: {
      choiceId: choice.choiceId,
      selectedOptionIds: [f.hq[0]!],
    },
  };
  const choices = [
    { ...command, side: "runner" as const },
    { ...command, clientKnownStateVersion: state.stateVersion - 1 },
    {
      ...command,
      selectedChoices: {
        ...command.selectedChoices!,
        choiceId: "forged-choice",
      },
    },
    ...[
      [f.hq[0]!, f.hq[0]!],
      [f.hq[0]!, f.hq[1]!, f.archives[0]!],
      [f.hq[0]!, inRd],
      [f.archives[0]!, inHqNonIce],
    ].map((selectedOptionIds) => ({
      ...command,
      selectedChoices: { choiceId: choice.choiceId, selectedOptionIds },
    })),
  ];
  for (const invalid of choices) {
    expect(applyAction(state, invalid).ok).toBe(false);
    expect(hashState(state)).toBe(before);
    expect(reservedIceIds(state, f.source)).toEqual([]);
  }

  const resolved = applyChoices(state, "corp", [f.hq[0]!, f.archives[0]!]);
  expect(reservedIceIds(resolved, f.source)).toHaveLength(2);
  expect(applyAction(resolved, command).ok).toBe(false);
});

it("installs a former HQ part into a new fort and returns the other mixed part openly on source loss", () => {
  const f = mixedScorePool();
  const hq = f.hq[0]!,
    archived = f.archives[0]!;
  let state = applyChoices(scoreReserve(f.state, f.source), "corp", [
    hq,
    archived,
  ]);
  const before = structuredClone(state);
  state = nextReserveTurn(state);
  const offer = state.pendingChoice!.options.find(
    (o) => o.value === hq && o.metadata?.targetServerId === "new_remote",
  )!;
  expect(offer.metadata).toMatchObject({ creditCost: 0, installDiscount: 2 });
  const credits = state.corp.credits;
  const clicks = state.corp.clicks;
  state = applyChoices(state, "corp", [offer.id]);
  expect(state.corp.credits).toBe(credits);
  expect(state.corp.clicks).toBe(clicks);
  expect(state.cardInstances[hq]).toMatchObject({
    rezzed: false,
    zone: { side: "corp", zone: "serverIce" },
  });
  expect(reservedIceIds(state, f.source)).toEqual([archived]);
  const replay = replayEvents(
    before,
    state.eventLog.slice(before.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(state));

  removeFromAllZones(state, f.source);
  state.corp.archives.push(f.source);
  state.cardInstances[f.source]!.zone = { side: "corp", zone: "archives" };
  expect(state.corp.archives).toContain(archived);
  expect(state.cardInstances[archived]!.faceup).toBe(true);
  expect(state.cardInstances[hq]!.zone.zone).toBe("serverIce");
  expect(reservedIceIds(state, f.source)).toEqual([]);
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
});

it("does not reveal whether an otherwise identical hidden HQ contains reservable ICE", () => {
  const f = mixedScorePool();
  for (const id of [...f.state.corp.archives, ...f.state.corp.hq]) {
    if (definitionFor(f.state, id).type === "ice")
      moveCorpFixtureCard(f.state, id, "rd");
  }
  const eligible = structuredClone(f.state);
  const none = structuredClone(f.state);
  const nonIce = f.state.corp.rd.find(
    (id) => definitionFor(f.state, id).type !== "ice",
  )!;
  moveCorpFixtureCard(eligible, f.hq[0]!, "hq");
  moveCorpFixtureCard(none, nonIce, "hq");
  expect(eligible.corp.hq).toHaveLength(none.corp.hq.length);
  expect(eligible.corp.archives).toEqual(none.corp.archives);
  const mightSelect = scoreReserve(eligible, f.source);
  const cannotSelect = scoreReserve(none, f.source);
  expect(mightSelect.pendingChoice?.options.some((o) => o.id === f.hq[0])).toBe(
    true,
  );
  expect(
    cannotSelect.pendingChoice?.options.some((o) => o.id === f.hq[0]),
  ).not.toBe(true);
  const visible = (s: GameState) => {
    const view = getPlayerView(s, "runner");
    return {
      choice: view.pendingChoice,
      event: view.publicEvents.at(-1)?.publicPayload,
      actions: getLegalActions(s, "runner"),
    };
  };
  expect(visible(mightSelect)).toEqual(visible(cannotSelect));
  const declinedEligible = applyChoices(mightSelect, "corp", []);
  const declinedEmpty = applyChoices(cannotSelect, "corp", []);
  expect(declinedEligible.pendingChoice).toBeUndefined();
  expect(declinedEmpty.pendingChoice).toBeUndefined();
  expect(visible(declinedEligible)).toEqual(visible(declinedEmpty));
});

it.each([
  { sourceDefinition: 1229, allowed: "archives", denied: "hq" },
  { sourceDefinition: 1253, allowed: "hq", denied: "archives" },
] as const)(
  "retains the declared single preparation zone for $sourceDefinition",
  ({ sourceDefinition, allowed, denied }) => {
    const f = scoredIceReserveFixture(491, [sourceDefinition]);
    const [correct, wrong] = f.targets;
    moveCorpFixtureCard(f.state, correct!, allowed);
    moveCorpFixtureCard(f.state, wrong!, denied);
    const source = moveCorpCardToHq(f.state, sourceDefinition);
    let state = apply(
      f.state,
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
    const targets = getLegalActions(state, "corp")
      .filter(
        (a) =>
          a.source === source && a.payload?.corpIceReserveAction === "prepare",
      )
      .map((a) => a.payload?.targetCardId);
    expect(targets).toContain(correct);
    expect(targets).not.toContain(wrong);
    state = apply(
      state,
      "corp",
      (a) =>
        a.source === source &&
        a.payload?.corpIceReserveAction === "prepare" &&
        a.payload.targetCardId === correct,
    );
    expect(reservedIceIds(state, source)).toEqual([correct]);
    expect(state.corp[denied]).toContain(wrong);
    expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  },
);

it.each(["rd", "archives"] as const)(
  "fails closed if a pending HQ quote is detached from its origin (%s)",
  (newZone) => {
    const f = mixedScorePool();
    const state = scoreReserve(f.state, f.source);
    // Deliberately corrupt a saved choice fixture without changing its version.
    // Even another permitted zone cannot satisfy its original HQ binding.
    moveCorpFixtureCard(state, f.hq[0]!, newZone);
    const before = hashState(state);
    expect(() => getLegalActions(state, "corp")).toThrow(
      "ice_reserve_quote_source_invalid",
    );
    expect(hashState(state)).toBe(before);
    expect(reservedIceIds(state, f.source)).toEqual([]);
  },
);
