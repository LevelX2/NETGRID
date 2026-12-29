import { poolPump } from "../test-utils/chronicle-pump";
import { describe, expect, it, vi } from "vitest";
import { createTranslator } from "use-intl/core";
import deMessages from "../messages/de.json";
import enMessages from "../messages/en.json";
import frMessages from "../messages/fr.json";
import { pendingInHistory } from "../features/actions/action-cue-window";
import { localActionSoundKind } from "../features/actions/local-action-sounds";
import type { PlayerView, PublicGameEvent, Side } from "@netgrid/shared";
import {
  actionCueWindow,
  actionSoundForActionType,
  coalesceActionCues,
  deriveEventPresentation,
  dismissDamageImpact,
  cueHasHiddenLeak,
  damageAudioCueFromPublicPayload,
  deriveDamageImpactCues,
  deriveOpponentActionCues as deriveOpponentActionCuesWithoutCatalog,
  eventsAfter,
  turnStartAudioCue,
  type CueDerivationInput,
} from "./action-cues";
import { actionCueAfterAiAdvanceRequest } from "./access-presentation";
import {
  chronicleActionUseByEventId,
  type ChronicleTranslate,
} from "./chronicle";

const TEST_CARD_PRESENTATIONS = {
  115: { title: "Doppelganger Antibody" },
  433: { title: "Asp", type: "ice" },
  525: { title: "City Surveillance" },
  588: { title: "Simple Agenda", type: "agenda" },
  589: { title: "Simple Barrier ICE", type: "ice" },
  591: { title: "Simple Decoder", type: "program" },
} as const;

function deriveOpponentActionCues(input: CueDerivationInput) {
  return deriveOpponentActionCuesWithoutCatalog({
    ...input,
    contextByEventId: Object.fromEntries(
      input.events.map((event) => [
        event.eventId,
        {
          ...(input.contextByEventId?.[event.eventId] ?? {}),
          cardPresentationsById: TEST_CARD_PRESENTATIONS,
        },
      ]),
    ),
  });
}

describe("deriveOpponentActionCues", () => {
  it("keeps credit balances with each confirmed action for either player", () => {
    const gain = { side: "runner", before: 5, after: 6 } as const;
    const payment = { side: "corp", before: 7, after: 3 } as const;
    const events = [
      event(95, "gain_credit", {
        actor: "runner",
        amount: 1,
        creditChanges: [gain],
      }),
      event(96, "rez_ice", {
        actor: "corp",
        rezCostPaid: 4,
        creditChanges: [payment],
      }),
      event(97, "activated_card_ability", {
        actor: "runner",
        hostedCreditsAfter: 3,
      }),
    ];
    const input = {
      viewerSide: "runner" as const,
      playerView: view("runner"),
      events,
    };
    const cues = deriveOpponentActionCues({
      ...input,
      includeOwnCreditChanges: true,
      locallySoundedEventIds: new Set([95]),
    });
    expect(cues.map((cue) => cue.creditChanges)).toEqual([[gain], [payment]]);
    expect(cues[0]?.sound).toBeUndefined();
    expect(cues[1]?.sound).toBe("ice_rez");
    expect(deriveOpponentActionCues(input).map((cue) => cue.eventId)).toEqual([
      96,
    ]);
  });

  it("localizes the shared window and floating cue model on the viewing client", () => {
    const input = {
      viewerSide: "runner" as const,
      playerView: view("runner"),
      events: [
        event(100, "gain_credit", {
          actor: "corp",
          amount: 2,
          actionCostClicks: 1,
          turnActionOrdinalStart: 1,
          turnActionOrdinalEnd: 1,
        }),
      ],
    };
    const english = deriveOpponentActionCues({
      ...input,
      translate: testTranslate({
        "actor.corp": "The Corp",
        "event.creditsGained": "{subject}: gained {amount} credits.",
        "actionUse.single": "Action {start} this turn",
      }),
    });
    const french = deriveOpponentActionCues({
      ...input,
      translate: testTranslate({
        "actor.corp": "La Corpo",
        "event.creditsGained": "{subject} : a gagné {amount} crédits.",
        "actionUse.single": "Action {start} de ce tour",
      }),
    });

    expect(english[0]).toMatchObject({
      actorLabel: "The Corp",
      title: "The Corp: gained 2 credits.",
      actionUse: { title: "Action 1 this turn" },
    });
    expect(french[0]).toMatchObject({
      actorLabel: "La Corpo",
      title: "La Corpo : a gagné 2 crédits.",
      actionUse: { title: "Action 1 de ce tour" },
    });
    expect(english[0]?.title).not.toMatch(/erhält|Aktion in diesem Zug/);
    expect(french[0]?.title).not.toMatch(/erhält|Aktion in diesem Zug/);
  });

  it("presents a contiguous AI pump series in one action cue", () => {
    const cues = deriveOpponentActionCues({
      viewerSide: "corp",
      playerView: view("corp"),
      events: [
        event(101, "pump_breaker", {
          actor: "runner",
          title: "Krash",
          aiReasonCode: "runner.encounter.pump_breaker",
          pumpBreakerId: "breaker_1",
          pumpStrengthAmount: 1,
          ...poolPump(2),
          breakerStrengthAfter: 1,
          creditChanges: [{ side: "runner", before: 7, after: 5 }],
        }),
        event(102, "pump_breaker", {
          actor: "runner",
          title: "Krash",
          aiReasonCode: "runner.encounter.pump_breaker",
          pumpBreakerId: "breaker_1",
          pumpStrengthAmount: 1,
          ...poolPump(2),
          breakerStrengthAfter: 2,
          creditChanges: [{ side: "runner", before: 5, after: 3 }],
        }),
        event(103, "pump_breaker", {
          actor: "runner",
          title: "Krash",
          aiReasonCode: "runner.encounter.pump_breaker",
          pumpBreakerId: "breaker_1",
          pumpStrengthAmount: 1,
          ...poolPump(2),
          breakerStrengthAfter: 3,
          creditChanges: [{ side: "runner", before: 3, after: 1 }],
        }),
      ].map((entry, i) => ({
        ...entry,
        stateVersionBefore: i + 1,
        stateVersionAfter: i + 2,
      })),
    });

    expect(cues).toHaveLength(1);
    expect(cues[0]).toMatchObject({
      eventId: 101,
      source: "ai",
      creditChanges: [{ side: "runner", before: 7, after: 1 }],
      title:
        "Der Runner-Bot hat Krash von Stärke 0 auf 3 gepumpt (3× gepumpt, +3 Stärke, 6 Credits insgesamt).",
      description:
        "3× gepumpt: +3 Stärke für diese Begegnung.",
    });
  });

  it("suppresses technical rez-pass cues but keeps an actual ICE rez decline visible", () => {
    const cues = deriveOpponentActionCues({
      viewerSide: "runner",
      playerView: view("runner"),
      events: [
        event(104, "decline_rez", {
          actor: "corp",
          runRootRezPass: true,
        }),
        event(105, "decline_rez", {
          actor: "corp",
          runFortPassPass: true,
        }),
        event(106, "decline_rez", {
          actor: "corp",
          runApproachRootRezPass: true,
        }),
        event(107, "decline_rez", {
          actor: "corp",
        }),
      ],
    });

    expect(cues.map((cue) => cue.eventId)).toEqual([107]);
    expect(cues[0]?.actionType).toBe("decline_rez");
  });

  it("keeps a visible effect cue emitted while a technical rez pass is suppressed", () => {
    const cues = deriveOpponentActionCues({
      viewerSide: "runner",
      playerView: view("runner"),
      events: [
        event(108, "decline_rez", {
          actor: "corp",
          runApproachRootRezPass: true,
          ambushDefinitionId: 9119,
          resolvedEffects: [
            {
              effectId: 0,
              kind: "damage",
              visibility: "hidden_info_barrier",
              side: "runner",
              amount: 1,
              damageType: "net",
              cardsTrashed: 1,
              reason: "access_effect",
              sourceDefinitionId: 9119,
              sourceTitle: "Simple Damage Source",
            },
          ],
        }),
      ],
    });

    expect(cues).toHaveLength(1);
    expect(cues[0]).toMatchObject({
      eventId: 108,
      source: "system",
      title: "Du: durch Simple Damage Source beim Zugriff 1 Netzwerkschaden erlitten.",
    });
  });

  it("keeps forced effect cues localized without falling back to legacy German", () => {
    const cues = deriveOpponentActionCues({
      viewerSide: "runner",
      playerView: view("runner"),
      events: [
        event(109, "decline_rez", {
          actor: "corp",
          runApproachRootRezPass: true,
          ambushDefinitionId: 9119,
          resolvedEffects: [
            {
              effectId: 0,
              kind: "damage",
              visibility: "hidden_info_barrier",
              side: "runner",
              amount: 1,
              damageType: "net",
              cardsTrashed: 1,
              reason: "access_effect",
              sourceDefinitionId: 9119,
              sourceTitle: "Simple Damage Source",
            },
          ],
        }),
      ],
      translate: createTranslator({
        locale: "en",
        messages: enMessages,
        namespace: "Chronicle",
        onError: (error) => {
          throw error;
        },
      }) as unknown as ChronicleTranslate,
    });

    expect(cues).toHaveLength(1);
    expect(cues[0]?.title).toBe(
      "You: suffered 1 net damage from Simple Damage Source on access.",
    );
    expect(cues[0]?.visibility).toBe("public");
    expect(cues[0]?.actorLabel).toBe("The game");
    expect(cues[0]?.title).not.toContain("erlitten");
  });

  it("maps opponent AI events to stable cues without exposing raw reason codes", () => {
    const cues = deriveOpponentActionCues({
      viewerSide: "runner",
      playerView: view("runner"),
      events: [
        event(2, "mandatory_draw", {
          actor: "corp",
          corpMandatoryDraw: true, corpMandatoryDrawCompleted: true,
          corpMandatoryCardCount: 1, corpMandatoryTotalBaseDrawCount: 1, corpRdDrawnToHqCount: 1,
          aiReasonCode: "corp.mandatory_draw",
          aiExplanation: "Die Korp braucht ihre Pflichtkarte.",
        }),
      ],
    });

    expect(cues).toHaveLength(1);
    expect(cues[0]?.cueId).toBe("runner:0:2");
    expect(cues[0]?.source).toBe("ai");
    expect(cues[0]?.title).toBe("Der Korp-Bot: seine Pflichtkarte gezogen.");
    expect(cues[0]?.description).toBeUndefined();
    expect(cues[0]?.aiExplanation).toBe("Die Korp braucht ihre Pflichtkarte.");
    expect(cues[0]).not.toHaveProperty("aiReasonCode");
    expect(JSON.stringify(cues[0])).not.toMatch(
      /\b(?:corp\.mandatory_draw|ce)\b/u,
    );
  });

  it("leaves the outermost ICE reveal to its confirmation dialog", () => {
    const cues = deriveOpponentActionCues({
      viewerSide: "corp",
      playerView: view("corp"),
      events: [
        event(110, "play_event", {
          actor: "runner",
          sourceDefinitionId: 304,
          hiddenZoneAction: "v1911_expose_outermost_ice_each_data_fort",
          publicRevealKind: "expose",
          publicRevealDefinitionIds: "589,589",
        }),
      ],
    });

    expect(cues).toEqual([]);
  });

  it("shows each resolved City Surveillance choice exactly once", () => {
    const events = [
      event(110, "resolve_choice", {
        actor: "runner",
        aiReasonCode: "plan_first.engine_window",
        sourceDefinitionId: 525,
        drawTaxSourceCount: 1,
        drawTaxDecision: "pay",
        drawTaxCreditsPaid: 1,
        drawTaxTagsAdded: 0,
      }),
      event(111, "resolve_choice", {
        actor: "runner",
        aiReasonCode: "plan_first.engine_window",
        sourceDefinitionId: 525,
        tagsAdded: 1,
        runnerTagsAfter: 1,
        drawTaxSourceCount: 1,
        drawTaxDecision: "tag",
        drawTaxCreditsPaid: 0,
        drawTaxTagsAdded: 1,
        drawTaxTags: 1,
      }),
    ];
    const cues = deriveOpponentActionCues({
      viewerSide: "corp", playerView: view("corp"), events,
    });

    expect(cues.map((cue) => cue.title)).toEqual([
      "City Surveillance: Der Runner-Bot – 1 Credit bezahlt, 0 Tags erhalten.",
      "City Surveillance: Der Runner-Bot – 0 Credits bezahlt, 1 Tag erhalten.",
    ]);
    expect(cues[0]?.presentationKind).toBeUndefined();
    expect(cues[1]).toMatchObject({
      presentationKind: "tag_gain", iconBadge: "+1", sound: "gain_tag",
    });
    for (const includeOwnCreditChanges of [true, false]) {
      const own = deriveOpponentActionCues({
        viewerSide: "runner", playerView: view("runner"), events,
        includeOwnCreditChanges, includeAutomaticEffectCues: true,
      });
      expect(own).toMatchObject([{
        eventId: 111, iconBadge: "+1", sound: "gain_tag", presentationKind: "tag_gain",
      }]);
    }
    for (const [locale, messages] of [
      ["de", deMessages], ["en", enMessages], ["fr", frMessages],
    ] as const) {
      const translate = createTranslator({
        locale, messages, namespace: "Chronicle",
      }) as unknown as ChronicleTranslate;
      const tax = translate("details.citySurveillance", { credits: 0, tags: 1 });
      for (const viewerSide of ["runner", "corp"] as const) {
        const input = { viewerSide, playerView: view(viewerSide), translate, includeOwnActions: true };
        const choices = deriveOpponentActionCues({ ...input, events });
        expect(choices).toHaveLength(2);
        for (const [index, cue] of choices.entries()) {
          expect(cue.title).toContain("City Surveillance");
          expect(cue.title).toMatch(index === 1 ? /1 tag\b/iu : /1 (credit|crédit)\b/iu);
          expect(cue.description ?? "").not.toContain(
            translate("details.citySurveillance", { credits: 1 - index, tags: index }),
          );
        }
        for (const extra of [
          { drawInstallStatus: "drawing", drawInstallSourceDefinitionId: 591, drawInstallDrawnCount: 1 },
          { normalMaintenanceDrawStatus: "pending", normalMaintenanceDrawSourceDefinitionId: 591,
            normalMaintenanceDrawnCount: 1 },
        ]) {
          const child = event(111, "resolve_choice", { ...events[1]!.publicPayload, ...extra });
          const nested = deriveOpponentActionCues({ ...input, events: [child] });
          expect(nested).toHaveLength(1);
          expect(nested[0]?.title).toContain("Simple Decoder");
          expect(nested[0]?.title).toContain("City Surveillance");
          expect(nested[0]?.description ?? "").not.toContain(tax);
          expect(nested[0]?.iconBadge).toBe("+1");
        }
        const draw = event(112, "draw_card", {
          actor: "runner", amount: 1, drawnCount: 1, drawTaxCreditsPaid: 0, drawTaxTagsAdded: 1,
        });
        expect(deriveOpponentActionCues({ ...input, events: [draw] })[0]?.description).toContain(tax);
      }
    }
  });

  it("redacts hidden Corp installs and keeps the highlight abstract", () => {
    const cues = deriveOpponentActionCues({
      viewerSide: "runner",
      playerView: view("runner"),
      events: [
        event(3, "install_card", {
          actor: "corp",
          label: "Korp installiert eine Karte.",
          redactedKind: "installed_card",
          cardDefinitionId: 588,
          title: "Simple Agenda",
          serverId: "r1",
          serverLabel: "Remote 1",
          zoneLabel: "Root",
        }),
      ],
    });

    expect(cues).toHaveLength(1);
    expect(cues[0]?.visibility).toBe("redacted");
    expect(cues[0]?.title).toBe(
      "Die Korp hat eine verdeckte Karte in Remote 1 installiert.",
    );
    expect(cues[0]?.highlight).toEqual({
      kind: "server",
      serverId: "r1",
      serverLabel: "Remote 1",
      lane: "root",
    });
    expect(cueHasHiddenLeak(cues[0]!)).toBe(false);
    expect(JSON.stringify(cues[0])).not.toContain("Simple Agenda");
    expect(JSON.stringify(cues[0])).not.toContain(588);
  });

  it("filters own actions and derives visible card highlights only from PlayerView-visible cards", () => {
    const playerView = view("runner", {
      own: {
        ...view("runner").own,
        rig: [
          {
            instanceId: "card_simple_killer",
            known: true,
            title: "Simple Killer",
            definitionId: 598,
            type: "program",
          },
        ],
      },
    });
    const cues = deriveOpponentActionCues({
      viewerSide: "runner",
      playerView,
      events: [
        event(112, "install_card", {
          actor: "runner",
          cardDefinitionId: 598,
          title: "Simple Killer",
        }),
        event(113, "trash_resource", {
          actor: "corp",
          trashCostPaid: 2,
          cardDefinitionId: 598,
          title: "Simple Killer",
        }),
      ],
    });

    expect(cues).toHaveLength(1);
    expect(cues[0]?.eventId).toBe(113);
    expect(cues[0]?.highlight).toEqual({
      kind: "zone",
      side: "runner",
      zone: "rig",
    });
  });

  it("keeps Rio de Janeiro City Grid roll cues visible for both players", () => {
    const rioEvent = event(114, "continue_run", {
      actor: "runner",
      v1921UpgradeAbility: "rio_de_janeiro_passed_ice",
      sourceDefinitionId: 579,
      passedIceDefinitionId: 589,
      serverLabel: "Remote 1",
      v1921DieRoll: 1,
      rioRunEnded: true,
    });

    const runnerCues = deriveOpponentActionCues({
      viewerSide: "runner",
      playerView: view("runner"),
      events: [rioEvent],
    });
    const corpCues = deriveOpponentActionCues({
      viewerSide: "corp",
      playerView: view("corp"),
      events: [rioEvent],
    });

    expect(runnerCues).toHaveLength(1);
    expect(corpCues).toHaveLength(1);
    expect(runnerCues[0]?.source).toBe("system");
    expect(runnerCues[0]?.actorLabel).toBe("Spiel");
    expect(runnerCues[0]?.title).toBe(
      "Du hast Simple Barrier ICE passiert und Rio de Janeiro City Grid würfelt eine 1.",
    );
    expect(corpCues[0]?.title).toBe(
      "Der Runner hat Simple Barrier ICE passiert und Rio de Janeiro City Grid würfelt eine 1.",
    );
    expect(runnerCues[0]?.cardDefinitionId).toBe(589);
    expect(runnerCues[0]?.cardTitle).toBe("Simple Barrier ICE");
    expect(runnerCues[0]?.description).toBe(
      "Der Run endet durch Rio de Janeiro City Grid.",
    );
    expect(runnerCues[0]?.highlight).toEqual({
      kind: "run",
      serverLabel: "Remote 1",
    });
    expect(runnerCues[0]?.sound).toBe("run_stopped");
    expect(cueHasHiddenLeak(runnerCues[0]!)).toBe(false);
    expect(cueHasHiddenLeak(corpCues[0]!)).toBe(false);
  });

  it("shows an ending ICE subroutine instead of an ICE-passed flyover", () => {
    const endRunEvent = event(115, "continue_run", {
      actor: "runner",
      result: "ended",
      encounterContinue: true,
      encounterWillEndRun: true,
      unbrokenSubroutineCount: 1,
      sourceDefinitionId: 9110,
      resolvedEffects: [
        {
          effectId: 0,
          kind: "resolve_subroutine",
          visibility: "public",
          side: "runner",
          sourceDefinitionId: 9110,
          sourceTitle: "Kipa",
          subroutineIndex: 0,
          subroutineType: "end_the_run",
          endedRun: true,
        },
      ],
    });
    const cues = deriveOpponentActionCues({
      viewerSide: "corp",
      playerView: view("corp"),
      events: [endRunEvent],
      translate: testTranslate({
        "side.runner": "Runner",
        "category.run": "Run",
        "effect.numberedEndRunSubroutine":
          "{source}: Subroutine {number} beendet den Run.",
        "effect.numberedSubroutineChip": "Subroutine {number}",
        "effect.runEndedChip": "Run beendet",
      }),
    });

    expect(cues).toHaveLength(1);
    expect(cues[0]?.title).toBe("Kipa: Subroutine 1 beendet den Run.");
    expect(cues[0]?.title).not.toContain("passiert");
  });

  it("keeps Vacuum Link die roll cues visible for both players", () => {
    const vacuumEvent = event(116, "continue_run", {
      actor: "runner",
      serverLabel: "HQ",
      rezzedIceRewindDieRoll: 3,
      rezzedIceRewindApplied: true,
      rezzedIceRewindRezzedIceBack: 3,
      rezzedIceRewindTargetIceIndex: 1,
    });

    const runnerCues = deriveOpponentActionCues({
      viewerSide: "runner",
      playerView: view("runner"),
      events: [vacuumEvent],
    });
    const corpCues = deriveOpponentActionCues({
      viewerSide: "corp",
      playerView: view("corp"),
      events: [vacuumEvent],
    });

    expect(runnerCues).toHaveLength(1);
    expect(corpCues).toHaveLength(1);
    expect(runnerCues[0]?.source).toBe("system");
    expect(runnerCues[0]?.actorLabel).toBe("Spiel");
    expect(runnerCues[0]?.title).toBe(
      "Du hast Vacuum Link ausgelöst und eine 3 gewürfelt: 3 gerezzte ICE zurück, sonst zum ersten ICE; Runner darf den Run abbrechen.",
    );
    expect(runnerCues[0]?.description).toBe(
      "Wurf 3: Runner wird um 3 gerezzte ICE zurückgesetzt oder darf den Run abbrechen; wenn nicht so viele ICE vorhanden sind, geht es zum ersten ICE. Ziel ist ICE 2.",
    );
    expect(runnerCues[0]?.cardDefinitionId).toBe(487);
    expect(runnerCues[0]?.cardTitle).toBe("Vacuum Link");
    expect(runnerCues[0]?.highlight).toEqual({
      kind: "run",
      serverLabel: "HQ",
    });
    expect(runnerCues[0]?.sound).toBeUndefined();
    expect(corpCues[0]?.title).toBe(
      "Der Runner hat Vacuum Link ausgelöst und eine 3 gewürfelt: 3 gerezzte ICE zurück, sonst zum ersten ICE; Runner darf den Run abbrechen.",
    );
    expect(cueHasHiddenLeak(runnerCues[0]!)).toBe(false);
    expect(cueHasHiddenLeak(corpCues[0]!)).toBe(false);
  });

  it.each([
    ["de", deMessages], ["en", enMessages], ["fr", frMessages], ["direct", undefined],
  ] as const)("keeps a hidden effect silent and the actual access decision audible in %s", (locale, messages) => {
    const translate = messages
      ? createTranslator({ locale, messages, namespace: "Chronicle" }) as unknown as ChronicleTranslate
      : undefined;
    const effect = {
      effectId: 0, kind: "counter_change", visibility: "hidden_info_barrier", side: "runner",
      counterType: "link_reduction_counter", addedCounterAmount: 1, remainingCounters: 1,
      sourceDefinitionId: 115, sourceTitle: "Doppelganger Antibody",
    };
    const hidden = event(116, "resolve_choice", { actor: "corp", resolvedEffects: [effect] });
    const paid = event(117, "resolve_choice", {
      actor: "corp", ambushDefinitionId: 115, ambushPaidCost: 2, resolvedEffects: [effect],
    });
    const input = {
      viewerSide: "runner" as const, playerView: view("runner"),
      ...(translate ? { translate } : {}),
    };
    for (const actionCuesEnabled of [false, true]) {
      const localized = translate && vi.fn(translate);
      const shown = deriveEventPresentation({
        ...input, ...(localized ? { translate: localized } : {}), events: [hidden, paid], contextByEventId: {
          [hidden.eventId]: { cardPresentationsById: TEST_CARD_PRESENTATIONS },
          [paid.eventId]: { cardPresentationsById: TEST_CARD_PRESENTATIONS },
        },
      }, { matchEnded: false, actionCuesEnabled });
      expect(shown.cues).toMatchObject(actionCuesEnabled ? [{
        eventId: 117, sound: "choice", title: expect.stringContaining("Doppelganger Antibody"),
      }] : []);
      localized?.mockClear();
      expect(shown.actionSound(hidden)).toBeUndefined();
      expect(shown.actionSound(paid)).toEqual(actionCuesEnabled ? undefined : { sound: "choice", soundCount: 1 });
      if (localized && actionCuesEnabled) expect(localized).not.toHaveBeenCalled();
    }
  });

  it("shows access-effect damage cues for both players", () => {
    const accessDamageEvent = event(117, "resolve_choice", {
      actor: "corp",
      ambushDefinitionId: 9111,
      resolvedEffects: [
        {
          effectId: 0,
          kind: "damage",
          visibility: "hidden_info_barrier",
          side: "runner",
          amount: 1,
          damageType: "net",
          cardsTrashed: 1,
          reason: "access_effect",
          sourceDefinitionId: 9111,
          sourceTitle: "Bel-Digmo Antibody",
        },
      ],
    });

    const runnerCues = deriveOpponentActionCues({
      viewerSide: "runner",
      playerView: view("runner"),
      events: [accessDamageEvent],
    });
    const corpCues = deriveOpponentActionCues({
      viewerSide: "corp",
      playerView: view("corp"),
      events: [accessDamageEvent],
    });

    expect(runnerCues).toMatchObject([{
      title: "Du: durch Bel-Digmo Antibody beim Zugriff 1 Netzwerkschaden erlitten.",
      cardDefinitionId: 9111, source: "system",
    }]);
    expect(corpCues).toMatchObject([{
      title: "Der Runner: durch Bel-Digmo Antibody beim Zugriff 1 Netzwerkschaden erlitten.",
      cardDefinitionId: 9111, source: "system",
    }]);
    expect(runnerCues.at(-1)?.source).toBe("system");
    expect(runnerCues.at(-1)?.sound).toBeUndefined();
    expect(
      damageAudioCueFromPublicPayload(accessDamageEvent.publicPayload),
    ).toEqual({ sound: "damage_net", soundCount: 1 });
  });

  it("queues a separate visible tag-result window with the exact gained amount", () => {
    const tagEvent = event(118, "resolve_choice", {
      actor: "runner",
      traceStep: "runner_bid",
      sourceDefinitionId: 108,
      corpBid: 3,
      traceValue: 6,
      runnerBid: 0,
      runnerStrength: 0,
      traceSuccessful: true,
      tagsAdded: 6,
      runnerTagsAfter: 6,
    });

    const runnerCues = deriveOpponentActionCues({
      viewerSide: "runner",
      playerView: view("runner"),
      events: [tagEvent],
    });
    const corpCues = deriveOpponentActionCues({
      viewerSide: "corp",
      playerView: view("corp"),
      events: [tagEvent],
    });
    const runnerTagCue = runnerCues.find((cue) =>
      cue.cueId.includes(":effect:"),
    );
    const corpTagCue = corpCues.find((cue) => cue.cueId.includes(":effect:"));

    expect(runnerTagCue).toMatchObject({
      cueId: `runner:0:${tagEvent.eventId}:effect:${tagEvent.eventId}:tag-gain`,
      actor: "runner",
      source: "system",
      title: "Du: 6 Tags erhalten.",
      description: "Du hast jetzt 6 Tags.",
      cardDefinitionId: 108,
      iconBadge: "+6",
      sound: "gain_tag",
      visibility: "public",
    });
    expect(
      actionSoundForActionType("resolve_choice", "public", {
        tagsAdded: 6,
      }),
    ).toBe("gain_tag");
    expect(corpTagCue?.title).toBe("Der Runner: 6 Tags erhalten.");
    expect(cueHasHiddenLeak(runnerTagCue!)).toBe(false);
    expect(cueHasHiddenLeak(corpTagCue!)).toBe(false);

    const localizedCues = deriveOpponentActionCues({
      viewerSide: "corp",
      playerView: view("corp"),
      events: [tagEvent],
      translate: testTranslate({
        "actor.runner": "The Runner",
        "actor.game": "The game",
        "actor.you": "You",
        "side.runner": "Runner",
        "event.choiceResolved": "{subject}: resolved a choice.",
        "trace.resolvedWithTags":
          "Trace strength {traceValue} against Runner link {runnerStrength}: {outcome}; {tagOutcome}.",
        "trace.payments":
          "Bids: {corp} {corpBid} credits, {runner} {runnerBid} credits.",
        "trace.successful": "trace successful",
        "trace.tagsRunner": "the Runner gained {amount} tags",
        "trace.resolvedStatus":
          "Final result: trace {traceValue} against Runner strength {runnerStrength}.",
        "trace.label": "Trace",
        "trace.corpBidChip": "Corp {amount}",
        "trace.runnerBidChip": "Runner {amount}",
        "trace.resultChip": "{traceValue}:{runnerStrength}",
        "trace.resultWindowLabel": "Trace result",
        "effect.tagGainTitleRunner": "The Runner gained {amount} tags.",
        "effect.tagGainCurrentRunner": "The Runner now has {amount} tags",
        "effect.tagGainedChip": "Tag gained",
        "effect.tagsAddedChip": "+{amount} tags",
        "effect.tagsCurrentChip": "Now {amount} tags",
        "group.danger": "Danger",
      }),
    });
    const localizedTagCue = localizedCues.find((cue) =>
      cue.cueId.includes(":effect:"),
    );

    expect(localizedCues[0]).toMatchObject({
      title:
        "Trace strength 6 against Runner link 0: trace successful; the Runner gained 6 tags.",
      description:
        "Bids: You 3 credits, Runner 0 credits. Final result: trace 6 against Runner strength 0.",
      presentationKind: "trace_result",
      presentationLabel: "Trace result",
      iconBadge: "6:0",
    });
    expect(localizedTagCue).toMatchObject({
      cueId: `corp:0:${tagEvent.eventId}:effect:${tagEvent.eventId}:tag-gain`,
      title: "The Runner gained 6 tags.",
      description: "The Runner now has 6 tags.",
      iconBadge: "+6",
      sound: "gain_tag",
      visibility: "public",
    });
    expect(localizedTagCue?.title).not.toContain("erhalten");
  });

  it("forces a dedicated trace-result cue for the resolving side", () => {
    const cues = deriveOpponentActionCues({
      viewerSide: "runner",
      playerView: view("runner"),
      events: [
        event(119, "resolve_choice", {
          actor: "runner",
          traceRulesProfile: "classic_blind",
          traceBidsRevealed: true,
          traceStep: "runner_bid",
          corpBid: 2,
          traceValue: 2,
          runnerBid: 1,
          runnerStrength: 1,
          traceSuccessful: true,
          tagsAdded: 0,
          sourceDefinitionId: 433,
          runnerRunEnded: true,
          runnerRunLockCreditCost: 1,
        }),
      ],
      translate: testTranslate({
        "actor.you": "You",
        "actor.game": "The game",
        "side.corp": "Corp",
        "side.runner": "Runner",
        "category.danger": "Danger",
        "group.turn": "Turn",
        "trace.resolved":
          "Trace strength {traceValue} against Runner link {runnerStrength}: {outcome}.",
        "trace.payments":
          "Bids: {corp} {corpBid} credits, {runner} {runnerBid} credits.",
        "trace.successful": "successful",
        "trace.resolvedStatus": "Final: {traceValue}:{runnerStrength}.",
        "details.traceRunLock": "{source} ended the run. Lock {cost}.",
        "trace.label": "Trace",
        "trace.corpBidChip": "Corp {amount}",
        "trace.runnerBidChip": "Runner {amount}",
        "trace.resultChip": "{traceValue}:{runnerStrength}",
        "trace.runEndedChip": "Run ends",
        "trace.runLockChip": "Run lock {amount}",
        "trace.resultWindowLabel": "Trace result",
      }),
    });

    expect(cues).toHaveLength(1);
    expect(cues[0]).toMatchObject({
      cueId: "runner:0:119",
      opponent: false,
      presentationKind: "trace_result",
      presentationLabel: "Trace result",
      iconBadge: "2:1",
      title: "Trace strength 2 against Runner link 1: successful. Asp ended the run. Lock 1.",
      description: "Bids: Corp 2 credits, You 1 credits. Final: 2:1.",
    });
  });

  it.each(["runner", "corp"] as const)(
    "updates Hunter's trace window in place after Fall Guy for %s",
    (viewerSide) => {
      const trace = event(120, "resolve_choice", {
        actor: "runner",
        traceStep: "runner_bid",
        traceSuccessful: true,
        traceValue: 5,
        runnerStrength: 0,
        sourceDefinitionId: 461,
        tagsAdded: 0,
        eventModificationWindowOpened: true,
        imminentEventId: "hunter_tag",
        imminentEventType: "add_tag",
        imminentTagAmount: 1,
      });
      const unrelated = event(121, "resolve_choice", {
        actor: "runner",
        imminentEventType: "add_tag",
        imminentEventId: "unrelated_tag",
        eventModificationDecision: "apply",
        preventedTags: 1,
        sourceDefinitionId: 373,
        tagsAdded: 0,
      });
      const avoided = event(122, "resolve_choice", {
        ...unrelated.publicPayload,
        imminentEventId: "hunter_tag",
        eventModificationOutcome: "avoided",
      });
      const input = { viewerSide, playerView: view(viewerSide) };
      const [pending] = deriveOpponentActionCues({ ...input, events: [trace] });
      expect(pending).toMatchObject({
        presentationKind: "trace_result",
        iconBadge: "5:0",
        traceTagOutcome: { pending: true },
      });
      expect(JSON.stringify(pending)).not.toContain("fall-guy");
      expect(actionCueAfterAiAdvanceRequest(pending!)).toBe(pending);

      const updates = deriveOpponentActionCues({
        ...input,
        events: [trace, unrelated, avoided],
        lastPresentedEventId: unrelated.eventId,
      });
      expect(updates).toEqual([
        expect.objectContaining({
          cueId: pending!.cueId,
          eventId: trace.eventId,
          title: pending!.title,
          traceTagOutcome: {
            pending: false,
            tagsAdded: 0,
            preventedTags: 1,
            preventionCardIds: [373],
          },
        }),
      ]);
      expect(coalesceActionCues(pending!, [], updates)).toEqual({
        current: updates[0],
        queue: [],
      });
      expect(coalesceActionCues(null, [pending!], updates)).toEqual({
        current: null,
        queue: updates,
      });
      expect(
        deriveOpponentActionCues({ ...input, events: [trace, avoided] }),
      ).toEqual(updates);

      const passed = event(123, "resolve_choice", {
        actor: "runner",
        imminentEventId: "hunter_tag",
        imminentEventType: "add_tag",
        eventModificationDecision: "pass",
        eventModificationOutcome: "original_resolved",
        tagsAdded: 1,
      });
      for (const actionCuesEnabled of [true, false]) {
        for (const [decision, outcome] of [[avoided, "shield"], [passed, "gain_tag"]] as const) {
          for (const lastPresentedEventId of [null, trace.eventId]) {
            const live = deriveEventPresentation(
              { ...input, events: [trace, decision], lastPresentedEventId },
              { matchEnded: false, actionCuesEnabled },
            );
            expect(live.cues.some(cue => cue.sound)).toBe(false);
            if (lastPresentedEventId === null)
              expect(live.actionSound(trace)).toEqual({ sound: "trace_lock", soundCount: 1 });
            expect(live.actionSound(decision)).toEqual({ sound: outcome, soundCount: 1 });
          }
        }
      }
      expect(
        deriveOpponentActionCues({ ...input, events: [trace, passed] }),
      ).toEqual([
        expect.objectContaining({
          cueId: pending!.cueId,
          traceTagOutcome: {
            pending: false,
            tagsAdded: 1,
            preventedTags: 0,
            preventionCardIds: [],
          },
        }),
      ]);
    },
  );

  it("keeps a blind Corp bid hidden while marking it as a trace cue", () => {
    const cues = deriveOpponentActionCues({
      viewerSide: "runner",
      playerView: view("runner"),
      events: [
        event(124, "resolve_choice", {
          actor: "corp",
          traceRulesProfile: "classic_blind",
          traceBidsRevealed: false,
          traceBidCommittedSide: "corp",
          traceStep: "corp_bid",
          redactedKind: "choice",
        }),
      ],
      translate: testTranslate({
        "actor.corp": "The Corp",
        "category.danger": "Danger",
        "group.turn": "Turn",
        "trace.blindBidOther": "{subject} submitted a hidden trace bid.",
        "trace.label": "Trace",
        "trace.blindBidChip": "Hidden bid",
        "trace.bidWindowLabel": "Trace bid",
      }),
    });

    expect(cues).toHaveLength(1);
    expect(cues[0]).toMatchObject({
      presentationKind: "trace_bid",
      presentationLabel: "Trace bid",
      title: "The Corp submitted a hidden trace bid.",
      visibility: "redacted",
    });
    expect(cues[0]).not.toHaveProperty("iconBadge");
    expect(cues[0]?.title).not.toMatch(/\b0\b/);
  });

  it("protects the source of unbound damage after prevention", () => {
    const prevented = event(124, "resolve_choice", {
      actor: "runner", imminentEventType: "damage",
      sourceDefinitionId: 240, title: "Force Shield",
      damageResolved: true, damageType: "net", damageAmount: 1, preventedAmount: 2,
    });
    for (const side of ["corp", "runner"] as const) {
      const impacts = deriveDamageImpactCues({
        viewerSide: side, playerView: view(side), events: [prevented],
      });
      expect(impacts).toMatchObject([{ amount: 1, sourceLabel: "Korp-Effekt" }]);
      expect(impacts[0]?.sourceDefinitionId).toBeUndefined();
    }
  });

  it("protects the source of unbound damage in both live channels", () => {
    const hidden = event(125, "decline_rez", {
      actor: "corp", runApproachRootRezPass: true,
      damageResolved: true, damageType: "net", damageAmount: 1,
      resolvedEffects: [{
        effectId: 0, kind: "damage", visibility: "hidden_info_barrier", side: "runner",
        amount: 1, damageType: "net", reason: "access_effect",
        sourceDefinitionId: 9119, sourceTitle: "Secret source",
      }],
    });
    for (const side of ["corp", "runner"] as const) {
      const result = deriveEventPresentation(
        { viewerSide: side, playerView: view(side), events: [hidden] },
        { matchEnded: false, actionCuesEnabled: true },
      );
      expect(result.cues).toEqual([]);
      expect(result.damageImpacts).toMatchObject([{ amount: 1, damageType: "net" }]);
      expect(JSON.stringify(result)).not.toMatch(/Secret source|9119/);
    }
  });

  it.each([
    ["de", deMessages, /2 Tags\b/u, /1 Tag\b/u],
    ["en", enMessages, /2 tags\b/u, /1 tag\b/u],
    ["fr", frMessages, /2 balises\b/u, /1 balise\b/u],
  ] as const)("binds each public tag badge to its own effect in %s", (locale, messages, plural, singular) => {
    const effects = [2, 1].map((amount, effectId) => ({
      effectId, kind: "add_tags", visibility: "public", side: "runner", amount,
    }));
    const gained = event(121, "resolve_choice", {
      actor: "corp", tagsAdded: 3, resolvedEffects: effects,
    });
    const translate = createTranslator({
      locale, messages, namespace: "Chronicle",
    }) as unknown as ChronicleTranslate;
    const cues = deriveOpponentActionCues({
      viewerSide: "runner", playerView: view("runner"), events: [gained], translate,
    });
    const tags = cues.filter(cue => cue.sound === "gain_tag");
    expect(tags.map(cue => cue.iconBadge)).toEqual(["+2", "+1"]);
    expect(tags[0]?.title).toMatch(plural);
    expect(tags[1]?.title).toMatch(singular);
  });

  it("derives damage impact cues from public counts without leaking hidden source ids", () => {
    const cues = deriveDamageImpactCues({
      viewerSide: "runner",
      playerView: view("runner"),
      events: [
        event(125, "resolve_choice", {
          damageResolved: true,
          damageType: "net",
          damageAmount: 2,
          cardsTrashed: 2,
          runnerGripBefore: 4,
          runnerGripAfter: 2,
          flatline: false,
          sourceDefinitionId: 9112,
          sourceTitle: "Hidden Trap",
        }),
      ],
    });

    expect(cues).toEqual([
      {
        cueId: "runner:0:125:damage-impact",
        historyRevision: 0,
        eventId: 125,
        viewerSide: "runner",
        damageType: "net",
        amount: 2,
        cardsTrashed: 2,
        runnerGripBefore: 4,
        runnerGripAfter: 2,
        flatline: false,
        runnerMaxHandSizeAfter: 5,
        sourceLabel: "Korp-Effekt",
      },
    ]);
    expect(JSON.stringify(cues)).not.toContain(9112);
    expect(JSON.stringify(cues)).not.toContain("Hidden Trap");
    expect(
      damageAudioCueFromPublicPayload({
        damageResolved: true,
        damageType: "net",
        damageAmount: 2,
      }),
    ).toEqual({
      sound: "damage_net",
      soundCount: 2,
    });
  });

  it("keeps the first damage event visible at match end until its own confirmation", () => {
    const input: CueDerivationInput = {
      lastPresentedEventId: null,
      viewerSide: "corp",
      playerView: view("corp"),
      events: [
        event(126, "play_operation", {
          actor: "corp",
          damageResolved: true,
          damageType: "meat",
          damageAmount: 4,
          cardsTrashed: 0,
          runnerGripBefore: 3,
          runnerGripAfter: 0,
          flatline: true,
        }),
      ],
    };
    const { cues: flyovers, damageImpacts: cues } = deriveEventPresentation(
      input,
      { matchEnded: true, actionCuesEnabled: true },
    );
    expect(flyovers).toEqual([]);
    expect(
      deriveEventPresentation(
        { ...input, lastPresentedEventId: input.events[0]!.eventId },
        { matchEnded: true, actionCuesEnabled: true },
      ).damageImpacts,
    ).toEqual([]);
    expect(cues).toHaveLength(1);
    const previous = { ...cues[0]!, eventId: 125, flatline: false };
    const remaining = dismissDamageImpact([previous, ...cues], previous);
    expect(dismissDamageImpact(remaining, previous)).toEqual(cues);
    expect(dismissDamageImpact(remaining, cues[0])).toEqual([]);
    expect(cues[0]).toMatchObject({
      damageType: "meat",
      amount: 4,
      runnerGripBefore: 3,
      runnerGripAfter: 0,
      flatline: true,
      runnerMaxHandSizeAfter: 5,
      sourceLabel: "Korp-Effekt",
    });
    expect(
      damageAudioCueFromPublicPayload({
        damageResolved: true,
        damageType: "meat",
        damageAmount: 4,
        flatline: true,
      }),
    ).toEqual({ sound: "flatline", soundCount: 1 });
  });

  it.each([
    ["net", "damage_net"],
    ["meat", "damage_meat"],
    ["core", "damage_core"],
  ] as const)(
    "maps public %s damage to its dedicated sound",
    (damageType, sound) => {
      expect(
        damageAudioCueFromPublicPayload({
          damageResolved: true,
          damageType,
          damageAmount: 9,
        }),
      ).toEqual({ sound, soundCount: 3 });
    },
  );

  it("does not sound private or replay-only effects", () => {
    for (const visibility of ["private_to_side", "replay_only"]) {
      expect(
        damageAudioCueFromPublicPayload({
          resolvedEffects: [
            {
              effectId: 0,
              kind: "damage",
              visibility,
              damageType: "net",
              amount: 2,
            },
          ],
        }),
      ).toBeNull();
    }
  });

  it("does not guess a damage type from hidden or incomplete data", () => {
    expect(
      damageAudioCueFromPublicPayload({
        damageResolved: true,
        damageAmount: 2,
        sourceDefinitionId: 9113,
      }),
    ).toBeNull();
  });

  it("names a publicly revealed lethal access source in the damage window", () => {
    const cues = deriveDamageImpactCues({
      viewerSide: "runner",
      playerView: view("runner"),
      events: [
        event(127, "access_card", {
          damageResolved: true,
          damageType: "net",
          damageAmount: 2,
          cardsTrashed: 0,
          runnerGripBefore: 1,
          runnerGripAfter: 0,
          flatline: true,
          publicRevealKind: "reveal",
          publicRevealDefinitionId: 62,
          cardDefinitionId: 62,
          title: "Fetal AI",
        }),
      ],
    });

    expect(cues[0]).toMatchObject({
      sourceLabel: "Fetal AI",
      damageType: "net",
      amount: 2,
      flatline: true,
    });
  });

  it("does not show zero damage as prevented unless damage was actually prevented", () => {
    const cues = deriveDamageImpactCues({
      viewerSide: "runner",
      playerView: view("runner"),
      events: [
        event(128, "continue_run", {
          damageResolved: true,
          damageType: "net",
          damageAmount: 0,
          cardsTrashed: 0,
          flatline: false,
          sourceDefinitionId: 79,
        }),
        event(129, "resolve_choice", {
          damageResolved: true,
          damageType: "net",
          damageAmount: 0,
          cardsTrashed: 0,
          preventedAmount: 1,
          flatline: false,
        }),
      ],
    });

    expect(cues.map((cue) => cue.eventId)).toEqual([129]);
    expect(cues[0]).toMatchObject({
      damageType: "net",
      amount: 0,
      flatline: false,
    });
    expect(
      damageAudioCueFromPublicPayload({
        damageResolved: true,
        damageType: "net",
        damageAmount: 0,
      }),
    ).toBeNull();
  });

  it("falls back to public PlayerView max hand size for damage impact grip labels", () => {
    const cues = deriveDamageImpactCues({
      viewerSide: "corp",
      playerView: view("corp", {
        opponent: {
          ...view("corp").opponent,
          maxHandSize: 5,
        },
      }),
      events: [
        event(126, "play_operation", {
          damageResolved: true,
          damageType: "meat",
          damageAmount: 4,
          cardsTrashed: 0,
          runnerGripBefore: 2,
          runnerGripAfter: 0,
          flatline: true,
        }),
      ],
    });

    expect(cues[0]).toMatchObject({
      runnerGripBefore: 2,
      runnerGripAfter: 0,
      runnerMaxHandSizeAfter: 5,
    });
  });

  it("keeps reconnect damage impact cues behind the last presented event id", () => {
    const cues = deriveDamageImpactCues({
      viewerSide: "runner",
      playerView: view("runner"),
      lastPresentedEventId: 130,
      events: [
        event(130, "resolve_choice", {
          damageResolved: true,
          damageType: "net",
          damageAmount: 1,
          flatline: false,
        }),
        event(131, "resolve_choice", {
          damageResolved: true,
          damageType: "core",
          damageAmount: 1,
          runnerGripBefore: 5,
          runnerGripAfter: 4,
          coreDamageAfter: 1,
          runnerMaxHandSizeAfter: 4,
          flatline: false,
        }),
      ],
    });

    expect(cues.map((cue) => cue.eventId)).toEqual([131]);
    expect(cues[0]).toMatchObject({
      damageType: "core",
      coreDamageAfter: 1,
      runnerMaxHandSizeAfter: 4,
    });
  });

  it("adds related cards only when the card is visible to the viewer", () => {
    const innerIce = {
      instanceId: "ice_0",
      known: true,
      title: "Inner ICE",
      definitionId: 9114,
      type: "ice" as const,
    };
    const visibleIce = {
      instanceId: "ice_1",
      known: true,
      title: "Gate ICE",
      definitionId: 9116,
      type: "ice" as const,
    };
    const playerView = view("runner", {
      servers: [
        {
          id: "r1",
          label: "Remote 1",
          ice: [innerIce, visibleIce],
          root: [],
        },
      ],
    });

    const cues = deriveOpponentActionCues({
      viewerSide: "runner",
      playerView,
      events: [
        event(132, "rez_ice", {
          actor: "corp",
          cardDefinitionId: 9116,
          title: "Gate ICE",
        }),
      ],
    });

    expect(cues).toHaveLength(1);
    expect(cues[0]?.relatedCard).toEqual(visibleIce);
    expect(cues[0]?.relatedCardPositionBadge).toBe("2");
    expect(cueHasHiddenLeak(cues[0]!)).toBe(false);
  });

  it("shows an opponent's played event from the public discard pile", () => {
    const panzerRun = {
      instanceId: "runner_panzer_run_1",
      known: true,
      title: "Panzer Run",
      definitionId: 46,
      type: "event" as const,
    };
    const playerView = view("corp", {
      opponent: {
        ...view("corp").opponent,
        discardCount: 1,
        discardCards: [panzerRun],
      },
    });

    const cues = deriveOpponentActionCues({
      viewerSide: "corp",
      playerView,
      events: [
        event(133, "play_event", {
          actor: "runner",
          cardDefinitionId: 46,
          title: "Panzer Run",
          gainedCredits: 4,
          drawnCount: 2,
          aiReasonCode: "runner.event.economy",
        }),
      ],
    });

    expect(cues).toHaveLength(1);
    expect(cues[0]?.relatedCard).toEqual(panzerRun);
    expect(cues[0]?.visibility).toBe("public");
    expect(cueHasHiddenLeak(cues[0]!)).toBe(false);
  });

  it("does not create a duplicate cue for visible access reveals", () => {
    const cues = deriveOpponentActionCues({
      viewerSide: "corp",
      playerView: view("corp"),
      events: [
        event(134, "access_card", {
          actor: "runner",
          cardDefinitionId: 9117,
          title: "Public Agenda",
        }),
      ],
    });

    expect(cues).toHaveLength(0);
  });

  it("does not create duplicate outcome cues for a public access reveal", () => {
    const access = event(134, "access_card", {
      actor: "runner",
      cardDefinitionId: 552,
      title: "Setup!",
      serverLabel: "R&D",
    });
    const trash = event(135, "trash_accessed_card", {
      actor: "runner",
      cardDefinitionId: 552,
      title: "Setup!",
      serverLabel: "R&D",
    });
    const cues = deriveOpponentActionCues({
      viewerSide: "corp",
      playerView: view("corp"),
      events: [access, trash],
    });

    expect(cues).toEqual([]);
  });

  it("keeps a public trash cue after a redacted R&D access", () => {
    const access = event(134, "access_card", {
      actor: "runner",
      serverLabel: "R&D",
      redactedKind: "hidden_zone",
    });
    const trash = event(135, "trash_accessed_card", {
      actor: "runner",
      cardDefinitionId: 9118,
      title: "Public After Trash",
      serverLabel: "R&D",
    });
    const cues = deriveOpponentActionCues({
      viewerSide: "corp",
      playerView: view("corp"),
      events: [access, trash],
    });

    expect(cues.map((cue) => cue.eventId)).toEqual([134, 135]);
    expect(JSON.stringify(cues[0])).not.toContain("Public After Trash");
    expect(JSON.stringify(cues[0])).not.toContain(9118);
  });

  it("shows Technician Lover private look on use and suppresses the confirmation cue", () => {
    const cues = deriveOpponentActionCues({
      viewerSide: "corp",
      playerView: view("corp"),
      events: [
        event(136, "activated_card_ability", {
          actor: "runner",
          title: "Technician Lover",
          hiddenZoneBarrier: true,
          hiddenZoneAction: "p3_33_private_look",
          privateLookZone: "rd",
          privateLookCount: 1,
          sourceDefinitionId: 395,
          sourceTitle: "Technician Lover",
          aiReasonCode: "runner_private_look",
        }),
        event(137, "resolve_choice", {
          actor: "runner",
          hiddenZoneBarrier: true,
          hiddenZoneAction: "p3_33_private_look",
          privateLookZone: "rd",
          privateLookCount: 1,
          sourceDefinitionId: 395,
          sourceTitle: "Technician Lover",
          aiReasonCode: "runner_private_look",
        }),
      ],
    });

    expect(cues).toHaveLength(1);
    expect(cues[0]?.eventId).toBe(136);
    expect(cues[0]?.title).toBe(
      "Der Runner-Bot hat Technician Lover genutzt und die oberste F&E-Karte angesehen.",
    );
    expect(cueHasHiddenLeak(cues[0]!)).toBe(false);
  });

  it("shows The Short Circuit program reveal in opponent action cues", () => {
    const cues = deriveOpponentActionCues({
      viewerSide: "corp",
      playerView: view("corp"),
      events: [
        event(138, "resolve_choice", {
          actor: "runner",
          hiddenZoneAction: "v1911_short_circuit_search",
          sourceDefinitionId: 389,
          publicRevealDefinitionId: 591,
          cardDefinitionId: 591,
          searchDestination: "runner_grip",
          shuffled: true,
        }),
      ],
    });

    expect(cues).toHaveLength(1);
    expect(cues[0]?.title).toBe(
      "Der Runner: Simple Decoder mit The Short Circuit aus dem Stack vorgezeigt und auf die Hand genommen.",
    );
    expect(cues[0]?.description).toBe("Der Stack wurde anschließend gemischt.");
    expect(cueHasHiddenLeak(cues[0]!)).toBe(false);
  });

  it("shows Corporate Negotiating Center reveal cues with gained credits", () => {
    const cues = deriveOpponentActionCues({
      viewerSide: "corp",
      playerView: view("corp"),
      includeOwnActions: true,
      events: [
        event(139, "resolve_choice", {
          actor: "corp",
          hiddenZoneBarrier: true,
          hiddenZoneAction:
            "v1917_corporate_negotiating_center_hq_agenda_reveal",
          sourceDefinitionId: 526,
          sourceTitle: "Corporate Negotiating Center",
          publicRevealKind: "reveal",
          publicRevealDefinitionIds: "588,415",
          publicRevealTitles: "Simple Agenda||Hostile Takeover",
          revealedAgendaDefinitionIds: "588,415",
          revealedCount: 2,
          gainedCredits: 2,
        }),
      ],
    });

    expect(cues).toHaveLength(1);
    expect(cues[0]?.title).toBe(
      "Du: mit Corporate Negotiating Center 2 Agenden aus HQ vorgezeigt und 2 Credits erhalten.",
    );
    expect(cueHasHiddenLeak(cues[0]!)).toBe(false);
  });

  it("shows current Corporate Negotiating Center reveal cues with gained credits", () => {
    const cues = deriveOpponentActionCues({
      viewerSide: "runner",
      playerView: view("runner"),
      events: [
        event(139, "resolve_choice", {
          actor: "corp",
          hiddenZoneBarrier: true,
          hiddenZoneAction: "corp_hq_agenda_reveal",
          sourceDefinitionId: 526,
          sourceTitle: "Corporate Negotiating Center",
          publicRevealKind: "reveal",
          publicRevealDefinitionIds: 588,
          publicRevealTitles: "Simple Agenda",
          revealedAgendaDefinitionIds: 588,
          revealedCount: 1,
          gainedCredits: 1,
        }),
      ],
    });

    expect(cues).toHaveLength(1);
    expect(cues[0]?.title).toBe(
      "Die Korp: mit Corporate Negotiating Center eine Agenda aus HQ vorgezeigt und 1 Credit erhalten.",
    );
    expect(cueHasHiddenLeak(cues[0]!)).toBe(false);
  });

  it("shows Corporate Negotiating Center no-agenda cues explicitly", () => {
    const cues = deriveOpponentActionCues({
      viewerSide: "runner",
      playerView: view("runner"),
      events: [
        event(140, "resolve_choice", {
          actor: "corp",
          hiddenZoneBarrier: true,
          hiddenZoneAction: "corp_hq_agenda_reveal",
          sourceDefinitionId: 526,
          sourceTitle: "Corporate Negotiating Center",
          publicRevealKind: "reveal",
          publicRevealDefinitionIds: "",
          publicRevealTitles: "",
          revealedAgendaDefinitionIds: "",
          revealedCount: 0,
          gainedCredits: 0,
        }),
      ],
    });

    expect(cues).toHaveLength(1);
    expect(cues[0]?.title).toBe(
      "Die Korp: mit Corporate Negotiating Center keine Agenda aus HQ vorgezeigt.",
    );
    expect(cueHasHiddenLeak(cues[0]!)).toBe(false);
  });

  it("shows the Corporate Downsizing zero selection in an AI action cue", () => {
    const cues = deriveOpponentActionCues({
      viewerSide: "runner",
      playerView: view("runner"),
      events: [
        event(141, "resolve_choice", {
          actor: "corp",
          aiReasonCode: "corp.score_agenda",
          hiddenZoneBarrier: true,
          hiddenZoneAction: "scored_agenda_hq_agenda_shuffle_credits",
          sourceDefinitionId: 406,
          sourceTitle: "Corporate Downsizing",
          publicRevealKind: "reveal",
          publicRevealDefinitionIds: "",
          publicRevealTitles: "",
          shownCardDefinitionIds: "",
          shownCount: 0,
          shuffledIntoRndCount: 0,
          combinedAgendaPoints: 0,
          gainedCredits: 0,
        }),
      ],
    });

    expect(cues).toHaveLength(1);
    expect(cues[0]?.title).toBe(
      "Der Korp-Bot: mit Corporate Downsizing keine Agenda aus HQ vorgezeigt (0 Agendapunkte), keine Karte in F&E gemischt und 0 Credits erhalten.",
    );
    expect(cues[0]?.description).toBeUndefined();
    expect(cueHasHiddenLeak(cues[0]!)).toBe(false);
  });

  it("shows public Corporate Downsizing agenda titles in human Corp action cues", () => {
    const cues = deriveOpponentActionCues({
      viewerSide: "runner",
      playerView: view("runner"),
      events: [
        event(142, "resolve_choice", {
          actor: "corp",
          hiddenZoneBarrier: true,
          hiddenZoneAction: "scored_agenda_hq_agenda_shuffle_credits",
          sourceDefinitionId: 406,
          sourceTitle: "Corporate Downsizing",
          publicRevealKind: "reveal",
          publicRevealDefinitionIds: "588,415",
          publicRevealTitles: "Simple Agenda||Hostile Takeover",
          shownCardDefinitionIds: "588,415",
          shownCount: 2,
          shuffledIntoRndCount: 2,
          combinedAgendaPoints: 5,
          gainedCredits: 10,
        }),
      ],
    });

    expect(cues).toHaveLength(1);
    expect(cues[0]?.title).toBe(
      "Die Korp: mit Corporate Downsizing 2 Agenden aus HQ vorgezeigt (5 Agendapunkte), 2 Karten in F&E gemischt und 10 Credits erhalten.",
    );
    expect(cues[0]?.description).toBe(
      "Vorgezeigt: Simple Agenda, Hostile Takeover.",
    );
    expect(cueHasHiddenLeak(cues[0]!)).toBe(false);
  });

  it("keeps automatic system cues behind the local option", () => {
    const systemEvent = event(143, "gain_credit", { amount: 2 });

    expect(
      deriveOpponentActionCues({
        viewerSide: "runner",
        playerView: view("runner"),
        events: [systemEvent],
      }),
    ).toHaveLength(0);

    const cues = deriveOpponentActionCues({
      viewerSide: "runner",
      playerView: view("runner"),
      events: [systemEvent],
      includeAutomaticEffectCues: true,
    });

    expect(cues).toHaveLength(1);
    expect(cues[0]?.source).toBe("system");
    expect(cues[0]?.actorLabel).toBe("Spiel");
    expect(cues[0]?.opponent).toBe(false);
    expect(cueHasHiddenLeak(cues[0]!)).toBe(false);
  });

  it("skips old reconnect events and does not show a pure turn-handoff cue", () => {
    const playerView = view("runner", {
      activeSide: "runner",
      legalActions: [legalAction("runner", "start_run")],
    });
    const cues = deriveOpponentActionCues({
      viewerSide: "runner",
      playerView,
      lastPresentedEventId: 130,
      events: [
        event(130, "gain_credit", { actor: "corp", amount: 1 }),
        event(131, "end_turn", { actor: "corp" }),
      ],
    });

    expect(cues).toHaveLength(0);
    expect(actionSoundForActionType("end_turn", "public")).toBeUndefined();
  });

  it("derives one side-specific turn-start cue only for live side changes", () => {
    const previous = {
      matchId: "match_1",
      stateVersion: 8,
      activeSide: "corp" as const,
      phase: "corp_action_phase" as const,
    };

    expect(
      turnStartAudioCue(
        {
          matchId: "match_1",
          stateVersion: 9,
          activeSide: "runner",
          phase: "runner_action_phase",
        },
        previous,
      ),
    ).toEqual({
      key: "match_1:9:runner",
      side: "runner",
      sound: "runner_turn",
    });

    expect(
      turnStartAudioCue(
        {
          matchId: "match_1",
          stateVersion: 9,
          activeSide: "corp",
          phase: "corp_draw_phase",
        },
        { ...previous, phase: "setup" },
      ),
    ).toEqual({ key: "match_1:9:corp", side: "corp", sound: "corp_turn" });

    expect(
      turnStartAudioCue(
        {
          matchId: "match_1",
          stateVersion: 10,
          activeSide: "corp",
          phase: "corp_action_phase",
        },
        {
          matchId: "match_1",
          stateVersion: 9,
          activeSide: "corp",
          phase: "corp_draw_phase",
        },
      ),
    ).toBeNull();

    expect(
      turnStartAudioCue(
        {
          matchId: "match_1",
          stateVersion: 10,
          activeSide: "runner",
          phase: "runner_action_phase",
        },
        { ...previous, activeSide: "runner", phase: "runner_action_phase" },
      ),
    ).toBeNull();

    expect(
      turnStartAudioCue(
        {
          matchId: "match_2",
          stateVersion: 1,
          activeSide: "corp",
          phase: "corp_action_phase",
        },
        previous,
      ),
    ).toBeNull();
  });

  it("does not cue non-action setup transitions as turn starts", () => {
    expect(
      turnStartAudioCue(
        {
          matchId: "match_1",
          stateVersion: 3,
          activeSide: "runner",
          phase: "setup",
        },
        {
          matchId: "match_1",
          stateVersion: 2,
          activeSide: "corp",
          phase: "setup",
        },
      ),
    ).toBeNull();
  });

  it("keeps opponent actions informational when local play can continue", () => {
    const playerView = view("runner", {
      activeSide: "runner",
      legalActions: [legalAction("runner", "start_run")],
    });
    const cues = deriveOpponentActionCues({
      viewerSide: "runner",
      playerView,
      events: [event(144, "gain_credit", { actor: "corp", amount: 1 })],
    });

    expect(cues).toHaveLength(1);
    expect(cues[0]?.eventId).toBe(144);
    expect(cues[0]).not.toHaveProperty("requiresLocalAttention");
  });

  it("keeps a Corp end-of-turn discard informational after the Runner becomes active", () => {
    const playerView = view("runner", {
      activeSide: "runner",
      legalActions: [legalAction("runner", "start_run")],
    });
    const cues = deriveOpponentActionCues({
      viewerSide: "runner",
      playerView,
      events: [
        event(145, "resolve_choice", {
          actor: "corp",
          discardResolved: true,
          discardCount: 1,
          discardZone: "archives",
          hiddenZoneAction: "discard_phase",
        }),
      ],
    });

    expect(cues).toHaveLength(1);
    expect(cues[0]).toMatchObject({
      eventId: 145,
      actionType: "resolve_choice",
      title: "Die Korp: am Zugende 1 Karte ins Archiv abgeworfen.",
    });
    expect(cues[0]).not.toHaveProperty("requiresLocalAttention");
  });

  it.each([
    ["draw_card", { actor: "runner", drawnCount: 3 }, 3],
    ["draw_card", { actor: "corp", corpRdDrawnToHqCount: 12 }, 5],
    ["draw_card", { actor: "runner" }, 0],
    ["mandatory_draw", { actor: "corp" }, 0],
  ] as const)("sounds only the observed cards for %s with %o", (type, payload, expected) => {
    const draw = event(146, type, { amount: 8, ...payload });
    const side = payload.actor === "corp" ? "runner" : "corp";
    for (const actionCuesEnabled of [false, true]) {
      const shown = deriveEventPresentation({
        viewerSide: side, playerView: view(side), events: [draw],
      }, { matchEnded: false, actionCuesEnabled });
      const sounds = [...shown.cues, shown.actionSound(draw)]
        .flatMap(cue => cue?.sound === "draw" ? [cue.soundCount ?? 1] : []);
      expect(sounds).toEqual(expected ? [expected] : []);
    }
  });

  it("uses the advancement sound for public and hidden targets and suppresses the local echo", () => {
    const action = legalAction("corp", "advance_card");
    const events = [
      event(147, action.type, {
        actor: "corp",
        redactedKind: "installed_card",
        serverId: "r1",
      }),
    ];

    expect(localActionSoundKind(action)).toBe("advance");
    expect(actionSoundForActionType(action.type, "public")).toBe("advance");
    const opponentCues = deriveOpponentActionCues({
      viewerSide: "runner",
      playerView: view("runner"),
      events,
    });
    expect(opponentCues).toMatchObject([
      { visibility: "redacted", sound: "advance" },
    ]);
    const ownCues = deriveOpponentActionCues({
      viewerSide: "corp",
      playerView: view("corp"),
      events,
      includeOwnActions: true,
      locallySoundedEventIds: new Set([147]),
    });
    expect(ownCues).toHaveLength(1);
    expect(ownCues[0]?.sound).toBeUndefined();
    for (const locallyPlayed of [true, false]) {
      const primary = deriveEventPresentation({
        viewerSide: "corp", playerView: view("corp"), events,
        locallySoundedEventIds: new Set(locallyPlayed ? [147] : []),
      }, { matchEnded: false, actionCuesEnabled: true });
      expect(primary.cues).toEqual([]);
      expect(primary.actionSound(events[0]!)).toEqual(locallyPlayed ? undefined : { sound: "advance", soundCount: 1 });
    }
  });

  it("covers non-card system sounds without leaking hidden details", () => {
    expect(actionSoundForActionType("resolve_choice", "public")).toBe("choice");
    expect(actionSoundForActionType("purge_virus_counters", "public")).toBe(
      "purge",
    );
    expect(actionSoundForActionType("game_end", "public")).toBe("game_end");
    expect(actionSoundForActionType("install_card", "redacted")).toBe(
      "install_hidden",
    );
    expect(actionSoundForActionType("start_run", "public")).toBe("run_start");
    expect(actionSoundForActionType("continue_run", "public")).toBeUndefined();
    expect(actionSoundForActionType("rez_ice", "public")).toBe("ice_rez");
    expect(actionSoundForActionType("score_agenda", "public")).toBe(
      "agenda_corp",
    );
    expect(actionSoundForActionType("steal_agenda", "public")).toBe(
      "agenda_runner",
    );
  });

  it("numbers opponent paid actions from the public turn sequence, including extra actions", () => {
    // Extra clicks can lower the engine's cost-based ordinal. The display
    // counts forward only while the delivered events form one continuous turn.
    const events = [
      event(2, "gain_credit", {
        actor: "corp",
        actionCostClicks: 1,
        turnActionOrdinalStart: 1,
        turnActionOrdinalEnd: 1,
      }),
      event(3, "play_operation", {
        actor: "corp",
        actionCostClicks: 1,
        turnActionOrdinalStart: 2,
        turnActionOrdinalEnd: 2,
      }),
      event(4, "install_card", {
        actor: "corp",
        actionCostClicks: 1,
        turnActionOrdinalStart: 3,
        turnActionOrdinalEnd: 3,
        serverId: "r1",
        serverLabel: "Remote 1",
        zoneLabel: "Root",
      }),
      event(5, "gain_credit", {
        actor: "corp",
        actionCostClicks: 1,
        turnActionOrdinalStart: 1,
        turnActionOrdinalEnd: 1,
      }),
      event(6, "gain_credit", {
        actor: "corp",
        actionCostClicks: 1,
        turnActionOrdinalStart: 1,
        turnActionOrdinalEnd: 1,
      }),
      event(7, "draw_card", {
        actor: "corp", amount: 1, corpRdDrawnToHqCount: 1,
        actionCostClicks: 1,
        turnActionOrdinalStart: 6,
        turnActionOrdinalEnd: 6,
      }),
      event(8, "gain_credit", {
        actor: "corp",
        actionCostClicks: 1,
        turnActionOrdinalStart: 7,
        turnActionOrdinalEnd: 7,
      }),
    ].map(e => ({ ...e, stateVersionBefore: e.eventId - 1, stateVersionAfter: e.eventId }));
    const present = (history: PublicGameEvent[], lastPresentedEventId?: number) => deriveOpponentActionCues({
      viewerSide: "runner",
      playerView: view("runner"),
      events: history,
      ...(lastPresentedEventId !== undefined ? { lastPresentedEventId } : {}),
    });
    const cues = present(events);
    const numbered = events.map((e, i) => ({
      ...e,
      publicPayload: { ...e.publicPayload, turnActionOrdinalStart: i + 1, turnActionOrdinalEnd: i + 1 },
    }));
    expect(present(numbered, 4).map(c => c.actionUse?.label)).toEqual(["4", "5", "6", "7"]);

    expect(cues.map((cue) => cue.actionUse?.label)).toEqual([
      "1",
      "2",
      "3",
      "4",
      "5",
      "6",
      "7",
    ]);
    expect(cues[6]?.actionUse?.title).toBe("7. Aktion in diesem Zug");
    expect(present(events, 4).map(c => c.actionUse?.label)).toEqual(["4", "5", "6", "7"]);

    // A real version gap breaks the sequence even with adjacent event IDs.
    const interrupted = events.map(e => e.eventId < 5 ? e : {
      ...e, stateVersionBefore: e.stateVersionBefore + 1, stateVersionAfter: e.stateVersionAfter + 1,
    });
    expect(present(interrupted, 4).map(c => c.actionUse?.label)).toEqual(["1", "2", "6", "7"]);
  });

  it("shares the chronicle range and leaves the resulting effect unnumbered", () => {
    const events = [
      event(147, "play_operation", {
        actor: "corp",
        actionCostClicks: 2,
        turnActionOrdinalStart: 3,
        turnActionOrdinalEnd: 4,
        ambushDefinitionId: 9119,
        resolvedEffects: [
          {
            effectId: 0,
            kind: "damage",
            visibility: "hidden_info_barrier",
            side: "runner",
            damageType: "net",
            amount: 1,
            cardsTrashed: 1,
            reason: "access_effect",
            sourceDefinitionId: 9119,
            sourceTitle: "Simple Damage Source",
          },
        ],
      }),
      event(148, "mandatory_draw", { actor: "corp" }),
    ];
    const cues = deriveOpponentActionCues({
      viewerSide: "runner",
      playerView: view("runner"),
      events,
    });
    const chronicleUses = chronicleActionUseByEventId(events);

    expect(cues).toHaveLength(3);
    expect(cues[0]?.actionUse).toEqual(chronicleUses[events[0]!.eventId]);
    expect(cues[0]?.actionUse?.label).toBe("3-4");
    expect(cues.slice(1).map((cue) => cue.actionUse)).toEqual([
      undefined,
      undefined,
    ]);
  });

  it("uses the accepted cue delivery once, including a replacement without an intermediate undo frame", () => {
    const prefix = event(41, "gain_credit", { actor: "corp", amount: 1 });
    const old = event(42, "draw_card", { actor: "corp" });
    const open = actionCueWindow(
      [prefix, old, structuredClone(prefix)],
      undefined,
    );
    expect(open.newEvents).toEqual([]);
    expect(open.latest).toEqual({ eventId: 42, historyRevision: 0 });
    const replacement = {
      ...event(42, "gain_credit", { actor: "corp", amount: 1 }),
      historyRevision: 2,
    };
    const accepted = [
      prefix,
      replacement,
      structuredClone(replacement),
      structuredClone(prefix),
    ];
    const step = actionCueWindow(accepted, open.latest);
    if (step.diagnostic) throw Error(step.diagnostic.code);
    expect(step.replaced).toBe(true);
    expect(step.newEvents).toEqual([replacement]);
    expect(step.events).toEqual([prefix, replacement]);
    expect(step.lastPresentedEventId).toBe(41);
    const cues = deriveOpponentActionCues({
      viewerSide: "runner",
      playerView: view("runner"),
      events: step.events,
      lastPresentedEventId: step.lastPresentedEventId,
    });
    expect(cues).toHaveLength(1);
    expect(cues[0]).toMatchObject({ cueId: "runner:2:42", sound: "credit" });
    expect(actionCueWindow(accepted, step.latest).newEvents).toEqual([]);
    const undo = actionCueWindow([prefix], open.latest);
    expect(undo.replaced).toBe(true);
    expect(undo.newEvents).toEqual([]);
    expect(actionCueWindow(accepted, undo.latest).newEvents).toEqual([
      replacement,
    ]);
    expect(actionCueWindow([replacement], open.latest).newEvents).toEqual([
      replacement,
    ]);
    expect(
      actionCueWindow([event(124, "draw_card", { actor: "corp" })], open.latest)
        .newEvents,
    ).toEqual([]);
    expect(
      actionCueWindow([old, replacement], open.latest).diagnostic?.code,
    ).toBe("ambiguous_history");
    expect(
      actionCueWindow([old, { ...old, type: "gain_credit" }], open.latest)
        .diagnostic?.code,
    ).toBe("conflicting_delivery");
  });

  it("keeps the last good anchor through a conflicting cue delivery until damage is confirmed", () => {
    const prefix = event(41, "gain_credit", { actor: "corp" });
    const damage = event(42, "play_operation", {
      actor: "corp",
      damageResolved: true,
      damageType: "meat",
      damageAmount: 2,
      cardsTrashed: 2,
      runnerGripBefore: 3,
      runnerGripAfter: 1,
    });
    const baseline = actionCueWindow([prefix], undefined);
    const rejected = actionCueWindow(
      [prefix, damage, { ...damage, type: "other" }],
      baseline.latest,
    );
    expect(rejected.diagnostic?.code).toBe("conflicting_delivery");
    expect(rejected.latest).toEqual(baseline.latest);
    const repaired = actionCueWindow([prefix, damage], rejected.latest);
    if (repaired.diagnostic) throw Error(repaired.diagnostic.code);
    expect(repaired.newEvents).toEqual([damage]);
    expect(
      deriveDamageImpactCues({
        viewerSide: "runner",
        playerView: view("runner"),
        events: repaired.events,
        lastPresentedEventId: repaired.lastPresentedEventId,
      }),
    ).toHaveLength(1);
  });

  it("distinguishes a reused event number after undo for both action and damage confirmations", () => {
    const old = event(42, "play_operation", {
      actor: "corp",
      damageResolved: true,
      damageType: "meat",
      damageAmount: 2,
      cardsTrashed: 2,
      runnerGripBefore: 3,
      runnerGripAfter: 1,
    });
    const replacement = { ...old, historyRevision: 3 };
    const present = (receipt: PublicGameEvent) =>
      deriveEventPresentation(
        {
          viewerSide: "runner",
          playerView: view("runner"),
          events: [receipt],
        },
        { matchEnded: false, actionCuesEnabled: true },
      );
    const before = present(old);
    const after = present(replacement);
    const retained = { ...old, eventId: 41 };
    const pending = [
      ...present(retained).damageImpacts,
      ...before.damageImpacts,
    ];
    for (const events of [[retained], [retained, replacement]]) {
      const current = pendingInHistory(pending, events);
      expect(current).toEqual([pending[0]]);
      expect(dismissDamageImpact(current, pending[0])).toEqual([]);
    }
    expect(before.cues[0]?.cueId).toBeDefined();
    expect(before.cues[0]?.cueId).not.toEqual(after.cues[0]?.cueId);
    expect(before.damageImpacts[0]?.cueId).toBeDefined();
    expect(before.damageImpacts[0]?.cueId).not.toEqual(
      after.damageImpacts[0]?.cueId,
    );
    expect(
      dismissDamageImpact(after.damageImpacts, before.damageImpacts[0]),
    ).toBe(after.damageImpacts);
    expect(
      dismissDamageImpact(after.damageImpacts, after.damageImpacts[0]),
    ).toEqual([]);
  });

  it("does not replay an older event tail when undo removes the last presented event", () => {
    const events = [
      event(38, "start_run", {
        actor: "runner",
        aiExplanation: "Alter Runner-Run.",
      }),
      event(39, "access_card", {
        actor: "runner",
        aiExplanation: "Alter Zugriff.",
      }),
      event(42, "install_card", {
        actor: "corp",
        label: "Korp installiert eine Karte.",
      }),
    ];

    expect(eventsAfter(events, 43)).toEqual([]);
    expect(
      deriveOpponentActionCues({
        viewerSide: "corp",
        playerView: view("corp"),
        events,
        lastPresentedEventId: 43,
      }),
    ).toEqual([]);
  });
});

function testTranslate(messages: Record<string, string>): ChronicleTranslate {
  return (key, values = {}) =>
    (messages[key] ?? key).replace(/\{(\w+)\}/g, (_match, name: string) =>
      String(values[name] ?? `{${name}}`),
    );
}

function event(
  eventId: number,
  actionType: string,
  payload: Record<string, unknown>,
): PublicGameEvent {
  return {
    eventId,
    type: actionType,
    stateVersionBefore: 1,
    stateVersionAfter: 2,
    publicPayload: {
      actionType,
      label: actionType,
      ...payload,
    },
  };
}

function legalAction(
  side: Side,
  type: string,
): PlayerView["legalActions"][number] {
  return {
    actionId: `${side}.${type}`,
    side,
    type: type as PlayerView["legalActions"][number]["type"],
    label: type,
    source: "basic_action",
    timingPoint: "runner_action.main",
    costs: [],
    targetRequirements: [],
    visibility: "public",
    expiresAtStateVersion: 1,
  };
}

function view(side: Side, overrides: Partial<PlayerView> = {}): PlayerView {
  return {
    side,
    rulesFormatId: "unlimited",
    rulesFormatRevision: "classic-2026-12-06",
    stateVersion: 1,
    timingPoint: "runner_action.main",
    activeSide: "corp",
    phase: "corp_action_phase",
    own: {
      credits: 5,
      clicks: 3,
      agendaPoints: 0,
      identity: {
        instanceId: `${side}_identity`,
        known: true,
        title: side === "corp" ? "Korp Identity" : "Runner Identity",
        definitionId: side === "corp" ? 3 : 587,
        type: "identity",
      },
      gripOrHq: [],
      stackOrRdCount: 5,
      heapOrArchives: [],
      scoreArea: [],
      rig: [],
      maxHandSize: 5,
      tags: 0,
    },
    opponent: {
      credits: 5,
      clicks: 3,
      agendaPoints: 0,
      tags: 0,
      handCount: 4,
      maxHandSize: 5,
      deckCount: 5,
      discardCount: 0,
      identity: {
        instanceId: `${side === "corp" ? "runner" : "corp"}_identity`,
        known: true,
        title: side === "corp" ? "Runner Identity" : "Korp Identity",
        definitionId: side === "corp" ? 587 : 3,
        type: "identity",
      },
      scoreArea: [],
      rig: [],
    },
    servers: [],
    publicEvents: [],
    legalActions: [],
    winner: null,
    agendaPointsToWin: 7,
    ...overrides,
  };
}

describe("confirmed match audio", () => {
  it("waits for the actual damage decision and sounds a paid partial prevention", () => {
    const pending = {
      imminentEventType: "damage", eventModificationWindowOpened: true,
      damageType: "net", imminentDamageAmount: 2,
      resolvedEffects: [{ effectId: 0, kind: "damage", visibility: "public", damageType: "net", amount: 2 }],
    };
    expect(damageAudioCueFromPublicPayload(pending)).toBeNull();
    expect(actionSoundForActionType("continue_run", "public", pending)).toBeUndefined();
    const partial = {
      imminentEventType: "damage", eventModificationDecision: "apply",
      eventModificationOutcome: "partially_prevented", preventedAmount: 1, finalAmount: 1,
    };
    expect(actionSoundForActionType("resolve_choice", "public", partial)).toBe("shield");
    expect(damageAudioCueFromPublicPayload(partial)).toBeNull();
    const left = { ...partial, damageResolved: true, damageType: "meat", damageAmount: 1 };
    expect(actionSoundForActionType("resolve_choice", "public", left)).toBe("shield");
    expect(damageAudioCueFromPublicPayload(left)).toEqual({ sound: "damage_meat", soundCount: 1 });
  });

  it("requires a real prevention or an actual tag, including for automatic effects", () => {
    const sound = (p: Record<string, unknown>) => actionSoundForActionType("resolve_choice", "public", p);
    expect(sound({ imminentEventType: "runner_installed_trash", eventModificationDecision: "apply",
      preventedTrashCount: 1 })).toBe("shield");
    expect(sound({ imminentEventType: "runner_installed_trash", eventModificationDecision: "select_targets",
      trashPreventionTargetCount: 1 })).not.toBe("shield");
    expect(sound({ tagShieldAvoided: 1, tagsAdded: 0 })).toBe("shield");
    expect(sound({ tagShieldAvoided: 1, tagsAdded: 1 })).toBe("gain_tag");
    expect(sound({ traceStep: "runner_bid", traceSuccessful: true, tagsAdded: 0, preventedTags: 1 })).toBe("shield");
    expect(sound({ replacementDecision: "apply", replacementEventType: "prevent_damage",
      preventedAmount: 3 })).toBe("shield");
    expect(sound({ replacementDecision: "pass", replacementEventType: "prevent_damage" })).not.toBe("shield");
    expect(sound({ tagShieldAvoided: 0, tagsAdded: 0 })).not.toBe("shield");
    expect(sound({ automaticDamagePrevention: "340:net:1:1:0", damageResolved: true, damageAmount: 0 })).toBe("shield");
    expect(sound({ damageResolved: true, damageAmount: 0, preventedAmount: 0 })).not.toBe("shield");
    expect(sound({ traceStep: "runner_bid", traceBidsRevealed: false })).toBeUndefined();
  });

  it("uses only actual, public changes for tag effects from cards", () => {
    for (const [kind, cue] of [["add_tags", "gain_tag"], ["remove_tags", "remove_tag"]]) {
      const card = (amount: number, visibility: string) =>
        actionSoundForActionType("play_event", "public", {
          resolvedEffects: [{ effectId: 0, side: "runner", kind, amount, visibility }],
        });
      expect(card(2, "public")).toBe(cue);
      expect(card(0, "public")).toBe("play");
      expect(card(1, "private_to_side")).toBe("play");
      expect(card(1, "replay_only")).toBe("play");
    }
  });

  it("uses the receipt only for final local acknowledgements", () => {
    expect(localActionSoundKind(legalAction("runner", "play_event"))).toBeUndefined();
    expect(localActionSoundKind(legalAction("corp", "play_operation"))).toBeUndefined();
    expect(localActionSoundKind(legalAction("corp", "gain_credit"))).toBeUndefined();
    expect(localActionSoundKind(legalAction("runner", "gain_credit"))).toBe("credit");
    expect(localActionSoundKind({
      ...legalAction("runner", "gain_credit"), source: "runner_identity",
    })).toBeUndefined();
  });

  it.each([
    ["play_event", "play"],
    ["install_card", "install_known"],
    ["trash_accessed_card", "trash"],
    ["activated_card_ability", "ability"],
    ["trigger_ability", "ability"],
  ])("waits for payment before sounding %s", (type, sound) => {
    expect(actionSoundForActionType(type, "public", {
      runnerCostPenaltySupportWindowOpened: true,
    })).toBeUndefined();
    expect(actionSoundForActionType(type, "public", {
      runnerCostPenaltySupportWindowClosed: true,
    })).toBe(sound);
  });

  it("does not mistake costs or utility actions for credit income", () => {
    for (const payload of [
      { amount: 0, runnerAbility: "remove_crying_counter" },
      { amount: 1, gainedCredits: 0 },
    ]) expect(actionSoundForActionType("gain_credit", "public", payload)).toBeUndefined();
    expect(actionSoundForActionType("gain_credit", "public", {
      amount: 1, hiddenZoneAction: "corp_installed_card_to_hq",
    })).toBe("ability");
    const draw = event(1, "gain_credit", {
      actor: "corp", amount: 1, hiddenZoneAction: "v1917_rescheduler_hq_shuffle_draw", drawnCount: 6,
    });
    const { actionSound } = deriveEventPresentation({
      viewerSide: "runner", playerView: view("runner"), events: [draw],
    }, { matchEnded: false, actionCuesEnabled: false });
    expect(actionSound(draw)).toEqual({ sound: "draw", soundCount: 5 });
  });

  it.each(["corp", "runner"] as const)("keeps cards and income independent of the %s overlay queue", (side) => {
    const events = [
      event(1, "play_event", { actor: "runner" }),
      event(2, "draw_card", { actor: "runner", amount: 3, drawnCount: 3 }),
      event(3, "gain_credit", { actor: "corp", amount: 1 }),
      event(4, "advance_card", { actor: "corp", redactedKind: "installed_card" }),
      event(5, "score_agenda", { actor: "corp" }),
    ];
    for (const actionCuesEnabled of [true, false]) {
      const { actionSound, cues } = deriveEventPresentation({
        viewerSide: side, playerView: view(side), events, includeOwnActions: true,
        locallySoundedEventIds: new Set(side === "corp" ? [4] : []),
      }, { matchEnded: false, actionCuesEnabled });
      expect(cues.some(cue => cue.sound || cue.soundCount)).toBe(false);
      expect(events.map(actionSound)).toEqual([
        { sound: "play", soundCount: 1 },
        { sound: "draw", soundCount: 3 },
        { sound: "credit", soundCount: 1 },
        side === "runner" ? { sound: "advance", soundCount: 1 } : undefined,
        { sound: "agenda_corp", soundCount: 1 },
      ]);
    }
  });

  it.each(["corp", "runner"] as const)("sounds each run event once for %s with or without overlays", (side) => {
    const boost = {
      actor: "runner", aiReasonCode: "runner.encounter.pump_breaker",
      pumpBreakerId: "breaker_1", pumpStrengthAmount: 1,
    };
    const events = [
      event(1, "start_run", { actor: "runner", serverId: "hq" }),
      event(2, "rez_ice", { actor: "corp", serverId: "hq" }),
      event(3, "pump_breaker", { ...boost, ...poolPump(1, 5), breakerStrengthAfter: 2 }),
      event(4, "pump_breaker", { ...boost, ...poolPump(1, 4), breakerStrengthAfter: 3 }),
      event(5, "decline_rez", { actor: "corp", runPhase: "access" }),
      event(6, "access_card", { actor: "runner", redactedKind: "accessed_card" }),
      event(7, "steal_agenda", { actor: "runner", runnerCostPenaltySupportWindowOpened: true }),
      event(8, "steal_agenda", { actor: "runner" }),
    ].map((entry, i) => ({ ...entry, stateVersionBefore: i, stateVersionAfter: i + 1 }));
    for (const actionCuesEnabled of [true, false]) {
      const { actionSound, cues } = deriveEventPresentation({
        viewerSide: side, playerView: view(side), events,
      }, { matchEnded: false, actionCuesEnabled });
      expect(cues.some(cue => cue.sound)).toBe(false);
      expect(events.map(e => actionSound(e)?.sound)).toEqual([
        "run_start", "ice_rez", "pump", "pump", "run_success", "access", undefined, "agenda_runner",
      ]);
    }
  });

  it("recognizes the current public run after the card play acknowledgement", () => {
    const start = { effectId: 1, kind: "start_run", visibility: "public", runId: 2, serverId: "hq" };
    const played = event(14, "play_event", { actor: "runner", resolvedEffects: [start] });
    const { actionSound } = deriveEventPresentation({
      viewerSide: "runner", playerView: view("runner"), events: [played],
      locallySoundedEventIds: new Set([14]),
    }, { matchEnded: false, actionCuesEnabled: true });
    expect(actionSound(played)?.sound).toBe("run_start");
    for (const effect of [{ ...start, visibility: "private_to_side" }, { ...start, runId: 1 }])
      expect(actionSoundForActionType("play_event", "public", { resolvedEffects: [effect] }, 2)).toBe("play");
  });

  it.each([
    ["rez_card", "rez_card"],
    ["pump_breaker", "pump"],
    ["break_subroutine", "break_subroutine"],
    ["jack_out", "jack_out"],
    ["repair_card", "repair"],
    ["remove_tag", "remove_tag"],
    ["activated_card_ability", "ability"],
    ["trigger_ability", "ability"],
    ["purge_runner_virus_counters", "purge"],
  ])("distinguishes %s", (type, sound) => {
    expect(actionSoundForActionType(type, "public", {})).toBe(sound);
  });
  it.each([
    "decline_rez",
    "continue_run",
    "decline_trash",
    "forgo_action",
    "enter_maintenance",
    "set_hosted_credit_reservation",
  ])("keeps %s silent", (type) => {
    expect(actionSoundForActionType(type, "public", {})).toBeUndefined();
  });
  it("waits for completed installation, including after a memory choice", () => {
    expect(
      localActionSoundKind(legalAction("corp", "install_card")),
    ).toBeUndefined();
    expect(
      actionSoundForActionType("install_card", "public", {
        installDeferredForMemory: true,
      }),
    ).toBeUndefined();
    expect(
      actionSoundForActionType("resolve_choice", "public", {
        installed: false,
        installCancelled: true,
      }),
    ).toBeUndefined();
    expect(
      actionSoundForActionType("resolve_choice", "public", { installed: true }),
    ).toBe("install_known");
    expect(
      actionSoundForActionType("install_card", "public", {
        hiddenRunnerResourceInstall: true,
      }),
    ).toBe("install_hidden");
    for (const installPlacement of ["ice", "root"])
      expect(
        actionSoundForActionType("install_card", "redacted", {
          installPlacement,
        }),
      ).toBe("install_hidden");
  });
  it("recognizes nested installation and reserve results without announcing offers", () => {
    const choice = (p: Record<string, unknown>) =>
      actionSoundForActionType("resolve_choice", "public", p);
    expect(
      actionSoundForActionType("install_card", "public", {
        targets: { installDeferredForMemory: true },
      }),
    ).toBeUndefined();
    expect(choice({ targets: { installed: true } })).toBe("install_known");
    expect(choice({ revealedStackInstallStatus: "memory" })).toBeUndefined();
    expect(choice({ revealedStackInstallStatus: "installed" })).toBe(
      "install_known",
    );
    expect(choice({ iceReserveChanges: [{ status: "turn_installed" }] })).toBe(
      "install_hidden",
    );
    expect(choice({ programReserveChanges: [{ status: "installed" }] })).toBe(
      "install_known",
    );
    expect(
      choice({ programReserveChanges: [{ status: "prepared" }] }),
    ).not.toBe("install_known");
  });
  it("keeps a different outcome after a local play acknowledgement", () => {
    const cues = deriveOpponentActionCues({
      viewerSide: "runner",
      playerView: view("runner"),
      includeOwnActions: true,
      locallySoundedEventIds: new Set([202]),
      events: [
        event(202, "play_event", {
          actor: "runner",
          runSuccessful: true,
          accessSkipped: true,
        }),
      ],
    });
    expect(cues[0]?.sound).toBe("run_success");
  });
  it("uses the same outcome for public events and visible overlays", () => {
    const payload = {
      actor: "runner",
      resolvedEffects: [
        {
          effectId: 0,
          kind: "resolve_subroutine",
          visibility: "public",
          endedRun: true,
        },
      ],
    };
    expect(actionSoundForActionType("continue_run", "public", payload)).toBe(
      "run_stopped",
    );
    const cues = deriveOpponentActionCues({
      viewerSide: "corp",
      playerView: view("corp"),
      events: [event(201, "continue_run", payload)],
    });
    expect(cues[0]?.sound).toBe("run_stopped");
    expect(
      actionSoundForActionType("continue_run", "public", {
        resolvedEffects: [
          {
            effectId: 0,
            kind: "resolve_subroutine",
            visibility: "private_to_side",
            endedRun: true,
          },
        ],
      }),
    ).toBeUndefined();
    expect(
      actionSoundForActionType("decline_rez", "public", { runPhase: "access" }),
    ).toBe("run_success");
  });
  it("emphasizes resolved effects over a generic click", () => {
    const sound = (payload: Record<string, unknown>) =>
      actionSoundForActionType("resolve_choice", "public", payload);
    expect(sound({ traceStep: "corp_bid" })).toBe("trace");
    expect(sound({ traceStep: "runner_bid", traceSuccessful: true })).toBe(
      "trace_lock",
    );
    expect(sound({ traceStep: "post_bid_link", traceSuccessful: false })).toBe(
      "trace_escape",
    );
    expect(
      sound({ damageResolved: true, damageAmount: 0, preventedAmount: 2 }),
    ).toBe("shield");
    expect(
      sound({
        damageResolved: true,
        damageType: "meat",
        damageAmount: 1,
        preventedAmount: 2,
      }),
    ).toBeUndefined();
    expect(
      sound({
        resolvedEffects: [
          { effectId: 0, visibility: "public", kind: "draw_cards", amount: 2 },
        ],
      }),
    ).toBeUndefined();
  });
});
