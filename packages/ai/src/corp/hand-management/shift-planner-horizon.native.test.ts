import { afterEach, expect, it, vi } from "vitest";
vi.mock("@netgrid/cards/engine", async (original) => {
  const actual = await original<typeof import("@netgrid/cards/engine")>();
  const { legacyCorpDrawDiscardCard, legacyCorpDrawDiscardDefinition } =
    await import("../../../../engine/src/test-fixtures/legacy-corp-draw-discard-implementation");
  return {
    ...actual,
    cardSpecImplementations: () =>
      actual
        .cardSpecImplementations()
        .map((rule) =>
          legacyCorpDrawDiscardDefinition(rule, rule.cardDefinitionId),
        ),
    cardSpecImplementationById: (id: number) =>
      legacyCorpDrawDiscardDefinition(
        actual.cardSpecImplementationById(id),
        id,
      ),
    engineCardByDefinitionId: (id: number) =>
      legacyCorpDrawDiscardCard(actual.engineCardByDefinitionId(id), id),
  };
});
vi.mock("@netgrid/cards/planning", async (original) => {
  const actual = await original<typeof import("@netgrid/cards/planning")>();
  const { legacyCorpDrawDiscardCard } =
    await import("../../../../engine/src/test-fixtures/legacy-corp-draw-discard-implementation");
  return {
    ...actual,
    planningCardByDefinitionId: (id: number) =>
      legacyCorpDrawDiscardCard(actual.planningCardByDefinitionId(id), id),
  };
});
import * as engineCards from "@netgrid/cards/engine";
import * as planningCards from "@netgrid/cards/planning";
import * as implementations from "../../../../engine/src/card-implementations/registry";
import * as capabilityBindings from "../../../../engine/src/ability-engine/card-capability-binding";
import {
  getPlayerView,
  hashState,
  validateGameState,
} from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";
import { buildAiDecisionInputDto } from "../../input-dto";
import {
  corpHandArchiveCurrentNeed,
  corpHandArchiveNoNeedDisposition,
} from "../../corp/hand-management/hand-archive-owner";
import { input, exactHq } from "../../../../../tests/maintenance-window/repair-reactive-group/ai-fixture";
import { corpFixture } from "../../../../../tests/maintenance-window/repair-reactive-group/fixture";
import { addRezzedCorpRootForTest } from "../../../../engine/src/test-fixtures/index-test-helpers";
import { apply, offer, assertReplay, fixture, trimRd } from "../../../../../tests/maintenance-window/shift-planner/fixture";

const matches = new Set<string>();
afterEach(() => {
  for (const id of matches) releaseAiMatchRuntime(id);
  matches.clear();
  vi.restoreAllMocks();
});
function current(state: GameState) {
  matches.add(state.matchId);
  const i = input(state, "corp");
  Object.assign(i, buildAiDecisionInputDto(i));
  return i;
}
function step(state: GameState) {
  const i = current(state),
    before = hashState(state),
    d = chooseAiAction(i);
  expect(hashState(state)).toBe(before);
  expect(d).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const a = i.legalActions.find((a) => a.actionId === d.actionId)!;
  expect(a).toBeDefined();
  const p = d.decisionDebug!.planFirstDecision!;
  if (p.route) {
    expect(p.route).toMatchObject({
      actionId: a.actionId,
      stateVersion: state.stateVersion,
    });
    expect(p.selectedStep?.planInstanceId).toBe(p.leafExecutorInstanceId);
  } else expect(i.legalActions).toHaveLength(1);
  return { i, d, a, after: apply(state, a, d.selectedChoices) };
}
function resolve(state: GameState) {
  for (let n = 0; state.pendingChoice && n < 6; n++) state = step(state).after;
  expect(state.pendingChoice).toBeUndefined();
  return state;
}
function nextMandatory(state: GameState) {
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "end_turn"),
  );
  state = apply(
    state,
    offer(state, "runner", (a) => a.type === "end_turn"),
  );
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  return resolve(state);
}
const cases = [
  { mode: "ordinary", rd: 2, required: 2, use: true },
  { mode: "virus", rd: 2, required: 3, use: false },
  { mode: "agenda", rd: 2, required: 3, use: false },
  { mode: "virus", rd: 3, required: 3, use: true },
  { mode: "replacement", rd: 2, required: 3, use: false },
  { mode: "replacement", rd: 3, required: 3, use: true },
  { mode: "replacement_virus", rd: 3, required: 4, use: false },
  { mode: "replacement_virus", rd: 4, required: 4, use: true },
];

it.each(cases)(
  "preserves the real next mandatory draw after $mode with $rd cards",
  ({ mode, rd, required, use }) => {
    const f = fixture(mode.startsWith("replacement"));
    if (mode === "agenda") {
      const agenda = addRezzedCorpRootForTest(f.state, 7, "r2", "draw-lab");
      f.state.cardInstances[agenda]!.advancementCounters = 3;
      f.state = apply(
        f.state,
        offer(
          f.state,
          "corp",
          (a) => a.type === "score_agenda" && a.source === agenda,
        ),
      );
    }
    exactHq(f.state, []);
    trimRd(f.state, rd);
    f.state.corp.clicks = 1;
    if (mode.includes("virus"))
      f.state.purgeableRunnerVirusCounters = { corp: { skivviss: 1 } };
    const before = structuredClone(f.state),
      i = current(before);
    const q = i.playerView.corpInstalledDrawQuotes!.find(
      (q) => q.sourceCardInstanceId === f.source,
    )!;
    expect(q).toMatchObject({
      requiredRdCount: required,
      baseDrawCount: 1,
      assumption: "source_operational",
    });
    expect(getPlayerView(before, "runner")).not.toHaveProperty(
      "corpInstalledDrawQuotes",
    );
    for (const id of before.corp.rd)
      expect(JSON.stringify(q)).not.toContain(id);
    const head = step(before);
    expect(
      head.a.source === f.source && head.a.type === "activated_card_ability",
    ).toBe(use);
    if (use)
      expect(
        head.d.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
      ).toBe("corp.hand_and_agenda_management");
    else {
      const activation = i.legalActions.find(
        (a) => a.source === f.source && a.type === "activated_card_ability",
      )!;
      expect(corpHandArchiveNoNeedDisposition(i, activation)).toMatchObject({
        disposition: "explicitly_nonproductive",
        ownerModuleId: "corp.hand_and_agenda_management",
        evidenceCode:
          "corp_hand_archive_optional_draw_conflicts_with_mandatory_horizon",
      });
    }
    const after = nextMandatory(resolve(head.after));
    expect(after.winner).toBeNull();
    expect(validateGameState(after).ok).toBe(true);
    assertReplay(before, after);
  },
);

it.each([2, 3])(
  "applies the same consumption guard before a real rez with %s cards",
  (rd) => {
    const f = fixture();
    exactHq(f.state, []);
    trimRd(f.state, rd);
    f.state.cardInstances[f.source]!.rezzed = false;
    f.state.cardInstances[f.source]!.faceup = false;
    f.state.purgeableRunnerVirusCounters = { corp: { skivviss: 1 } };
    f.state.corp.clicks = 1;
    const before = structuredClone(f.state),
      head = step(before);
    expect(head.a.type === "rez_card" && head.a.source === f.source).toBe(
      rd === 3,
    );
    if (rd === 3) {
      const use = step(head.after);
      expect(use.a).toMatchObject({
        type: "activated_card_ability",
        source: f.source,
      });
      const after = nextMandatory(resolve(use.after));
      expect(after.winner).toBeNull();
      assertReplay(before, after);
    } else {
      expect(head.after.cardInstances[f.source]!.rezzed).toBe(false);
      const after = nextMandatory(head.after);
      expect(after.winner).toBeNull();
      assertReplay(before, after);
    }
  },
);

it.each([3, 4])(
  "shares the guard with the two-card draw/discard function at %s cards",
  (rd) => {
    const f = corpFixture([674]),
      source = f.installed[674]![0]!;
    exactHq(f.state, []);
    trimRd(f.state, rd);
    f.state.corp.clicks = 1;
    f.state.purgeableRunnerVirusCounters = { corp: { skivviss: 1 } };
    const before = structuredClone(f.state),
      q = current(before).playerView.corpInstalledDrawQuotes!.find(
        (q) => q.sourceCardInstanceId === source,
      )!;
    expect(q).toMatchObject({ baseDrawCount: 2, requiredRdCount: 4 });
    const head = step(before);
    expect(
      head.a.type === "activated_card_ability" && head.a.source === source,
    ).toBe(rd === 4);
    const after = nextMandatory(resolve(head.after));
    expect(after.winner).toBeNull();
    assertReplay(before, after);
  },
);

it.each([3, 4])(
  "applies the same guard before normal repair at %s cards",
  (rd) => {
    const f = corpFixture([674]),
      source = f.installed[674]![0]!;
    exactHq(f.state, []);
    trimRd(f.state, rd);
    f.state.corp.clicks = 2;
    f.state.cardInstances[source]!.maintenance = true;
    f.state.purgeableRunnerVirusCounters = { corp: { skivviss: 1 } };
    const before = structuredClone(f.state),
      repairInput = current(before);
    const repairAction = repairInput.legalActions.find(
      (a) => a.type === "repair_card" && a.source === source,
    )!;
    if (rd === 3)
      expect(
        corpHandArchiveNoNeedDisposition(repairInput, repairAction),
      ).toMatchObject({
        disposition: "explicitly_nonproductive",
        ownerModuleId: "corp.hand_and_agenda_management",
        evidenceCode:
          "corp_hand_archive_optional_draw_conflicts_with_mandatory_horizon",
      });
    const head = step(before);
    expect(head.a.type === "repair_card" && head.a.source === source).toBe(
      rd === 4,
    );
    let state = head.after;
    if (rd === 4) {
      expect(state.corp.credits).toBe(before.corp.credits - 2);
      const use = step(state);
      expect(use.a).toMatchObject({ type: "activated_card_ability", source });
      state = resolve(use.after);
    } else expect(state.cardInstances[source]!.maintenance).toBe(true);
    const after = nextMandatory(state);
    expect(after.winner).toBeNull();
    assertReplay(before, after);
  },
);

it.each([
  "absent",
  "stale",
  "source",
  "capability",
  "consumption",
  "mandatory",
])("fails closed on a %s installed-draw quote", (drift) => {
  const f = fixture();
  exactHq(f.state, []);
  const i = current(f.state),
    card = i.playerView.servers
      .flatMap((s) => s.root)
      .find((c) => c.instanceId === f.source)!;
  const q = i.playerView.corpInstalledDrawQuotes!.find(
    (q) => q.sourceCardInstanceId === f.source,
  )!;
  if (drift === "absent") delete i.playerView.corpInstalledDrawQuotes;
  if (drift === "stale") q.stateVersion++;
  if (drift === "source") q.sourceDefinitionId = 674;
  if (drift === "capability") q.capabilityKey += "_other";
  if (drift === "consumption") q.grossDrawCount++;
  if (drift === "mandatory") q.nextMandatoryBaseDrawCount++;
  expect(() => corpHandArchiveCurrentNeed(i, card)).toThrow(
    expect.objectContaining({ code: "engine_quote_contract_failed" }),
  );
  if (["stale", "consumption"].includes(drift))
    expect(() => buildAiDecisionInputDto(i)).toThrow(/installed draw horizon/);
});

it.each([2, 3])(
  "keeps independent look/draw parameters through real execution at %s cards",
  (rd) => {
    const originalEngine = engineCards.engineCardByDefinitionId;
    const originalPlanning = planningCards.planningCardByDefinitionId;
    const originalImpl = implementations.cardImplementationForDefinitionId;
    const originalBinding =
      capabilityBindings.activatedAbilityBindingForLegalAction;
    // The production default captures its getter at module initialization.
    // Feed the parameterized CardSpec through the existing authority port.
    vi.spyOn(
      capabilityBindings,
      "activatedAbilityBindingForLegalAction",
    ).mockImplementation((definition, action) =>
      originalBinding(definition, action, {
        engineCardForDefinitionId: engineCards.engineCardByDefinitionId,
      }),
    );
    vi.spyOn(engineCards, "engineCardByDefinitionId").mockImplementation(
      (id) => {
        const c = originalEngine(id);
        return id !== 683 || !c
          ? c
          : {
              ...c,
              engine: {
                ...c.engine,
                abilities: c.engine.abilities!.map((a) => ({
                  ...a,
                  effects: a.effects.map((e) =>
                    e.kind === "corp_rd_top_reorder_then_draw"
                      ? { ...e, maxLookCount: 1, drawCount: 2 }
                      : e,
                  ),
                })),
              },
            };
      },
    );
    vi.spyOn(planningCards, "planningCardByDefinitionId").mockImplementation(
      (id) => {
        const c = originalPlanning(id);
        return id !== 683 || !c
          ? c
          : {
              ...c,
              engine: {
                ...c.engine,
                abilities: c.engine.abilities!.map((a) => ({
                  ...a,
                  effects: a.effects.map((e) =>
                    e.kind === "corp_rd_top_reorder_then_draw"
                      ? { ...e, maxLookCount: 1, drawCount: 2 }
                      : e,
                  ),
                })),
              },
            };
      },
    );
    vi.spyOn(
      implementations,
      "cardImplementationForDefinitionId",
    ).mockImplementation((id) => {
      const c = originalImpl(id);
      return id !== 683 || !c
        ? c
        : {
            ...c,
            abilities: c.abilities!.map((a) => ({
              ...a,
              effects: a.effects.map((e) =>
                e.kind === "corp_rd_top_reorder_then_draw"
                  ? { ...e, maxLookCount: 1, drawCount: 2 }
                  : e,
              ),
            })),
          };
    });
    const f = fixture();
    exactHq(f.state, []);
    trimRd(f.state, rd);
    f.state.corp.clicks = 1;
    const before = structuredClone(f.state);
    expect(
      current(before).playerView.corpInstalledDrawQuotes!.find(
        (q) => q.sourceCardInstanceId === f.source,
      ),
    ).toMatchObject({ baseDrawCount: 2, requiredRdCount: 3 });
    const head = step(before);
    expect(
      head.a.type === "activated_card_ability" && head.a.source === f.source,
    ).toBe(rd === 3);
    if (rd === 3) {
      expect(head.after.corp.hq).toHaveLength(2);
      expect(head.after.pendingChoice).toBeUndefined();
    }
    const after = nextMandatory(head.after);
    expect(after.winner).toBeNull();
    assertReplay(before, after);
  },
);
