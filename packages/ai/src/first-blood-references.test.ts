import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import type { EditableDeck } from "@netgrid/decks";
import { isApiMatchCardPool, isRulesFormatId } from "@netgrid/shared";
import refs from "../../../docs/architecture/deck-library/first-blood-referenzlisten.json";
import catalog from "../../../data/decks/standard-deck-catalog-1.0.0.json";
import {
  analyzeFirstBlood,
  deriveFirstBloodPaths,
  type FirstBloodRules,
} from "./first-blood";

// The published cases bind the inputs. No case ID, origin, expected result or
// guide is passed to the strategy recognizer.
function fixture(id: string): { deck: EditableDeck; rules: FirstBloodRules } {
  const r = refs.cases.find((c) => c.id === id)!;
  const parent = r.base ? fixture(r.base) : undefined;
  const source = r.standardDeckId
    ? catalog.decks.find(
        (d) =>
          d.standardDeckId === r.standardDeckId &&
          d.version === r.version &&
          d.status === "active",
      )
    : undefined;
  const side = parent?.deck.side ?? r.side;
  const def = refs.defaults;
  const format =
    r.formatProfileId ?? parent?.rules.format ?? def.formatProfileId;
  const pool = r.cardPoolVersion ?? parent?.rules.pool ?? def.cardPoolVersion;
  if (
    (side !== "runner" && side !== "corp") ||
    !isRulesFormatId(format) ||
    !isApiMatchCardPool(pool)
  )
    throw Error(id);
  const initial =
    parent?.deck.cards ??
    source?.cards ??
    Object.entries(r.own!).map(([k, quantity]) => ({
      cardId: Number(k),
      quantity,
    }));
  const counts = new Map(initial.map((c) => [c.cardId, c.quantity]));
  for (const [from, to, n] of r.swap ?? []) {
    if (!from || !to || !n || !counts.has(from) || counts.get(from)! < n)
      throw Error(id);
    counts.set(from, counts.get(from)! - n);
    counts.set(to, (counts.get(to) ?? 0) + n);
  }
  const pairs = [...counts].filter(([, n]) => n > 0).sort(([a], [b]) => a - b);
  expect(createHash("sha256").update(JSON.stringify(pairs)).digest("hex")).toBe(
    r.listSHA256,
  );
  const cards = pairs.map(([cardId, quantity]) => ({ cardId, quantity }));
  if (parent) cards.reverse();
  const deck = {
    deckId: source?.standardDeckId ?? "copy-" + id,
    name: source?.name ?? "Own " + id,
    side,
    identityCardId: source?.identityCardId ?? def.identityCardId[side],
    deckVersion: source?.version ?? "1.0.0",
    formatProfileId: format,
    cardPoolSnapshotId: def.cardPoolSnapshotId,
    cards,
    createdAt: catalog.curatedAt,
    updatedAt: catalog.curatedAt,
  } satisfies EditableDeck;
  return {
    deck,
    rules: {
      format,
      pool,
      traceRules: null,
      agendaPointsToWin: r.agendaPointsToWin ?? def.agendaPointsToWin,
    },
  };
}
function read(id: string) {
  const { deck, rules } = fixture(id);
  const r = analyzeFirstBlood(deck, rules);
  if (r.status !== "ready") throw Error(id + JSON.stringify(r.issues));
  return deriveFirstBloodPaths(r.profile);
}
function runner(id: string) {
  const r = read(id);
  if (r.side !== "runner") throw Error(id);
  return r;
}
function corp(id: string) {
  const r = read(id);
  if (r.side !== "corp") throw Error(id);
  return r;
}

describe("FB-06 disclosed lists", () => {
  function reading(side: "runner" | "corp", counts: Record<number, number>) {
    const def = refs.defaults;
    const r = analyzeFirstBlood(
      {
        deckId: "free",
        name: "free",
        side,
        deckVersion: "1.0.0",
        cardPoolSnapshotId: def.cardPoolSnapshotId,
        identityCardId: def.identityCardId[side],
        formatProfileId: "revised_constructed",
        createdAt: catalog.curatedAt,
        updatedAt: catalog.curatedAt,
        cards: Object.entries(counts)
          .filter(([, n]) => n)
          .map(([id, quantity]) => ({ cardId: Number(id), quantity })),
      },
      {
        format: "revised_constructed",
        pool: "originalset_proteus",
        traceRules: null,
        agendaPointsToWin: 7,
      },
    );
    if (r.status !== "ready") throw Error(JSON.stringify(r.issues));
    return deriveFirstBloodPaths(r.profile);
  }
  it.each([6, 0])(
    "keeps inspection separate from actual access with %i Moles",
    (n) => {
      const r = reading("runner", {
        205: n,
        262: 4,
        306: 6,
        307: 6,
        309: 13 - n,
        311: 4,
        320: 6,
        351: 6,
      });
      if (r.side !== "runner") throw Error(r.side);
      expect(r.strategy.mainGoal).toBe("agenda_points");
      const uses = (id: number) =>
        r.strategy.cards.find((c) => c.cardId === id)?.uses;
      expect(uses(262)).toMatchObject([
        {
          purpose: "inspect_rd_instead_of_access",
          use: "activate",
          needs: expect.arrayContaining([
            "no_access_bonuses_on_this_run",
            "not_forced_draw",
          ]),
        },
      ]);
      expect(r.access.privateLooks).toMatchObject([
        { cardId: 262, effect: { successfulRunPrivateLookCount: 5 } },
      ]);
      expect(uses(351)).toMatchObject([
        {
          purpose: "increase_access",
          use: "trigger",
          needs: expect.arrayContaining(["actual_access"]),
        },
      ]);
      expect(r.access.multiAccess.map((c) => c.cardId).sort()).toEqual(
        n ? [205, 351] : [351],
      );
      if (n) {
        expect(uses(205)).toMatchObject([
          {
            purpose: "increase_access",
            use: "activate",
            needs: expect.arrayContaining(["actual_access"]),
          },
        ]);
        expect(
          r.access.multiAccess.find((c) => c.cardId === 205),
        ).toMatchObject({
          window: {
            timing: "access_start",
            costs: [{ kind: "credit", amount: 4 }, { kind: "trash_source" }],
          },
          effect: { server: "rd", amount: 2 },
        });
      }
    },
  );
  it.each([5, 0])(
    "keeps printed ICE separate from %i rezzable support cards",
    (n) => {
      const r = reading("corp", {
        424: 6,
        449: 4,
        473: 9,
        493: 5,
        494: 5,
        502: 11 - n,
        532: n,
        567: 5,
      });
      if (r.side !== "corp") throw Error(r.side);
      expect(r.strategy.mainGoal).toBe("agenda_points");
      expect(
        r.scoring.ice.filter((c) => c.stopsRun).map((c) => c.cardId),
      ).toEqual([449, 473]);
      expect(r.scoring.afterScore.map((c) => c.cardId)).toEqual([424]);
      expect(
        r.scoring.iceSupport.filter((c) => c.cardId === 532),
      ).toMatchObject(
        n
          ? [
              {
                targetIds: [473],
                modifier: {
                  kind: "rez_cost",
                  operation: "reduce",
                  amount: 1,
                  activeWhile: "rezzed",
                },
              },
              {
                targetIds: [473],
                modifier: {
                  kind: "additional_subroutine",
                  append: "after_existing",
                  subroutine: { kind: "end_the_run" },
                  activeWhile: "rezzed",
                },
              },
            ]
          : [],
      );
      expect(r.scoring.iceSupport.find((c) => c.cardId === 567)).toMatchObject({
        targetIds: [449, 473],
        modifier: {
          kind: "break_subroutine_cost",
          sameServerAsSource: true,
          amount: 1,
          activeWhile: "rezzed",
        },
      });
      expect(
        r.strategy.cards.find((c) => c.cardId === 567)?.uses,
      ).toMatchObject([
        {
          purpose: "tax_each_subroutine_break",
          needs: expect.arrayContaining(["source_rezzed", "same_server"]),
        },
      ]);
    },
  );
});

describe("FB-03 open controls", () => {
  it("binds transfer use, donor, destination and payout to the actual source, including copies", () => {
    const groups = {
      operation: [] as string[],
      bank: [] as string[],
      both: [] as string[],
    };
    for (const d of catalog.decks) {
      if (d.status !== "active" || d.side !== "corp") continue;
      const operation = d.cards.some((c) => c.cardId === 503);
      const bank = d.cards.some((c) => c.cardId === 559);
      if (!operation && !bank) continue;
      groups[
        operation && bank ? "both" : operation ? "operation" : "bank"
      ].push(d.standardDeckId);
      const format = d.formatProfileId;
      if (!isRulesFormatId(format)) throw Error(format);
      const deck: EditableDeck = {
        ...d,
        side: d.side,
        deckVersion: d.version,
        deckId: d.standardDeckId,
        createdAt: catalog.curatedAt,
        updatedAt: catalog.curatedAt,
      };
      function analyze(list: EditableDeck, context: FirstBloodRules) {
        const result = analyzeFirstBlood(list, context);
        if (result.status !== "ready") throw Error(list.name);
        const r = deriveFirstBloodPaths(result.profile);
        if (r.side !== "corp") throw Error("expected corp");
        return r;
      }
      const context = {
        format,
        pool: null,
        traceRules: null,
        agendaPointsToWin: 7,
      };
      const r = analyze(deck, context);
      expect(
        analyze(
          {
            ...deck,
            deckId: "own",
            name: "My copy",
            cards: [...deck.cards].reverse(),
          },
          context,
        ),
      ).toEqual(r);
      for (const id of [503, 559]) {
        if (!deck.cards.some((c) => c.cardId === id)) continue;
        const source = id === 503 ? "chosen_card" : "source_card";
        const use = id === 503 ? "play" : "activate";
        expect(r.scoring.transfer.find((t) => t.cardId === id)).toMatchObject({
          window: { use },
          effect: {
            source,
            target: "chosen_installed_advanceable_card",
            maxAmount: id === 503 ? 3 : "all",
          },
        });
        const uses = r.strategy.cards.find((c) => c.cardId === id)!.uses;
        expect(
          uses.filter((u) => u.purpose === "move_stored_markers"),
        ).toMatchObject([{ use }]);
        expect(uses.some((u) => u.purpose === "cash_out_marker")).toBe(
          id === 559,
        );
        expect(
          uses.some((u) => u.needs.includes("do_not_cash_out_same_counter")),
        ).toBe(id === 559);
      }
    }
    // Die zugesagten Decks bleiben erforderlich; weitere gültige Decks sind erlaubt.
    expect(groups.operation).toEqual(
      expect.arrayContaining([
        "standard_corp_mph465dv",
        "standard_corp_doppelte_buchfuehrung",
      ]),
    );
    expect(groups.bank).toEqual(
      expect.arrayContaining([
        "standard_corp_cheap_bag_tricks",
        "standard_corp_mr96xg94",
        "standard_corp_original_speed_v10",
        "standard_corp_mp1ddh7c",
        "standard_corp_universal_fast_advance",
        "standard_corp_lucidrine_lockdown",
        "standard_corp_trq16_a6_1",
        "standard_corp_panzerverbund",
      ]),
    );
    expect(groups.both).toEqual(
      expect.arrayContaining([
        "standard_corp_chrome_rush_bureau",
        "standard_corp_neon_escrow",
        "standard_corp_counter_shell",
      ]),
    );
  });
  it("binds every open list, keeps copies identical and allows unresolved uses", () => {
    // FB-03 documents these existing reference variants; additional lists are allowed.
    const ids = refs.cases.map(({ id }) => id);
    expect(ids).toEqual(
      expect.arrayContaining([
        "R1",
        "R1a",
        "R1b",
        "R1c",
        "R2",
        "R2k",
        "R2-7",
        "R2-6",
        "R2-1",
        "R2-0",
        "R2r",
        "R3",
        "R3a",
        "R3b",
        "R4",
        "R5",
        "R6",
        "R7",
        "R8a",
        "R8b",
        "R8c",
        "R8d",
        "R8e",
        "K1",
        "K1a",
        "K1b",
        "K1c",
        "K1d",
        "K2",
        "K2k",
        "K2a",
        "K2b",
        "K3",
        "K3-13",
        "K3-1",
        "K3-0",
        "K4",
        "K4a",
        "K5",
      ]),
    );
    expect(new Set(ids).size).toBe(ids.length);
    for (const { id } of refs.cases) {
      const r = read(id);
      expect(r.strategy.cards.map((c) => c.cardId)).toEqual(
        fixture(id)
          .deck.cards.map((c) => c.cardId)
          .sort((a, b) => a - b),
      );
      expect(r.strategy.coverage).toBe("partial");
      expect(r).not.toHaveProperty("aiSupport");
      for (const path of r.strategy.paths) {
        expect(path.needs.length).toBeGreaterThan(0);
        expect(path.sourceIds.length).toBeGreaterThan(0);
      }
    }
    expect(read("R2k")).toEqual(read("R2"));
    expect(read("K2k")).toEqual(read("K2"));
  });
  it("separates depletion, mandatory draw, multiaccess, conditional scoring lock and funding", () => {
    const r = runner("R1");
    expect(r.strategy.mainGoal).toBe("empty_rd_draw");
    expect(
      r.strategy.paths.find((p) => p.goal === "empty_rd_draw")?.needs,
    ).toContain("corp_must_draw_from_empty_rd");
    expect(r.access).toMatchObject({
      breakers: [],
      bypass: [{ quantity: 8 }],
      attrition: [{ quantity: 6 }],
      forcedDraw: [{ quantity: 6 }],
      license: [],
    });
    const alt = runner("R1a");
    expect(alt.strategy.mainGoal).toBe("agenda_points");
    expect(alt.access).toMatchObject({
      attrition: [],
      forcedDraw: [],
      multiAccess: [{ quantity: 12 }],
    });
    expect(r.strategy.income).toContainEqual(
      expect.objectContaining({
        cardId: 309,
        quantity: 7,
        playCost: { kind: "fixed", credits: 0 },
      }),
    );
    const b = runner("R1b");
    expect(b.strategy.mainGoal).toBe(r.strategy.mainGoal);
    expect(b.strategy.income).toMatchObject([
      { quantity: 12, playCost: { credits: 5 }, effect: { amount: 9 } },
    ]);
    expect(runner("R1c").access.license).toMatchObject([
      { while: "in_play", scoreBadPublicity: 1 },
    ]);
  });
  it("does not mistake incidental hits, recycling or activation for unconditional supply", () => {
    const r = runner("R2r");
    expect(r.directPublicity?.singlePassFromZero.missing).toBe(1);
    expect(r.recovery).toMatchObject({
      top: [
        {
          window: {
            costs: [
              { kind: "action", amount: 1 },
              { kind: "credit", amount: 1 },
            ],
          },
        },
      ],
      replay: [{ replayCredits: 5 }],
    });
    expect(r.recovery.replay[0]?.requires).toContain("matching_top_of_heap");
    expect(runner("R2-6").recovery.replay).toEqual([]);
    for (const id of ["R2-1", "R2-0"])
      expect(runner(id).strategy.mainGoal).toBeNull();
    for (const id of ["R2", "R2-6", "R2-7"])
      expect(runner(id).strategy.mainGoal).toBe("bad_publicity");
  });
  it.each([
    ["R3", 26, 6, 7, 29],
    ["R3a", 26, 6, 6, 24],
    ["R3b", 10, 5, 6, 25],
    ["R6", 15, 7, 7, 28],
  ] as const)(
    "consumes disjoint installations and separates event costs and random redraw in %s",
    (id, installations, plays, points, allEventCredits) => {
      const r = runner(id);
      expect(r.connections).toMatchObject({
        installations,
        conversions: [
          { plays, consumed: 2, installationsNeeded: id === "R6" ? 14 : 12 },
        ],
        singlePass: { points, allEventCredits },
      });
      expect(r.strategy.mainGoal).toBe("bad_publicity");
      expect(
        r.strategy.cards
          .find((c) => c.cardId === 383)
          ?.uses.map((u) => u.purpose),
      ).toEqual(
        expect.arrayContaining([
          "supply_connections",
          "gain_actions_before_consumption",
          "pay_connection_cost",
        ]),
      );
      expect(r.recovery.shuffle.length).toBeGreaterThan(0);
      expect(r.recovery.replay).toEqual([]);
      if (id === "R6") expect(r.directPublicity).toBeNull();
    },
  );
  it("keeps successful runs, conditional yield and removal distinct from direct supply", () => {
    const r = runner("R4");
    expect(r.directPublicity?.singlePassFromZero.printedPoints).toBe(2);
    expect(r.access.dualCentral[0]?.window.condition?.kind).toBe(
      "runner_made_successful_hq_and_rd_runs_this_turn",
    );
    expect(r.access.randomPoints[0]?.virus).toMatchObject({
      addOnSuccessfulRun: { server: "hq" },
      startOfCorpTurn: { successDieValues: [5, 6] },
    });
    expect(r.strategy.competingGoals).toEqual([
      "agenda_points",
      "bad_publicity",
    ]);
    expect(r.strategy.mainGoal).toBeNull();
    expect(r.noRunContributions.direct).toBe(2);
    expect(
      r.strategy.paths.find((p) => p.id === "runner.run_publicity")?.needs,
    ).toContain("no_fixed_yield");
    const a = runner("R5").access;
    expect(a.breakers).toMatchObject([{ quantity: 1 }]);
    expect(a.bypass).toMatchObject([{ quantity: 9 }]);
    expect(
      a.removal.some(
        (s) =>
          s.window.condition?.kind ===
            "runner_made_successful_run_on_server_this_turn" &&
          s.window.condition.server === "hq",
      ),
    ).toBe(true);
    const mixed = runner("R7");
    expect(mixed.strategy.identification).toBe("competing");
    expect(mixed.strategy.mainGoal).toBeNull();
    expect(mixed.connections?.conversions[0]?.installationsNeeded).toBe(6);
    expect(mixed.strategy.paths.map((p) => p.id)).toEqual(
      expect.arrayContaining([
        "runner.run_publicity",
        "runner.connection_publicity",
        "runner.agenda_access",
      ]),
    );
  });
  it("does not promote unusable sacrifices alongside a complete direct package", () => {
    const { deck, rules } = fixture("R2");
    deck.cards = deck.cards.filter((c) => c.cardId !== 383);
    deck.cards.push({ cardId: 175, quantity: 9 });
    const result = analyzeFirstBlood(deck, rules);
    if (result.status !== "ready") throw Error("bad custom list");
    const r = deriveFirstBloodPaths(result.profile);
    if (r.side !== "runner") throw Error("expected runner");
    expect(r.connections?.conversions[0]?.plays).toBe(0);
    expect(
      r.strategy.paths.filter((p) => p.position === "primary").map((p) => p.id),
    ).toEqual(["runner.direct_publicity"]);
    expect(
      r.strategy.paths.find((p) => p.id === "runner.connection_publicity")
        ?.position,
    ).toBe("contribution");
  });
  it("explains the five variants by actual copies and their own support", () => {
    const list = ["R8a", "R8b", "R8c", "R8d", "R8e"].map(runner);
    expect(
      list.map((r) => r.directPublicity?.singlePassFromZero.printedPoints),
    ).toEqual([9, 10, 10, 12, 12]);
    expect(list.every((r) => r.strategy.mainGoal === "bad_publicity")).toBe(
      true,
    );
    expect(list.map((r) => r.recovery.top.length)).toEqual([1, 1, 0, 0, 0]);
    expect(
      list.map((r) =>
        r.strategy.cards.some((c) =>
          c.uses.some((u) => u.purpose === "hand_limit"),
        ),
      ),
    ).toEqual([true, true, false, false, true]);
  });
  it("separates scoring, transfers, payments, alternative ICE and risks", () => {
    const s = corp("K1").scoring;
    expect(s.printedPoints).toBe(18);
    expect(s.agendas[1]).toMatchObject({
      advancement: 3,
      points: 1,
      nextBonus: { counters: 5, points: 2 },
    });
    expect(s.afterScore.map((a) => a.cardId)).toEqual([424]);
    expect(s.markers[0]).toMatchObject({
      playCost: { credits: 5 },
      effect: { amount: 2 },
    });
    expect(s.transfer[0]?.cardId).toBe(559);
    expect(s.cashOut[0]?.cardId).toBe(559);
    expect(
      corp("K1")
        .strategy.cards.find((c) => c.cardId === 559)
        ?.uses.flatMap((u) => u.needs),
    ).toContain("do_not_cash_out_same_counter");
    expect(corp("K1a").scoring).toMatchObject({
      transfer: [],
      cashOut: [],
      markers: s.markers,
    });
    expect(corp("K1b").scoring).toMatchObject({
      markers: [],
      transfer: s.transfer,
    });
    expect(s.ice[0]).toMatchObject({ rez: 1, stopsRun: true });
    expect(corp("K1c").scoring.ice.find((c) => c.cardId === 491)).toMatchObject(
      { rez: 3, stopsRun: true },
    );
    expect(corp("K1d").risks).toMatchObject({
      obligations: [{ loss: "unpaid_debt", endTurnCreditDebt: 1 }],
      leaveRisk: [{ loss: "leaves_while_rezzed", actionGain: 1 }],
    });
  });
  it.each([
    ["K3", 0.7269],
    ["K3-13", 0.7031],
    ["K3-1", 0.0887],
    ["K3-0", 0],
  ] as const)(
    "recalculates the pair without losing transfer for %s",
    (id, p) => {
      const s = corp(id).scoring;
      expect(
        s.ice.find((c) => c.cardId === 73)?.openingFiveWithFinancing,
      ).toBeCloseTo(p, 4);
      expect(s.transfer).toHaveLength(1);
    },
  );
  it("distinguishes changing victory thresholds, tag sources, payoffs and scoring alternatives", () => {
    const a = corp("K4"),
      b = corp("K4a");
    expect(
      a.tagAndBag?.tagSources.operations.find((c) => c.cardId === 108),
    ).toMatchObject({
      tags: "trace_margin",
      needsSuccessfulTrace: true,
      trigger: { traceLimit: 6 },
    });
    expect(a.tagAndBag?.payoffs.map((c) => c.cardId)).toEqual([513, 519]);
    expect(a.scoring.agendas[0]?.missingAfterOnePrintedScore).toBe(1);
    expect(b.scoring.agendas[0]?.missingAfterOnePrintedScore).toBe(0);
    expect(a.strategy.paths.map((p) => p.goal)).toContain("agenda_points");
    expect(a.strategy.mainGoal).toBe("flatline");
    expect(a.tagAndBag).toEqual(b.tagAndBag);
    const s = corp("K5").scoring;
    expect(s.actions).toMatchObject([
      { playCost: { credits: 4 }, netActions: 1 },
    ]);
    expect(s.markers.length).toBeGreaterThan(0);
    expect(s.transfer.length).toBeGreaterThan(0);
  });
});
