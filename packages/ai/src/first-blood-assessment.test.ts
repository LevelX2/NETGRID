import { describe, expect, it } from "vitest";
import {
  classicFormatProfile,
  computeStandardDeckGuideAnalysisHash,
  createDeckSnapshot,
  type EditableDeck,
} from "@netgrid/decks";
import { isRulesFormatId } from "@netgrid/shared";
import catalog from "../../../data/decks/standard-deck-catalog-1.0.0.json";
import {
  assessFirstBlood,
  type FirstBloodRules,
  type FirstBloodController,
} from "./first-blood";
import { assessPath } from "./first-blood-assessment";
import { RUNTIME_CARDS } from "./ai-hints";
import { buildCorpDeckPlaybook } from "./corp-deck-playbook";
import { buildDeckStrategyProfile } from "./deck-doctrine-strategy";
import { buildDeckTactics } from "./deck-tactics";
import {
  capabilities,
  type EvidenceScope,
  type Execution,
  type Step,
} from "./first-blood-capabilities";

const softwareRevision = "40c863633e4ce74a9a78fd4f5aa15d3835b5cf97";
const rules: FirstBloodRules = {
  format: "unlimited",
  pool: "originalset_proteus",
  traceRules: "modern_open",
  agendaPointsToWin: 7,
};
const runner: FirstBloodController = {
  variant: "runner",
  difficulty: "hard",
  profileId: "runner-ai-v0.9-hard",
  softwareRevision,
};
const oldboy: FirstBloodController = {
  ...runner,
  variant: "oldboy",
  profileId: "corp-ai-v0.9-hard",
};
const maestro: FirstBloodController = {
  ...runner,
  variant: "maestro",
  profileId: "corp-maestro-v0.1-hard",
};
const fixer = "standard_runner_trq14_a5_2",
  express = "standard_corp_express_shutdown";

function deck(id: string): EditableDeck {
  const c = catalog.decks.find(
    (d) => d.standardDeckId === id && d.status === "active",
  )!;
  if (c.side !== "runner" && c.side !== "corp") throw Error(id);
  return {
    ...c,
    side: c.side,
    deckVersion: c.version,
    deckId: c.standardDeckId,
    cards: structuredClone(c.cards),
    createdAt: catalog.curatedAt,
    updatedAt: catalog.curatedAt,
  };
}
function ready(
  list: EditableDeck,
  controllers: FirstBloodController[],
  context = rules,
) {
  const report = assessFirstBlood(list, context, controllers);
  if (report.status !== "ready")
    throw Error(list.name + JSON.stringify(report.issues));
  return report;
}
function copy(d: EditableDeck) {
  return {
    ...d,
    name: "Private deck",
    deckId: "own",
    cards: [...d.cards].reverse(),
  };
}

// A copy can legitimately lose curated preferences. Compare each input
// against itself, rebuilding its snapshot on either side of the reading.
function playingProfile(list: EditableDeck, standard: boolean) {
  const format = list.formatProfileId;
  if (!isRulesFormatId(format)) throw Error(format);
  const snapshot = createDeckSnapshot(
    list,
    { profile: classicFormatProfile(format), cardsById: RUNTIME_CARDS },
    standard
      ? { snapshotId: `standard_${list.deckId}_${list.deckVersion}` }
      : {},
  );
  const profile = buildDeckStrategyProfile(snapshot);
  return {
    hash: computeStandardDeckGuideAnalysisHash(profile),
    profile,
    tactics: buildDeckTactics(snapshot),
    playbook:
      list.side === "corp" ? buildCorpDeckPlaybook(snapshot, profile) : null,
  };
}

it("FB-06 preserves playing profiles and preferences on each standard and its private copy", () => {
  for (const source of catalog.decks.filter((d) => d.status === "active")) {
    const format = source.formatProfileId;
    if (!isRulesFormatId(format)) throw Error(format);
    const context = { ...rules, format, pool: null, traceRules: null };
    const original = deck(source.standardDeckId);
    const controllers =
      original.side === "runner" ? [runner] : [oldboy, maestro];
    for (const standard of [true, false]) {
      const input = structuredClone(standard ? original : copy(original));
      const before = structuredClone(playingProfile(input, standard));
      ready(input, controllers, context);
      expect(
        playingProfile(input, standard),
        source.standardDeckId + (standard ? " standard" : " copy"),
      ).toStrictEqual(before);
    }
  }
});

describe("FB-04 – actual evidence is bounded by the recorded decision", () => {
  it("limits both missed wins to the immediate action on normal and hard", () => {
    const list = deck(fixer);
    const controllers = [
      runner,
      {
        ...runner,
        difficulty: "normal" as const,
        profileId: "runner-ai-v0.9-normal",
      },
    ];
    const r = ready(list, controllers);
    expect(ready(copy(list), controllers)).toEqual(r);
    expect(r.assessments).toHaveLength(2);
    for (const result of r.assessments) {
      const path = result.paths.find(
        (p) => p.path === "runner.direct_publicity",
      )!;
      expect(path.status).toBe("unverified");
      expect(path.stages.map((s) => s.capability)).toEqual(capabilities);
      expect(path.stages.every((s) => s.status === "unverified")).toBe(true);
      const finish = path.stages.find((s) => s.capability === "finish")!;
      expect(finish.reason).toBe("limited_scope");
      expect(finish.executions).toMatchObject([
        {
          status: "unsupported",
          steps: [
            {
              cardId: 166,
              observations: [
                { offers: 7, effect: "controlled_hit_wins_despite_flatline" },
              ],
            },
          ],
        },
        {
          status: "unsupported",
          steps: [
            {
              cardId: 166,
              observations: [{ offers: 9, effect: "controlled_hit_wins" }],
            },
          ],
        },
      ]);
      expect(
        path.stages
          .filter((s) => s.capability !== "finish")
          .every((s) => !s.executions.length),
      ).toBe(true);
    }
    const original = ready(list, [
      {
        ...runner,
        softwareRevision: "e3f043fc5a831b1d7a09cf6a764ee9021add7e2b",
      },
    ]);
    expect(original.assessments[0]?.paths).toEqual(r.assessments[0]?.paths);
  });
  it("keeps Oldboy and Maestro distinct, records the funded kill without inferring setup or a free refusal", () => {
    const r = ready(deck(express), [
      oldboy,
      maestro,
      { ...maestro, profileId: oldboy.profileId },
    ]);
    expect(r.assessments.map((a) => a.binding.variant)).toEqual([
      "oldboy",
      "maestro",
      "maestro",
    ]);
    for (const a of r.assessments.slice(0, 2)) {
      const path = a.paths.find((p) => p.path === "corp.tag_and_bag")!;
      const finish = path.stages.find((s) => s.capability === "finish")!;
      expect(finish.executions).toMatchObject([
        {
          completed: true,
          status: "unverified",
          reason: "execution_seen_control_missing",
          steps: [{ cardId: 514 }],
        },
        {
          completed: true,
          status: "unverified",
          steps: [
            { cardId: 518 },
            { cardId: 514 },
            { cardId: 513, observations: [{ effect: "two_meat_flatline" }] },
          ],
        },
      ]);
      expect(a.paths.every((p) => p.status === "unverified")).toBe(true);
      expect(
        a.paths
          .filter((p) => p.path !== path.path)
          .flatMap((p) => p.stages.flatMap((s) => s.executions)),
      ).toEqual([]);
    }
    expect(
      r.assessments[2]?.paths.flatMap((p) =>
        p.stages.flatMap((s) => s.executions),
      ),
    ).toEqual([]);
  });
  it("rejects changes to the rules, quantities, profile, software and incomplete drafts", () => {
    const list = deck(fixer);
    const edited = copy(list);
    edited.cards = structuredClone(list.cards);
    edited.cards.find((c) => c.cardId === 166)!.quantity--;
    edited.cards.find((c) => c.cardId === 381)!.quantity++;
    const mismatch = (
      d: EditableDeck,
      c: FirstBloodController,
      context = rules,
    ) => {
      const report = ready(d, [c], context);
      expect(
        report.assessments[0]?.paths
          .find((p) => p.path === "runner.direct_publicity")
          ?.stages.find((s) => s.capability === "finish"),
      ).toMatchObject({
        reason: "context_mismatch",
        status: "unverified",
        executions: [],
      });
    };
    mismatch(edited, runner);
    mismatch(list, { ...runner, profileId: "runner-ai-v1.0-hard" });
    mismatch(list, { ...runner, softwareRevision: "another-build" });
    mismatch(list, {
      ...runner,
      difficulty: "easy",
      profileId: "runner-ai-v0.9-easy",
    });
    mismatch(list, runner, { ...rules, agendaPointsToWin: 6 });
    mismatch(list, runner, { ...rules, traceRules: "classic_blind" });
    mismatch(list, runner, { ...rules, traceRules: null, pool: null });
    mismatch(list, runner, { ...rules, format: "revised_constructed" });
    expect(ready(list, []).assessments).toEqual([]);
    expect(() => ready(list, [maestro])).toThrow("controller_side_mismatch");
    edited.cards[0]!.quantity--;
    const draft = assessFirstBlood(edited, rules, [runner]);
    expect(draft.status).toBe("draft");
    expect(draft).not.toHaveProperty("assessments");
    edited.cards.push({ cardId: 999999, quantity: 1 });
    expect(assessFirstBlood(edited, rules, [runner]).status).toBe(
      "unavailable",
    );
  });
  it("keeps mechanics on all copies and removes the four bound tactics and two Corp preferences", () => {
    const curated = [];
    for (const d of catalog.decks.filter((d) => d.status === "active")) {
      const list = deck(d.standardDeckId);
      const format = d.formatProfileId;
      if (!isRulesFormatId(format)) throw Error(format);
      const context = { ...rules, format, pool: null, traceRules: null };
      const controllers = list.side === "runner" ? [runner] : [oldboy, maestro];
      const before = structuredClone(list);
      const a = ready(list, controllers, context);
      const b = ready(copy(list), controllers, context);
      expect(list).toEqual(before);
      expect(a.analysis).toEqual(b.analysis);
      expect(b.assessments[0]?.binding.factsKey).toBe(
        a.assessments[0]?.binding.factsKey,
      );
      expect(b.assessments[0]?.binding.preferenceKey).toBeNull();
      if (a.assessments[0]?.binding.preferenceKey)
        curated.push(d.standardDeckId);
      for (const report of a.assessments) {
        expect(report.paths).toHaveLength(a.analysis.strategy.paths.length);
        for (const p of report.paths) {
          expect(p.status).toBe("unverified");
          expect(p.stages.map((s) => s.capability)).toEqual(capabilities);
          expect(
            p.stages.every((s) => s.reason && s.executions.length === 0),
          ).toBe(true);
        }
      }
    }
    expect(curated.sort()).toEqual(
      [
        "standard_runner_umweg_uebers_archiv",
        "standard_runner_restwert_express",
        "standard_corp_noch_eine_tuer",
        "standard_corp_zoll_oder_zunder",
        "standard_corp_geplanter_verschleiss",
        "standard_corp_trq16_a6_1",
      ].sort(),
    );
  });
});

describe("FB-04 – controlled alternatives only, never registered for display", () => {
  const report = ready(deck("standard_corp_trq16_a6_1"), [oldboy], {
    ...rules,
    pool: "originalset_classic_proteus",
  });
  const binding = report.assessments[0]!.binding;
  const path = "corp.transfer";
  const passed: Step = {
    cardId: 559,
    purpose: "move_stored_markers",
    use: "activate",
    observations: [
      {
        source: "test",
        offers: 4,
        choice: "activate",
        effect: "transfer",
        outcome: "effect_reached",
        countercase: "distinguished",
        acrossTurns: true,
      },
    ],
  };
  const missed: Step = {
    ...passed,
    observations: [
      {
        ...passed.observations[0]!,
        outcome: "decisive_miss",
        effect: "no_transfer",
        choice: "other",
      },
    ],
  };
  function execution(id: string, ...steps: Step[]): Execution {
    return { id, conditions: id, steps };
  }
  function scope(...executions: Execution[]): EvidenceScope {
    return {
      binding,
      path,
      capability: "finish",
      exhaustive: true,
      executions,
    };
  }
  function assess(...records: EvidenceScope[]) {
    return assessPath(report.analysis, path, binding, records);
  }
  function finish(r: EvidenceScope) {
    return assess(r).stages.find((s) => s.capability === "finish")!;
  }
  const ok = execution("a", passed),
    fail = execution("b", missed);
  it("distinguishes all four verdicts without erasing a required failure or promoting limited observations", () => {
    expect(finish(scope(ok)).status).toBe("supported");
    expect(finish(scope(ok, fail)).status).toBe("partial");
    expect(finish(scope(fail, execution("c", passed, missed))).status).toBe(
      "unsupported",
    );
    expect(finish(scope(fail, execution("c"))).status).toBe("unverified");
    expect(finish({ ...scope(fail), exhaustive: false }).status).toBe(
      "unverified",
    );
    expect(
      finish(
        scope(
          execution("a", {
            ...passed,
            observations: [...passed.observations, ...missed.observations],
          }),
        ),
      ).reason,
    ).toBe("conflicting_observations");
    expect(finish(scope(ok, execution("a", missed))).reason).toBe(
      "conflicting_situations",
    );
    expect(
      assess(scope(ok), scope(fail)).stages.find(
        (stage) => stage.capability === "finish",
      )?.reason,
    ).toBe("conflicting_scopes");
    for (const outcome of ["not_offered", "effect_only"] as const) {
      const step = {
        ...passed,
        observations: [{ ...passed.observations[0]!, outcome }],
      };
      expect(finish(scope(execution("a", step))).status).toBe("unverified");
    }
    const forced = {
      ...passed,
      observations: [{ ...passed.observations[0]!, offers: 1 }],
    };
    expect(finish(scope(execution("a", forced))).status).toBe("unverified");
  });
  it("requires a real turn boundary and does not infer a complete path from a finish", () => {
    const r = capabilities.map((capability) => ({ ...scope(ok), capability }));
    expect(assess(scope(ok)).status).toBe("unverified");
    expect(assess(...r).status).toBe("supported");
    const rest = r.filter((s) => s.capability !== "finish");
    expect(assess(...rest, scope(ok, fail)).status).toBe("partial");
    expect(assess(...rest, scope(execution("other", passed))).status).toBe(
      "unverified",
    );
    expect(
      assess(...r.filter((s) => s.capability !== "pivot"), {
        ...scope(fail),
        capability: "pivot",
      }).status,
    ).toBe("partial");
    expect(assess(scope(fail)).status).toBe("unsupported");
    const sameTurn = {
      ...passed,
      observations: [{ ...passed.observations[0]!, acrossTurns: false }],
    };
    expect(
      assess({ ...scope(execution("a", sameTurn)), capability: "setup" })
        .stages[0]?.status,
    ).toBe("unverified");
  });
  it("never substitutes a play for an activation or reuses another revision or preference", () => {
    expect(
      finish(scope(execution("a", { ...passed, use: "play" }))).reason,
    ).toBe("card_use_mismatch");
    for (const key of [
      "analysisRevision",
      "evidenceRevision",
      "preferenceKey",
    ] as const)
      expect(
        finish({ ...scope(ok), binding: { ...binding, [key]: "stale" } }),
      ).toMatchObject({ reason: "context_mismatch", mismatches: [key] });
    const clone = ready(copy(deck("standard_corp_trq16_a6_1")), [oldboy], {
      ...rules,
      pool: "originalset_classic_proteus",
    });
    expect(
      assessPath(clone.analysis, path, clone.assessments[0]!.binding, [
        scope(ok),
      ]).stages[2]?.reason,
    ).toBe("context_mismatch");
  });
});
