import { assertSafeEventPayloadForSurface } from "../../view/surface-policy";
import { applyRunWindowPayloadPatch } from "../../run/windows/run-window-sequence-types";
import type { ChoiceRequest, LegalAction } from "@netgrid/shared";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  isHqToNewRemoteInstallRezChoiceSource,
  isHqToNewRemoteInstallRezRezChoiceSource,
} from "./hq-to-new-remote-install-rez-sequence";
import { isScoredIceMarkModifierChoiceSource } from "./scored-rezzed-ice-mark-modifier-sequence";
import { orderedFortRebuildPublicPayload } from "../../run/windows/ordered-fort-rebuild-sequence";
import { isScoredAgendaFreeRezChoiceSource } from "./scored-agenda-free-rez-sequence";
import {
  resolveScoredAgendaSequenceChoice,
  findScoredAgendaSequenceChoiceResolver,
  SCORED_AGENDA_SEQUENCE_CHOICES,
} from "./scored-agenda-sequence-registry";
import {
  findScoredAgendaScoreTimeResolver,
  SCORED_AGENDA_SCORE_TIME_RESOLVERS,
} from "./scored-agenda-score-time-registry";
import { SCORED_AGENDA_DIRECT_EFFECT_RESOLVERS } from "./scored-agenda-direct-effect-registry";
import {
  findScoredAgendaFlowChoiceResolver,
  SCORED_AGENDA_FLOW_CHOICES,
} from "./scored-agenda-flow-choice-registry";
import type { CorpInstallRezSequenceHandlerHost } from "./scored-agenda-sequence-host";
import {
  applySequenceResolution,
  applySequencePayloadPatch,
  corpSequenceContextPayload,
} from "./scored-agenda-sequence-types";
import {
  isAgendaPurgeInstallTargetChoiceSource,
  isAgendaPurgeRunnerReviewChoiceSource,
} from "./agenda-purge-install-target-sequence";

// Legacy kinds share the resolver of their current kind.
const SCORED_AGENDA_CHOICE_RESOLVERS = [
  ...new Set(Object.values(SCORED_AGENDA_SEQUENCE_CHOICES)),
];
const SCORED_AGENDA_FLOW_CHOICE_RESOLVERS = [
  ...new Set(Object.values(SCORED_AGENDA_FLOW_CHOICES)),
];

describe("scored agenda sequence contract matrix", () => {
  it("keeps every current resolver valid and its id unique across sequence stages", () => {
    const resolvers = [
      ...SCORED_AGENDA_SCORE_TIME_RESOLVERS,
      ...SCORED_AGENDA_CHOICE_RESOLVERS,
      ...SCORED_AGENDA_FLOW_CHOICE_RESOLVERS,
      ...SCORED_AGENDA_DIRECT_EFFECT_RESOLVERS,
    ];
    const ids = resolvers.map((resolver) => resolver.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id.trim().length).toBeGreaterThan(0);

    for (const resolver of SCORED_AGENDA_SCORE_TIME_RESOLVERS) {
      expect(resolver.kind.trim().length).toBeGreaterThan(0);
      expect([
        "choice_start",
        "delegated_host_choice",
        "immediate_effect",
      ]).toContain(resolver.mode);
      expect(resolver.resolveOnScore).toBeTypeOf("function");
    }
    for (const resolver of SCORED_AGENDA_DIRECT_EFFECT_RESOLVERS) {
      expect(["agenda_kind", "definition_fallback"]).toContain(resolver.mode);
      if (resolver.mode === "agenda_kind") {
        expect(resolver.kind).toEqual(expect.stringMatching(/\S/));
      }
      expect(resolver.resolveOnScore).toBeTypeOf("function");
    }
    for (const resolver of [
      ...SCORED_AGENDA_CHOICE_RESOLVERS,
      ...SCORED_AGENDA_FLOW_CHOICE_RESOLVERS,
    ]) {
      expect(resolver.resolve).toBeTypeOf("function");
    }
    const unknown = "v999.unknown_sequence:agenda_1:8";
    expect(findScoredAgendaSequenceChoiceResolver(unknown)).toBeUndefined();
    expect(findScoredAgendaFlowChoiceResolver(unknown)).toBeUndefined();
  });

  it("keeps score-time resolver kinds unique and explicit", () => {
    const kinds = SCORED_AGENDA_SCORE_TIME_RESOLVERS.map(
      (resolver) => resolver.kind,
    );
    expect(new Set(kinds).size).toBe(kinds.length);
    expect(
      SCORED_AGENDA_SCORE_TIME_RESOLVERS.map((resolver) => resolver.id),
    ).toEqual(
      expect.arrayContaining([
        "agenda_purge_score_start",
        "distinct_fort_ice_install_score_start",
        "hq_to_new_remote_install_rez_score_start",
        "optional_draw_on_score_start",
        "scored_agenda_free_rez_score_start",
        "scored_fort_ice_strength_bonus_score_start",
        "scored_hq_agenda_shuffle_credits_score_start",
        "scored_rezzed_ice_mark_modifier_score_start",
        "subtype_reveal_economy_score_start",
      ]),
    );
    expect(
      new Set(
        SCORED_AGENDA_SCORE_TIME_RESOLVERS.map((resolver) => resolver.mode),
      ),
    ).toEqual(
      new Set(["choice_start", "delegated_host_choice", "immediate_effect"]),
    );
  });

  it("maps registered score-time kinds to the expected start resolvers", () => {
    const cases = [
      {
        kind: "score_install_hq_ice_on_distinct_forts",
        id: "distinct_fort_ice_install_score_start",
      },
      {
        kind: "optional_draw_on_score",
        id: "optional_draw_on_score_start",
      },
      {
        kind: "score_draw_or_install_hq_non_agenda",
        id: "draw_or_install_on_score_start",
      },
      {
        kind: "score_install_hq_cards_into_new_remote_then_rez",
        id: "hq_to_new_remote_install_rez_score_start",
      },
      {
        kind: "select_rezzed_ice_mark_modifier",
        id: "scored_rezzed_ice_mark_modifier_score_start",
      },
      {
        kind: "score_rez_installed_ice_at_no_cost",
        id: "scored_agenda_free_rez_score_start",
      },
      {
        kind: "reveal_top_rd_install_and_rez_ice_trash_rest",
        id: "agenda_purge_score_start",
      },
      {
        kind: "reveal_installed_ice_subtype_for_credits",
        id: "subtype_reveal_economy_score_start",
      },
      {
        kind: "shuffle_selected_hq_agendas_into_rd_gain_credits",
        id: "scored_hq_agenda_shuffle_credits_score_start",
      },
      {
        kind: "choose_fort_ice_strength_bonus",
        id: "scored_fort_ice_strength_bonus_score_start",
      },
    ] as const;

    for (const candidate of cases) {
      expect(
        findScoredAgendaScoreTimeResolver({
          kind: candidate.kind,
        } as never)?.id,
      ).toBe(candidate.id);
    }
  });

  it("keeps score-time resolver ids separate from pending-choice resolver ids", () => {
    const choiceResolverIds = new Set(
      SCORED_AGENDA_CHOICE_RESOLVERS.map((resolver) => resolver.id),
    );
    expect(
      SCORED_AGENDA_SCORE_TIME_RESOLVERS.some((resolver) =>
        choiceResolverIds.has(resolver.id),
      ),
    ).toBe(false);
  });

  it("keeps scored-agenda flow choice resolver ids unique and separated", () => {
    const flowResolverIds = SCORED_AGENDA_FLOW_CHOICE_RESOLVERS.map(
      (resolver) => resolver.id,
    );
    const installRezResolverIds = new Set(
      SCORED_AGENDA_CHOICE_RESOLVERS.map((resolver) => resolver.id),
    );
    const scoreTimeResolverIds = new Set(
      SCORED_AGENDA_SCORE_TIME_RESOLVERS.map((resolver) => resolver.id),
    );

    expect(new Set(flowResolverIds).size).toBe(flowResolverIds.length);
    expect(flowResolverIds).toEqual(
      expect.arrayContaining([
        "optional_draw_on_score_choice",
        "scored_agenda_start_draw_flow_choice",
        "scored_rezzed_ice_mark_modifier_flow_choice",
        "subtype_reveal_flow_choice",
      ]),
    );
    expect(flowResolverIds.some((id) => installRezResolverIds.has(id))).toBe(
      false,
    );
    expect(flowResolverIds.some((id) => scoreTimeResolverIds.has(id))).toBe(
      false,
    );
  });

  it("keeps scored-agenda direct effect resolver ids unique", () => {
    const directResolverIds = SCORED_AGENDA_DIRECT_EFFECT_RESOLVERS.map(
      (resolver) => resolver.id,
    );
    const reservedResolverIds = new Set([
      ...SCORED_AGENDA_CHOICE_RESOLVERS.map((resolver) => resolver.id),
      ...SCORED_AGENDA_FLOW_CHOICE_RESOLVERS.map((resolver) => resolver.id),
      ...SCORED_AGENDA_SCORE_TIME_RESOLVERS.map((resolver) => resolver.id),
    ]);

    expect(new Set(directResolverIds).size).toBe(directResolverIds.length);
    expect(directResolverIds).toEqual(
      expect.arrayContaining([
        "add_counters_on_score_effect",
        "fixed_bonus_agenda_points_score_effect",
        "gain_credits_on_score_effect",
        "gain_credits_per_scored_agenda_point_on_score_effect",
        "overadvance_score_effects",
        "purge_runner_virus_counters_and_prevent_next_effect",
        "score_credit_swing_threshold_effect",
        "scored_agenda_install_rez_credit_score_effect",
      ]),
    );
    expect(directResolverIds.some((id) => reservedResolverIds.has(id))).toBe(
      false,
    );
  });

  it("keeps migrated score-time kinds out of the scored-agenda orchestrator", () => {
    const flowSource = readFileSync(
      new URL("../scored-agenda-flow.ts", import.meta.url),
      "utf8",
    );
    const migratedKinds = [
      "choose_fort_ice_strength_bonus",
      "reveal_installed_ice_subtype_for_credits",
      "shuffle_selected_hq_agendas_into_rd_gain_credits",
      "gain_credits_on_score",
      "add_counters_on_score",
      "overadvance_bonus_agenda_points",
      "overadvance_start_of_corp_turn_credits",
      "overadvance_start_of_corp_turn_actions",
    ];

    for (const kind of migratedKinds) {
      expect(flowSource).not.toContain(kind);
    }
  });

  it("routes the regression choice sources to exactly one current resolver", () => {
    const cases: readonly { source: string; resolverId: string }[] = [
      {
        source: "card_implementation.scored_agenda_free_rez:priority_agenda:8",
        resolverId: "scored_agenda_free_rez_choice",
      },
      {
        source:
          "card_implementation.hq_to_new_remote_install_rez:data_fort_agenda:8",
        resolverId: "hq_to_new_remote_install_rez_install_choice",
      },
      {
        source:
          "card_implementation.hq_to_new_remote_rez:data_fort_agenda:r1:4:8",
        resolverId: "hq_to_new_remote_rez_choice",
      },
      {
        source:
          "card_implementation.agenda_purge_runner_review:agenda_purge_agenda:ice_1:8",
        resolverId: "agenda_purge_runner_review_choice",
      },
      {
        source:
          "card_implementation.agenda_purge_install_targets:agenda_purge_agenda:ice_1:8",
        resolverId: "agenda_purge_target_choice",
      },
    ];

    for (const candidate of cases) {
      expect(findScoredAgendaSequenceChoiceResolver(candidate.source)?.id).toBe(
        candidate.resolverId,
      );
    }
    expect(
      isAgendaPurgeRunnerReviewChoiceSource(
        "card_implementation.agenda_purge_runner_review:agenda:ice:8",
      ),
    ).toBe(true);
    expect(
      isAgendaPurgeInstallTargetChoiceSource(
        "card_implementation.agenda_purge_install_targets:agenda:ice:8",
      ),
    ).toBe(true);
  });

  it("routes the regression scored-agenda flow sources to exactly one current resolver", () => {
    const cases: readonly { source: string; resolverId: string }[] = [
      {
        source: "scored_agenda.draw_or_install:agenda_1:8",
        resolverId: "draw_or_install_on_score_choice",
      },
      {
        source: "scored_agenda.score_draw:agenda_1:8",
        resolverId: "optional_draw_on_score_choice",
      },
      {
        source: "scored_agenda.subtype_reveal:agenda_1:wall:2:8",
        resolverId: "subtype_reveal_flow_choice",
      },
      {
        source: "scored_agenda.rezzed_ice_mark_modifier:transmutation_agenda:8",
        resolverId: "scored_rezzed_ice_mark_modifier_flow_choice",
      },
      {
        source: "scored_agenda.start_draw_choice:employee:8",
        resolverId: "scored_agenda_start_draw_flow_choice",
      },
    ];

    for (const candidate of cases) {
      expect(findScoredAgendaFlowChoiceResolver(candidate.source)?.id).toBe(
        candidate.resolverId,
      );
    }
  });

  it("keeps source recognizers disjoint across representative sequences", () => {
    const recognizers = [
      isScoredAgendaFreeRezChoiceSource,
      isHqToNewRemoteInstallRezChoiceSource,
      isHqToNewRemoteInstallRezRezChoiceSource,
      isAgendaPurgeInstallTargetChoiceSource,
      isScoredIceMarkModifierChoiceSource,
    ];
    const sources = [
      "card_implementation.scored_agenda_free_rez:priority_agenda:8",
      "card_implementation.hq_to_new_remote_install_rez:data_fort_agenda:8",
      "card_implementation.hq_to_new_remote_rez:data_fort_agenda:r1:4:8",
      "card_implementation.agenda_purge_install_targets:agenda_purge_agenda:ice_1:8",
      "scored_agenda.rezzed_ice_mark_modifier:transmutation_agenda:8",
    ];

    for (const source of sources) {
      expect(
        recognizers.filter((recognizer) => recognizer(source)),
      ).toHaveLength(1);
    }
  });

  it("does not mutate host state or payload for choices of another domain", () => {
    const choice: ChoiceRequest = {
      choiceId: "unknown_choice",
      side: "corp",
      source: "setup.mulligan",
      prompt: "Unknown",
      kind: "select_option",
      options: [],
      minSelections: 0,
      maxSelections: 0,
      stateVersion: 8,
      visibility: "public",
    };
    const legalAction = {
      side: "corp",
      costs: [],
      payload: { existing: true },
    } as unknown as LegalAction;
    const host = {
      state: { pendingChoice: choice },
      legalAction,
    } as unknown as CorpInstallRezSequenceHandlerHost;

    expect(resolveScoredAgendaSequenceChoice(host)).toEqual({
      handled: false,
    });
    expect(host.state.pendingChoice).toBe(choice);
    expect(legalAction.payload).toEqual({ existing: true });
  });

  it("detects hidden card lists when auditing the merged payload", () => {
    const legalAction = {
      side: "corp",
      costs: [],
      payload: { existing: true },
    } as unknown as LegalAction;

    const payload = applySequencePayloadPatch(legalAction, {
      hqCardIds: "secret_card",
    });
    expect(() =>
      assertSafeEventPayloadForSurface(payload, "public_event"),
    ).toThrow(/hidden card data/i);
  });

  it.each([
    ["agenda", applySequencePayloadPatch],
    ["run-window", applyRunWindowPayloadPatch],
  ] as const)(
    "merges only primitive public sequence values, validating before mutation (%s)",
    (_owner, applyPatch) => {
      const action = { side: "corp", costs: [] } as unknown as LegalAction;
      expect(applyPatch(action, {})).toEqual({});
      const patch = { zero: 0, flag: false, empty: "", finite: 0.5 };
      const first = applyPatch(action, patch);
      expect(first).toBe(action.payload);
      expect(first).toEqual(patch);
      const overwritten = applyPatch(action, { zero: 2, flag: true, extra: "ok" });
      expect(overwritten).toBe(action.payload);
      expect(overwritten).toEqual({ zero: 2, flag: true, empty: "", finite: 0.5, extra: "ok" });
      for (const invalid of [null, {}, [], NaN, Infinity, -Infinity]) {
        const input = { changed: 1, invalid } as unknown as Record<string, string | number | boolean>;
        const fingerprint = { ...action.payload };
        const before = action.payload;
        const expected = typeof invalid === "number"
          ? "runtime_non_serializable_surface_number:public_event:invalid"
          : "Surface public_event payload field invalid has an unsupported value.";
        expect(() => applyPatch(action, input)).toThrow(new Error(expected));
        expect(action.payload).toBe(before);
        expect(action.payload).toEqual(fingerprint);
      }
    },
  );

  it("applies sequence resolutions through primitive payload patches", () => {
    const legalAction = {
      side: "corp",
      costs: [],
      payload: { existing: true },
    } as unknown as LegalAction;

    const result = applySequenceResolution(legalAction, {
      result: { handled: true },
      stateChanged: true,
      payloadPatch: { scoredAgendaFreeRezChoiceOpened: false },
    });

    expect(result).toEqual({
      handled: true,
      stateChanged: true,
      resolvedPayload: {
        existing: true,
        scoredAgendaFreeRezChoiceOpened: false,
      },
    });
    expect(legalAction.payload).toEqual(result.resolvedPayload);
  });

  it("keeps public sequence contexts and ordered-fort payloads count-only", () => {
    const context = corpSequenceContextPayload({
      step: "select_hq_cards",
      hqCardIds: "secret_card",
    });
    expect(() =>
      assertSafeEventPayloadForSurface(context, "public_event"),
    ).toThrow(/hidden card data/i);

    const orderedFortPayload = orderedFortRebuildPublicPayload({
      sourceDefinitionId: 127,
      targetServerId: "r1",
      removedCardCount: 2,
      replacementCardCount: 2,
      installedIceCount: 1,
      installedRootCount: 1,
    });
    expect(Object.keys(orderedFortPayload)).not.toContain("hqCardIds");
    expect(JSON.stringify(orderedFortPayload)).not.toContain("secret_card");
  });
});
