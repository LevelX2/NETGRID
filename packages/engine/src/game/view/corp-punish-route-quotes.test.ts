import {
  CORP_PUNISH_ROUTE_QUOTE_SCHEMA_VERSION,
  type CardDefinitionId,
  type CardInstanceId,
  type CorpPunishRouteQuoteRequest,
  type GameState,
} from "@netgrid/shared";
import {
  canonicalCapabilityId,
  capabilityKey as cardSpecCapabilityKey,
  engineCardByDefinitionId,
} from "@netgrid/cards/engine";
import { describe, expect, it } from "vitest";
import { applyAction } from "../apply-action";
import { createGame } from "../create-game";
import { withEngineFactFrameForState } from "../engine-fact-frame";
import { addCorpCardToHqForTest } from "../../test-fixtures/index-test-helpers";
import { getLegalActions } from "../legal-actions";
import { getPlayerView } from "../player-view";
import { hashState, replayEvents } from "../../index";
import { playerRuleQueries } from "../player-rule-queries";
import { publicInstallationOf } from "../state/public-installation";
import {
  corpPunishRouteRequestFingerprint,
  quoteCorpPunishRoute,
} from "./corp-punish-route-quotes";

const WILSON = 399;
const URBAN = 519;
const SCORCHED = 514;
const UNREGISTERED_CAPABILITY_ID = Number.MAX_SAFE_INTEGER;

describe("Corp punish-route quote request", () => {
  it.each([true, false])(
    "counts one sacrifice across two damage packets (public source: %s)",
    (publicSource) => {
      const state = corpActionState("one-public-sacrifice");
      state.runner.tags = 1;
      const wilson = addConcealedRunnerResource(state, WILSON, "damage");
      state.cardInstances[wilson]!.faceup = publicSource;
      state.cardInstances[wilson]!.rezzed = publicSource;
      const urban = addCorpCardToHqForTest(state, URBAN, "five");
      const scorched = addCorpCardToHqForTest(state, SCORCHED, "four");
      // The source can be held through the first packet for the larger one.
      const request = routeRequest(state, [
        step(state, "damage-four", 0, "meat_damage", scorched),
        step(state, "damage-five", 1, "meat_damage", urban),
      ]);
      const before = structuredClone(state);
      const result = quoteCorpPunishRoute(state, request);
      expect(
        playerRuleQueries(state, "runner").quoteCorpPunishRoute(request),
      ).toMatchObject({ ok: false, error: { code: "ERR_WRONG_SIDE" } });
      expect(result).toMatchObject({
        ok: true,
        quote: {
          complete: true,
          totalActionCredits: 9,
          damageEnvelope: {
            rawDamage: { meat: 9, total: 9 },
            effectiveDamage: { minimum: publicSource ? 4 : 9, maximum: 9 },
            visiblePrevention: {
              knowledge: publicSource ? "bounded_public" : "none_visible",
              maximumPreventableDamage: publicSource ? 5 : 0,
            },
          },
        },
      });
      if (!publicSource)
        expect(JSON.stringify(result)).not.toContain(JSON.stringify(wilson));
      // Wilson is not a Hidden resource under the actual card rules. The
      // nonpublic prevention branch above is synthetic; verify the delivered
      // views with a genuine face-down Hidden resource on a separate board.
      const visibilityState = structuredClone(state);
      visibilityState.cardInstances[wilson]!.faceup = true;
      visibilityState.cardInstances[wilson]!.rezzed = true;
      const hidden = addConcealedRunnerResource(
        visibilityState,
        198,
        "actual-hidden",
      );
      const corpView = getPlayerView(visibilityState, "corp");
      const runnerView = getPlayerView(visibilityState, "runner");
      expect(
        runnerView.own.rig!.find((card) => card.instanceId === hidden),
      ).toMatchObject({ known: true, definitionId: 198 });
      expect(JSON.stringify(corpView)).not.toContain(JSON.stringify(hidden));
      expect(JSON.stringify(corpView)).not.toContain("Expendable Family Member");
      const publicWilson = publicInstallationOf(visibilityState, wilson);
      expect(publicWilson).toMatch(/^installed-position-v2:\d+$/);
      expect(
        runnerView.own.rig!.find((card) => card.instanceId === wilson),
      ).toMatchObject({
        known: true,
        definitionId: WILSON,
      });
      const publicSources = corpView.opponent.rig!.filter(
        (card) => card.instanceId === publicWilson,
      );
      expect(publicSources).toHaveLength(1);
      expect(publicSources[0]).toMatchObject({
        known: true,
        definitionId: WILSON,
      });
      expect(JSON.stringify(corpView)).not.toContain(JSON.stringify(wilson));
      expect(state).toEqual(before);
    },
  );

  it.each(["direct", "trace"] as const)(
    "uses the actual %s tag outcome before pricing the damage",
    (source) => {
      const state = corpActionState("public-tag-and-damage-sacrifice");
      state.traceRulesProfile = "modern_open";
      state.runnerTurnFlags!.stoleAgendaLastTurn = true;
      state.runnerTurnFlags!.runAttemptsLastTurn = 1;
      state.runner.credits = 3;
      const wilson = addConcealedRunnerResource(state, WILSON, "tag");
      state.cardInstances[wilson]!.faceup = true;
      state.cardInstances[wilson]!.rezzed = true;
      const tag = addCorpCardToHqForTest(
        state,
        source === "direct"
          ? 518
          : 496,
        "tag",
      );
      const damage = addCorpCardToHqForTest(state, URBAN, "damage");
      const request = routeRequest(state, [
        step(state, "tag", 0, source === "direct" ? "tag" : "trace_tag", tag),
        step(state, "damage", 1, "meat_damage", damage),
      ]);
      expect(quoteCorpPunishRoute(state, request)).toMatchObject({
        ok: true,
        quote: {
          complete: true,
          tagOutcomeEnvelope: { addedTags: { minimum: 0, maximum: 1 } },
          damageEnvelope: {
            effectiveDamage: { minimum: 0, maximum: 5 },
            visiblePrevention: { maximumPreventableDamage: 5 },
          },
        },
      });
    },
  );

  it("never prices damage prevention from a source already spent on a tag", () => {
    const state = corpActionState("spent-public-sacrifice");
    state.runner.tags = 1;
    state.runnerTurnFlags!.stoleAgendaLastTurn = true;
    const wilson = addConcealedRunnerResource(state, WILSON, "spent");
    state.cardInstances[wilson]!.faceup = true;
    state.cardInstances[wilson]!.rezzed = true;
    const tag = addCorpCardToHqForTest(state, 518, "tag");
    const damage = addCorpCardToHqForTest(state, URBAN, "damage");
    const action = getLegalActionForCard(state, tag);
    const started = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    if (!started.ok) throw new Error(started.error.message);
    const choice = started.state.pendingChoice!;
    const prevent = choice.options.find(
      (option) => option.metadata?.optionKind === "prevent_tag",
    )!;
    expect(prevent).toBeDefined();
    const resolve = getLegalActions(started.state, "runner").find(
      (candidate) => candidate.type === "resolve_choice",
    )!;
    const resolved = applyAction(started.state, {
      matchId: state.matchId,
      side: "runner",
      actionId: resolve.actionId,
      clientKnownStateVersion: started.state.stateVersion,
      selectedChoices: {
        choiceId: choice.choiceId,
        selectedOptionIds: [prevent.id],
      },
    });
    if (!resolved.ok) throw new Error(resolved.error.message);
    expect(resolved.state.runner.tags).toBe(1);
    expect(resolved.state.runner.rig.resources).not.toContain(wilson);
    expect(
      quoteCorpPunishRoute(
        resolved.state,
        routeRequest(resolved.state, [
          step(resolved.state, "damage", 0, "meat_damage", damage),
        ]),
      ),
    ).toMatchObject({
      ok: true,
      quote: {
        complete: true,
        damageEnvelope: { effectiveDamage: { minimum: 5, maximum: 5 } },
      },
    });
  });

  it("keeps a public permanent prevention outside the one-shot quote", () => {
    const state = corpActionState("public-permanent-prevention");
    state.runner.tags = 1;
    state.runnerPermanentMeatDamagePrevention = true;
    const wilson = addConcealedRunnerResource(state, WILSON, "public");
    state.cardInstances[wilson]!.faceup = true;
    state.cardInstances[wilson]!.rezzed = true;
    const damage = addCorpCardToHqForTest(state, URBAN, "damage");
    expect(
      quoteCorpPunishRoute(
        state,
        routeRequest(state, [step(state, "damage", 0, "meat_damage", damage)]),
      ),
    ).toMatchObject({
      ok: true,
      quote: {
        complete: false,
        incompleteReasons: ["damage_prevention_quote_incomplete"],
      },
    });
  });

  it("certifies the installed SP-848 damage head with its agenda-point cost", () => {
    const { state, request } = agendaFundedDamageState();
    const action = getLegalActions(state, "corp").find(
      (a) => a.actionId === request.steps[0]!.currentLegalActionId,
    )!;
    expect(quoteCorpPunishRoute(state, request)).toMatchObject({
      ok: true,
      quote: {
        complete: true,
        totalClicks: 1,
        totalActionCredits: 0,
        steps: [
          {
            agendaPointCost: 3,
            currentLegalAction: { actionId: action.actionId },
          },
        ],
        damageEnvelope: { effectiveDamage: { minimum: 15, maximum: 15 } },
      },
    });
    const applied = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    expect(applied).toMatchObject({
      ok: true,
      state: { winner: "corp", corpBonusAgendaPoints: 0 },
    });
  });

  it.each(["tags", "agenda points"])(
    "rejects an installed damage head without sufficient %s",
    (missing) => {
      const { state, request } = agendaFundedDamageState();
      if (missing === "tags") state.runner.tags = 1;
      else state.corpBonusAgendaPoints = 2;
      expect(quoteCorpPunishRoute(state, request)).toMatchObject({
        ok: true,
        quote: { complete: false },
      });
      expect(
        getLegalActions(state, "corp").some(
          (a) => a.actionId === request.steps[0]!.currentLegalActionId,
        ),
      ).toBe(false);
    },
  );

  it("keeps public prevention bounded and concealed response identity unknown", async () => {
    const { state, request } = agendaFundedDamageState();
    addArmoredFridge(state, "runner_fridge_rock_test", 7);
    expect(quoteCorpPunishRoute(state, request)).toMatchObject({
      ok: true,
      quote: {
        complete: true,
        damageEnvelope: {
          visiblePrevention: { maximumPreventableDamage: 7 },
          effectiveDamage: { minimum: 8, maximum: 15 },
        },
      },
    });
    const hidden = addConcealedRunnerResource(state, 200, "rock-hidden");
    const unknown = quoteCorpPunishRoute(state, request);
    expect(unknown).toMatchObject({
      ok: true,
      quote: {
        complete: true,
        guarantee: "unknown",
        responseKnowledge: "unknown",
      },
    });
    expect(JSON.stringify(unknown)).not.toContain("hq-mole");
    expect(JSON.stringify(unknown)).not.toContain(JSON.stringify(hidden));
    const { getPlayerView } = await import("../player-view");
    const view = getPlayerView(state, "corp");
    const owner = getPlayerView(state, "runner");
    expect(JSON.stringify(view)).not.toContain(JSON.stringify(hidden));
    expect(JSON.stringify(view)).not.toContain("HQ Mole");
    expect(owner.own.rig!.find((card) => card.instanceId === hidden))
      .toMatchObject({ known: true, definitionId: 200 });
  });

  it.each([
    { profile: "modern_open" as const, credits: 16, bid: 7, tags: 1 },
    { profile: "modern_open" as const, credits: 8, bid: 5, tags: 0 },
  ])(
    "SP-564 quotes only Engine-offered bids ($profile, $credits credits)",
    ({ profile, credits, bid, tags }) => {
      const state = corpActionState("modern-unbounded-chance");
      state.traceRulesProfile = profile;
      state.corp.credits = credits;
      state.runner.credits = 11;
      state.runnerTurnFlags!.runAttemptsLastTurn = 1;
      const chance = addCorpCardToHqForTest(
        state,
        496,
        "chance-above-printed",
      );
      const scorched = addCorpCardToHqForTest(
        state,
        514,
        "payoff",
      );
      const before = structuredClone(state);
      const quote = quoteCorpPunishRoute(
        state,
        routeRequest(state, [
          canonicalStep(
            "trace-tag",
            0,
            "trace_tag",
            chance,
            496,
            "abilities_on_play_trace",
          ),
          canonicalStep(
            "damage",
            1,
            "meat_damage",
            scorched,
            514,
            "abilities_on_play_damage",
          ),
        ]),
      );
      expect(quote).toMatchObject({
        ok: true,
        quote: {
          complete: true,
          tagOutcomeEnvelope: { addedTags: { minimum: tags, maximum: 1 } },
          responsePaymentEnvelope: {
            corpResponseCredits: { maximum: bid },
            totalCorpCredits: { maximum: 5 + bid },
          },
          damageEnvelope: {
            effectiveDamage: { minimum: tags ? 4 : 0, maximum: 4 },
          },
        },
      });
      expect(state).toEqual(before);
    },
  );
  it.each([0, 1])(
    "counts only affordable public prevention through two hits with %i runner credits",
    (credits) => {
      const state = corpActionState("liquid-prevention");
      state.runner.tags = 1;
      state.runner.credits = credits;
      const leland = addConcealedRunnerResource(state, 379, "leland");
      state.cardInstances[leland]!.faceup = true;
      state.cardInstances[leland]!.rezzed = true;
      const small = addCorpCardToHqForTest(state, 513, "two");
      const large = addCorpCardToHqForTest(state, SCORCHED, "four");
      const request = routeRequest(state, [
        step(state, "first", 0, "meat_damage", small),
        step(state, "second", 1, "meat_damage", large),
      ]);
      const before = structuredClone(state);
      const result = quoteCorpPunishRoute(state, request);
      expect(result).toMatchObject({
        ok: true,
        quote: {
          complete: true,
          damageEnvelope: {
            effectiveDamage: { minimum: 6 - credits, maximum: 6 },
            visiblePrevention: { maximumPreventableDamage: credits },
          },
        },
      });
      expect(state).toEqual(before);
      const hidden = addConcealedRunnerResource(state, 190, "hidden");
      expect(state.cardInstances[hidden]!.faceup).toBe(false);
      expect(quoteCorpPunishRoute(state, request)).toEqual(result);
    },
  );

  it.each([
    { profile: "classic_blind", bid: 1 },
    { profile: "modern_open", bid: 0 },
  ] as const)(
    "binds the installed trace to source, ability, action and state under $profile",
    ({ profile, bid }) => {
      const state = corpActionState("installed-trace");
      state.traceRulesProfile = profile;
      state.corp.clicks = 2;
      state.corp.credits = 4;
      state.runner.credits = 1;
      const id = activeRemoteSource(state, 522);
      const damage = addCorpCardToHqForTest(state, SCORCHED, "scorched");
      const action = getLegalActions(state, "corp").find(
        (a) => a.source === id && a.type === "activated_card_ability",
      )!;
      const head = {
        ...canonicalStep(
          "trace",
          0,
          "trace_tag",
          id,
          522,
          "abilities_activated_corp_main_trace",
        ),
        currentLegalActionId: action.actionId,
      };
      const request = routeRequest(state, [
        head,
        step(state, "damage", 1, "meat_damage", damage),
      ]);
      const before = structuredClone(state);
      expect(quoteCorpPunishRoute(state, request)).toMatchObject({
        ok: true,
        quote: {
          complete: true,
          totalClicks: 2,
          traceBid: { amount: bid },
          responsePaymentEnvelope: { totalCorpCredits: { maximum: 3 + bid } },
          tagOutcomeEnvelope: { addedTags: { minimum: 1, maximum: 1 } },
          damageEnvelope: { effectiveDamage: { minimum: 4 } },
          steps: [
            { currentLegalAction: { actionId: action.actionId, source: id } },
            {},
          ],
        },
      });
      expect(state).toEqual(before);
      for (const change of [
        "inactive",
        "foreign",
        "wrong_action",
        "wrong_ability",
        "no_slot",
      ]) {
        const copy = structuredClone(state);
        const probe = structuredClone(request);
        if (change === "inactive") copy.cardInstances[id]!.rezzed = false;
        if (change === "foreign") copy.cardInstances[id]!.controller = "runner";
        if (change === "no_slot") copy.corp.servers.at(-1)!.root = [];
        if (change === "wrong_action")
          probe.steps[0]!.currentLegalActionId = "wrong";
        if (change === "wrong_ability")
          probe.steps[0]!.sourceCapabilityId =
            probe.steps[1]!.sourceCapabilityId;
        expect(quoteCorpPunishRoute(copy, probe), change).toMatchObject({
          ok: true,
          quote: { complete: false },
        });
      }
      expect(
        quoteCorpPunishRoute(state, {
          ...request,
          stateVersion: state.stateVersion + 1,
        }),
      ).toMatchObject({
        ok: false,
        error: { code: "ERR_STALE_STATE" },
      });
    },
  );

  it("certifies a scored activated trace head and the following damage", () => {
    const state = corpActionState("scored-trace-head");
    state.corp.clicks = 2;
    state.corp.credits = 8;
    state.runner.credits = 1;
    const id = addCorpCardToHqForTest(
      state,
      419,
      "scored-trace",
    );
    state.corp.hq = state.corp.hq.filter((x) => x !== id);
    state.corp.scoreArea.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "scoreArea" };
    state.cardInstances[id]!.faceup = true;
    state.cardInstances[id]!.rezzed = true;
    const urban = addCorpCardToHqForTest(
      state,
      519,
      "urban",
    );
    const request = routeRequest(state, [
      canonicalStep(
        "trace",
        0,
        "trace_tag",
        id,
        419,
        "abilities_activated_corp_main_trace",
      ),
      step(state, "damage", 1, "meat_damage", urban),
    ]);
    const before = structuredClone(state);
    expect(quoteCorpPunishRoute(state, request)).toMatchObject({
      ok: true,
      quote: {
        complete: true,
        totalClicks: 2,
        totalActionCredits: 6,
        steps: [
          {
            currentLegalAction: { type: "activated_card_ability", source: id },
          },
          {},
        ],
        tagOutcomeEnvelope: { addedTags: { minimum: 1, maximum: 1 } },
        damageEnvelope: { rawDamage: { meat: 5 } },
      },
    });
    expect(state).toEqual(before);
    for (const boundary of [
      "hq",
      "foreign",
      "clicks",
      "capability",
      "action",
    ] as const) {
      const probe = structuredClone(state),
        req = structuredClone(request);
      if (boundary === "hq") {
        probe.corp.scoreArea = probe.corp.scoreArea.filter((x) => x !== id);
        probe.corp.hq.push(id);
        probe.cardInstances[id]!.zone = { side: "corp", zone: "hq" };
      }
      if (boundary === "foreign")
        probe.cardInstances[id]!.controller = "runner";
      if (boundary === "clicks") probe.corp.clicks = 0;
      if (boundary === "capability")
        req.steps[0]!.sourceCapabilityId = UNREGISTERED_CAPABILITY_ID;
      if (boundary === "action")
        req.steps[0]!.currentLegalActionId = "foreign-action";
      expect(quoteCorpPunishRoute(probe, req), boundary).toMatchObject({
        ok: true,
        quote: { complete: false },
      });
    }
    const stale = structuredClone(request);
    stale.stateVersion--;
    expect(quoteCorpPunishRoute(state, stale)).toMatchObject({ ok: false });
  });
  it.each([0, 12])(
    "certifies public forced success and its extra tag against Runner bid %i",
    (runnerBid) => {
      const state = corpActionState("public-forced-success");
      state.corp.credits = 8;
      state.corp.clicks = 2;
      state.runner.credits = 12;
      state.runnerTurnFlags!.runAttemptsLastTurn = 1;
      for (const id of state.runner.grip.splice(4)) {
        state.runner.heap.push(id);
        state.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
      }
      const chance = addCorpCardToHqForTest(
        state,
        496,
        "chance",
      );
      const urban = addCorpCardToHqForTest(
        state,
        519,
        "urban",
      );
      const crash = addConcealedRunnerResource(
        state,
        48,
        "public",
      );
      state.cardInstances[crash]!.faceup = true;
      const request = routeRequest(state, [
        canonicalStep(
          "tag",
          0,
          "trace_tag",
          chance,
          496,
          "abilities_on_play_trace",
        ),
        canonicalStep(
          "damage",
          1,
          "meat_damage",
          urban,
          519,
          "abilities_on_play_damage",
        ),
      ]);
      const before = structuredClone(state);
      expect(quoteCorpPunishRoute(state, request)).toMatchObject({
        ok: true,
        quote: {
          complete: true,
          totalClicks: 2,
          tagOutcomeEnvelope: { addedTags: { minimum: 2, maximum: 2 } },
          responsePaymentEnvelope: {
            corpResponseCredits: { minimum: 0, maximum: 0 },
            totalCorpCredits: { minimum: 8, maximum: 8 },
          },
          damageEnvelope: {
            runnerHandCount: 4,
            effectiveDamage: { minimum: 5, maximum: 5 },
          },
          responseKnowledge: "public_exact",
        },
      });
      expect(state).toEqual(before);
      const concealed = structuredClone(state);
      concealed.cardInstances[crash]!.faceup = false;
      const other = structuredClone(concealed);
      other.cardInstances[crash]!.definitionId = 200;
      expect(quoteCorpPunishRoute(concealed, request)).toEqual(
        quoteCorpPunishRoute(other, request),
      );
      let current = state;
      for (const [side, source, bid] of [
        ["corp", chance, undefined],
        ["corp", undefined, 0],
        ["runner", undefined, runnerBid],
        ["corp", urban, undefined],
      ] as const) {
        const action = getLegalActions(current, side).find((a) =>
          source ? a.source === source : a.type === "resolve_choice",
        );
        expect(action).toBeDefined();
        const result = applyAction(current, {
          matchId: current.matchId,
          side,
          actionId: action!.actionId,
          clientKnownStateVersion: current.stateVersion,
          ...(bid === undefined
            ? {}
            : {
                selectedChoices: {
                  choiceId: current.pendingChoice!.choiceId,
                  selectedOptionIds: ["bid_" + bid],
                },
              }),
        });
        expect(result.ok).toBe(true);
        if (!result.ok) throw new Error(result.error.message);
        current = result.state;
      }
      expect(current.winner).toBe("corp");
      expect(current.runner.tags).toBe(2);
      expect(current.corp.credits).toBe(0);
    },
  );

  it("rejects a forged hardware capability outside CardSpec authority", () => {
    const state = corpActionState("punish-route-hardware-owner-xor");
    state.runner.tags = 1;
    const source = addCorpCardToHqForTest(
      state,
      511,
      "hardware-trash",
    );
    const request = routeRequest(state, [
      {
        ...step(state, "hardware-trash", 0, "hardware_trash", source),
        sourceCapabilityBindingKind: "card_spec_capability_key",
        sourceCapabilityId: UNREGISTERED_CAPABILITY_ID,
      },
    ]);

    expect(quoteCorpPunishRoute(state, request)).toMatchObject({
      ok: true,
      quote: {
        complete: false,
        incompleteReasons: ["source_capability_unsupported"],
      },
    });
  });

  it("rejects a nonnumeric capability ID at the request boundary", () => {
    const state = corpActionState("punish-route-malformed-capability-id");
    const source = addCorpCardToHqForTest(
      state,
      106,
      "tag",
    );
    const request = routeRequest(state, [
      {
        ...step(state, "tag", 0, "tag", source),
        sourceCapabilityBindingKind: "card_spec_capability_key",
        sourceCapabilityId: "bad/id" as unknown as number,
      },
    ]);

    expect(() => quoteCorpPunishRoute(state, request)).not.toThrow();
    expect(quoteCorpPunishRoute(state, request)).toMatchObject({
      ok: false,
      error: { code: "ERR_INVALID_TARGET" },
    });
  });

  it("certifies an adaptive Tag -> 4 meat damage route with exact action and response credits", () => {
    const state = corpActionState("punish-route-tag-four");
    const tag = addCorpCardToHqForTest(
      state,
      106,
      "tag",
    );
    const four = addCorpCardToHqForTest(
      state,
      514,
      "four",
    );
    const request = routeRequest(state, [
      step(state, "tag", 0, "tag", tag),
      step(state, "damage-4", 1, "meat_damage", four),
    ]);
    const before = structuredClone(state);

    const result = quoteCorpPunishRoute(state, request);

    expect(result).toMatchObject({
      ok: true,
      quote: {
        complete: true,
        campaignId: "campaign:tag-and-bag",
        routeId: "route:adaptive",
        requestEcho: request,
        totalClicks: 2,
        totalActionCredits: 7,
        tagTrigger: {
          kind: "direct_tag_step",
          sourceStepId: "tag",
        },
        responsePaymentEnvelope: {
          corpResponseCredits: { minimum: 0, maximum: 0 },
          totalCorpCredits: { minimum: 7, maximum: 7 },
        },
        damageEnvelope: {
          rawDamage: { meat: 4, net: 0, core: 0, total: 4 },
          effectiveDamage: { minimum: 4, maximum: 4 },
          visiblePrevention: {
            knowledge: "none_visible",
            maximumPreventableDamage: 0,
          },
        },
        guarantee: "conditional_on_runner_response",
        responseKnowledge: "unknown",
      },
    });
    if (!result.ok) throw new Error(result.error.message);
    expect(result.quote.requestFingerprint).toBe(
      corpPunishRouteRequestFingerprint(request),
    );
    expect(result.quote.steps[0]?.currentLegalAction).toMatchObject({
      side: "corp",
      type: "play_operation",
      source: tag,
      payload: { cardId: tag },
    });
    expect(result.quote.steps[1]).not.toHaveProperty("currentLegalAction");
    expect(state).toEqual(before);
  });

  it("bounds direct tag prevention through the real Engine response window", () => {
    const state = corpActionState("punish-route-direct-tag-prevention");
    const tag = addCorpCardToHqForTest(
      state,
      106,
      "direct-tag-prevention",
    );
    const damage = addCorpCardToHqForTest(
      state,
      514,
      "direct-tag-damage",
    );
    const fallGuy = addConcealedRunnerResource(
      state,
      373,
      "direct-tag-fall-guy",
    );
    state.cardInstances[fallGuy]!.faceup = true;
    const before = structuredClone(state);

    const request = routeRequest(state, [
      step(state, "direct-tag", 0, "tag", tag),
      step(state, "damage-after-direct-tag", 1, "meat_damage", damage),
    ]);
    const result = quoteCorpPunishRoute(state, request);
    expect(
      withEngineFactFrameForState(state, (source) =>
        quoteCorpPunishRoute(source, request),
      ),
    ).toEqual(result);
    expect(result).toMatchObject({
      ok: true,
      quote: {
        complete: true,
        tagTrigger: { kind: "direct_tag_step", sourceStepId: "direct-tag" },
        responsePaymentEnvelope: {
          responseKind: "runner_optional",
          runnerResponseCredits: { minimum: 0, maximum: state.runner.credits },
        },
        damageEnvelope: {
          rawDamage: { meat: 4, total: 4 },
          effectiveDamage: { minimum: 0, maximum: 4 },
        },
        guarantee: "conditional_on_runner_response",
      },
    });
    expect(state).toEqual(before);
  });

  it("certifies Trojan Horse's canonical encounter-tag utility and exact legal head", () => {
    const state = corpActionState("punish-route-trojan-horse");
    state.runnerTurnFlags = {
      ...(state.runnerTurnFlags ?? {
        stoleAgendaThisTurn: false,
        stoleAgendaLastTurn: false,
      }),
      stoleAgendaLastTurn: true,
    };
    const trojan = addCorpCardToHqForTest(
      state,
      518,
      "trojan-horse",
    );
    const currentAction = getLegalActionForCard(state, trojan);
    const request = routeRequest(state, [
      {
        ...step(state, "trojan-tag", 0, "tag", trojan),
        currentLegalActionId: currentAction.actionId,
      },
    ]);
    const before = structuredClone(state);

    expect(quoteCorpPunishRoute(state, request)).toMatchObject({
      ok: true,
      quote: {
        complete: true,
        totalClicks: 1,
        totalActionCredits: 2,
        guarantee: "guaranteed",
        tagOutcomeEnvelope: {
          addedTags: { minimum: 1, maximum: 1 },
        },
        damageEnvelope: {
          rawDamage: { total: 0 },
          effectiveDamage: { minimum: 0, maximum: 0 },
        },
        tagTrigger: {
          kind: "direct_tag_step",
          sourceStepId: "trojan-tag",
        },
        steps: [
          {
            kind: "tag",
            sourceCardDefinitionId: 518,
            sourceCapabilityId:
              632,
            currentLegalAction: {
              actionId: currentAction.actionId,
              source: trojan,
              payload: { cardId: trojan },
            },
          },
        ],
      },
    });
    expect(state).toEqual(before);
  });

  it.each([
    ["Datapool® by Zetatech", 499, 2, 1],
    ["Netwatch Credit Voucher", 505, 1, 0],
  ] as const)(
    "certifies %s as an additional-tag route while the Runner is already tagged",
    (_title, definitionId, addedTags, credits) => {
      const state = corpActionState(`punish-route-additional-tag-${addedTags}`);
      state.runner.tags = 1;
      const source = addCorpCardToHqForTest(
        state,
        definitionId,
        `additional-tag-${addedTags}`,
      );
      const currentAction = getLegalActionForCard(state, source);

      expect(
        quoteCorpPunishRoute(
          state,
          routeRequest(state, [
            {
              ...step(state, "additional-tag", 0, "tag", source),
              currentLegalActionId: currentAction.actionId,
            },
          ]),
        ),
      ).toMatchObject({
        ok: true,
        quote: {
          complete: true,
          totalClicks: 1,
          totalActionCredits: credits,
          tagTrigger: {
            kind: "existing_tag",
            currentRunnerTags: 1,
          },
          tagOutcomeEnvelope: {
            currentRunnerTags: 1,
            addedTags: { minimum: addedTags, maximum: addedTags },
            projectedRunnerTags: {
              minimum: 1 + addedTags,
              maximum: 1 + addedTags,
            },
          },
          steps: [
            {
              sourceCardDefinitionId: definitionId,
              currentLegalAction: { actionId: currentAction.actionId },
            },
          ],
        },
      });
    },
  );

  it("extends the same route to Tag -> 4 -> 2 without inventing response credits", () => {
    const state = corpActionState("punish-route-tag-four-two");
    const tag = addCorpCardToHqForTest(
      state,
      106,
      "tag",
    );
    const four = addCorpCardToHqForTest(
      state,
      514,
      "four",
    );
    const two = addCorpCardToHqForTest(
      state,
      513,
      "two",
    );

    const result = quoteCorpPunishRoute(
      state,
      routeRequest(state, [
        step(state, "tag", 0, "tag", tag),
        step(state, "damage-4", 1, "meat_damage", four),
        step(state, "damage-2", 2, "meat_damage", two),
      ]),
    );

    expect(result).toMatchObject({
      ok: true,
      quote: {
        complete: true,
        totalClicks: 3,
        totalActionCredits: 7,
        responsePaymentEnvelope: {
          corpResponseCredits: { minimum: 0, maximum: 0 },
          totalCorpCredits: { minimum: 7, maximum: 7 },
        },
        damageEnvelope: {
          rawDamage: { meat: 6, net: 0, core: 0, total: 6 },
          effectiveDamage: { minimum: 6, maximum: 6 },
        },
      },
    });
  });

  it("certifies the public Chance Observation bid bound and hides concealed response identities", () => {
    const state = corpActionState("punish-route-chance-scorched");
    state.corp.credits = 12;
    state.corp.clicks = 3;
    state.runner.credits = 9;
    state.runnerTurnFlags = {
      ...(state.runnerTurnFlags ?? {
        stoleAgendaThisTurn: false,
        stoleAgendaLastTurn: false,
      }),
      runAttemptsLastTurn: 1,
    };
    const chance = addCorpCardToHqForTest(
      state,
      496,
      "chance",
    );
    const scorched = addCorpCardToHqForTest(
      state,
      514,
      "scorched",
    );
    const request = routeRequest(state, [
      canonicalStep(
        "trace-tag",
        0,
        "trace_tag",
        chance,
        496,
        "abilities_on_play_trace",
      ),
      canonicalStep(
        "damage-4",
        1,
        "meat_damage",
        scorched,
        514,
        "abilities_on_play_damage",
      ),
    ]);
    const before = structuredClone(state);

    const clean = quoteCorpPunishRoute(state, request);
    expect(
      withEngineFactFrameForState(state, (source) =>
        quoteCorpPunishRoute(source, request),
      ),
    ).toEqual(clean);

    expect(clean).toMatchObject({
      ok: true,
      quote: {
        complete: true,
        totalClicks: 2,
        totalActionCredits: 5,
        tagTrigger: {
          kind: "trace_tag_step",
          traceLimit: 5,
          sourceStepId: "trace-tag",
        },
        responsePaymentEnvelope: {
          paymentKnowledge: "exact_public",
          corpResponseCredits: { minimum: 0, maximum: 5 },
          totalCorpCredits: { minimum: 5, maximum: 10 },
          runnerResponseCredits: { minimum: 0, maximum: 9 },
        },
        damageEnvelope: {
          effectiveDamage: { minimum: 4, maximum: 4 },
        },
        responseKnowledge: "public_exact",
      },
    });
    expect(state).toEqual(before);

    const unfunded = structuredClone(state);
    unfunded.corp.credits = 0;
    const unfundedQuote = quoteCorpPunishRoute(unfunded, request);
    expect(unfundedQuote).toMatchObject({
      ok: true,
      quote: {
        complete: true,
        responsePaymentEnvelope: {
          corpCreditsAvailable: 0,
          corpResponseCredits: { maximum: 5 },
          totalCorpCredits: { maximum: 10 },
        },
        steps: [
          {
            sourceCardDefinitionId: 496,
          },
          {
            sourceCardDefinitionId: 514,
          },
        ],
      },
    });
    if (!unfundedQuote.ok) throw new Error(unfundedQuote.error.message);
    expect(unfundedQuote.quote.steps[0]).not.toHaveProperty(
      "currentLegalAction",
    );

    // Sibling simulations can share a version but afford different actions.
    withEngineFactFrameForState(state, (source) => {
      const queries = playerRuleQueries(source, "corp");
      expect(queries.quoteCorpPunishRoute(request)).toEqual(clean);
      source.corp = { ...source.corp, credits: 0 };
      expect(queries.quoteCorpPunishRoute(request)).toEqual(unfundedQuote);
      expect(source.stateVersion).toBe(state.stateVersion);
    });
    expect(state).toEqual(before);

    const left = structuredClone(state);
    const leftFirst = addConcealedRunnerResource(
      left,
      205,
      "first",
    );
    const leftSecond = addConcealedRunnerResource(
      left,
      200,
      "second",
    );
    const right = structuredClone(left);
    right.cardInstances[leftFirst]!.definitionId = 200;
    right.cardInstances[leftSecond]!.definitionId =
      205;

    const leftQuote = quoteCorpPunishRoute(left, request);
    const rightQuote = quoteCorpPunishRoute(right, request);

    expect(leftQuote).toEqual(rightQuote);
    for (const board of [left, right]) {
      const corpView = getPlayerView(board, "corp");
      const runnerView = getPlayerView(board, "runner");
      for (const hidden of [leftFirst, leftSecond]) {
        expect(JSON.stringify(corpView)).not.toContain(JSON.stringify(hidden));
        expect(JSON.stringify(leftQuote)).not.toContain(JSON.stringify(hidden));
        expect(
          runnerView.own.rig!.find((card) => card.instanceId === hidden),
        ).toMatchObject({
          known: true,
          definitionId: board.cardInstances[hidden]!.definitionId,
        });
      }
      expect(JSON.stringify(corpView)).not.toContain("HQ Mole");
      expect(JSON.stringify(corpView)).not.toContain("R&D Mole");
      expect(JSON.stringify(leftQuote)).not.toContain("HQ Mole");
      expect(JSON.stringify(leftQuote)).not.toContain("R&D Mole");
    }
    expect(leftQuote).toMatchObject({
      ok: true,
      quote: {
        complete: true,
        guarantee: "not_guaranteed",
        responseKnowledge: "unknown",
        responsePaymentEnvelope: {
          paymentKnowledge: "unknown",
          corpResponseCredits: { maximum: 5 },
          totalCorpCredits: { maximum: 10 },
        },
      },
    });
  });

  it.each([
    { runnerCredits: 3, bid: 0 },
    { runnerCredits: 6, bid: 1 },
    { runnerCredits: 7, bid: 2 },
  ])(
    "certifies Manhunt with the least sufficient bid ($runnerCredits Runner credits)",
    ({ runnerCredits, bid }) => {
      const state = corpActionState("punish-route-manhunt-scorched");
      state.corp.credits = 13;
      state.corp.clicks = 2;
      state.runner.credits = runnerCredits;
      state.runnerTurnFlags = {
        ...(state.runnerTurnFlags ?? {
          stoleAgendaThisTurn: false,
          stoleAgendaLastTurn: false,
        }),
        runAttemptsLastTurn: 1,
      };
      const manhunt = addCorpCardToHqForTest(
        state,
        108,
        "manhunt",
      );
      const scorched = addCorpCardToHqForTest(
        state,
        514,
        "scorched-after-manhunt",
      );

      const result = quoteCorpPunishRoute(
        state,
        routeRequest(state, [
          canonicalStep(
            "trace-margin-tags",
            0,
            "trace_tag",
            manhunt,
            108,
            "on_play_trace_six_tags_by_margin",
          ),
          canonicalStep(
            "damage-after-margin-tags",
            1,
            "meat_damage",
            scorched,
            514,
            "abilities_on_play_damage",
          ),
        ]),
      );

      expect(result).toMatchObject({
        ok: true,
        quote: {
          complete: true,
          incompleteReasons: [],
          totalClicks: 2,
          totalActionCredits: 7,
          tagTrigger: {
            kind: "trace_tag_step",
            sourceStepId: "trace-margin-tags",
            traceLimit: 6,
          },
          responsePaymentEnvelope: {
            responseKind: "trace_bid",
            corpResponseCredits: { minimum: 0, maximum: bid },
            totalCorpCredits: { minimum: 7, maximum: 7 + bid },
            runnerResponseCredits: { minimum: 0, maximum: runnerCredits },
          },
          damageEnvelope: {
            rawDamage: { meat: 4, total: 4 },
          },
        },
      });
      if (!result.ok) throw new Error(result.error.message);
      expect(result.quote.tagTrigger.requiredRunnerTags).toBeGreaterThan(0);
    },
  );

  it("bounds a visible tag-prevention response instead of declaring the trace window unknown", () => {
    const state = corpActionState("punish-route-visible-tag-prevention");
    state.corp.credits = 12;
    state.corp.clicks = 3;
    state.runner.credits = 4;
    state.runnerTurnFlags = {
      ...(state.runnerTurnFlags ?? {
        stoleAgendaThisTurn: false,
        stoleAgendaLastTurn: false,
      }),
      runAttemptsLastTurn: 1,
    };
    const chance = addCorpCardToHqForTest(
      state,
      496,
      "chance-visible-prevention",
    );
    const scorched = addCorpCardToHqForTest(
      state,
      514,
      "scorched-visible-prevention",
    );
    const fallGuy = addConcealedRunnerResource(
      state,
      373,
      "visible-fall-guy",
    );
    state.cardInstances[fallGuy]!.faceup = true;
    const before = structuredClone(state);

    const request = routeRequest(state, [
      canonicalStep(
        "trace-tag-visible-prevention",
        0,
        "trace_tag",
        chance,
        496,
        "abilities_on_play_trace",
      ),
      canonicalStep(
        "damage-visible-prevention",
        1,
        "meat_damage",
        scorched,
        514,
        "abilities_on_play_damage",
      ),
    ]);
    const result = quoteCorpPunishRoute(state, request);
    expect(
      withEngineFactFrameForState(state, (source) =>
        quoteCorpPunishRoute(source, request),
      ),
    ).toEqual(result);
    expect(result).toMatchObject({
      ok: true,
      quote: {
        complete: true,
        incompleteReasons: [],
        guarantee: "conditional_on_runner_response",
        responseKnowledge: "public_bounded",
        responsePaymentEnvelope: {
          paymentKnowledge: "bounded_public",
          runnerResponseCredits: { minimum: 0, maximum: 4 },
        },
        damageEnvelope: {
          rawDamage: { meat: 4, net: 0, core: 0, total: 4 },
          effectiveDamage: { minimum: 0, maximum: 4 },
        },
      },
    });
    expect(state).toEqual(before);
  });

  it("bounds public counter-paid damage prevention instead of discarding the punish quote", () => {
    const state = corpActionState("punish-route-visible-damage-prevention");
    state.corp.credits = 12;
    state.corp.clicks = 3;
    state.runner.credits = 4;
    state.runnerTurnFlags = {
      ...(state.runnerTurnFlags ?? {
        stoleAgendaThisTurn: false,
        stoleAgendaLastTurn: false,
      }),
      runAttemptsLastTurn: 1,
    };
    const chance = addCorpCardToHqForTest(
      state,
      496,
      "chance-visible-damage-prevention",
    );
    const scorched = addCorpCardToHqForTest(
      state,
      514,
      "scorched-visible-damage-prevention",
    );
    addArmoredFridge(state, "runner_visible_damage_prevention_armored_fridge", 3);

    expect(
      quoteCorpPunishRoute(
        state,
        routeRequest(state, [
          canonicalStep(
            "trace-tag-visible-damage-prevention",
            0,
            "trace_tag",
            chance,
            496,
            "abilities_on_play_trace",
          ),
          canonicalStep(
            "damage-visible-damage-prevention",
            1,
            "meat_damage",
            scorched,
            514,
            "abilities_on_play_damage",
          ),
        ]),
      ),
    ).toMatchObject({
      ok: true,
      quote: {
        complete: true,
        incompleteReasons: [],
        responseKnowledge: "public_bounded",
        responsePaymentEnvelope: {
          responseKind: "mixed",
          paymentKnowledge: "bounded_public",
        },
        damageEnvelope: {
          rawDamage: { meat: 4, net: 0, core: 0, total: 4 },
          effectiveDamage: { minimum: 1, maximum: 4 },
          visiblePrevention: {
            knowledge: "bounded_public",
            maximumPreventableDamage: 3,
            creditCost: { minimum: 0, maximum: 0 },
          },
        },
      },
    });
  });

  it("keeps a visible extra base-link response window fail-closed", () => {
    const state = corpActionState("punish-route-visible-base-link-window");
    state.runnerTurnFlags = {
      ...(state.runnerTurnFlags ?? {
        stoleAgendaThisTurn: false,
        stoleAgendaLastTurn: false,
      }),
      runAttemptsLastTurn: 1,
    };
    const chance = addCorpCardToHqForTest(
      state,
      496,
      "chance",
    );
    const scorched = addCorpCardToHqForTest(
      state,
      514,
      "scorched",
    );
    const baseLink = addConcealedRunnerResource(
      state,
      360,
      "visible-base-link",
    );
    state.cardInstances[baseLink]!.faceup = true;

    expect(
      quoteCorpPunishRoute(
        state,
        routeRequest(state, [
          canonicalStep(
            "trace-tag",
            0,
            "trace_tag",
            chance,
            496,
            "abilities_on_play_trace",
          ),
          canonicalStep(
            "damage-4",
            1,
            "meat_damage",
            scorched,
            514,
            "abilities_on_play_damage",
          ),
        ]),
      ),
    ).toMatchObject({
      ok: true,
      quote: {
        complete: false,
        incompleteReasons: ["response_window_unknown"],
      },
    });
  });

  it("certifies tagged Closed Accounts from its exact current LegalAction and lose-all implementation", () => {
    const state = corpActionState("punish-route-closed-accounts-execute");
    state.runner.tags = 1;
    state.runner.credits = 9;
    const closedAccounts = addCorpCardToHqForTest(
      state,
      497,
      "closed-accounts",
    );

    const result = quoteCorpPunishRoute(
      state,
      routeRequest(state, [
        step(state, "credit-denial", 0, "other_punish", closedAccounts),
      ]),
    );

    expect(result).toMatchObject({
      ok: true,
      quote: {
        complete: true,
        totalClicks: 1,
        totalActionCredits: 1,
        tagTrigger: {
          kind: "existing_tag",
          status: "satisfied",
          currentRunnerTags: 1,
        },
        responsePaymentEnvelope: {
          corpCreditsAvailable: 20,
          runnerCreditsVisible: 9,
          totalCorpCredits: { minimum: 1, maximum: 1 },
        },
        damageEnvelope: {
          rawDamage: { total: 0 },
          effectiveDamage: { minimum: 0, maximum: 0 },
        },
        nonDamageEnvelope: {
          runnerCreditLoss: {
            knowledge: "exact_public",
            minimum: 9,
            maximum: 9,
          },
        },
        guarantee: "guaranteed",
        responseKnowledge: "public_exact",
        steps: [
          {
            kind: "other_punish",
            sourceCardDefinitionId: 497,
            sourceCapabilityId:
              611,
            clicks: 1,
            credits: 1,
            currentLegalAction: {
              side: "corp",
              type: "play_operation",
              source: closedAccounts,
              payload: { cardId: closedAccounts },
              costs: [{ clicks: 1, credits: 1 }],
            },
          },
        ],
      },
    });
    if (!result.ok) throw new Error(result.error.message);
    const head = result.quote.steps[0]?.currentLegalAction;
    if (!head) throw new Error("Missing quoted native action");
    const applied = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: head.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    if (!applied.ok) throw new Error(applied.error.message);
    expect(applied.state.corp.credits).toBe(19);
    expect(applied.state.corp.clicks).toBe(3);
    expect(applied.state.runner.credits).toBe(0);
    expect(applied.state.corp.hq).not.toContain(closedAccounts);
    expect(applied.state.eventLog.at(-1)?.publicPayload).toMatchObject({
      creditsLost: 9,
      runnerCreditsAfter: 0,
    });
    expect(getPlayerView(applied.state, "corp").opponent.credits).toBe(0);
    expect(getPlayerView(applied.state, "runner").own.credits).toBe(0);
  });

  it("certifies a Closed Accounts funding horizon only when adding the exact fixed gap produces its LegalAction", () => {
    const state = corpActionState("punish-route-closed-accounts-fund");
    state.runner.tags = 1;
    state.runner.credits = 7;
    state.corp.credits = 0;
    const closedAccounts = addCorpCardToHqForTest(
      state,
      497,
      "closed-accounts",
    );
    const request = routeRequest(state, [
      step(state, "credit-denial", 0, "other_punish", closedAccounts),
    ]);
    const before = structuredClone(state);

    const result = quoteCorpPunishRoute(state, request);

    expect(result).toMatchObject({
      ok: true,
      quote: {
        complete: true,
        totalClicks: 1,
        totalActionCredits: 1,
        responsePaymentEnvelope: {
          corpCreditsAvailable: 0,
          runnerCreditsVisible: 7,
          totalCorpCredits: { minimum: 1, maximum: 1 },
        },
        steps: [
          {
            sourceCardDefinitionId: 497,
            credits: 1,
          },
        ],
      },
    });
    if (!result.ok) throw new Error(result.error.message);
    expect(result.quote.steps[0]).not.toHaveProperty("currentLegalAction");
    expect(state).toEqual(before);
  });

  it("keeps Closed Accounts fail-closed when the tag condition is not met", () => {
    const state = corpActionState("punish-route-closed-accounts-untagged");
    const closedAccounts = addCorpCardToHqForTest(
      state,
      497,
      "closed-accounts",
    );

    expect(
      quoteCorpPunishRoute(
        state,
        routeRequest(state, [
          step(state, "credit-denial", 0, "other_punish", closedAccounts),
        ]),
      ),
    ).toMatchObject({
      ok: true,
      quote: {
        complete: false,
        incompleteReasons: ["head_legal_action_unavailable"],
      },
    });
  });

  it("keeps hidden Runner twins identical and normalizes hidden-id probes with missing ids", () => {
    const left = corpActionState("punish-route-hidden-twin");
    const tag = addCorpCardToHqForTest(
      left,
      106,
      "tag",
    );
    const four = addCorpCardToHqForTest(
      left,
      514,
      "four",
    );
    const right = structuredClone(left);
    const [firstGripId, secondGripId] = right.runner.grip;
    if (!firstGripId || !secondGripId)
      throw new Error("Hidden-twin fixture requires two Runner grip cards.");
    const firstDefinitionId = right.cardInstances[firstGripId]!.definitionId;
    right.cardInstances[firstGripId]!.definitionId =
      right.cardInstances[secondGripId]!.definitionId;
    right.cardInstances[secondGripId]!.definitionId = firstDefinitionId;
    const request = routeRequest(left, [
      step(left, "tag", 0, "tag", tag),
      step(left, "damage-4", 1, "meat_damage", four),
    ]);

    expect(quoteCorpPunishRoute(right, request)).toEqual(
      quoteCorpPunishRoute(left, request),
    );

    expect(left.cardInstances[firstGripId]!.definitionId).not.toBe(
      left.cardInstances[secondGripId]!.definitionId,
    );
    expect(getPlayerView(left, "corp")).toEqual(getPlayerView(right, "corp"));
    for (const board of [left, right]) {
      const corpView = getPlayerView(board, "corp");
      const runnerView = getPlayerView(board, "runner");
      for (const hidden of [firstGripId, secondGripId]) {
        expect(JSON.stringify(corpView)).not.toContain(JSON.stringify(hidden));
        expect(
          runnerView.own.gripOrHq.find((card) => card.instanceId === hidden),
        ).toMatchObject({
          known: true,
          definitionId: board.cardInstances[hidden]!.definitionId,
        });
      }
    }

    const missingProbe = quoteCorpPunishRoute(
      left,
      routeRequest(left, [step(left, "probe", 0, "tag", "nonexistent-source")]),
    );
    const hiddenProbe = quoteCorpPunishRoute(
      left,
      routeRequest(left, [step(left, "probe", 0, "tag", firstGripId)]),
    );
    expect(incompleteProbeFacts(hiddenProbe)).toEqual(
      incompleteProbeFacts(missingProbe),
    );
    expect(hiddenProbe).toMatchObject({
      ok: true,
      quote: {
        complete: false,
        incompleteReasons: ["source_unavailable"],
      },
    });
  });

  it.each([
    [
      "stale state",
      (state: GameState, request: CorpPunishRouteQuoteRequest) => {
        request.stateVersion = state.stateVersion + 1;
      },
      "ERR_STALE_STATE",
    ],
    [
      "foreign match",
      (_state: GameState, request: CorpPunishRouteQuoteRequest) => {
        request.matchId = "foreign-match";
      },
      "ERR_INVALID_TARGET",
    ],
    [
      "wrong timing",
      (_state: GameState, request: CorpPunishRouteQuoteRequest) => {
        request.timingPoint = "runner_action.main";
      },
      "ERR_UNKNOWN_ACTION",
    ],
    [
      "wrong side",
      (_state: GameState, request: CorpPunishRouteQuoteRequest) => {
        (request as { side: string }).side = "runner";
      },
      "ERR_WRONG_SIDE",
    ],
  ] as const)("rejects %s before quoting", (_label, mutate, errorCode) => {
    const state = corpActionState(`punish-route-${errorCode}`);
    const tag = addCorpCardToHqForTest(
      state,
      106,
      "tag",
    );
    const request = routeRequest(state, [step(state, "tag", 0, "tag", tag)]);
    mutate(state, request);

    expect(quoteCorpPunishRoute(state, request)).toMatchObject({
      ok: false,
      error: { code: errorCode },
    });
  });

  it("rejects malformed, duplicate, empty and oversized step requests", () => {
    const state = corpActionState("punish-route-malformed");
    const tag = addCorpCardToHqForTest(
      state,
      106,
      "tag",
    );
    const valid = routeRequest(state, [step(state, "tag", 0, "tag", tag)]);
    const malformed = [
      { ...valid, steps: [] },
      {
        ...valid,
        steps: [
          step(state, "same", 0, "tag", tag),
          step(state, "same", 1, "tag", `${tag}-2`),
        ],
      },
      {
        ...valid,
        steps: Array.from({ length: 7 }, (_, index) =>
          step(state, `step-${index}`, index, "tag", `${tag}-${index}`),
        ),
      },
    ];

    for (const request of malformed) {
      expect(
        quoteCorpPunishRoute(state, request as CorpPunishRouteQuoteRequest),
      ).toMatchObject({
        ok: false,
        error: { code: "ERR_INVALID_TARGET" },
      });
    }
  });

  it("fails only the requested route for absent heads, bad capabilities and unsupported trace costs", () => {
    const state = corpActionState("punish-route-fail-closed");
    const damage = addCorpCardToHqForTest(
      state,
      514,
      "damage",
    );
    const trace = addCorpCardToHqForTest(
      state,
      110,
      "trace",
    );
    state.runnerTurnFlags = {
      ...(state.runnerTurnFlags ?? {
        stoleAgendaThisTurn: false,
        stoleAgendaLastTurn: false,
      }),
      runAttemptsThisGame: 1,
    };

    expect(
      quoteCorpPunishRoute(
        state,
        routeRequest(state, [step(state, "damage", 0, "meat_damage", damage)]),
      ),
    ).toMatchObject({
      ok: true,
      quote: {
        complete: false,
        incompleteReasons: ["head_legal_action_unavailable"],
      },
    });
    expect(
      quoteCorpPunishRoute(
        state,
        routeRequest(state, [
          {
            ...step(state, "bad-capability", 0, "tag", trace),
            sourceCapabilityId: UNREGISTERED_CAPABILITY_ID,
          },
        ]),
      ),
    ).toMatchObject({
      ok: true,
      quote: {
        complete: false,
        incompleteReasons: ["source_capability_missing"],
      },
    });
    expect(
      quoteCorpPunishRoute(
        state,
        routeRequest(state, [step(state, "trace", 0, "trace_tag", trace)]),
      ),
    ).toMatchObject({
      ok: true,
      quote: {
        complete: false,
        incompleteReasons: ["head_legal_action_unavailable"],
      },
    });
  });
});

function activeRemoteSource(state: GameState, definitionId: CardDefinitionId) {
  const id = addCorpCardToHqForTest(state, definitionId, "remote-source");
  state.corp.hq = state.corp.hq.filter((cardId) => cardId !== id);
  state.corp.servers.push({
    id: "r1",
    kind: "remote",
    label: "Remote 1",
    ice: [],
    root: [id],
  });
  state.cardInstances[id]!.zone = {
    side: "corp",
    zone: "serverRoot",
    serverId: "r1",
  };
  state.cardInstances[id]!.faceup = true;
  state.cardInstances[id]!.rezzed = true;
  return id;
}

function agendaFundedDamageState() {
  const state = corpActionState("sp-848-agenda-funded-damage");
  state.runner.tags = 2;
  state.corpBonusAgendaPoints = 3;
  const definitionId = 539;
  const id = activeRemoteSource(state, definitionId);
  const action = getLegalActions(state, "corp").find(
    (a) =>
      a.source === id && a.payload?.v1920AssetAbility === "tagged_meat_damage",
  );
  if (!action) throw new Error("Native agenda-funded damage action absent");
  const step = canonicalStep(
    "damage",
    0,
    "meat_damage",
    id,
    definitionId,
    "unique_direct_longtail_tagged_meat_damage_meat",
  );
  return {
    state,
    request: routeRequest(state, [
      { ...step, currentLegalActionId: action.actionId },
    ]),
  };
}

function corpActionState(seed: string): GameState {
  const state = createGame({ seed, setupMode: "completed" });
  state.activeSide = "corp";
  state.phase = "corp_action_phase";
  state.timingPoint = "corp_action.main";
  state.corp.clicks = 4;
  state.corp.credits = 20;
  state.runner.tags = 0;
  state.runnerTurnFlags = {
    ...(state.runnerTurnFlags ?? {
      stoleAgendaThisTurn: false,
      stoleAgendaLastTurn: false,
    }),
    trashedNodeLastTurn: true,
  };
  return state;
}

function routeRequest(
  state: GameState,
  steps: CorpPunishRouteQuoteRequest["steps"],
): CorpPunishRouteQuoteRequest {
  return {
    schemaVersion: CORP_PUNISH_ROUTE_QUOTE_SCHEMA_VERSION,
    matchId: state.matchId,
    side: "corp",
    stateVersion: state.stateVersion,
    timingPoint: state.timingPoint,
    campaignId: "campaign:tag-and-bag",
    routeId: "route:adaptive",
    steps,
  };
}

function step(
  state: GameState,
  stepId: string,
  order: number,
  kind: CorpPunishRouteQuoteRequest["steps"][number]["kind"],
  sourceCardInstanceId: CardInstanceId,
): CorpPunishRouteQuoteRequest["steps"][number] {
  const definitionId = state.cardInstances[sourceCardInstanceId]?.definitionId;
  const engine = definitionId
    ? engineCardByDefinitionId(definitionId)?.engine
    : undefined;
  const capability =
    kind === "hardware_trash" || engine?.corpUtility?.kind === "encounter_tag"
      ? engine?.corpUtility
      : (engine?.abilities ?? []).find((ability) => ability.kind === "on_play");
  return {
    stepId,
    order,
    kind,
    sourceCardInstanceId,
    sourceCapabilityBindingKind: "card_spec_capability_key",
    sourceCapabilityId:
      definitionId && capability
        ? canonicalCapabilityId(definitionId, capability.capabilityKey)
        : UNREGISTERED_CAPABILITY_ID,
  };
}

function getLegalActionForCard(state: GameState, cardId: CardInstanceId) {
  const action = getLegalActions(state, "corp").find(
    (candidate) =>
      candidate.type === "play_operation" &&
      candidate.source === cardId &&
      candidate.payload?.cardId === cardId,
  );
  if (!action) throw new Error(`Missing legal action for ${cardId}.`);
  return action;
}

function canonicalStep(
  stepId: string,
  order: number,
  kind: CorpPunishRouteQuoteRequest["steps"][number]["kind"],
  sourceCardInstanceId: CardInstanceId,
  sourceDefinitionId: CardDefinitionId,
  capabilityKey: string,
): CorpPunishRouteQuoteRequest["steps"][number] {
  return {
    stepId,
    order,
    kind,
    sourceCardInstanceId,
    sourceCapabilityBindingKind: "card_spec_capability_key",
    sourceCapabilityId: canonicalCapabilityId(
      sourceDefinitionId,
      cardSpecCapabilityKey(capabilityKey),
    ),
  };
}

function addConcealedRunnerResource(
  state: GameState,
  definitionId: CardDefinitionId,
  suffix: string,
): CardInstanceId {
  const cardId = `concealed_runner_resource_${suffix}` as CardInstanceId;
  state.runner.rig.resources.push(cardId);
  state.cardInstances[cardId] = {
    instanceId: cardId,
    definitionId,
    owner: "runner",
    controller: "runner",
    zone: { side: "runner", zone: "rig" },
    faceup: false,
    rezzed: false,
    advancementCounters: 0,
    strengthModifier: 0,
  };
  return cardId;
}

function incompleteProbeFacts(
  result: ReturnType<typeof quoteCorpPunishRoute>,
): unknown {
  if (!result.ok) return result;
  const {
    requestEcho: _requestEcho,
    requestFingerprint: _fingerprint,
    ...quote
  } = result.quote;
  return quote;
}

function addArmoredFridge(
  state: GameState,
  id: CardInstanceId,
  ablative: number,
) {
  state.runner.rig.hardware.push(id);
  state.cardInstances[id] = {
    instanceId: id,
    definitionId: 333,
    owner: "runner",
    controller: "runner",
    zone: { side: "runner", zone: "rig" },
    faceup: true,
    rezzed: true,
    advancementCounters: 0,
    strengthModifier: 0,
    counters: { ablative },
  };
  return id;
}

describe("Current hardware trash offers", () => {
  it.each([
    "explicit-x1",
    "implicit",
    "explicit-x0",
    "invalid-capability",
    "no-target",
    "changed-target-count",
    "changed-credits",
    "wrong-id",
  ] as const)("%s preserves native offer binding and costs", (name) => {
    const state = corpActionState("u18-hardware");
    state.runner.tags = 1;
    const source = addCorpCardToHqForTest(state, 511, "hardware-trash");
    const install = (suffix: string) =>
      addArmoredFridge(state, "u18-hardware-" + suffix, 3);
    const target = install("one");
    const x = (n: number) =>
      getLegalActions(state, "corp").find(
        (a) =>
          a.type === "play_operation" &&
          a.source === source &&
          a.payload?.xValue === n,
      );
    const x1 = x(1),
      x0 = x(0);
    expect(x1).toBeDefined();
    expect(x0).toBeDefined();
    const base = step(state, "hardware", 0, "hardware_trash", source);
    const bound = { ...base, currentLegalActionId: x1!.actionId };
    let value: typeof base = bound;
    switch (name) {
      case "implicit":
        value = base;
        break;
      case "explicit-x0":
        value = { ...bound, currentLegalActionId: x0!.actionId };
        break;
      case "invalid-capability":
        value = { ...bound, sourceCapabilityId: UNREGISTERED_CAPABILITY_ID };
        break;
      case "no-target":
        state.runner.rig.hardware.pop();
        delete state.cardInstances[target];
        break;
      case "changed-target-count":
        install("two");
        break;
      case "changed-credits":
        state.corp.credits = 0;
        break;
      case "wrong-id":
        value = { ...bound, currentLegalActionId: "not-the-native-action" };
        break;
    }
    const before = structuredClone(state);
    const offers = getLegalActions(state, "corp");
    const request = routeRequest(state, [value]);
    const direct = quoteCorpPunishRoute(state, request);
    const framed = withEngineFactFrameForState(state, (s) =>
      quoteCorpPunishRoute(s, request),
    );
    expect(framed).toEqual(direct);
    expect(state).toEqual(before);
    expect(hashState(state)).toBe(hashState(before));
    expect(state.randomCounter).toBe(before.randomCounter);
    expect(getLegalActions(state, "corp")).toEqual(offers);
    for (const side of ["corp", "runner"] as const)
      expect(getPlayerView(state, side)).toEqual(getPlayerView(before, side));
    const good =
      name === "explicit-x1" ||
      name === "implicit" ||
      name === "changed-target-count";
    expect(direct).toMatchObject({ ok: true, quote: { complete: good } });
    if (!good) return;
    if (!direct.ok) throw Error("Missing quote");
    const action = x(1)!;
    expect(direct.quote.steps[0]).toMatchObject({
      credits: 1,
      hardwareTrashProjection: {
        selectedX: 1,
        eligibleTargetCount: name === "changed-target-count" ? 2 : 1,
      },
      currentLegalAction: { actionId: action.actionId },
    });
    const applied = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    if (!applied.ok) throw Error(applied.error.message);
    expect(applied.state.corp.credits).toBe(state.corp.credits - 1);
    const pending = applied.state.pendingChoice!;
    expect(pending.options).toHaveLength(
      name === "changed-target-count" ? 2 : 1,
    );
    const choiceAction = getLegalActions(applied.state, "corp").find(
      (a) => a.type === "resolve_choice",
    )!;
    const option = pending.options.find((o) => o.value === target)!;
    const done = applyAction(applied.state, {
      matchId: state.matchId,
      side: "corp",
      actionId: choiceAction.actionId,
      clientKnownStateVersion: applied.state.stateVersion,
      selectedChoices: {
        choiceId: pending.choiceId,
        selectedOptionIds: [option.id],
      },
    });
    if (!done.ok) throw Error(done.error.message);
    expect(done.state.runner.heap).toContain(target);
    expect(done.state.runner.rig.hardware).not.toContain(target);
    const replay = replayEvents(
      state,
      done.state.eventLog.slice(state.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(done.state));
  });
});
