import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
} from "../../../packages/engine/src/index";
import { CARD_DEFINITIONS_BY_ID } from "../../../packages/engine/src/card-definitions";
import { authoredCardSpecByDefinitionId } from "../../../packages/cards/src/editor/index";
import {
  encounterIce,
  breakCurrentSubroutine,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addRezzedCorpRootForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { temporaryFixture } from "../mule/fixture";
import { fixture as sheetPileFixture } from "../sheet-pile/fixture";
import {
  encounterFixture,
  repairFixture,
  repairs,
  scored,
  subs,
  apply,
  offer,
  choose,
  assertReplay,
} from "./fixture";

it.each([
  [0, "use", 0],
  [1, "use", 2],
  [1, "decline", 2],
] as const)(
  "keeps the continuous bonus through Sheet Pile's choice without anticipating delayed strain (%s, %s)",
  (strain, option, count) => {
    const f = sheetPileFixture({ strain });
    const before = f.before;
    const sources = scored(before, 2);
    let s = encounterIce(before, "rd", 703);
    expect(s.pendingChoice?.source).toBe(
      "ice_encounter.optional_strength_counter",
    );
    expect(
      subs(s)
        .filter((subroutine) => subroutine.provenance?.[1] === 702)
        .map((subroutine) => subroutine.provenance?.[2])
        .sort(),
    ).toEqual((count ? [...sources] : []).sort());
    s = choose(s, option);
    expect(s.cardInstances[f.ice]!.counters?.strain ?? 0).toBe(strain);
    expect(
      subs(s)
        .filter((subroutine) => subroutine.provenance?.[1] === 702)
        .map((subroutine) => subroutine.provenance?.[2])
        .sort(),
    ).toEqual((count ? [...sources] : []).sort());
    assertReplay(before, s);
  },
);

it("binds the approved 5/3 Rare agenda, exact printing and Studio source", () => {
  const spec = authoredCardSpecByDefinitionId(702)!;
  expect(spec.identity.title).toBe("Running on Borrowed Time");
  expect(spec.text.localizations?.de?.title).toBe("Betrieb auf Verschleiß");
  expect(spec.engine.characteristics.numeric).toMatchObject({
    advancementRequirement: 5,
    agendaPoints: 3,
  });
  expect(spec.engine.characteristics.subtypes).toEqual(["research"]);
  expect(spec.engine.unique).toBeUndefined();
  expect(spec.printings[0]).toMatchObject({
    printingId: "maintenance_window_mw-c41",
    collectorNumber: "MW-C41",
    rarity: "rare",
  });
  expect(spec.rules.references).toContainEqual({
    source: "project_ruling",
    reference:
      "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-a66a2c0d-4209-4f0e-9004-d073c6c26ad8:02c995a27f2db6fbefeb4e9e30919ff9a5c874da08232d4a40064645f855aeca",
  });
});

it("derives the bonus outside encounters from current counters, source and activity", () => {
  const f = repairFixture();
  const target = f.state.cardInstances[f.ice]!;
  const contributed = () =>
    subs(f.state, f.ice).filter(
      (subroutine) => subroutine.provenance?.[1] === 702,
    );
  expect(f.state.run).toBeUndefined();
  const provenance = contributed()[0]!.provenance;
  expect(contributed()).toHaveLength(1);
  target.counters = { strain: 1 };
  expect(contributed()).toHaveLength(1);
  delete target.counters.strain;
  expect(contributed()).toHaveLength(0);
  target.counters.strain = 2;
  expect(contributed()[0]!.provenance).toEqual(provenance);
  target.rezzed = false;
  expect(contributed()).toHaveLength(0);
  target.rezzed = true;
  target.maintenance = true;
  expect(contributed()).toHaveLength(0);
  delete target.maintenance;
  expect(contributed()).toHaveLength(1);
  f.state.corp.scoreArea = [];
  expect(contributed()).toHaveLength(0);
});

it("recomputes the current encounter bonus without storing an encounter snapshot", () => {
  const f = encounterFixture(2, 1);
  const s = choose(encounterIce(f.state, "rd", 691), "decline");
  const contributed = () =>
    subs(s).filter((subroutine) => subroutine.provenance?.[1] === 702);
  expect(contributed()).toHaveLength(2);
  const printed = subs(s)
    .slice(0, 2)
    .map((subroutine) => subroutine.provenance);
  s.cardInstances[f.ice]!.counters = { strain: 0 };
  expect(contributed()).toHaveLength(0);
  expect(subs(s).map((subroutine) => subroutine.provenance)).toEqual(printed);
  s.cardInstances[f.ice]!.counters!.strain = 1;
  expect(contributed()).toHaveLength(2);
  expect(
    s.run!.encounterAdditionalSubroutines?.some(
      (source) => source.sourceDefinitionId === 702,
    ),
  ).not.toBe(true);
});

it.each([
  [1, 0, "use", 1],
  [1, 0, "decline", 0],
  [1, 1, "decline", 1],
  [2, 3, "use", 2],
] as const)(
  "derives %s scored copies continuously around the optional choice (strain %s, %s)",
  (copies, strain, option, count) => {
    const f = encounterFixture(copies, strain);
    let s = encounterIce(f.state, "rd", 691);
    expect(s.run!.encounterAdditionalSubroutines).toBeUndefined();
    s = choose(s, option);
    const list = subs(s);
    expect(
      list.filter((x) => x.provenance?.[0] === "a" && x.provenance[1] === 702),
    ).toHaveLength(count);
    expect(
      list.slice(-count || list.length).every((x) => x.type === "end_the_run"),
    ).toBe(true);
    expect(
      list
        .filter((x) => x.provenance?.[0] === "a" && x.provenance[1] === 702)
        .map((x) => x.provenance![2]),
    ).toEqual(f.sources.slice(0, count));
    expect(getPlayerView(s, "runner").run?.encounteredIce?.strength).toBe(
      Math.max(0, 4 - strain - (option === "use" ? 1 : 0)),
    );
    assertReplay(f.state, s);
  },
);

it("keeps ICE-owned transmutation copies adjacent and external agenda contributions last", () => {
  const f = encounterFixture(2, 2);
  f.state.cardInstances[f.ice]!.counters!.mark = 1;
  let s = choose(encounterIce(f.state, "rd", 691), "use");
  expect(subs(s).map((x) => x.type)).toEqual([
    "trash_installed_program",
    "trash_installed_program",
    "runner_lose_credits",
    "runner_lose_credits",
    "end_the_run",
    "end_the_run",
    "end_the_run",
    "end_the_run",
  ]);
  const before = structuredClone(s);
  for (let i = 0; i < 8; i++) s = breakCurrentSubroutine(s, 266, i);
  expect(s.run!.brokenSubroutineIndexes).toHaveLength(8);
  s = apply(s, offer(s, "runner", "continue_run"));
  expect(s.run?.phase).toBe("movement");
  expect(
    s.run!.encounterAdditionalSubroutines?.some(
      (record) => record.sourceDefinitionId === 702,
    ),
  ).toBe(false);
  expect(subs(s, f.ice)).toHaveLength(6);
  assertReplay(before, s);
});

it("resolves an unbroken agenda ETR and checks fresh on the next encounter", () => {
  const f = encounterFixture(1, 1);
  let s = choose(encounterIce(f.state, "rd", 691), "decline");
  s = breakCurrentSubroutine(s, 266, 0);
  s = breakCurrentSubroutine(s, 266, 1);
  s = apply(s, offer(s, "runner", "continue_run"));
  expect(s.run).toBeUndefined();
  expect(s.eventLog.at(-1)!.publicPayload.resolvedEffects).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        sourceDefinitionId: 691,
        cardDefinitionId: 702,
        subroutineType: "end_the_run",
        endedRun: true,
      }),
    ]),
  );
  s = apply(
    s,
    offer(s, "runner", "start_run", (a) => a.payload?.serverId === "rd"),
  );
  s = choose(s, "decline");
  expect(s.run!.brokenSubroutineIndexes).toEqual([]);
  expect(subs(s)).toHaveLength(3);
  assertReplay(f.state, s);
});

it("does not grant a contribution to unrezzed temporary ICE or from a stolen copy", () => {
  const temp = temporaryFixture();
  scored(temp.state);
  temp.state.cardInstances[temp.ice]!.counters = { strain: 2 };
  const tempBefore = structuredClone(temp.state);
  const s = choose(temp.state, "use");
  expect(s.cardInstances[temp.ice]!.rezzed).toBe(false);
  expect(subs(s)).toHaveLength(3);
  assertReplay(tempBefore, s);
  const f = encounterFixture(0, 2);
  scored(f.state, 1, "runner");
  const stolen = choose(encounterIce(f.state, "rd", 691), "decline");
  expect(subs(stolen)).toHaveLength(2);
  expect(repairs(stolen)).toEqual([]);
});

it("grants the continuous bonus immediately when encounter-end strain is actually added", () => {
  const f = encounterFixture(1, 0);
  const regulator = addRezzedCorpRootForTest(f.state, 624, "rd", "regulator");
  let s = choose(encounterIce(f.state, "rd", 691), "decline");
  expect(subs(s)).toHaveLength(2);
  s = apply(
    s,
    offer(s, "corp", "activated_card_ability", (a) => a.source === regulator),
  );
  expect(subs(s)).toHaveLength(2);
  s = apply(s, offer(s, "runner", "continue_run"));
  expect(s.run).toBeUndefined();
  expect(s.cardInstances[f.ice]!.counters?.strain).toBe(1);
  expect(subs(s, f.ice)).toHaveLength(3);
  s = apply(
    s,
    offer(s, "runner", "start_run", (a) => a.payload?.serverId === "rd"),
  );
  s = choose(s, "decline");
  expect(subs(s)).toHaveLength(3);
  assertReplay(f.state, s);
});

it.each([false, true])(
  "checks ordinary encounter entry and overload (%s)",
  (overloaded) => {
    const f = encounterFixture(1, 2);
    Object.assign(f.state.cardInstances[f.ice]!, {
      definitionId: 658,
      rezzed: true,
      faceup: true,
      ...(overloaded ? { maintenance: true } : {}),
    });
    const s = apply(
      f.state,
      offer(
        f.state,
        "runner",
        "start_run",
        (a) => a.payload?.serverId === "rd",
      ),
    );
    expect(s.pendingChoice).toBeUndefined();
    expect(subs(s, f.ice).map((x) => x.type)).toEqual(
      overloaded ? [] : ["choose_mode", "end_the_run"],
    );
    expect(
      s.run?.encounterAdditionalSubroutines?.filter(
        (x) => x.sourceDefinitionId === 702,
      ) ?? [],
    ).toHaveLength(0);
    if (!overloaded)
      expect(
        s.eventLog.at(-1)!.publicPayload.encounterAgendaSubroutineCount,
      ).toBe(1);
    assertReplay(f.state, s);
  },
);

it.each(["rezzed", "unrezzed", "overloaded"] as const)(
  "repairs all strain across forts on %s ICE for exactly one action and credit",
  (mode) => {
    const argus = Object.values(CARD_DEFINITIONS_BY_ID).find(
      (d) => d.title === "Argus",
    )!.id;
    const f = repairFixture(mode === "overloaded" ? argus : 691);
    const target = f.state.cardInstances[f.ice]!;
    if (mode === "unrezzed") {
      target.rezzed = false;
      target.faceup = false;
    }
    if (mode === "overloaded") target.maintenance = true;
    const before = structuredClone(f.state);
    expect(
      subs(before, f.ice).filter(
        (subroutine) => subroutine.provenance?.[1] === 702,
      ),
    ).toHaveLength(mode === "rezzed" ? 1 : 0);
    expect(
      repairs(before)
        .map((a) => a.payload?.targetCardId)
        .sort(),
    ).toEqual([f.ice, f.other].sort());
    const s = apply(
      before,
      repairs(before).find((a) => a.payload?.targetCardId === f.ice)!,
    );
    expect(s.cardInstances[f.ice]!.counters).toEqual({ power: 2 });
    expect(s.cardInstances[f.other]!.counters?.strain).toBe(1);
    expect(s.cardInstances[f.ice]!.rezzed).toBe(target.rezzed);
    expect(s.cardInstances[f.ice]!.maintenance).toBe(target.maintenance);
    expect(s.corp.credits).toBe(before.corp.credits - 1);
    expect(s.corp.clicks).toBe(before.corp.clicks - 1);
    expect(
      subs(s, f.ice).filter((subroutine) => subroutine.provenance?.[1] === 702),
    ).toHaveLength(0);
    assertReplay(before, s);
  },
);

it("revalidates payment, timing, source and targets without partial payment", () => {
  const f = repairFixture(),
    action = repairs(f.state)[0]!;
  for (const change of [
    (s: typeof f.state) => {
      s.corp.credits = 0;
    },
    (s: typeof f.state) => {
      s.corp.clicks = 0;
    },
    (s: typeof f.state) => {
      delete s.cardInstances[action.payload!.targetCardId as typeof f.ice]!
        .counters!.strain;
    },
    (s: typeof f.state) => {
      s.activeSide = "runner";
    },
    (s: typeof f.state) => {
      s.corp.scoreArea = [];
    },
  ]) {
    const s = structuredClone(f.state);
    change(s);
    const hash = hashState(s);
    expect(
      getLegalActions(s, "corp").some((a) => a.actionId === action.actionId),
    ).toBe(false);
    const r = applyAction(s, {
      matchId: s.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: s.stateVersion,
    });
    expect(r.ok).toBe(false);
    expect(hashState(s)).toBe(hash);
  }
  expect(
    applyAction(f.state, {
      matchId: f.state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: f.state.stateVersion - 1,
    }).ok,
  ).toBe(false);
});
