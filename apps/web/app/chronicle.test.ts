import { germanChronicleTranslate as delayedInstallTranslate } from "../features/chronicle/model/german-chronicle";
import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
import { poolPump } from "../test-utils/chronicle-pump";
import { listPublicCardViews } from "@netgrid/cards/server";
import { describe, expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  toPublicEventForSide,
} from "@netgrid/engine";
import type {
  CardInstanceId,
  GameState,
  LegalAction,
  PublicGameEvent,
  Side,
} from "@netgrid/shared";
import {
  chronicleActionUseByEventId,
  chronicleEventProjectionPlan,
  chronicleRunGroupLabelFromEvent,
  chronicleStartTurnEffectGroupFromEvent,
  chronicleTurnNumberByEventId,
  chronicleTurnSideByEventId,
  formatChronicleEffectItems as formatChronicleEffectItemsWithoutCatalog,
  formatChronicleEvent as formatChronicleEventWithoutCatalog,
  shouldSuppressChronicleEventItem,
} from "./chronicle";

const TEST_CARD_PRESENTATIONS = {
  ...Object.fromEntries(listPublicCardViews().map(card => [card.cardDefinitionId, { title: card.title, type: card.cardType }])),
  21: { title: "Konzernrochade", type: "operation" },
  29: { title: "Strategieplanungsgruppe", type: "asset" },
  214: { title: "AI Boon", type: "program" },
  219: { title: "Blink", type: "program" },
  535: { title: "Experimental AI", type: "asset" },
  556: { title: "Spinn Public Relations", type: "asset" },
  306: { title: "Inside Job", type: "event" },
  373: { title: "Fall Guy", type: "resource" },
  374: { title: "Field Reporter for Ice and Data", type: "resource" },
  411: { title: "Stärkung der Belegschaft", type: "agenda" },
  525: { title: "City Surveillance", type: "asset" },
  434: { title: "Ball and Chain", type: "ice" },
  440: { title: "Aschenputtel", type: "ice" },
  561: { title: "Erdferkel", type: "upgrade" },
  710: { title: "Brechstange", type: "program" },
  588: { title: "Simple Agenda", type: "agenda" },
  589: { title: "Simple Barrier ICE", type: "ice" },
  590: { title: "Simple Code Gate ICE", type: "ice" },
  591: { title: "Simple Decoder", type: "program" },
  594: { title: "Simple Economy Asset", type: "asset" },
  596: {
    title: "Simple Economy Operation",
    type: "operation",
  },
  597: { title: "Simple Fracter", type: "program" },
  606: { title: "Simple Upgrade", type: "upgrade" },
  35: {
    title: "Rent-I-Con",
    type: "program",
  },
  42: {
    title: "Gypsy™ Schedule Analyzer",
    type: "hardware",
  },
  63: {
    title: "Marked Accounts",
    type: "agenda",
  },
  108: { title: "Manhunt", type: "operation" },
  115: {
    title: "Doppelganger Antibody",
    type: "asset",
  },
  126: {
    title: "Pattel Antibody",
    type: "asset",
  },
  148: {
    title: "Highlighter",
    type: "program",
  },
  408: {
    title: "Corporate War",
    type: "agenda",
  },
  504: {
    title: "Management Shake-Up",
    type: "operation",
  },
  516: {
    title: "Systematic Layoffs",
    type: "operation",
  },
  287: { title: "Zetatech Software Installer", type: "program" },
  247: {
    title: "Invisibility",
    type: "program",
  },
  252: {
    title: "Loony Goon",
    type: "program",
  },
  251: {
    title: "Krash",
    type: "program",
  },
  301: {
    title: "Gideon’s Pawnshop",
    type: "event",
  },
  326: {
    title: "Temple Microcode Outlet",
    type: "event",
  },
  369: {
    title: "Crash Everett, Inventive Fixer",
    type: "resource",
  },
  453: { title: "Fang 2.0", type: "ice" },
  488: { title: "Viral 15", type: "ice" },
  491: { title: "Wall of Static", type: "ice" },
  537: { title: "Hacker Tracker Central", type: "asset" },
  377: {
    title: "Junkyard BBS",
    type: "resource",
  },
  169: {
    title: "Ice and Data Special Report",
    type: "event",
  },
} as const;

const formatChronicleEvent: typeof formatChronicleEventWithoutCatalog = (
  event,
  side,
  context = {},
) =>
  formatChronicleEventWithoutCatalog(event, side, {
    ...context,
    cardPresentationsById: TEST_CARD_PRESENTATIONS,
  });

const formatChronicleEffectItems: (event: Parameters<typeof formatChronicleEffectItemsWithoutCatalog>[0], side: Parameters<typeof formatChronicleEffectItemsWithoutCatalog>[1]) => ReturnType<typeof formatChronicleEffectItemsWithoutCatalog> =
  (event, side) =>
    withChroniclePresentationForTest(event, presentation => formatChronicleEffectItemsWithoutCatalog(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, TEST_CARD_PRESENTATIONS);

const ACTION_TYPES = [
  "mandatory_draw",
  "gain_credit",
  "draw_card",
  "activated_card_ability",
  "install_card",
  "play_event",
  "play_operation",
  "advance_card",
  "score_agenda",
  "start_run",
  "rez_ice",
  "rez_card",
  "decline_rez",
  "pump_breaker",
  "break_subroutine",
  "continue_run",
  "jack_out",
  "access_card",
  "steal_agenda",
  "trash_accessed_card",
  "trash_resource",
  "decline_trash",
  "remove_tag",
  "purge_virus_counters",
  "purge_runner_virus_counters",
  "forgo_action",
  "move_to_set_aside",
  "move_to_removed_from_game",
  "return_from_set_aside",
  "change_card_control",
  "end_turn",
  "time_expired",
  "game_created",
] as const;

describe("formatChronicleEvent", () => {
  it("rejects a basic draw without an observed amount", () => {
    expect(() => formatChronicleEvent(makeEvent("draw_card", { actor: "runner" }), "runner"))
      .toThrow("chronicle_draw_count_missing");
  });

  it("formats all current action types without technical metadata", () => {
    for (const actionType of ACTION_TYPES) {
      const event = makeEvent(actionType, {
        ...(actionType === "pump_breaker" ? poolPump(2) : {}),
        ...(actionType === "draw_card" && { amount: 1 }),
        ...(actionType === "trash_resource"
          ? { actor: "corp", cardDefinitionId: 377, trashCostPaid: 2 }
          : {}),
        idempotencyKey: "technical-idempotency-sentinel",
        clientInstanceId: "technical-instance-sentinel", stateHashAfter: "technical-state-hash-sentinel",
      });
      const item = formatChronicleEvent(event, "runner");
      const visibleText = [
        item.title,
        item.description,
        ...item.chips,
        item.cardTitle,
        item.cardText,
        ...item.cardDetailLines,
        item.groupLabel,
        item.actionUse?.label,
        item.actionUse?.title,
      ].join(" ");

      expect(item.title.trim(), actionType).not.toBe("");
      expect(visibleText).not.toContain("technical-state-hash-sentinel");
      expect(visibleText).not.toContain("stateHashAfter");
      expect(visibleText).not.toContain("stateVersionAfter");
      expect(visibleText).not.toContain("technical-instance-sentinel");
      expect(visibleText).not.toContain("technical-idempotency-sentinel");
      expect(visibleText).not.toContain("idempotencyKey");
    }
  });

  it("formats player-clock time expiry as a critical public chronicle item", () => {
    const item = formatChronicleEvent(
      makeEvent("time_expired", {
        actor: "corp",
        winnerSide: "runner",
        loserSide: "corp",
        label: "Korp verliert durch Zeitablauf.",
      }),
      "runner",
    );

    expect(item.title).toBe(delayedInstallTranslate("event.timeExpired", { subject: delayedInstallTranslate("actor.corp") }));
    expect(item.category).toBe("danger");
    expect(item.importance).toBe("critical");
    expect(item.chips).toContain("Spielerzeit");
  });

  it("formats setup mulligan choices with the public decision", () => {
    const runnerKeep = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "runner",
        setupStep: "mulligan",
        setupSide: "runner",
        setupDecision: "keep",
      }),
      "runner",
    );
    const corpMulligan = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "corp",
        setupStep: "mulligan",
        setupSide: "corp",
        setupDecision: "mulligan",
      }),
      "runner",
    );
    const legacy = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "runner",
        setupStep: "mulligan",
        setupSide: "runner",
      }),
      "runner",
    );

    expect(runnerKeep.title).toBe("Du: Starthand behalten (kein Mulligan).");
    expect(runnerKeep.chips).toEqual(
      expect.arrayContaining(["Runner","System"]),
    );
    expect(corpMulligan.title).toBe("Die Korp: Mulligan genommen und eine neue Starthand gezogen.");
    expect(corpMulligan.chips).toEqual(
      expect.arrayContaining(["Korp","System"]),
    );
    expect(legacy.title).toBe(
      "Du: Mulligan-Ergebnis fehlt.",
    );
    expect(legacy.title).not.toContain("Setup-Entscheidung");
  });

  it("marks hidden discard resolutions with a dedicated discard icon", () => {
    const item = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "corp",
        discardResolved: true,
        discardCount: 1,
        discardZone: "archives",
      }),
      "runner",
    );

    expect(item.title).toBe("Die Korp: am Zugende 1 Karte ins Archiv abgeworfen.");
    expect(item.category).toBe("hidden");
    expect(item.visibility).toBe("redacted");
    expect(item.icon).toBe("discard");
  });

  it("shows Strategic Planning Group as a separate public draw-resolution entry", () => {
    const mandatoryDraw = formatChronicleEvent(
      makeEvent("mandatory_draw", {
        actor: "corp", corpMandatoryDraw: true, corpMandatoryDrawCompleted: true,
        corpMandatoryCardCount: 1, corpMandatoryTotalBaseDrawCount: 1, corpRdDrawnToHqCount: 1,
      }),
      "corp",
    );
    const event = makeEvent("resolve_choice", {
      actor: "corp",
      choiceVisibility: "hidden_info_barrier",
      sourceDefinitionId: 29,
      drawReplacementSourceDefinitionId: 29,
      strategicPlanningGroupChoiceResolved: true,
      strategicPlanningGroupBaseDrawCount: 1,
      strategicPlanningGroupAdditionalDrawCount: 1,
      strategicPlanningGroupDrawnCardCount: 2,
      strategicPlanningGroupNetDrawCount: 1,
      bottomedCardCount: 1,
      destinationZone: "rd_bottom",
      selectedCardId: "must-not-appear",
    });
    const corpItem = formatChronicleEvent(event, "corp");
    const runnerItem = formatChronicleEvent(event, "runner");

    expect(mandatoryDraw.title).toContain("Pflichtkarte gezogen");
    expect(mandatoryDraw.title).not.toContain("Strategieplanungsgruppe");
    for (const [item, subject] of [
      [corpItem, "Du"],
      [runnerItem, "Die Korp"],
    ] as const) {
      expect(item).toMatchObject({
        visibility: "public",
        cardDefinitionId: 29,
      });
      expect(item.title).toBe(
        `${subject} – 2 Karten gezogen (1 + 1 durch Strategieplanungsgruppe). Eine unter F&E gelegt und 1 Karte ins HQ genommen.`,
      );
      expect(item.chips).toEqual(["Strategieplanungsgruppe"]);
      expect(JSON.stringify(item)).not.toContain("must-not-appear");
    }
    expect(withChroniclePresentationForTest(event, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
  });

  it("uses the complete draw count for multi-card Strategic Planning Group draws", () => {
    const item = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "corp",
        sourceDefinitionId: 29,
        drawReplacementSourceDefinitionId: 29,
        strategicPlanningGroupChoiceResolved: true,
        strategicPlanningGroupBaseDrawCount: 3,
        strategicPlanningGroupAdditionalDrawCount: 1,
        strategicPlanningGroupDrawnCardCount: 4,
        strategicPlanningGroupNetDrawCount: 3,
        bottomedCardCount: 1,
        destinationZone: "rd_bottom",
      }),
      "runner",
    );

    expect(item.title).toBe(
      "Die Korp – 4 Karten gezogen (3 + 1 durch Strategieplanungsgruppe). Eine unter F&E gelegt und 3 Karten ins HQ genommen.",
    );
    expect(item.cardTitle).toBe("Strategieplanungsgruppe");
  });

  it("formats the real Corporate Shuffle sequence as separate SPG and HQ-shuffle entries", () => {
    const [spgEvent, hqShuffleEvent] = realCorporateShuffleEvents();
    const spgItem = formatChronicleEvent(spgEvent, "runner");
    const hqShuffleItem = formatChronicleEvent(hqShuffleEvent, "runner");

    expect(spgItem.title).toBe(
      "Die Korp – 6 Karten gezogen (5 durch Konzernrochade + 1 durch Strategieplanungsgruppe). Eine unter F&E gelegt und 5 Karten ins HQ genommen. · Konzernrochade – Eine HQ-Karte verdeckt auswählen und in F&E mischen.",
    );
    expect(spgItem.cardTitle).toBe("Strategieplanungsgruppe");
    expect(hqShuffleItem.title).toBe(
      "Die Korp – mit Konzernrochade eine verdeckte HQ-Karte in F&E gemischt.",
    );
    expect(JSON.stringify([spgEvent, hqShuffleEvent])).not.toContain(
      "selectedCardId",
    );
  });

  it("names Ice and Data Special Report exposed cards and their data fort in the chronicle", () => {
    const item = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "runner",
        hiddenZoneBarrier: true,
        hiddenZoneAction: "expose_installed_cards_single_fort",
        publicRevealKind: "expose",
        sourceDefinitionId: 169,
        revealedCount: 2,
        publicRevealDefinitionIds: "589,594",
        exposedServerLabels: "Remote 1 ICE 1,Remote 1 Root 1",
      }),
      "runner",
    );

    expect(item.title).toContain("Ice and Data Special Report");
    expect(item.title).toContain("2 installierte Korp-Karten vorübergehend offengelegt");
    const exposed = item.description?.replace(/^Offengelegt:\s*/u, "").replace(/\.$/u, "")
      .split(",").map((part) => part.trim()).sort();
    expect(exposed).toEqual([
      "Simple Barrier ICE (Remote 1 ICE 1)",
      "Simple Economy Asset (Remote 1 Root 1)",
    ]);
    expect(item.chips).toEqual(
      expect.arrayContaining(["Ice and Data Special Report","Remote 1 ICE 1","Remote 1 Root 1"]),
    );
  });

  it("names all Hunt Club BBS exposed cards in the chronicle", () => {
    const item = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "runner",
        hiddenZoneBarrier: true,
        hiddenZoneAction: "multi_expose_installed_corp_cards",
        publicRevealKind: "expose",
        sourceDefinitionId: 303,
        revealedCount: 3,
        publicRevealDefinitionIds:
          "589,594,606",
        exposedServerLabels: "HQ ICE 1,Remote 1 Root 1,R&D Root 1",
      }),
      "runner",
    );

    expect(item.title).toContain("3 installierte Korp-Karten vorübergehend offengelegt");
    const exposed = item.description?.replace(/^Offengelegt:\s*/u, "").replace(/\.$/u, "")
      .split(",").map((part) => part.trim()).sort();
    expect(exposed).toEqual([
      "Simple Barrier ICE (HQ ICE 1)",
      "Simple Economy Asset (Remote 1 Root 1)",
      "Simple Upgrade (R&D Root 1)",
    ]);
  });

  it("redacts hidden Corp installs from the Runner perspective", () => {
    const item = formatChronicleEvent(
      makeEvent("install_card", {
        actor: "corp",
        label: "Korp installiert eine Karte.",
        redactedKind: "installed_card",
      }),
      "runner",
      {
        cardTitle: "Simple Agenda",
        cardText: "2 Agenda-Punkte.",
        cardDetailLines: ["Korp · agenda"],
      },
    );

    expect(item.title).toBe(delayedInstallTranslate("event.corpConcealedInstalled", { subject: delayedInstallTranslate("actor.corp") }));
    expect(item.category).toBe("hidden");
    expect(item.visibility).toBe("redacted");
    expect(JSON.stringify(item)).not.toContain("Simple Agenda");
    expect(item.cardTitle).toBeUndefined();
    expect(item.cardText).toBeUndefined();
    expect(item.cardDetailLines).toEqual([]);
  });

  it("uses Du-perspective for own Runner runs", () => {
    const item = formatChronicleEvent(
      makeEvent("start_run", {
        actor: "runner",
        label: "Run auf R&D",
        serverLabel: "R&D",
      }),
      "runner",
    );

    expect(item.title).toBe("Du hast einen Run auf F&E gestartet.");
    expect(item.chips).toContain("Run");
    expect(item.chips).toContain("F&E");
  });

  it.each([
    ["start_run", "runner"],
    ["start_run", "corp"],
    ["play_event", "runner"],
    ["play_event", "corp"],
  ] as const)(
    "adds a visible AI Boon strength entry for %s in the %s view",
    (actionType, side) => {
      const event = makeEvent(actionType, {
        actor: "runner",
        aiReasonCode: "runner.plan.central_pressure",
        label:
          actionType === "start_run"
            ? "Run auf R&D"
            : "Lucidrine Booster Drug auf R&D",
        serverLabel: "R&D",
        ...(actionType === "play_event"
          ? {
              cardDefinitionId: 310,
              title: "Lucidrine Booster Drug",
              runnerEventRun: true,
            }
          : {}),
        resolvedEffects: [{
          effectId: 0, kind: "icebreaker_strength_change", side: "runner", visibility: "public",
          sourceDefinitionId: 214, serverId: "rd", dieRoll: 5, amount: 5,
          reason: "run_start_random_strength_bonus",
        }],
      });
      const [item] = formatChronicleEffectItems(event, side);

      expect(item).toBeDefined();
      if (!item) throw new Error("Expected AI Boon chronicle item");
      expect(item.visibility).toBe("public");
      expect(item.title).toBe(
        "AI Boon würfelt 5. Die Grundstärke für diesen Run beträgt 5.",
      );
      expect(item.cardDefinitionId).toBe(214);
      expect(item.groupLabel).toBe("Run auf F&E");
      expect(item.chips).toEqual(
        expect.arrayContaining(["AI Boon", "Wurf 5"]),
      );
    },
  );

  it("does not derive a grant or limit from a run label", () => {
    const event = makeEvent("start_run", {
      label: "Wilson-Run auf HQ", serverLabel: "HQ",
    });
    expect(formatChronicleEvent(event, "corp").title).not.toContain("Wilson");
    expect(() => formatChronicleEventWithoutCatalog(makeEvent("start_run", {
      abilityId: "gain_run_only_action", serverId: "hq", sourceDefinitionId: 399,
    }), "corp", { cardPresentationsById: { 399: { title: "Test" } } }))
      .toThrow("chronicle_run_action_limit_missing");
  });

  it("labels Wilson runs without adding cap details to chronicle chips", () => {
    const item = formatChronicleEventWithoutCatalog(
      makeEvent("start_run", {
        actor: "runner",
        aiReasonCode: "runner.run_only_action.preferred",
        serverId: "hq",
        abilityId: "gain_run_only_action",
        sourceDefinitionId: 399,
        runSpendingCap: 3,
      }),
      "corp",
      { cardPresentationsById: { 399: { title: "Wilson, Runner-Lehrling" } } },
    );

    expect(item.title).toContain("Runner-Bot");
    expect(item.title).toContain("Run auf HQ");
    expect(item.title).toContain("Zusatzaktion von Wilson, Runner-Lehrling");
    expect(item.title).toContain("3 Credits");
    expect(item.chips).toEqual(expect.arrayContaining(["Runner", "Computer", "Run", "HQ"]));
    expect(item.chips).not.toContain("Wilson");
    expect(item.chips).not.toContain("Limit 3 Credits");
  });

  it("formats runner event runs as run starts for the chronicle group", () => {
    const event = makeEvent("play_event", {
      actor: "runner",
      aiReasonCode: "runner.plan.remote_contest",
      cardDefinitionId: 164,
      title: "Disgruntled Ice Technician",
      label: "Disgruntled Ice Technician auf Remote 1",
      runnerEventRun: true,
      serverLabel: "Remote 1",
    });
    const item = formatChronicleEvent(event, "corp", {
      cardTitle: "Disgruntled Ice Technician",
      cardType: "event",
    });

    expect(item.title).toBe(
      "Der Runner-Bot hat Disgruntled Ice Technician gespielt und einen Run auf Remote 1 gestartet.",
    );
    expect(item.category).toBe("run");
    expect(item.importance).toBe("important");
    expect(item.chips).toEqual(
      expect.arrayContaining(["Event", "Run", "Remote 1"]),
    );
    expect(item.groupLabel).toBe("Run auf Remote 1");
    expect(chronicleRunGroupLabelFromEvent(event)).toBe("Run auf Remote 1");
  });

  it("describes the full Social Engineering choice chain and run start", () => {
    const played = formatChronicleEvent(
      makeEvent("play_event", {
        actor: "runner",
        cardDefinitionId: 323,
        title: "Social Engineering",
      }),
      "runner",
      { cardTitle: "Social Engineering", cardType: "event" },
    );
    const hiddenChoiceEvent = makeEvent("resolve_choice", {
      actor: "runner",
      aiReasonCode: "runner.social_engineering",
      sourceDefinitionId: 323,
      hiddenZoneBarrier: true,
    });
    const hiddenChoice = formatChronicleEvent(hiddenChoiceEvent, "corp");
    const wrongGuessEvent = makeEvent("resolve_choice", {
      actor: "corp",
      sourceDefinitionId: 323,
      hiddenZoneBarrier: true,
      amounts: {
        secretHiddenAmountRevealed: 3,
        secretGuessAmount: 4,
      },
      targets: {
        secretSpendGuessRunGuessCorrect: false,
      },
    });
    const wrongGuess = formatChronicleEvent(wrongGuessEvent, "corp");
    const wrongGuessRunnerView = formatChronicleEvent(
      wrongGuessEvent,
      "runner",
    );
    const correctGuess = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "corp",
        sourceDefinitionId: 323,
        hiddenZoneBarrier: true,
        amounts: {
          secretHiddenAmountRevealed: 3,
          secretGuessAmount: 3,
        },
        targets: {
          secretSpendGuessRunGuessCorrect: true,
        },
      }),
      "corp",
    );
    const noIceTarget = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "corp",
        sourceDefinitionId: 323,
        hiddenZoneBarrier: true,
        amounts: {
          secretHiddenAmountRevealed: 2,
          secretGuessAmount: 4,
        },
        targets: {
          secretSpendGuessRunGuessCorrect: false,
          secretSpendGuessRunNoIceTarget: true,
        },
      }),
      "corp",
    );
    const targetChoiceEvent = makeEvent("resolve_choice", {
      actor: "runner",
      aiReasonCode: "runner.social_engineering",
      sourceDefinitionId: 323,
      hiddenZoneBarrier: true,
      serverId: "hq",
      serverLabel: "HQ",
      socialEngineeringRun: true,
      amounts: {
        chosenIcePosition: 0,
      },
      targets: {
        secretSpendGuessRunGuessCorrect: false,
        autoPassChosenIce: true,
      },
    });
    const targetChoice = formatChronicleEvent(targetChoiceEvent, "corp");

    expect(played.title).toBe("Du hast Social Engineering gespielt.");
    expect(hiddenChoice.title).toBe(
      "Der Runner-Bot: für Social Engineering verdeckt Credits gewählt.",
    );
    expect(hiddenChoice.description).toBe(
      "Der Betrag bleibt bis zum Raten der Korp verdeckt.",
    );
    expect(hiddenChoice.chips).toEqual(
      expect.arrayContaining(["Runner","Karte","Social Engineering"]),
    );
    expect(withChroniclePresentationForTest(hiddenChoiceEvent, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(true);
    expect(wrongGuess.title).toBe(
      "Social Engineering: Runner 3 Credits, Korp 4 Credits geraten – falsch geraten.",
    );
    expect(wrongGuessRunnerView.title).toBe(
      "Social Engineering: Runner 3 Credits, Korp 4 Credits geraten – falsch geraten.",
    );
    expect(wrongGuess.description).toBe(
      "Der Runner darf einen Server und ein ICE wählen, das er bei diesem Run automatisch passiert.",
    );
    expect(wrongGuess.chips).toEqual(
      expect.arrayContaining([
        "Social Engineering",
        "falsch geraten",
      ]),
    );
    expect(correctGuess.title).toBe(
      "Social Engineering: Runner 3 Credits, Korp 3 Credits geraten – richtig geraten.",
    );
    expect(correctGuess.description).toBe("Der Runner verliert 3 Credits. Social Engineering startet keinen Run.");
    expect(correctGuess.chips).toEqual(
      expect.arrayContaining([
        "Social Engineering",
        "richtig geraten",
      ]),
    );
    expect(noIceTarget.title).toBe(
      "Social Engineering: Runner 2 Credits, Korp 4 Credits geraten – falsch geraten.",
    );
    expect(noIceTarget.description).toBe(
      "Es gibt kein installiertes ICE als Ziel. Social Engineering startet keinen Run.",
    );
    expect(noIceTarget.chips).toEqual(
      expect.arrayContaining([
        "Social Engineering",
        "falsch geraten",
      ]),
    );
    expect(targetChoice.title).toBe(
      "Der Runner-Bot: durch Social Engineering Run auf HQ gestartet; ICE 1 wird automatisch passiert.",
    );
    expect(targetChoice.description).toBe(
      "Die Korp erhält vor dem automatischen Passieren die normale Rez-Gelegenheit.",
    );
    expect(targetChoice.category).toBe("run");
    expect(targetChoice.cardDefinitionId).toBe(323);
    expect(targetChoice.cardTitle).toBe("Social Engineering");
    expect(targetChoice.groupLabel).toBe("Run auf HQ");
    expect(targetChoice.chips).toEqual(
      expect.arrayContaining([
        "Social Engineering",
      ]),
    );
    expect(chronicleRunGroupLabelFromEvent(targetChoiceEvent)).toBe(
      "Run auf HQ",
    );
  });

  it("shows paid Entrapment redirects publicly for both sides", () => {
    const redirectedToIce = makeEvent("resolve_choice", {
      actor: "corp",
      choiceVisibility: "public",
      classicDeflector: true,
      sourceDefinitionId: 14,
      deflectedRun: true,
      selectedServerId: "r1",
      selectedServerLabel: "Remote 1",
      redirectedToRezzedIce: true,
      paidCredits: 2,
      corpCreditsAfter: 3,
      resolvedEffects: [
        {
          effectId: 0,
          kind: "resolve_subroutine",
          visibility: "public",
          side: "runner",
          reason: "ice_subroutine",
          sourceDefinitionId: 14,
          sourceTitle: "Entrapment",
          subroutineIndex: 0,
          subroutineType: "deflect_run",
          paidCredits: 2,
        },
      ],
    });

    const runnerItem = formatChronicleEffectItems(
      redirectedToIce,
      "runner",
    )[0]!;
    const corpItem = formatChronicleEffectItems(redirectedToIce, "corp")[0]!;

    for (const [item, subject] of [[runnerItem, "Die Korp"], [corpItem, "Du"]] as const) {
      expect(item).toMatchObject({
        actor: "corp", visibility: "public", cardDefinitionId: 14, cardTitle: "Entrapment",
        title: `${subject}: Mit Entrapment (Subroutine 1) den Run auf Remote 1 umgeleitet und 2 Credits bezahlt.`,
        description: "Der Runner begegnet dem äußersten gerezzten ICE des Zielservers.",
      });
      expect(item.chips).toContain("Korp");
    }
    expect(runnerItem.groupLabel).toBe("Run auf Remote 1");
    expect(chronicleRunGroupLabelFromEvent(redirectedToIce)).toBe(
      "Run auf Remote 1",
    );
  });

  it("announces an open Vortex redirect choice without claiming the run was not redirected", () => {
    const choiceOpened = formatChronicleEffectItems(
      makeEvent("continue_run", {
        actor: "runner",
        classicDeflector: true,
        deflectorChoiceOpened: true,
        deflectorCost: 2,
        sourceDefinitionId: 19,
        resolvedEffects: [
          {
            effectId: 0,
            kind: "resolve_subroutine",
            visibility: "public",
            side: "runner",
            reason: "ice_subroutine",
            sourceDefinitionId: 19,
            sourceTitle: "Vortex",
            subroutineIndex: 0,
            subroutineType: "deflect_run",
          },
        ],
      }),
      "runner",
    )[0]!;

    expect(choiceOpened.title).toBe(
      "Vortex: Die Korp kann für 2 Credits ein neues Ziel für den Run wählen (Subroutine 1).",
    );
    expect(choiceOpened.actor).toBe("corp");
    expect(choiceOpened.title).not.toContain("bezahlt");
    expect(choiceOpened).toMatchObject({ cardDefinitionId: 19, cardTitle: "Vortex", visibility: "public" });
    expect(choiceOpened.chips).toContain("Korp");
    expect(choiceOpened.title).not.toContain("leitet den Run nicht um");
  });

  it("narrates the direct Trapdoor to Dumpster redirect chain with both destinations", () => {
    const trapdoor = makeEvent("continue_run", {
      actor: "runner",
      actionType: "continue_run",
      classicDeflector: true,
      sourceDefinitionId: 18,
      deflectedRun: true,
      selectedServerId: "r1",
      selectedServerLabel: "Remote 1",
      redirectedToRezzedIce: true,
      paidCredits: 0,
      resolvedEffects: [
        {
          effectId: 0,
          kind: "resolve_subroutine",
          visibility: "public",
          side: "runner",
          reason: "ice_subroutine",
          sourceDefinitionId: 18,
          sourceTitle: "Trapdoor",
          subroutineIndex: 0,
          subroutineType: "deflect_run",
          paidCredits: 0,
        },
      ],
    });
    const dumpster = makeEvent("continue_run", {
      actor: "runner",
      actionType: "continue_run",
      classicDeflector: true,
      sourceDefinitionId: 13,
      deflectedRun: true,
      selectedServerId: "archives",
      selectedServerLabel: "Archives",
      redirectedToRezzedIce: false,
      paidCredits: 0,
      resolvedEffects: [
        {
          effectId: 0,
          kind: "resolve_subroutine",
          visibility: "public",
          side: "runner",
          reason: "ice_subroutine",
          sourceDefinitionId: 13,
          sourceTitle: "Dumpster",
          subroutineIndex: 0,
          subroutineType: "deflect_run",
          paidCredits: 0,
        },
      ],
    });

    const trapdoorItem = formatChronicleEffectItems(trapdoor, "runner")[0]!;
    const dumpsterItem = formatChronicleEffectItems(dumpster, "runner")[0]!;

    expect(trapdoorItem).toMatchObject({
      title: "Trapdoor: Subroutine 1 leitet den Run auf Remote 1 um.",
      description: "Der Runner begegnet dem äußersten gerezzten ICE des Zielservers.",
      groupLabel: "Run auf Remote 1", category: "run", importance: "important", cardDefinitionId: 18,
    });
    expect(dumpsterItem).toMatchObject({
      title: "Dumpster: Subroutine 1 leitet den Run auf Archiv um.",
      description: "Der Runner gilt als am letzten ICE des Zielservers vorbeigekommen.",
      groupLabel: "Run auf Archiv", category: "run", importance: "important", cardDefinitionId: 13,
    });
    for (const item of [trapdoorItem, dumpsterItem]) {
      expect(item.chips).toContain("Automatisch");
      expect(item.actor).toBeUndefined();
      expect(item.title).not.toContain("bezahlt");
    }
    expect(chronicleRunGroupLabelFromEvent(trapdoor)).toBe("Run auf Remote 1");
    expect(chronicleRunGroupLabelFromEvent(dumpster)).toBe("Run auf Archiv");
  });

  it("distinguishes Entrapment redirects without rezzed ICE and declined payment", () => {
    const resolvedEffect = {
      effectId: 0,
      kind: "resolve_subroutine",
      visibility: "public",
      side: "runner",
      reason: "ice_subroutine",
      sourceDefinitionId: 14,
      sourceTitle: "Entrapment",
      subroutineIndex: 0,
      subroutineType: "deflect_run",
      paidCredits: 2,
    };
    const withoutRezzedIce = formatChronicleEffectItems(
      makeEvent("resolve_choice", {
        actor: "corp",
        choiceVisibility: "public",
        classicDeflector: true,
        sourceDefinitionId: 14,
        deflectedRun: true,
        selectedServerId: "r1",
        selectedServerLabel: "Remote 1",
        redirectedToRezzedIce: false,
        paidCredits: 2,
        resolvedEffects: [resolvedEffect],
      }),
      "runner",
    )[0]!;
    const declined = formatChronicleEffectItems(
      makeEvent("resolve_choice", {
        actor: "corp",
        choiceVisibility: "public",
        classicDeflector: true,
        sourceDefinitionId: 14,
        deflectedRun: false,
        paidCredits: 0,
        resolvedEffects: [{ ...resolvedEffect, paidCredits: 0 }],
      }),
      "runner",
    )[0]!;

    expect(withoutRezzedIce.description).toBe(
      "Der Runner gilt als am letzten ICE des Zielservers vorbeigekommen.",
    );
    expect(withoutRezzedIce.title).toContain("Remote 1 umgeleitet und 2 Credits bezahlt");
    expect(declined).toMatchObject({
      actor: "corp", cardDefinitionId: 14,
      title: "Die Korp: Für Entrapment (Subroutine 1) keine Credits bezahlt. Der Run geht ohne Umleitung weiter.",
    });
  });

  it("explains public post-pass ICE return decisions", () => {
    const returned = formatChronicleEvent(
      makeEvent("continue_run", {
        actor: "corp",
        corpPostPassIceAbility: "return_passed_ice_to_hq",
        sourceDefinitionId: 101,
        sourceTitle: "Twisty Passages",
        passedIceDefinitionId: 101,
        returnedCardDefinitionId: 101,
        serverLabel: "R&D",
        decision: "return_to_hq",
        returnedToHq: true,
        paymentAmount: 1,
      }),
      "runner",
    );
    const paid = formatChronicleEvent(
      makeEvent("continue_run", {
        actor: "corp",
        corpPostPassIceAbility: "return_passed_ice_to_hq",
        sourceDefinitionId: 101,
        sourceTitle: "Twisty Passages",
        passedIceDefinitionId: 101,
        serverLabel: "R&D",
        decision: "pay",
        paymentAmount: 1,
        paidCredits: 1,
      }),
      "runner",
    );

    expect(returned.title).toBe(
      "Die Korp hat Twisty Passages nach dem Passieren auf F&E ins HQ zurückgenommen.",
    );
    expect(returned.description).toBe(
      "Twisty Passages wurde statt 1 Credit zu zahlen uninstalliert und im HQ gespeichert.",
    );
    expect(returned.category).toBe("run");
    expect(returned.importance).toBe("important");
    expect(returned.visibility).toBe("public");
    expect(returned.cardDefinitionId).toBe(101);
    expect(returned.cardTitle).toBe("Twisty Passages");
    expect(returned.chips).toEqual(
      expect.arrayContaining(["Twisty Passages", "Post-Pass", "HQ", "F&E"]),
    );
    expect(paid.title).toBe(
      "Die Korp hat 1 Credit für Twisty Passages nach dem Passieren bezahlt.",
    );
    expect(paid.description).toBe(
      "Twisty Passages bleibt auf F&E installiert; der Run läuft weiter.",
    );
    expect(paid.chips).toEqual(
      expect.arrayContaining(["Twisty Passages", "Post-Pass", "1 Credit"]),
    );
  });

  it("names the ICE automatically passed by Inside Job", () => {
    const event = makeEvent("rez_ice", {
      actor: "corp",
      runStartBypassAutoPassedIce: true,
      runStartBypassPassedIceDefinitionId: 590,
      passedIcePosition: 2,
      serverLabel: "R&D",
    });
    const runnerItem = formatChronicleEffectItems(event, "runner")[0]!;
    const corpItem = formatChronicleEffectItems(event, "corp")[0]!;

    expect(runnerItem.title).toBe(
      "Du: Simple Code Gate ICE (F&E, ICE 2) durch Inside Job automatisch passiert.",
    );
    expect(corpItem.title).toBe(
      "Der Runner: Simple Code Gate ICE (F&E, ICE 2) durch Inside Job automatisch passiert.",
    );
    expect(runnerItem.description).toBe(
      "Die Subroutinen des ersten gerezzten ICE in diesem Run wurden nicht abgearbeitet.",
    );
    expect(runnerItem).toMatchObject({
      category: "run",
      importance: "important",
      visibility: "public",
      actor: "runner",
      cardDefinitionId: 306,
      cardTitle: "Inside Job",
      groupLabel: "Run auf F&E",
    });
    expect(runnerItem.chips).toEqual(["Inside Job", "Simple Code Gate ICE (F&E, ICE 2)"]);
  });

  it("describes Runner jack-out as a run abort without access", () => {
    const item = formatChronicleEvent(
      makeEvent("jack_out", {
        actor: "runner",
        label: "Jack-out",
        serverLabel: "R&D",
      }),
      "corp",
    );

    expect(item.title).toContain("Runner");
    expect(item.title).toContain("Run abgebrochen");
    expect(item.description).toContain("F&E");
    expect(item.description).toContain("keine Karte zugegriffen");
    expect(item.category).toBe("run");
    expect(item.chips).toEqual(expect.arrayContaining([
      "Runner",
      "Run",
      "Run abgebrochen",
      "Kein Zugriff",
      "F&E",
    ]));
  });

  it("shows Ball and Chain payments for already rezzed and newly rezzed later ice", () => {
    const alreadyRezzed = formatChronicleEffectItems(
      makeEvent("continue_run", {
        actor: "runner",
        targetIceDefinitionId: 589,
        encounterTaxServerId: "rd",
        serverLabel: "R&D",
        encounterTaxForFutureIce: 2,
        encounterTaxPaid: 2,
        result: "continued",
        runCreditPayments: [
          {
            purpose: "encounterTax",
            runId: 1,
            amount: 2,
            poolCredits: 2,
            temporaryCredits: 0,
            badPublicityCredits: 0,
            hiddenHostedCredits: 0,
            reserves: [],
          },
        ],
        encounterTaxSource: 434,
      }),
      "runner",
    )[0];
    const newlyRezzedWithoutCredits = formatChronicleEffectItems(
      makeEvent("rez_ice", {
        actor: "corp",
        targetIceDefinitionId: 590,
        encounterTaxServerId: "rd",
        serverLabel: "R&D",
        encounterTaxForFutureIce: 2,
        encounterTaxPaid: 0,
        encounterTaxSource: 434,
        result: "ended",
      }),
      "corp",
    )[0];

    expect(alreadyRezzed).toMatchObject({
      category: "run",
      importance: "important",
      actor: "runner",
      cardDefinitionId: 434,
      cardTitle: "Ball and Chain",
      groupLabel: "Run auf F&E",
    });
    expect(alreadyRezzed?.title).toBe(
      "Du: Begegnung mit Simple Barrier ICE (F&E) · wegen Ball and Chain 2 Credits bezahlt.",
    );
    expect(newlyRezzedWithoutCredits).toMatchObject({
      actor: "runner",
      importance: "critical",
      groupLabel: "Run auf F&E",
      title: "Der Runner: Zahlung von 2 Credits für Ball and Chain nicht möglich. Der Run endet vor Simple Code Gate ICE (F&E).",
    });
    expect(newlyRezzedWithoutCredits?.chips).toEqual([]);
  });

  it("diagnoses a claimed run-wide surcharge without a settled payment (synthetic malformed receipt)", () => {
    expect(
      formatChronicleEvent(
        makeEvent("break_subroutine", {
          actor: "runner",
          cardDefinitionId: 243,
          title: "Hammer",
          targetIceTitle: "Wall of Static",
          subroutineIndex: 0,
          breakSubroutineBaseCost: 1,
          breakSubroutineAdditionalCost: 1,
          breakSubroutineTotalCost: 2,
          v1922CorpIceAbility: "virizz_break_cost_modifier",
        }),
        "corp",
      ),
    ).toMatchObject({
      diagnostic: "break-cost-invalid",
      visibility: "redacted",
    });
  });

  it("explains Coyote's payment that prevents the strength bonus on later ice", () => {
    const item = formatChronicleEvent(
      makeEvent("continue_run", {
        actor: "runner",
        postPassFutureStrengthAbility: "cancel_future_ice_strength_bonus",
        sourceDefinitionId: 74,
        passedIceDefinitionId: 74,
        serverLabel: "R&D",
        decision: "pay",
        paymentAmount: 2,
        paidCredits: 2,
        strengthBonusAmount: 1,
        futureEncounterIceStrengthBonus: 0,
      }),
      "corp",
    );

    expect(item.title).toBe(
      "Der Runner hat 2 Credits beim Passieren von Coyote bezahlt.",
    );
    expect(item.description).toBe(
      "Der +1-Stärke-Bonus von Coyote für alle weiteren ICE in diesem Run wurde verhindert.",
    );
    expect(item).toMatchObject({
      cardDefinitionId: 74,
      cardTitle: "Coyote",
      groupLabel: "Run auf F&E",
    });
    expect(item.chips).toEqual(
      expect.arrayContaining([
        "Coyote",
        "2 Credits bezahlt",
        "Folge-ICE-Bonus verhindert",
      ]),
    );
  });

  it("describes Viral 15 paid jack-out as rig protection", () => {
    const item = formatChronicleEvent(
      makeEvent("jack_out", {
        actor: "runner",
        serverLabel: "R&D",
        serverId: "rd",
        jackOutBeforeAccess: true,
        abilityId: "jack_out_tax_after_passed_rezzed_ice",
        runCreditPayments: [{
          purpose: "jackOut", runId: 1, amount: 1, poolCredits: 1,
          hiddenHostedCredits: 0, temporaryCredits: 0, badPublicityCredits: 0,
          reserves: [],
        }],
        jackOutAvoidedProgramTrashDefinitionIds: [488],
        jackOutAdditionalCost: 1,
        runnerCreditsAfter: 4,
      }),
      "corp",
    );

    expect(item.title).toContain("Run auf F&E vor dem Zugriff abgebrochen");
    expect(item.title).toContain("1 Credit bezahlt");
    expect(item.title).toContain("Durch Viral 15 wurde kein Programm getrasht");
    expect(item.description).toBe("Auf F&E wurde keine Karte zugegriffen.");
    expect(item.cardDefinitionId).toBe(488);
  });

  it("shows Viral 15 program-trash choice opening and resolution", () => {
    const opened = formatChronicleEvent(
      makeEvent("continue_run", {
        actor: "runner",
        sourceDefinitionId: 488,
        hiddenZoneBarrier: true,
        serverId: "rd",
        passIceProgramTrash: [{ sourceDefinitionId: 488, candidateCount: 2 }],
      }),
      "corp",
    );
    const resolved = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "runner",
        sourceDefinitionId: 488,
        hiddenZoneBarrier: true,
        serverId: "rd",
        passIceProgramTrash: [{ sourceDefinitionId: 488, lost: [
          { type: "program", cardDefinitionId: 251, destination: "heap" },
        ] }],
        programTrashCount: 1,
        trashedCardDefinitionId: 251,
      }),
      "corp",
    );

    expect(opened.title).toContain("Viral 15");
    expect(opened.title).toContain("2 installierte Programme");
    expect(opened.importance).toBe("critical");
    expect(opened.chips).toContain("Viral 15");
    expect(resolved.title).toContain("1 Programm durch Viral 15 (F&E) verloren");
    expect(resolved.title).toContain("Krash in die Ablage");
    expect(resolved.category).toBe("danger");
    expect(resolved.importance).toBe("critical");
    expect(JSON.stringify(resolved)).not.toMatch(
      /cardInstances|privatePayload|runner_card_/,
    );
  });

  it("describes Startup Immolator source, cost and ICE trash movement", () => {
    const item = formatChronicleEvent(
      makeEvent("trigger_ability", {
        actor: "runner",
        label: "Startup Immolator: ICE trashen",
        sourceDefinitionId: 280,
        targetIceDefinitionId: 589,
        trashedCardDefinitionId: 589,
        v1922RunnerProgramAbility: "startup_immolator_trash_ice",
        rezCostPaid: 3,
        trashedCount: 1,
        startupImmolatorExhausted: true,
      }),
      "runner",
      { cardTitle: "Startup Immolator" },
    );

    expect(item.title).toBe(
      "Du hast Startup Immolator erschöpft, das passierte ICE getrasht und 3 Credits bezahlt.",
    );
    expect(item.description).toBe(
      "Quelle und Ziel sind öffentlich: Startup Immolator wurde erschöpft; das Ziel-ICE wurde ins Archiv bewegt.",
    );
    expect(item.category).toBe("run");
    expect(item.visibility).toBe("public");
    expect(item.cardDefinitionId).toBe(280);
    expect(item.chips).toEqual(
      expect.arrayContaining([
        "Startup Immolator",
        "ICE getrasht",
        "Archiv",
        "3 Credits",
      ]),
    );
  });

  it("keeps I Spy successful-run follow-up in the run chronicle group", () => {
    const item = formatChronicleEvent(
      makeEvent("trigger_ability", {
        actor: "runner",
        aiReasonCode: "successful_run_followup",
        label: "I Spy: Spy-Counter platzieren",
        sourceDefinitionId: 244,
        runnerUtilityAbility: "i_spy_put_spy_counter",
        counterType: "spy",
        addedCounterAmount: 1,
        serverLabel: "HQ",
      }),
      "corp",
    );

    expect(item.title).toBe(
      "Der Runner-Bot hat mit I Spy einen Spy-Counter in HQ platziert.",
    );
    expect(item.description).toBe(
      "Solange der Spy-Counter dort liegt, bleiben installierte Korp-Karten in oder auf HQ für den Runner sichtbar.",
    );
    expect(item.category).toBe("run");
    expect(item.importance).toBe("important");
    expect(item.cardDefinitionId).toBe(244);
    expect(item.cardTitle).toBe("I Spy");
    expect(item.groupLabel).toBe("Run auf HQ");
    expect(item.chips).toEqual(
      expect.arrayContaining(["Runner", "Computer", "I Spy", "+1 Spy", "HQ"]),
    );
    expect(item.chips).not.toContain("Kartenaktion");
  });

  it("describes Olivia Salazar reduced ICE rez with source, ICE and paid cost", () => {
    const item = formatChronicleEvent(
      makeEvent("rez_ice", {
        actor: "corp",
        label: "Olivia Salazar: Crystal Wall für 2 Credits rezzen",
        cardDefinitionId: 444,
        title: "Crystal Wall",
        cardType: "ice",
        oliviaSalazarRezSourceDefinitionId: 575,
        oliviaSalazarRezCostBase: 4,
        oliviaSalazarTemporaryDerez: true,
        rezCostPaid: 2,
      }),
      "corp",
      { cardTitle: "Crystal Wall", cardType: "ice" },
    );

    expect(item.title).toBe(
      "Du hast Crystal Wall mit Olivia Salazar für 2 Credits gerezzt. Die Begegnung beginnt.",
    );
    expect(item.description).toBe(
      "Olivia Salazar reduziert die effektiven Rez-Kosten von 4 Credits auf 2 Credits; das ICE wird am Runende derezzt.",
    );
    expect(item.chips).toEqual(
      expect.arrayContaining([
        "Olivia Salazar",
        "2 Credits",
        "Temporär",
        "Rez",
        "Begegnung",
      ]),
    );
  });

  it("describes variable ICE rez subtype and paid cost", () => {
    const item = formatChronicleEvent(
      makeEvent("rez_ice", {
        actor: "corp",
        label: "Caryatid als code_gate rezzen",
        cardDefinitionId: 71,
        title: "Caryatid",
        cardType: "ice",
        baseRezCost: 7,
        rezCostPaid: 8,
        variableRezKind: "alternate_subtype",
        variableRezAdditionalCost: 1,
        selectedSubtypesAfterRez: "code_gate",
      }),
      "corp",
      { cardTitle: "Caryatid", cardType: "ice" },
    );

    expect(item.title).toBe(
      "Du hast Caryatid als Code Gate gerezzt. Die Begegnung beginnt.",
    );
    expect(item.description).toBe(
      "Rez-Kosten: 8 Credits, davon 1 Credit über den Basis-Rez-Kosten. Aktiver ICE-Subtyp: Code Gate.",
    );
    expect(item.chips).toEqual(
      expect.arrayContaining(["Rez", "Code Gate", "8 Credits", "Begegnung"]),
    );
  });

  it("formats hosted Coup agenda credits with the remaining amount", () => {
    const item = formatChronicleEvent(
      makeEvent("activated_card_ability", {
        actor: "corp",
        label: "Political Coup: 3 Credits nehmen",
        cardDefinitionId: 421,
        title: "Political Coup",
        cardImplementationAbility: "activated",
        gainedCredits: 3,
        hostedCreditsTaken: 3,
        hostedCreditsAfter: 9,
        resolvedEffects: [
          {
            effectId: 0,
            kind: "take_hosted_credits",
            visibility: "public",
            side: "corp",
            amount: 3,
            remainingCounters: 9,
            sourceDefinitionId: 421,
            sourceTitle: "Political Coup",
            reason: "card_resolver",
          },
        ],
      }),
      "corp",
    );

    expect(item.title).toBe(
      "Du hast Political Coup genutzt und 3 Credits von der Karte genommen.",
    );
    expect(item.category).toBe("economy");
    expect(item.importance).toBe("normal");
    expect(item.chips).toContain("Ability");
    expect(item.chips).toContain("3 Credits von Karte");
    expect(item.chips).toContain("9 Credits übrig");
  });

  it("describes Broker resource actions directly instead of using the generic legal-action fallback", () => {
    const load = formatChronicleEvent(
      makeEvent("trigger_ability", {
        actor: "runner",
        label: "Broker: 3 Credits auf Broker legen",
        title: "Broker",
        resourceAbility: "broker_load_credits",
        addedCounterAmount: 3,
        remainingCounters: 3,
      }),
      "runner",
      { cardTitle: "Broker" },
    );
    const take = formatChronicleEvent(
      makeEvent("trigger_ability", {
        actor: "runner",
        label: "Broker: 3 Credits nehmen",
        title: "Broker",
        resourceAbility: "broker_take_credits",
        gainedCredits: 3,
        remainingCounters: 0,
      }),
      "runner",
      { cardTitle: "Broker" },
    );

    expect(load.title).toBe("Du hast 3 Credits auf Broker gelegt.");
    expect(load.category).toBe("economy");
    expect(load.description).toBeUndefined();
    expect(load.chips).not.toContain("3 Credits auf Karte");
    expect(load.chips).not.toContain("3 Credits auf Broker");
    expect(take.title).toBe("Du hast 3 Credits von Broker genommen.");
    expect(take.chips).not.toContain("+3 Credits");
    expect(take.chips).not.toContain("0 Credits auf Broker");
  });

  it("describes The Shell Traders set-aside and Shell-counter actions", () => {
    const context = { translate: delayedInstallTranslate };
    const setAside = formatChronicleEvent(makeEvent("trigger_ability", {
      actor: "runner", abilityId: "set_aside_from_grip", sourceDefinitionId: 388,
      targets: { targetCardDefinitionId: 597 }, amounts: { addedCounterAmount: 2, remainingCounters: 2 },
    }), "runner", context);
    const remove = formatChronicleEvent(makeEvent("resolve_choice", {
      actor: "runner", abilityId: "resolve_delayed_install_destination", shellCounterRemovalReason:"paid", sourceDefinitionId: 388,
      targets: { targetCardDefinitionId: 597 }, amounts: { removedCounterAmount: 1, remainingCounters: 0 },
      delayedInstallChoiceOpened:false, delayedInstallInstalledTarget:true, delayedInstallRemovedFromGame:false, delayedInstallNormalCreditCostWaived:true,
    }), "runner", context);
    expect(setAside).toMatchObject({ title: delayedInstallTranslate("details.shellSetAside", {subject:"Du",source:"The Shell Traders",card:"Simple Fracter",counters:2}), cardDefinitionId:597,cardTitle:"Simple Fracter" });
    expect(setAside.chips).toContain("The Shell Traders");
    expect(remove).toMatchObject({ cardDefinitionId:597,cardTitle:"Simple Fracter" });
    expect(remove.title).toContain(delayedInstallTranslate("effect.shellCountersRemoved",{source:"The Shell Traders",amount:1,card:"Simple Fracter"}));
    expect(remove.title).toContain(delayedInstallTranslate("details.delayedInstallInstalled",{card:"Simple Fracter"}));
  });

  it("prefers Shell Traders target card names over the source title for counter removal", () => {
    const context = { translate: delayedInstallTranslate };
    const paid = formatChronicleEvent(makeEvent("trigger_ability", {
      actor:"runner", title:"The Shell Traders", sourceDefinitionId:388, abilityId:"remove_shell_counter",
      targets:{targetCardDefinitionId:597}, amounts:{removedCounterAmount:1,remainingCounters:1,paidCredits:1},
      delayedInstallChoiceOpened:false, delayedInstallInstalledTarget:false, delayedInstallRemovedFromGame:false,
    }),"runner",context);
    const startTurn = formatChronicleEvent(makeEvent("resolve_choice", {
      actor:"runner", title:"The Shell Traders", sourceDefinitionId:388, abilityId:"start_turn_remove_shell_counter", shellCounterRemovalReason:"start_turn", delayedInstallCounterEffectId:0,
      resolvedEffects:[{ effectId:0,kind:"counter_change",visibility:"public",side:"runner",reason:"start_of_turn",counterType:"shell",sourceDefinitionId:388,cardDefinitionId:591,removedCounterAmount:1,remainingCounters:0,delayedInstallChoiceOpened:false,delayedInstallInstalledTarget:true,delayedInstallRemovedFromGame:false,delayedInstallNormalCreditCostWaived:true }],
      targets:{targetCardDefinitionId:591},amounts:{removedCounterAmount:1,remainingCounters:0},
      delayedInstallChoiceOpened:false,delayedInstallInstalledTarget:true,delayedInstallRemovedFromGame:false,delayedInstallNormalCreditCostWaived:true,
    }),"runner",context);
    expect(paid).toMatchObject({cardDefinitionId:597,cardTitle:"Simple Fracter"});
    expect(paid.title).toContain(delayedInstallTranslate("effect.shellCountersRemoved",{source:"The Shell Traders",amount:1,card:"Simple Fracter"}));
    expect(paid.title).toContain(delayedInstallTranslate("details.delayedInstallPaid",{amount:1}));
    expect(startTurn).toMatchObject({cardDefinitionId:591,cardTitle:"Simple Decoder"});
    expect(startTurn.title).toContain(delayedInstallTranslate("details.delayedInstallInstalled",{card:"Simple Decoder"}));
    expect(startTurn.title).not.toContain(delayedInstallTranslate("details.delayedInstallPaid",{amount:1}));
    expect(JSON.stringify([paid,startTurn])).not.toContain("von The Shell Traders entfernt");
  });

  it("keeps end-turn entries and shows card credit payouts as separate economy entries", () => {
    const event = makeEvent("end_turn", {
      actor: "runner",
      gainedCredits: 2,
      runnerCreditsAfter: 12,
      corpRezzedIceThisTurnCount: 2,
      sourceDefinitionId: 374,
      resolvedEffects: [{
        effectId: 0, kind: "gain_credits", side: "runner", visibility: "public",
        sourceDefinitionId: 374, amount: 2, reason: "field_reporter_end_turn_payout",
        rezzedIcePayout: { iceCount: 2, sourceCount: 1 },
      }],
    });
    const item = formatChronicleEvent(event, "runner");
    const effects = formatChronicleEffectItems(event, "runner");

    expect(item.title).toBe("Du hast den Zug beendet.");
    expect(item.category).toBe("turn");
    expect(effects).toHaveLength(1);
    expect(effects[0]?.title).toBe(
      "Zugende: Field Reporter for Ice and Data gibt dem Runner 2 Credits; die Korp hat 2 ICE gerezzt.",
    );
    expect(effects[0]?.category).toBe("economy");
    expect(effects[0]?.importance).toBe("important");
    expect(effects[0]?.cardDefinitionId).toBe(
      374,
    );
    expect(effects[0]?.chips).toEqual(
      expect.arrayContaining(["Zugende", "+2 Credits", "Field Reporter for Ice and Data"]),
    );
  });

  it("names generic card abilities from their public action label", () => {
    const item = formatChronicleEvent(
      makeEvent("trigger_ability", {
        actor: "runner",
        label:
          "Self-Modifying Code: trashen und Programm aus Stack installieren",
      }),
      "runner",
    );

    expect(item.title).toBe(
      "Du hast Self-Modifying Code aktiviert: trashen und Programm aus Stack installieren.",
    );
    expect(item.category).toBe("card");
    expect(item.chips).toContain("Kartenaktion");
    expect(item.chips).toContain("Self-Modifying Code");
  });

  it("shows installed expose helpers as card reveals instead of generic credit actions", () => {
    const item = formatChronicleEvent(
      makeEvent("gain_credit", {
        actor: "runner",
        label: "SeeYa: Karte in HQ expose",
        hiddenZoneBarrier: true,
        hiddenZoneAction: "v1911_expose_server_card",
        revealKind: "expose",
        serverLabel: "HQ",
        title: "Simple Barrier ICE",
        cardDefinitionId: 589,
      }),
      "runner",
    );

    expect(item.title).toBe(
      "Du hast Simple Barrier ICE in HQ mit SeeYa vorübergehend offengelegt.",
    );
    expect(item.category).toBe("card");
    expect(item.chips).toContain("Expose");
    expect(item.chips).toContain("HQ");
    expect(item.chips).toContain("SeeYa");
  });

  it("shows SeeYa's exposed card and exact public position to the Corp", () => {
    const remoteOne = makeEvent("resolve_choice", {
      actor: "runner",
      aiExplanation: "Expose a legal installed Corp card.",
      hiddenZoneBarrier: true,
      hiddenZoneAction: "expose_installed_card_review",
      publicRevealKind: "expose",
      publicRevealDefinitionId: 606,
      cardDefinitionId: 606,
      title: "Simple Upgrade",
      sourceDefinitionId: 270,
      sourceTitle: "SeeYa",
      exposedServerId: "r1",
      exposedServerLabel: "Remote 1",
      exposedArea: "root",
      exposedIndex: 0,
    });
    const sameCardInRemoteTwo = makeEvent("resolve_choice", {
      ...remoteOne.publicPayload,
      eventId: 100,
      exposedServerId: "r2",
      exposedServerLabel: "Remote 2",
      exposedIndex: 1,
    });
    const iceInRemoteOne = makeEvent("resolve_choice", {
      ...remoteOne.publicPayload,
      eventId: 101,
      title: "Simple Barrier ICE",
      publicRevealDefinitionId: 589,
      cardDefinitionId: 589,
      exposedArea: "ice",
      exposedIndex: 1,
    });

    const firstItem = formatChronicleEvent(remoteOne, "corp");
    const secondItem = formatChronicleEvent(sameCardInRemoteTwo, "corp");
    const iceItem = formatChronicleEvent(iceInRemoteOne, "corp");

    expect(firstItem.title).toBe(
      "Der Runner-Bot: mit SeeYa Simple Upgrade bei Remote 1 · Root 1 vorübergehend offengelegt.",
    );
    expect(secondItem.title).toBe(
      "Der Runner-Bot: mit SeeYa Simple Upgrade bei Remote 2 · Root 2 vorübergehend offengelegt.",
    );
    expect(iceItem.title).toBe(
      "Der Runner-Bot: mit SeeYa Simple Barrier ICE bei Remote 1 · ICE 2 vorübergehend offengelegt.",
    );
    expect(firstItem.chips).toEqual(
      expect.arrayContaining(["SeeYa","Remote 1 · Root 1"]),
    );
    expect(secondItem.chips).toContain("Remote 2 · Root 2");
    expect(iceItem.chips).toContain("Remote 1 · ICE 2");
    expect(withChroniclePresentationForTest(remoteOne, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
    expect(withChroniclePresentationForTest(sameCardInRemoteTwo, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
    expect(withChroniclePresentationForTest(iceInRemoteOne, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
  });

  it.each([
    {
      label: "menschlicher Runner aus eigener Sicht",
      viewer: "runner" as const,
      aiExplanation: undefined,
      expectedSubject: "Du",
    },
    {
      label: "menschlicher Runner aus Korp-Sicht",
      viewer: "corp" as const,
      aiExplanation: undefined,
      expectedSubject: "Der Runner",
    },
    {
      label: "Runner-Bot aus Korp-Sicht",
      viewer: "corp" as const,
      aiExplanation: "Expose the selected installed Corp card.",
      expectedSubject: "Der Runner-Bot",
    },
  ])(
    "summarizes Mouse activation and resolved expose once for $label",
    ({ viewer, aiExplanation, expectedSubject }) => {
      const activation = makeEvent("activated_card_ability", {
        eventId: 102,
        actor: "runner",
        label: "Mouse: installierte Korp-Karte exposen",
        actionCostClicks: 1,
        turnActionOrdinalStart: 3,
        turnActionOrdinalEnd: 3,
        hiddenZoneBarrier: true,
        hiddenZoneAction: "expose_installed_card_choice",
        sourceDefinitionId: 254,
      });
      const result = makeEvent("resolve_choice", {
        eventId: 103,
        actor: "runner",
        ...(aiExplanation ? { aiExplanation } : {}),
        hiddenZoneBarrier: true,
        hiddenZoneAction: "expose_installed_card_review",
        publicRevealKind: "expose",
        publicRevealDefinitionId: 402,
        cardDefinitionId: 402,
        title: "Bioweapons Engineering",
        sourceDefinitionId: 254,
        sourceTitle: "Mouse",
        exposedServerId: "r1",
        exposedServerLabel: "Remote 1",
        exposedArea: "root",
        exposedIndex: 0,
      });
      const events = [activation, result];
      const projectionPlan = chronicleEventProjectionPlan(events);
      const visibleItems = events
        .filter(
          (event) =>
            !withChroniclePresentationForTest(event, presentation => shouldSuppressChronicleEventItem(presentation.event, projectionPlan.suppressedEventIds, presentation.item.hasProjectedOutcome)),
        )
        .map((event) =>
          formatChronicleEvent(event, viewer, {
            actionUse: projectionPlan.actionUseByEventId[event.eventId] ?? null,
          }),
        );

      expect(visibleItems).toHaveLength(1);
      expect(visibleItems[0]).toMatchObject({
        title: `${expectedSubject}: mit Mouse Bioweapons Engineering bei Remote 1 · Root 1 vorübergehend offengelegt.`,
        cardDefinitionId: 402,
        cardTitle: "Bioweapons Engineering",
        actionUse: {
          label: "3",
          clicks: 1,
          start: 3,
          end: 3,
        },
      });
      expect(visibleItems[0]?.chips).toEqual(
        expect.arrayContaining(["Mouse", "Remote 1 · Root 1"]),
      );
      expect(visibleItems[0]?.title).not.toMatch(
        /angesehen|eingesehen|aufgedeckt/,
      );
    },
  );

  it("keeps unresolved or unrelated single-expose activations visible", () => {
    const activation = makeEvent("activated_card_ability", {
      eventId: 104,
      actor: "runner",
      actionCostClicks: 1,
      turnActionOrdinalStart: 2,
      turnActionOrdinalEnd: 2,
      hiddenZoneBarrier: true,
      hiddenZoneAction: "expose_installed_card_choice",
      sourceDefinitionId: 254,
    });
    const unrelatedSeeYaResult = makeEvent("resolve_choice", {
      eventId: 105,
      actor: "runner",
      hiddenZoneBarrier: true,
      hiddenZoneAction: "expose_installed_card_review",
      publicRevealKind: "expose",
      publicRevealDefinitionId: 606,
      sourceDefinitionId: 270,
    });
    const batchExpose = makeEvent("resolve_choice", {
      eventId: 106,
      actor: "runner",
      hiddenZoneBarrier: true,
      hiddenZoneAction:
        "schematics_search_engine_expose_installed_cards_review",
      publicRevealKind: "expose",
      sourceDefinitionId: 11026,
    });
    const projectionPlan = chronicleEventProjectionPlan([
      activation,
      unrelatedSeeYaResult,
      batchExpose,
    ]);

    expect(projectionPlan.suppressedEventIds.size).toBe(0);
    expect(
      withChroniclePresentationForTest(activation, presentation => shouldSuppressChronicleEventItem(presentation.event, projectionPlan.suppressedEventIds, presentation.item.hasProjectedOutcome)),
    ).toBe(false);
    expect(
      projectionPlan.actionUseByEventId[unrelatedSeeYaResult.eventId],
    ).toBe(undefined);
  });

  it("shows Schematics Search Engine HQ access exposes in the chronicle", () => {
    const item = formatChronicleEvent(
      makeEvent("access_card", {
        actor: "runner",
        serverLabel: "HQ",
        title: "Simple Agenda",
        cardDefinitionId: 588,
        hiddenZoneBarrier: true,
        hiddenZoneAction:
          "schematics_search_engine_expose_installed_cards_review",
        publicRevealKind: "expose",
        sourceDefinitionId: 36,
        sourceTitle: "Schematics Search Engine",
        revealedCount: 2,
        publicRevealDefinitionIds: "589,594",
        publicRevealTitles: "Simple Barrier ICE||Simple Economy Asset",
        exposedServerLabels: "R&D ICE 1,Remote 1 Root 1",
      }),
      "runner",
    );

    expect(item.title).toBe(
      "Du hast auf Simple Agenda in HQ zugegriffen und 2 installierte Korp-Karten durch Schematics Search Engine aufgedeckt.",
    );
    const exposed = item.description?.match(/^Aufgedeckt:\s*([^.]*)\./u)?.[1]
      ?.split(",").map((part) => part.trim()).sort();
    expect(exposed).toEqual(["Simple Barrier ICE", "Simple Economy Asset"]);
    expect(item.description).toContain("bis der Runner das Ansehen beendet");
    expect(item.category).toBe("run");
    expect(item.visibility).toBe("public");
    expect(item.cardDefinitionId).toBe(588);
    expect(item.chips).toEqual(
      expect.arrayContaining([
        "Zugriff",
        "HQ",
        "Schematics Search Engine",
        "Expose",
        "2 Karten",
      ]),
    );
  });

  it.each(["continue_run", "decline_rez"] as const)(
    "shows a single Schematics expose at HQ breach start for %s",
    (actionType) => {
      const item = formatChronicleEvent(
        makeEvent(actionType, {
          actor: actionType === "decline_rez" ? "corp" : "runner",
          effectSide: "runner",
          serverLabel: "HQ",
          breachId: "run_1.breach",
          hiddenZoneBarrier: true,
          hiddenZoneAction:
            "schematics_search_engine_expose_installed_cards_review",
          publicRevealKind: "expose",
          sourceDefinitionId: 36,
          sourceTitle: "Schematics Search Engine",
          revealedCount: 2,
          publicRevealDefinitionIds: "589,594",
          publicRevealTitles: "Simple Barrier ICE||Simple Economy Asset",
          exposedServerLabels: "R&D ICE 1,Remote 1 Root 1",
        }),
        "runner",
      );

      expect(item.title).toBe(
        "Du hast mit Schematics Search Engine 2 installierte Korp-Karten beim HQ-Breach aufgedeckt.",
      );
      const exposed = item.description?.match(/^Aufgedeckt:\s*([^.]*)\./u)?.[1]
        ?.split(",").map((part) => part.trim()).sort();
      expect(exposed).toEqual(["Simple Barrier ICE", "Simple Economy Asset"]);
      expect(item.description).toContain("bis der Runner das Ansehen beendet");
      expect(item.category).toBe("run");
      expect(item.cardDefinitionId).toBe(
        36,
      );
      expect(item.chips).toEqual(
        expect.arrayContaining([
          "Schematics Search Engine",
          "HQ-Breach",
          "Expose",
          "2 Karten",
        ]),
      );
    },
  );

  it("shows Schematics Search Engine expose review finish instead of a generic choice", () => {
    const item = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "runner",
        hiddenZoneBarrier: true,
        hiddenZoneAction:
          "schematics_search_engine_expose_installed_cards_finish",
        sourceDefinitionId: 36,
        sourceTitle: "Schematics Search Engine",
      }),
      "runner",
    );

    expect(item.title).toBe(
      "Du: Ansehen der durch Schematics Search Engine aufgedeckten Korp-Karten beendet.",
    );
    expect(item.title).not.toContain("Entscheidung beantwortet");
    expect(item.category).toBe("hidden");
    expect(item.visibility).toBe("public");
    expect(item.cardDefinitionId).toBe(
      36,
    );
    expect(item.chips).toEqual(
      expect.arrayContaining(["Schematics Search Engine"]),
    );
  });

  it("shows Corporate Negotiating Center HQ agenda reveals with public card names", () => {
    const item = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "corp",
        hiddenZoneBarrier: true,
        hiddenZoneAction: "v1917_corporate_negotiating_center_hq_agenda_reveal",
        sourceDefinitionId: 526,
        sourceTitle: "Corporate Negotiating Center",
        publicRevealKind: "reveal",
        publicRevealDefinitionIds: "588,415",
        publicRevealTitles: "Simple Agenda||Hostile Takeover",
        revealedAgendaDefinitionIds:
          "588,415",
        revealedCount: 2,
        gainedCredits: 2,
      }),
      "runner",
    );

    expect(item.title).toBe(
      "Die Korp: mit Corporate Negotiating Center 2 Agenden aus HQ vorgezeigt und 2 Credits erhalten.",
    );
    expect(item.description).toBe(
      "Vorgezeigt: Simple Agenda, Hostile Takeover.",
    );
    expect(item.category).toBe("agenda");
    expect(item.visibility).toBe("public");
    expect(item.cardDefinitionId).toBe(
      526,
    );
    expect(item.chips).toEqual(
      expect.arrayContaining(["Corporate Negotiating Center"]),
    );
  });

  it("shows current Corporate Negotiating Center HQ agenda reveal events", () => {
    const item = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "corp",
        hiddenZoneBarrier: true,
        hiddenZoneAction: "corp_hq_agenda_reveal",
        sourceDefinitionId: 526,
        sourceTitle: "Corporate Negotiating Center",
        publicRevealKind: "reveal",
        publicRevealDefinitionIds: "588",
        publicRevealTitles: "Simple Agenda",
        revealedAgendaDefinitionIds: "588",
        revealedCount: 1,
        gainedCredits: 1,
      }),
      "runner",
    );

    expect(item.title).toBe(
      "Die Korp: mit Corporate Negotiating Center eine Agenda aus HQ vorgezeigt und 1 Credit erhalten.",
    );
    expect(item.description).toBe(
      "Vorgezeigt: Simple Agenda.",
    );
    expect(item.category).toBe("agenda");
    expect(item.visibility).toBe("public");
    expect(item.chips).toEqual(
      expect.arrayContaining(["Corporate Negotiating Center"]),
    );
  });

  it("shows Corporate Negotiating Center zero reveals without a zero-credit chip", () => {
    const item = formatChronicleEvent(
      makeEvent("resolve_choice", {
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
      "runner",
    );

    expect(item.title).toBe(
      "Die Korp: mit Corporate Negotiating Center keine Agenda aus HQ vorgezeigt.",
    );
    expect(item.description).toBeUndefined();
    expect(item.chips).toEqual(
      expect.arrayContaining(["Corporate Negotiating Center"]),
    );
    expect(item.chips).not.toContain("+0 Credits");
  });

  it("shows Corporate Downsizing agenda reveals, payout and R&D shuffle", () => {
    const event = makeEvent("resolve_choice", {
      actor: "corp",
      aiReasonCode: "corp.score_agenda",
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
    });

    const runnerItem = formatChronicleEvent(event, "runner");
    const corpItem = formatChronicleEvent(event, "corp");

    expect(runnerItem.title).toBe(
      "Der Korp-Bot: mit Corporate Downsizing 2 Agenden aus HQ vorgezeigt (5 Agendapunkte), 2 Karten in F&E gemischt und 10 Credits erhalten.",
    );
    expect(runnerItem.description).toBe(
      "Vorgezeigt: Simple Agenda, Hostile Takeover.",
    );
    expect(runnerItem.chips).toEqual(
      expect.arrayContaining(["Corporate Downsizing"]),
    );
    expect(corpItem.title).toBe(
      "Du: mit Corporate Downsizing 2 Agenden aus HQ vorgezeigt (5 Agendapunkte), 2 Karten in F&E gemischt und 10 Credits erhalten.",
    );
    expect(withChroniclePresentationForTest(event, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
  });

  it("shows Corporate Downsizing zero selections without inferring HQ contents", () => {
    const event = makeEvent("resolve_choice", {
      actor: "corp",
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
    });

    const item = formatChronicleEvent(event, "runner");

    expect(item.title).toBe(
      "Die Korp: mit Corporate Downsizing keine Agenda aus HQ vorgezeigt (0 Agendapunkte), keine Karte in F&E gemischt und 0 Credits erhalten.",
    );
    expect(item.description).toBeUndefined();
    expect(item.chips).toEqual(
      expect.arrayContaining(["Corporate Downsizing"]),
    );
    expect(JSON.stringify(item)).not.toContain("hqAgendaChoiceCount");
    expect(withChroniclePresentationForTest(event, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
  });

  it("shows Smith's Pawnshop choices with the corrected 2-credit gain", () => {
    const item = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "runner",
        sourceDefinitionId: 392,
        smithsPawnshopTriggered: true,
        trashedCardDefinitionId: 240,
        trashedCardTitle: "Force Shield",
        creditsGained: 2,
        gainedCredits: 2,
      }),
      "runner",
    );

    expect(item.title).toBe(
      "Du: Force Shield mit Smith's Pawnshop getrasht und 2 Credits erhalten.",
    );
    expect(item.category).toBe("economy");
    expect(item.chips).toEqual(
      expect.arrayContaining(["Smith's Pawnshop"]),
    );
    expect(JSON.stringify(item)).not.toContain("1 Credit");
  });

  it("does not claim a stack-search program was installed when the engine reports failure", () => {
    const failed = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "runner",
        hiddenZoneAction: "search_stack",
        searchReveal: "public",
        searchDestination: "install_program",
        searchShuffleAfter: true,
        installSucceeded: false,
        title: "Worm",
      }),
      "runner",
    );
    const installed = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "runner",
        hiddenZoneAction: "search_stack",
        searchReveal: "public",
        searchDestination: "install_program",
        searchShuffleAfter: true,
        installSucceeded: true,
        title: "Worm",
      }),
      "runner",
    );

    expect(failed.title).toBe(
      "Du: Worm aus dem Stack vorgezeigt, aber nicht installiert.",
    );
    expect(failed.title).toContain("nicht installiert");
    expect(installed.title).toBe(
      "Du: Worm aus dem Stack vorgezeigt und im Rig installiert.",
    );
  });

  it("shows Self-Modifying Code stack choices with the selected program", () => {
    const activated = formatChronicleEvent(
      makeEvent("trigger_ability", {
        actor: "runner",
        title: "Self-Modifying Code",
        sourceDefinitionId: 271,
        label:
          "Self-Modifying Code: trashen und Programm aus Stack installieren",
      }),
      "runner",
    );
    const installed = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "runner",
        hiddenZoneAction: "self_modifying_code_install_program",
        sourceDefinitionId: 271,
        publicRevealKind: "reveal",
        publicRevealDefinitionId: 591,
        installedProgramDefinitionId: 591,
        searchDestination: "runner_rig",
        installed: true,
        shuffled: true,
      }),
      "runner",
    );

    expect(activated.title).toBe(
      "Du hast Self-Modifying Code aktiviert: trashen und Programm aus Stack installieren.",
    );
    expect(installed.title).toBe(
      "Du: Simple Decoder mit Self-Modifying Code im Rig installiert.",
    );
    expect(installed.chips).toEqual(
      expect.arrayContaining(["Self-Modifying Code"]),
    );
    expect(installed.title).not.toContain("Entscheidung beantwortet");
  });

  it("shows temporary free program installs and their end-of-turn return", () => {
    const installed = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "runner",
        hiddenZoneAction: "p3_38_stack_or_trash_program_install",
        sourceDefinitionId: 322,
        sourceTitle: "Sneak Preview",
        searchReveal: "public",
        searchDestination: "install_program",
        installedProgramDefinitionId: 35,
        temporaryInstall: true,
        shuffled: true,
      }),
      "runner",
    );
    const returned = formatChronicleEvent(
      makeEvent("end_turn", {
        actor: "runner",
        hiddenZoneAction: "temporary_program_install_end_turn_return",
        returnedCount: 1,
        returnedCardDefinitionIds: "35",
      }),
      "runner",
    );

    expect(installed.title).toBe(
      "Du: Rent-I-Con mit Sneak Preview kostenlos und temporär aus dem Stack im Rig installiert.",
    );
    expect(installed.description).toContain(
      "kehrt am Zugende auf die Hand zurück",
    );
    expect(installed.chips).toEqual(
      expect.arrayContaining(["Sneak Preview"]),
    );
    expect(returned.title).toBe(
      "Du: 1 Programm vom Rig auf die Hand zurückgenommen: Rent-I-Con.",
    );
    expect(returned.chips).toEqual(expect.arrayContaining(["Rig → Hand"]));
    expect(returned.description).toBeFalsy();
  });

  it("shows The Short Circuit activation and selected program concretely", () => {
    const activated = formatChronicleEvent(
      makeEvent("gain_credit", {
        actor: "runner",
        hiddenZoneAction: "v1911_short_circuit_search",
        sourceDefinitionId: 389,
      }),
      "runner",
    );
    const resolved = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "runner",
        hiddenZoneAction: "v1911_short_circuit_search",
        sourceDefinitionId: 389,
        publicRevealDefinitionId: 591,
        cardDefinitionId: 591,
        searchDestination: "runner_grip",
        shuffled: true,
      }),
      "corp",
    );

    expect(activated.title).toBe(
      "Du hast The Short Circuit genutzt und eine Stack-Suche geöffnet.",
    );
    expect(activated.chips).toEqual(
      expect.arrayContaining(["The Short Circuit", "Stack-Suche"]),
    );
    expect(resolved.title).toBe(
      "Der Runner: Simple Decoder mit The Short Circuit aus dem Stack vorgezeigt und auf die Hand genommen.",
    );
    expect(resolved.description).toBe("Der Stack wurde anschließend gemischt.");
    expect(resolved.chips).toEqual(
      expect.arrayContaining(["The Short Circuit"]),
    );
    expect(resolved.title).not.toContain("Entscheidung beantwortet");
  });

  it("describes the current Short Circuit activation payload before the choice resolves", () => {
    const activated = formatChronicleEvent(
      makeEvent("activated_card_ability", {
        actor: "runner",
        label: "The Short Circuit: Stack nach Programm durchsuchen",
        hiddenZoneBarrier: true,
        hiddenZoneAction: "p3_37_search_stack_to_grip",
        searchFilter: "program",
        sourceDefinitionId: 389,
        cardDefinitionId: 389,
        abilityId: "p3_37_search_stack_to_grip",
        effectKind: "hidden_zone",
        aiReasonCode: "runner.semantic.coverage_search",
      }),
      "corp",
    );

    expect(activated.title).toBe(
      "Der Runner-Bot hat The Short Circuit genutzt, um den Stack nach einem Programm zu durchsuchen.",
    );
    expect(activated.chips).toEqual(
      expect.arrayContaining(["Stack-Suche", "Programm"]),
    );
  });

  it("shows Mystery Box Runner-AI install choices with selected program and run context", () => {
    const item = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "runner",
        hiddenZoneAction:
          "p3_38_look_top_stack_show_to_corp_then_install_matching",
        sourceDefinitionId: 255,
        revealCount: 5,
        revealedCardDefinitionIds: "591,597",
        publicRevealDefinitionId: 591,
        installedProgramDefinitionId: 591,
        installed: true,
        installedProgramCount: 1,
        selfTrashed: true,
        shufflePerformed: true,
        shuffled: true,
        aiReasonCode: "runner_stack_top_program_install",
      }),
      "corp",
    );

    expect(item.title).toBe(
      "Der Runner-Bot: mit Mystery Box Simple Decoder installiert, nachdem 5 Stack-Karten der Korp gezeigt wurden.",
    );
    expect(item.description).toBe(
      "Mystery Box wurde getrasht. Der Stack wurde anschließend gemischt.",
    );
    expect(item.category).toBe("run");
    expect(item.groupLabel).toContain("Run");
    expect(item.cardDefinitionId).toBe(255);
    expect(item.chips).toEqual(
      expect.arrayContaining(["Mystery Box"]),
    );
    expect(item.title).not.toContain("Entscheidung beantwortet");
  });

  it("shows Mystery Box no-program reviews without the generic choice fallback", () => {
    const item = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "corp",
        hiddenZoneAction:
          "p3_38_look_top_stack_show_to_corp_then_install_matching",
        sourceDefinitionId: 255,
        revealCount: 5,
        revealedCardDefinitionIds: "589,595",
        revealedProgramCount: 0,
        programFound: false,
        installedProgramCount: 0,
        selfTrashed: false,
        shufflePerformed: true,
        shuffled: true,
      }),
      "runner",
    );

    expect(item.title).toBe(
      "Die Korp: Mystery Box bestätigt; unter den 5 der Korp gezeigten Stack-Karten wurde kein installierbares Programm gefunden.",
    );
    expect(item.description).toBe(
      "Mystery Box bleibt installiert. Der Stack wurde anschließend gemischt.",
    );
    expect(item.category).toBe("run");
    expect(item.groupLabel).toContain("Run");
    expect(item.cardDefinitionId).toBe(255);
    expect(item.chips).toEqual(
      expect.arrayContaining(["Mystery Box"]),
    );
    expect(item.title).not.toContain("Entscheidung beantwortet");
  });

  it("shows Systematic Layoffs advancement choices with public target context", () => {
    const resolved = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "corp",
        sourceDefinitionId: 516,
        v1919OperationAbility: "add_advancement_counters",
        targetCardDefinitionId: 408,
        targetCardDefinitionIds: "408",
        addedAdvancementCounters: 2,
        targetCount: 1,
        advancementCountersAfter: 2,
      }),
      "corp",
    );

    expect(resolved.title).toBe(
      "Du: durch Systematic Layoffs 2 Advancement-Counter auf 1 Ziele gelegt. Öffentliche Karten: Corporate War; verdeckte Ziele: 0.",
    );
    expect(resolved.chips).toEqual(
      expect.arrayContaining(["Systematic Layoffs"]),
    );
    expect(resolved.title).not.toContain("Entscheidung beantwortet");
  });

  it("redacts hidden advancement targets while preserving the public source", () => {
    const resolved = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "corp",
        sourceDefinitionId: 516,
        v1919OperationAbility: "add_advancement_counters",
        addedAdvancementCounters: 2,
        targetCount: 1,
        publicTargetCount: 0,
        hiddenTargetCount: 1,
        targetVisibility: "hidden_installed_card",
      }),
      "runner",
    );

    expect(resolved.title).toBe(
      "Die Korp: durch Systematic Layoffs 2 Advancement-Counter auf 1 Ziele gelegt. Öffentliche Karten: ; verdeckte Ziele: 1.",
    );
    expect(resolved.title).not.toContain("Project Babylon");
    expect(resolved.chips).toEqual(
      expect.arrayContaining(["Systematic Layoffs"]),
    );
  });

  it("names only the public cards in a mixed advancement distribution", () => {
    const resolved = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "corp",
        sourceDefinitionId: 504,
        v1919OperationAbility: "add_advancement_counters",
        targetCardDefinitionIds: "408",
        addedAdvancementCounters: 3,
        targetCount: 2,
        publicTargetCount: 1,
        hiddenTargetCount: 1,
        targetVisibility: "mixed_public_and_hidden_installed_cards",
      }),
      "runner",
    );

    expect(resolved.title).toBe(
      "Die Korp: durch Management Shake-Up 3 Advancement-Counter auf 2 Ziele gelegt. Öffentliche Karten: Corporate War; verdeckte Ziele: 1.",
    );
    expect(resolved.title).not.toContain("Systematic Layoffs");
  });

  it("shows Self-Modifying Code blocked and MU follow-up choices concretely", () => {
    const blocked = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "runner",
        hiddenZoneAction: "self_modifying_code_install_program",
        sourceDefinitionId: 271,
        publicRevealKind: "reveal",
        publicRevealDefinitionId: 591,
        searchDestination: "runner_stack",
        installed: false,
        installBlockedReason: "insufficient_credits",
        shuffled: true,
      }),
      "runner",
    );
    const memoryPending = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "runner",
        hiddenZoneAction: "self_modifying_code_install_program",
        sourceDefinitionId: 271,
        publicRevealKind: "reveal",
        publicRevealDefinitionId: 591,
        searchDestination: "install_program",
        installDeferredForMemory: true,
        installed: false,
        shuffled: true,
      }),
      "runner",
    );
    const memoryResolved = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "runner",
        abilityId: "runner_program_trash_before_install",
        effectKind: "install_card",
        sourceDefinitionId: 591,
        publicRevealDefinitionId: 591,
        installedProgramDefinitionId: 591,
        trashedCount: 1,
        trashedCardDefinitionIds: "597",
        installed: true,
      }),
      "runner",
    );

    expect(blocked.title).toBe(
      "Du: Simple Decoder mit Self-Modifying Code vorgezeigt, aber nicht installiert.",
    );
    expect(blocked.description).toBe("Simple Decoder wurde aus dem Stack vorgezeigt. Installation verhindert: nicht genügend Credits. Der Stack wurde anschließend gemischt.");
    expect(memoryPending.title).toBe(
      "Du: Simple Decoder zur Installation gewählt; zuerst muss MU freigemacht werden.",
    );
    expect(memoryResolved.title).toBe(
      "Du: Simple Decoder im Rig installiert und dafür Simple Fracter getrasht, um genügend MU freizumachen.",
    );
    expect(memoryResolved.title).toContain("Simple Fracter getrasht");
  });

  it("shows the canonical Runner MU-cleanup contract as pending and then completed", () => {
    const pending = formatChronicleEvent(
      makeEvent("install_card", {
        actor: "runner",
        aiReasonCode: "runner_program_install_memory_cleanup",
        abilityId: "runner_program_trash_before_install",
        effectKind: "install_card",
        sourceDefinitionId: 252,
        targets: {
          installedProgramDefinitionId: 252,
          installDeferredForMemory: true,
        },
      }),
      "corp",
    );
    const item = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "runner",
        aiReasonCode: "runner_program_install_memory_cleanup",
        abilityId: "runner_program_trash_before_install",
        effectKind: "install_card",
        sourceDefinitionId: 252,
        amounts: {
          trashedCount: 1,
          memoryUsedAfter: 4,
          memoryLimitAfter: 4,
        },
        targets: {
          installedProgramDefinitionId: 252,
          trashedCardDefinitionIds: "247",
          installed: true,
        },
      }),
      "corp",
    );

    expect(pending.title).toBe(
      "Der Runner-Bot: Loony Goon zur Installation gewählt; zuerst muss MU freigemacht werden.",
    );
    expect(pending.title).not.toContain("im Rig installiert");
    expect(item.title).toBe(
      "Der Runner-Bot: Loony Goon im Rig installiert und dafür Invisibility getrasht, um genügend MU freizumachen.",
    );
    expect(item.description).toBe("MU danach: 4/4.");
    expect(item.category).toBe("card");
    expect(item.importance).toBe("important");
    expect(item.cardDefinitionId).toBe(252);
    expect(item.cardTitle).toBe("Loony Goon");
    expect(item.chips).toEqual(expect.arrayContaining(["Loony Goon", "Invisibility"]));
    expect(item.title).not.toContain("Entscheidung beantwortet");
  });

  it("formats the real Engine-projected Loony Goon and Invisibility outcome", () => {
    const [pendingEvent, resolvedEvent] =
      realRunnerProgramTrashBeforeInstallEvents();
    const pending = formatChronicleEvent(pendingEvent, "corp");
    const resolved = formatChronicleEvent(resolvedEvent, "corp");

    expect(pending.title).toBe(
      "Der Runner: Loony Goon zur Installation gewählt; zuerst muss MU freigemacht werden.",
    );
    expect(pending.title).not.toContain("im Rig installiert");
    expect(resolved.title).toBe(
      "Der Runner: Loony Goon im Rig installiert und dafür Invisibility getrasht, um genügend MU freizumachen. Installationskosten: 4 Credits.",
    );
    expect(resolved.description).toBe("MU danach: 4/4.");
    expect(resolved.title).not.toContain("Entscheidung beantwortet");
  });

  it("shows post-access MU-checkpoint program trash with its public title", () => {
    const item = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "runner",
        aiReasonCode: "runner_memory_checkpoint_cleanup",
        runnerMemoryCheckpointResolved: true,
        runnerMemoryDeficit: 1,
        memoryFreed: 1,
        trashedProgramCount: 1,
        trashedCardDefinitionIds: "591",
        runnerMemoryUsedAfter: 4,
        runnerMemoryLimitAfter: 4,
      }),
      "corp",
      { runGroupServerId: "r1" },
    );

    expect(item.title).toBe(
      "Der Runner-Bot: für das MU-Limit 1 Programm getrasht: Simple Decoder.",
    );
    expect(item.description).toBe("MU danach: 4/4. 1 MU freigemacht.");
    expect(item.category).toBe("run");
    expect(item.importance).toBe("important");
    expect(item.visibility).toBe("public");
    expect(item.cardDefinitionId).toBe(591);
    expect(item.cardTitle).toBe("Simple Decoder");
    expect(item.chips).toContain("Simple Decoder");
    expect(item.title).not.toContain("Entscheidung beantwortet");
  });

  it("shows access ambush payment choices in the chronicle", () => {
    const paid = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "corp",
        ambushDefinitionId: 115,
        ambushPaidCost: 2,
      }),
      "runner",
    );
    const declined = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "corp",
        ambushDefinitionId: 115,
        ambushPaidCost: 0,
        ambushPaymentDeclined: true,
      }),
      "runner",
    );

    expect(paid).toMatchObject({
      title: "Die Korp: 2 Credits für den Zugriffseffekt von Doppelganger Antibody bezahlt.",
      cardDefinitionId: 115, cardTitle: "Doppelganger Antibody", category: "run", visibility: "public",
    });
    expect(declined).toMatchObject({
      title: "Die Korp: auf den bezahlten Zugriffseffekt von Doppelganger Antibody verzichtet.",
      cardDefinitionId: 115, cardTitle: "Doppelganger Antibody", category: "run", visibility: "public",
    });
  });

  it.each(["gain_credit", "trigger_ability"])(
    "reports the paid counter removal instead of a credit gain for %s",
    (actionType) => {
      const item = formatChronicleEvent(
        makeEvent(actionType, {
          actor: "runner",
          runnerAbility: "remove_runner_trace_counter",
          counterType: "trace_tag_counter",
          removedCounterAmount: 1,
          remainingCounters: 2,
          counterRemoveCreditCost: 3,
        }),
        "runner",
      );

      expect(item.title).toBe("Du hast 1 Data-Raven-Counter entfernt.");
      expect(item.chips).toEqual(
        expect.arrayContaining(["-1", "2 übrig", "3 Credits"]),
      );
      expect(item.chips).not.toContain("+1 Credit");
    },
  );

  it("describes a Doppelganger counter removal emitted as a trigger ability", () => {
    const item = formatChronicleEvent(
      makeEvent("trigger_ability", {
        actor: "runner",
        runnerAbility: "remove_runner_trace_counter",
        counterType: "link_reduction_counter",
        removedCounterAmount: 1,
        remainingCounters: 0,
        runnerCreditsAfter: 8,
      }),
      "corp",
    );

    expect(item.title).toBe("Der Runner hat 1 Doppelganger-Counter entfernt.");
    expect(item.chips).toEqual(
      expect.arrayContaining(["Doppelganger-Counter", "-1", "0 übrig"]),
    );
    expect(item.chips).not.toContain("0 Credits");
  });

  it("keeps a protected counter without naming an unconfirmed ambush or payment", () => {
    const event = makeEvent("resolve_choice", {
      actor: "corp",
      resolvedEffects: [
        {
          effectId: 0,
          kind: "counter_change",
          visibility: "hidden_info_barrier",
          side: "runner",
          counterType: "link_reduction_counter",
          addedCounterAmount: 1,
          remainingCounters: 1,
          sourceDefinitionId: 115,
          sourceTitle: "Doppelganger Antibody",
        },
      ],
    });
    expect(withChroniclePresentationForTest(event, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(true);
    for (const side of ["corp", "runner", "observer"] as const) {
      const item = formatChronicleEvent(event, side);
      const effects = formatChronicleEffectItems(event, side);
      expect(effects).toMatchObject([{ visibility: "redacted", category: "hidden" }]);
      expect(JSON.stringify([item, effects])).not.toMatch(/Doppelganger|Antibody|Access-Ambush|115/);
    }
  });

  it("shows access ambush counter effects in the chronicle", () => {
    const event = makeEvent("resolve_choice", {
      actor: "corp",
      ambushDefinitionId: 115,
      ambushPaidCost: 2,
      resolvedEffects: [
        {
          effectId: 0,
          kind: "counter_change",
          visibility: "hidden_info_barrier",
          side: "runner",
          counterType: "link_reduction_counter",
          addedCounterAmount: 1,
          remainingCounters: 1,
          sourceDefinitionId: 115,
          sourceTitle: "Doppelganger Antibody",
        },
      ],
    });

    const effects = formatChronicleEffectItems(event, "runner");

    expect(effects).toMatchObject([{
      title: "Du: durch Doppelganger Antibody 1 Doppelganger-Counter hinzugefügt; insgesamt 1.",
      visibility: "public", category: "card", cardDefinitionId: 115,
      chips: ["Runner", "Doppelganger Antibody", "+1 Doppelganger-Counter"],
    }]);
    expect(effects[0]?.title).not.toContain("verdeckter Effekt");
  });

  it("names Experimental AI access ambush program trash with counters and public target", () => {
    const event = makeEvent("access_card", {
      actor: "runner",
      hiddenZoneAction: "v1919_access_ambush_trash_installed",
      trashedCardType: "program",
      ambushDefinitionId: 535,
      advancementCounterCount: 1,
      targetTrashCount: 1,
      trashedCount: 1,
      trashedCardDefinitionIds: "219",
      resolvedEffects: [
        {
          effectId: 0,
          kind: "trash_card",
          visibility: "hidden_info_barrier",
          side: "runner",
          amount: 1,
          reason: "access_effect",
          sourceDefinitionId: 535,
          sourceTitle: "Experimental AI",
          cardDefinitionId: 219,
        },
      ],
    });
    const unnamedTargetEvent = makeEvent("access_card", {
      actor: "runner",
      hiddenZoneAction: "v1919_access_ambush_trash_installed",
      trashedCardType: "program",
      ambushDefinitionId: 535,
      advancementCounterCount: 1,
      targetTrashCount: 1,
      trashedCount: 1,
      resolvedEffects: [
        {
          effectId: 0,
          kind: "trash_card",
          visibility: "hidden_info_barrier",
          side: "runner",
          amount: 1,
          reason: "access_effect",
          sourceDefinitionId: 535,
          sourceTitle: "Experimental AI",
        },
      ],
    });

    const item = formatChronicleEvent(event, "corp");
    expect(item).toMatchObject({ cardDefinitionId: 535, visibility: "public" });
    expect(item.title).toBe(
      "Experimental AI (1 Entwicklungsmarker) beim Zugriff ausgelöst: 1 Programm getrasht (Blink).",
    );
    expect(formatChronicleEffectItems(event, "corp")).toEqual([]);
    expect(() => formatChronicleEvent(unnamedTargetEvent, "corp"))
      .toThrow("chronicle_access_trash_targets_incomplete");
  });

  it("shows Playful AI die results and follow-up choices in the chronicle", () => {
    const played = formatChronicleEvent(
      makeEvent("play_event", {
        actor: "runner",
        title: "Playful AI",
        cardDefinitionId: 316,
        abilityId: "random_dice_loop",
        v1921DieRoll: 3,
        randomDiceSplitChoiceOpened: true,
      }),
      "runner",
    );
    const resolved = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "runner",
        title: "Playful AI",
        sourceDefinitionId: 316,
        abilityId: "random_dice_loop",
        v1921DieRoll: 5,
        randomDiceLoopRolls: "4,5",
        randomDiceSplitGainedCredits: 1,
        randomDiceSplitSetAsideDice: 2,
        randomDiceLoopRolledDice: 2,
        randomDiceLoopQueuedBeforeRolls: 2,
        randomDiceLoopQueuedAfterRolls: 0,
        randomDiceLoopComplete: true,
      }),
      "runner",
    );

    expect(played.title).toBe(
      "Du hast Playful AI gespielt und eine 3 gewürfelt.",
    );
    expect(played.description).toBe(
      "Der Wurf öffnet eine Entscheidung: Credits nehmen oder Würfel beiseitelegen.",
    );
    expect(played.chips).toEqual(
      expect.arrayContaining(["Playful AI", "Wurf 3", "Choice"]),
    );
    expect(resolved.title).toBe(
      "Du: Playful AI aufgelöst – 1 Credit genommen, 2 Würfel beiseitegelegt.",
    );
    expect(resolved.description).toBe(
      "Danach wurden 2 von 2 beiseitegelegten Würfeln geworfen: 4,5. Die Würfelfolge ist abgeschlossen.",
    );
    expect(resolved.chips).toEqual(
      expect.arrayContaining(["Playful AI"]),
    );
  });

  it("shows current engine Playful AI random dice payload fields in the chronicle", () => {
    const played = formatChronicleEvent(
      makeEvent("play_event", {
        actor: "runner",
        title: "Playful AI",
        cardDefinitionId: 316,
        sourceDefinitionId: 316,
        abilityId: "random_dice_loop",
        v1921RunnerEventAbility: "random_dice_loop",
        v1921DieRoll: 5,
        randomDiceLoopRolls: "5",
        randomDiceSplitChoiceOpened: false,
        randomDiceLoopComplete: true,
        randomDiceLoopRemainingDice: 0,
      }),
      "runner",
    );
    const resolved = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "runner",
        title: "Playful AI",
        sourceDefinitionId: 316,
        abilityId: "random_dice_loop",
        v1921RunnerEventAbility: "random_dice_loop",
        v1921DieRoll: 5,
        randomDiceLoopRolls: "4,5",
        randomDiceSplitGainedCredits: 1,
        randomDiceSplitSetAsideDice: 2,
        randomDiceLoopRolledDice: 2,
        randomDiceLoopQueuedBeforeRolls: 2,
        randomDiceLoopQueuedAfterRolls: 0,
        randomDiceLoopComplete: true,
      }),
      "runner",
    );

    expect(played.title).toBe(
      "Du hast Playful AI gespielt und eine 5 gewürfelt.",
    );
    expect(played.description).toBe(
      "Die Playful-AI-Schleife ist ohne weitere Entscheidung abgeschlossen.",
    );
    expect(played.chips).toEqual(
      expect.arrayContaining(["Playful AI", "Wurf 5", "Fertig"]),
    );
    expect(resolved.title).toBe(
      "Du: Playful AI aufgelöst – 1 Credit genommen, 2 Würfel beiseitegelegt.",
    );
    expect(resolved.description).toBe(
      "Danach wurden 2 von 2 beiseitegelegten Würfeln geworfen: 4,5. Die Würfelfolge ist abgeschlossen.",
    );
    expect(resolved.chips).toEqual(
      expect.arrayContaining(["Playful AI"]),
    );
  });

  it("shows partial Playful AI queued dice without treating the roll history as newly rolled dice", () => {
    const partial = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "runner",
        title: "Playful AI",
        sourceDefinitionId: 316,
        abilityId: "random_dice_loop",
        v1921DieRoll: 1,
        randomDiceLoopRolls: "1",
        randomDiceSplitGainedCredits: 0,
        randomDiceSplitSetAsideDice: 2,
        randomDiceLoopRolledDice: 1,
        randomDiceLoopQueuedBeforeRolls: 2,
        randomDiceLoopQueuedAfterRolls: 1,
        randomDiceLoopRemainingDice: 1,
        randomDiceSplitChoiceOpened: true,
      }),
      "runner",
    );
    const gainAll = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "runner",
        title: "Playful AI",
        sourceDefinitionId: 316,
        abilityId: "random_dice_loop",
        randomDiceLoopRolls: "",
        randomDiceSplitGainedCredits: 3,
        randomDiceSplitSetAsideDice: 0,
        randomDiceLoopRolledDice: 0,
        randomDiceLoopQueuedBeforeRolls: 0,
        randomDiceLoopQueuedAfterRolls: 0,
        randomDiceLoopComplete: true,
      }),
      "runner",
    );

    expect(partial.description).toBe(
      "Danach wurde 1 von 2 beiseitegelegten Würfeln geworfen: 1. Der letzte Wurf öffnet eine weitere Entscheidung. Noch 1 Würfel offen.",
    );
    expect(partial.chips).toEqual(
      expect.arrayContaining(["Playful AI"]),
    );
    expect(gainAll.description).toBe(
      "Die Würfelfolge ist abgeschlossen.",
    );
    expect(gainAll.chips).not.toEqual(expect.arrayContaining(["Wurf 3"]));
  });

  it("shows Finders Keepers three dice and gained credits in the chronicle", () => {
    const item = formatChronicleEvent(
      makeEvent("play_event", {
        actor: "runner",
        sourceDefinitionId: 41,
        cardDefinitionId: 41,
        v1921RunnerEventAbility: "three_dice_gain_credits",
        randomDiceLoopRolls: "2,5,6",
        randomDiceLoopRolledDice: 3,
        randomDiceLoopComplete: true,
        gainedCredits: 13,
        runnerCreditsAfter: 20,
      }),
      "runner",
    );

    expect(item.title).toBe(
      "Du hast Finders Keepers gespielt: Würfe 2, 5, 6 und 13 Credits erhalten.",
    );
    expect(item.description).toBe(
      "Die drei öffentlichen Würfel ergeben 13 Credits.",
    );
    expect(item.category).toBe("economy");
    expect(item.visibility).toBe("public");
    expect(item.chips).toEqual(
      expect.arrayContaining([
        "Finders Keepers",
        "Würfe 2, 5, 6",
        "+13 Credits",
      ]),
    );
    expect(JSON.stringify(item)).not.toContain("RandomDrawRecord");
  });

  it("describes Edited Shipping Manifests access replacement without hidden card identities", () => {
    // Controlled public completion receipt matching the existing native
    // producer (run-access-transition), not the legacy synthetic alias.
    const event = makeEvent("continue_run", {
      actor: "runner",
      sourceTitle: "Edited Shipping Manifests",
      sourceDefinitionId: 296,
      serverId: "hq",
      accessReplacement: "corp_lose_credits",
      runSuccessful: true,
      accessSkipped: true,
      creditLoss: 1,
      corpCreditsAfter: 7,
      tagsAdded: 1,
      runnerTagsAfter: 1,
      gainedCredits: 10,
      runnerCreditsAfter: 20,
      hiddenZoneBarrier: true,
    });
    const item = formatChronicleEvent(event, "runner");
    const effects = formatChronicleEffectItems(event, "runner");
    const t = delayedInstallTranslate;
    const source = "Edited Shipping Manifests";
    expect(item.title).toContain(t("details.weatherPipe", { subject: t("actor.you"), source, server: t("server.hq"), amount: 1 }));
    expect(item.title).toContain(t("effect.creditsGained", { subject: t("actor.you"), source, amount: 10 }));
    expect(effects.filter(effect => effect.title === t("effect.tagGainTitleYou", { subject: t("actor.you"), amount: 1 }))).toHaveLength(1);
    expect(item.description).toBe(t("details.accessReplaced"));
    expect(item.category).toBe("economy");
    expect(item.importance).toBe("important");
    expect(item.visibility).toBe("public");
    expect(item.cardDefinitionId).toBe(296);
    expect(item.chips).toEqual(expect.arrayContaining([t("details.accessReplacedChip"), "Korp -1", "Runner +10"]));
    expect(JSON.stringify([item, ...effects])).not.toContain("cardInstances");
    expect(JSON.stringify(item)).not.toContain('"hq"');
    expect(JSON.stringify(item)).not.toContain('"rd"');
  });

  it("describes Weather-to-Finance Pipe identically for immediate and delayed successful runs", () => {
    const payload = {
      actor: "runner",
      sourceDefinitionId: 330,
      sourceTitle: "Weather-to-Finance Pipe",
      serverId: "hq",
      accessReplacement: "corp_lose_credits",
      creditLoss: 4,
      corpCreditsAfter: 6,
      runSuccessful: true,
      accessSkipped: true,
      hiddenZoneBarrier: true,
    };
    const immediate = formatChronicleEvent(
      makeEvent("play_event", payload),
      "runner",
    );
    const delayed = formatChronicleEvent(
      makeEvent("continue_run", payload),
      "runner",
    );

    for (const item of [immediate, delayed]) {
      expect(item.title).toBe(delayedInstallTranslate("details.weatherPipe", {
        subject: delayedInstallTranslate("actor.you"), source: "Weather-to-Finance Pipe", server: "HQ", amount: 4,
      }));
      expect(item.title.toLowerCase()).toContain(delayedInstallTranslate("details.accessReplacedChip").toLowerCase());
      expect(item.description).toBe(delayedInstallTranslate("details.accessReplaced"));
      expect(item.category).toBe("economy");
      expect(item.importance).toBe("important");
      expect(item.chips).toEqual(
        expect.arrayContaining([
          "Weather-to-Finance Pipe",
          delayedInstallTranslate("category.run"),
          "Korp -4",
          delayedInstallTranslate("details.accessReplacedChip"),
        ]),
      );
      expect(JSON.stringify(item)).not.toContain("cardInstances");
    }
  });

  it("does not announce Weather-to-Finance Pipe before success or after a failed run", () => {
    const unresolved = formatChronicleEvent(
      makeEvent("play_event", {
        actor: "runner",
        sourceDefinitionId: 330,
        sourceTitle: "Weather-to-Finance Pipe",
        serverId: "hq",
      }),
      "runner",
    );
    const failed = formatChronicleEvent(
      makeEvent("continue_run", {
        actor: "runner",
        sourceDefinitionId: 330,
        sourceTitle: "Weather-to-Finance Pipe",
        serverId: "hq",
        runSuccessful: false,
      }),
      "runner",
    );

    const t = delayedInstallTranslate;
    const outcome = t("details.weatherPipe", { subject: t("actor.you"), source: "Weather-to-Finance Pipe", server: t("server.hq"), amount: 4 });
    for (const item of [unresolved, failed]) {
      expect(item.title).not.toBe(outcome);
      expect(item.title).not.toContain(t("details.accessReplacedChip").toLowerCase());
      expect(item.chips).not.toContain(t("details.accessReplacedChip"));
    }
  });

  it("describes Record Reconstructor Archives replacement on immediate and protected runs", () => {
    const immediate = formatChronicleEvent(
      makeEvent("activated_card_ability", {
        actor: "runner",
        title: "Record Reconstructor",
        sourceDefinitionId: 354,
        accessReplacement: "archives_faceup_to_rd",
        shuffledFaceUpArchivesCount: 4,
        movedCount: 2,
        hiddenZoneBarrier: true,
      }),
      "runner",
    );
    const protectedRun = formatChronicleEvent(
      makeEvent("continue_run", {
        actor: "runner",
        sourceDefinitionId: 354,
        accessReplacement: "archives_faceup_to_rd",
        shuffledFaceUpArchivesCount: 3,
        movedCount: 2,
        hiddenZoneBarrier: true,
      }),
      "runner",
    );

    expect(immediate.title).toBe(
      "Du hast Record Reconstructor genutzt: 2 offene Archivkarten oben auf F&E gelegt.",
    );
    expect(immediate.description).toBe(
      "4 offene Archivkarten wurden vorher gemischt; es gab keinen normalen Archiv-Zugriff.",
    );
    expect(immediate.chips).toEqual(
      expect.arrayContaining([
        "Record Reconstructor",
        "Archiv",
        "F&E",
        "2 bewegt",
      ]),
    );
    expect(protectedRun.title).toBe(
      "Du hast Record Reconstructor abgeschlossen: 2 offene Archivkarten oben auf F&E gelegt.",
    );
    expect(protectedRun.description).toBe(
      "3 offene Archivkarten wurden vorher gemischt; es gab keinen normalen Archiv-Zugriff.",
    );
    expect(JSON.stringify(protectedRun)).not.toContain("cardInstances");
  });

  it("describes Gypsy Schedule Analyzer R&D reveal with an agenda moved to HQ", () => {
    const item = formatChronicleEvent(
      makeEvent("continue_run", {
        actor: "runner",
        sourceDefinitionId: 42,
        sourceTitle: "Gypsy™ Schedule Analyzer",
        accessReplacement: "reveal_rd_until_agenda_store_in_hq",
        hiddenZoneBarrier: true,
        hiddenZoneAction: "gypsy_schedule_analyzer_reveal_rd_until_agenda",
        publicRevealDefinitionIds:
          "596,589,588",
        publicRevealTitles:
          "Simple Economy Operation||Simple Barrier ICE||Simple Agenda",
        revealedAgendaDefinitionIds: "588",
        revealedCount: 3,
        revealedNonAgendaCount: 2,
        agendaStoredInHq: true,
        storedAgendaDefinitionId: 588,
        shuffledIntoRdCount: 2,
      }),
      "runner",
    );

    expect(item.title).toBe(
      "Du hast Gypsy™ Schedule Analyzer abgeschlossen: Simple Agenda gefunden und in HQ gespeichert.",
    );
    expect(item.description).toBe(
      "Aufgedeckt: Simple Economy Operation, Simple Barrier ICE, Simple Agenda. 2 Nicht-Agenda-Karten wurden in F&E gemischt; es gab keinen normalen Zugriff.",
    );
    expect(item.category).toBe("run");
    expect(item.visibility).toBe("public");
    expect(item.chips).toEqual(
      expect.arrayContaining([
        "Gypsy™ Schedule Analyzer",
        "F&E Reveal",
        "Top 3",
        "Agenda nach HQ",
        "2 gemischt",
      ]),
    );
    expect(JSON.stringify(item)).not.toContain("cardInstances");
  });

  it("describes a Gypsy Schedule Analyzer single R&D reveal step", () => {
    const item = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "runner",
        sourceDefinitionId: 42,
        sourceTitle: "Gypsy™ Schedule Analyzer",
        accessReplacement: "reveal_rd_until_agenda_store_in_hq",
        hiddenZoneBarrier: true,
        hiddenZoneAction: "gypsy_schedule_analyzer_reveal_next",
        publicRevealDefinitionIds: "596,588",
        publicRevealTitles: "Simple Economy Operation||Simple Agenda",
        revealedAgendaDefinitionIds: "588",
        revealedCount: 2,
        revealedNonAgendaCount: 1,
        agendaStoredInHq: false,
      }),
      "runner",
    );

    expect(item.title).toBe(
      "Du: mit Gypsy™ Schedule Analyzer Simple Agenda aus F&E aufgedeckt.",
    );
    expect(item.description).toBe(
      "Vorgezeigt: Simple Economy Operation, Simple Agenda. Eine Agenda wurde gefunden; nach Bestätigung wird sie in HQ gespeichert. Insgesamt 2 Karten aufgedeckt.",
    );
    expect(item.chips).toEqual(
      expect.arrayContaining(["Gypsy™ Schedule Analyzer"]),
    );
  });

  it("describes Gypsy Schedule Analyzer R&D reveal when no agenda is found", () => {
    const item = formatChronicleEvent(
      makeEvent("continue_run", {
        actor: "runner",
        sourceDefinitionId: 42,
        accessReplacement: "reveal_rd_until_agenda_store_in_hq",
        hiddenZoneBarrier: true,
        hiddenZoneAction: "gypsy_schedule_analyzer_reveal_rd_until_agenda",
        publicRevealDefinitionIds:
          "596,589",
        publicRevealTitles: "Simple Economy Operation||Simple Barrier ICE",
        revealedAgendaDefinitionIds: "",
        revealedCount: 2,
        revealedNonAgendaCount: 2,
        agendaStoredInHq: false,
        shuffledIntoRdCount: 2,
      }),
      "runner",
    );

    expect(item.title).toBe(
      "Du hast Gypsy™ Schedule Analyzer abgeschlossen: keine Agenda in F&E gefunden.",
    );
    expect(item.description).toBe(
      "Aufgedeckt: Simple Economy Operation, Simple Barrier ICE. 2 aufgedeckte Karten wurden in F&E gemischt; es gab keinen normalen Zugriff.",
    );
    expect(item.chips).toEqual(
      expect.arrayContaining([
        "Gypsy™ Schedule Analyzer",
        "F&E Reveal",
        "Top 2",
        "Keine Agenda",
        "2 gemischt",
      ]),
    );
  });

  it("describes Technician Lover private look in the use message and suppresses the confirmation event", () => {
    const activated = makeEvent("activated_card_ability", {
      actor: "runner",
      title: "Technician Lover",
      hiddenZoneBarrier: true,
      hiddenZoneAction: "p3_33_private_look",
      privateLookZone: "rd",
      privateLookCount: 1,
      sourceDefinitionId: 395,
      sourceTitle: "Technician Lover",
      aiReasonCode: "runner_private_look",
    });
    const resolved = makeEvent("resolve_choice", {
      actor: "runner",
      hiddenZoneBarrier: true,
      hiddenZoneAction: "p3_33_private_look",
      privateLookZone: "rd",
      privateLookCount: 1,
      sourceDefinitionId: 395,
      sourceTitle: "Technician Lover",
      aiReasonCode: "runner_private_look",
    });

    const activatedItem = formatChronicleEvent(activated, "corp");
    const resolvedItem = formatChronicleEvent(resolved, "corp");

    expect(activatedItem.title).toBe(
      "Der Runner-Bot hat Technician Lover genutzt und die oberste F&E-Karte angesehen.",
    );
    expect(activatedItem.category).toBe("hidden");
    expect(activatedItem.visibility).toBe("public");
    expect(activatedItem.chips).toEqual(
      expect.arrayContaining(["Technician Lover", "F&E", "1 angesehen"]),
    );
    expect(resolvedItem.title).toBe("Der Runner-Bot: mit Technician Lover 1 Karte aus F&E privat angesehen.");
    expect(resolvedItem.title).not.toContain("Entscheidung beantwortet");
    expect(withChroniclePresentationForTest(resolved, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(true);
  });

  it("shows Schlaghund tag-check damage without internal state", () => {
    const item = formatChronicleEvent(
      makeEvent("gain_credit", {
        actor: "corp",
        title: "Schlaghund",
        cardDefinitionId: 551,
        v1921AssetAbility: "schlaghund_tag_damage",
        v1921DieRoll: 4,
        runnerTags: 6,
        tagThresholdMet: true,
        damageResolved: true,
        damageType: "meat",
        damageAmount: 10,
        selfTrashed: true,
      }),
      "runner",
    );

    expect(item.title).toBe(
      "Die Korp hat Schlaghund aktiviert und eine 4 gewürfelt.",
    );
    expect(item.description).toBe(
      "6 Tags reichen aus: 10 Meat Damage und Schlaghund wird getrasht.",
    );
    expect(item.chips).toEqual(
      expect.arrayContaining(["Schlaghund", "Wurf 4", "6 Tags", "Damage"]),
    );
    expect(JSON.stringify(item)).not.toContain("cardInstances");
  });

  it("shows Rio de Janeiro City Grid after passed ICE without hidden server data", () => {
    const item = formatChronicleEvent(
      makeEvent("continue_run", {
        actor: "runner",
        v1921UpgradeAbility: "rio_de_janeiro_passed_ice",
        sourceDefinitionId: 579,
        passedIceDefinitionId: 589,
        serverLabel: "Remote 1",
        v1921DieRoll: 1,
        rioRunEnded: true,
      }),
      "runner",
    );

    expect(item.title).toBe(
      "Du hast Simple Barrier ICE passiert und Rio de Janeiro City Grid würfelt eine 1.",
    );
    expect(item.description).toBe(
      "Der Run endet durch Rio de Janeiro City Grid.",
    );
    expect(item.cardDefinitionId).toBe(589);
    expect(item.cardTitle).toBe("Simple Barrier ICE");
    expect(item.chips).toEqual(
      expect.arrayContaining(["Rio", "Remote 1", "Wurf 1", "Run endet"]),
    );
  });

  it("shows Vacuum Link die rolls and their run-rewind meaning", () => {
    // Synthetic public events: opening and miss are distinct native receipt stages.
    const binding = { runId: 1, serverId: "hq", sourceDefinitionId: 487,
      sourcePosition: { kind: "installed", iceIndex: 0 } } as const;
    const opening = formatChronicleEvent(makeEvent("continue_run", {
      actor: "runner", rezzedIceRewind: { ...binding, stage: "choice_opened", die: 3,
        choiceId: "card_implementation.vacuum_link_rewind:1:5", choiceStateVersion: 5,
        target: { kind: "installed", iceIndex: 1 } },
    }), "runner");
    const noRewind = formatChronicleEvent(makeEvent("continue_run", {
      actor: "runner", rezzedIceRewind: { ...binding, stage: "miss", die: 5 },
    }), "corp");
    expect(opening.title).toContain("Wurf 3; Entscheidung offen");
    expect(opening.title).toContain("ICE 2");
    expect(opening.cardDefinitionId).toBe(487);
    expect(opening.cardTitle).toBe("Vacuum Link");
    expect(noRewind.title).toContain("Wurf 5; keine Rückversetzung");
    expect(JSON.stringify(opening)).not.toContain("cardInstances");
  });

  it("shows Wall of Ice subroutine damage and end-the-run as separate chronicle steps", () => {
    const items = formatChronicleEffectItems(
      makeEvent("continue_run", {
        actor: "runner",
        damageResolved: true,
        damageType: "net",
        damageAmount: 4,
        cardsTrashed: 4,
        resolvedEffects: [
          {
            effectId: 0,
            kind: "resolve_subroutine",
            visibility: "public",
            side: "runner",
            sourceDefinitionId: 490,
            sourceTitle: "Wall of Ice",
            subroutineIndex: 0,
            subroutineType: "do_damage",
            damageType: "net",
            amount: 2,
            cardsTrashed: 2,
          },
          {
            effectId: 1,
            kind: "resolve_subroutine",
            visibility: "public",
            side: "runner",
            sourceDefinitionId: 490,
            sourceTitle: "Wall of Ice",
            subroutineIndex: 1,
            subroutineType: "do_damage",
            damageType: "net",
            amount: 2,
            cardsTrashed: 2,
          },
          {
            effectId: 2,
            kind: "resolve_subroutine",
            visibility: "public",
            side: "runner",
            sourceDefinitionId: 490,
            sourceTitle: "Wall of Ice",
            subroutineIndex: 2,
            subroutineType: "end_the_run",
            endedRun: true,
          },
        ],
      }),
      "runner",
    );

    expect(items.map((item) => item.title)).toEqual([
      "Wall of Ice: Subroutine 1 verursacht 2 Netzwerkschaden.",
      "Wall of Ice: Subroutine 2 verursacht 2 Netzwerkschaden.",
      "Wall of Ice: Subroutine 3 beendet den Run.",
    ]);
    for (const item of items.slice(0, 2)) {
      expect(item).toMatchObject({
        category: "danger", importance: "critical", cardDefinitionId: 490,
        description: "Durch Schaden in die Ablage bewegt: 2 Karten.",
      });
    }
    expect(items[2]?.description).toBeUndefined();
    expect(JSON.stringify(items)).not.toContain("runner_card_");
  });

  it("shows Brain Drain's die roll for both miss and damage outcomes", () => {
    const miss = formatChronicleEffectItems(
      makeEvent("continue_run", {
        actor: "runner",
        resolvedEffects: [
          {
            effectId: 0,
            kind: "resolve_subroutine",
            visibility: "public",
            side: "runner",
            sourceDefinitionId: 11,
            sourceTitle: "Brain Drain",
            subroutineIndex: 0,
            subroutineType: "random_damage",
            dieRoll: 2,
            randomDamageApplied: false,
            damageType: "core",
          },
        ],
      }),
      "runner",
    );
    const hit = formatChronicleEffectItems(
      makeEvent("continue_run", {
        actor: "runner",
        damageResolved: true,
        damageType: "core",
        damageAmount: 3,
        cardsTrashed: 3,
        resolvedEffects: [
          {
            effectId: 0,
            kind: "resolve_subroutine",
            visibility: "public",
            side: "runner",
            sourceDefinitionId: 11,
            sourceTitle: "Brain Drain",
            subroutineIndex: 0,
            subroutineType: "random_damage",
            dieRoll: 1,
            randomDamageApplied: true,
            damageType: "core",
            amount: 3,
            cardsTrashed: 3,
          },
        ],
      }),
      "runner",
    );

    expect(miss[0]).toMatchObject({
      cardDefinitionId: 11, title: "Brain Drain: Subroutine 1 würfelt 2; kein Hirnschaden.",
    });
    expect(miss[0]?.description).toBeUndefined();
    expect(hit[0]).toMatchObject({
      cardDefinitionId: 11, importance: "critical",
      title: "Brain Drain: Subroutine 1 würfelt 1 und verursacht 3 Hirnschaden.",
      description: "Durch Schaden in die Ablage bewegt: 3 Karten.",
    });
  });

  it("explains prevented subroutine damage with original, prevented and final amounts", () => {
    const preventedItems = formatChronicleEffectItems(
      makeEvent("resolve_choice", {
        actor: "runner",
        sourceDefinitionId: 273,
        title: "Shield",
        eventModificationDecision: "apply",
        eventModificationOutcome: "prevented",
        originalAmount: 2,
        preventedAmount: 2,
        finalAmount: 0,
        damageResolved: true,
        damageType: "net",
        damageAmount: 0,
        cardsTrashed: 0,
        resolvedEffects: [
          {
            effectId: 0,
            kind: "resolve_subroutine",
            visibility: "public",
            side: "runner",
            sourceDefinitionId: 70,
            sourceTitle: "Bug Zapper",
            subroutineIndex: 0,
            subroutineType: "do_damage",
            damageType: "net",
            amount: 0,
            cardsTrashed: 0,
          },
          {
            effectId: 1,
            kind: "resolve_subroutine",
            visibility: "public",
            side: "runner",
            sourceDefinitionId: 70,
            sourceTitle: "Bug Zapper",
            subroutineIndex: 1,
            subroutineType: "end_the_run",
            endedRun: true,
          },
        ],
      }),
      "runner",
    );

    expect(preventedItems.map((item) => item.title)).toEqual([
      "Bug Zapper: Subroutine 1 verursacht 2 Netzwerkschaden; 2 durch Shield verhindert, Ergebnis 0 Netzwerkschaden.",
      "Bug Zapper: Subroutine 2 beendet den Run.",
    ]);
    expect(preventedItems[0]).toMatchObject({ cardDefinitionId: 70, category: "danger" });
    expect(preventedItems[0]?.description).toBeUndefined();
    expect(JSON.stringify(preventedItems)).not.toContain("runner_card_");

    const partialItem = formatChronicleEffectItems(
      makeEvent("resolve_choice", {
        actor: "runner",
        sourceDefinitionId: 273,
        title: "Shield",
        eventModificationDecision: "apply",
        eventModificationOutcome: "partially_prevented",
        originalAmount: 3,
        preventedAmount: 2,
        finalAmount: 1,
        damageResolved: true,
        damageType: "net",
        damageAmount: 1,
        cardsTrashed: 1,
        resolvedEffects: [
          {
            effectId: 0,
            kind: "resolve_subroutine",
            visibility: "public",
            side: "runner",
            sourceDefinitionId: 70,
            sourceTitle: "Bug Zapper",
            subroutineIndex: 0,
            subroutineType: "do_damage",
            damageType: "net",
            amount: 1,
            cardsTrashed: 1,
          },
        ],
      }),
      "runner",
    )[0];

    expect(partialItem).toMatchObject({
      title: "Bug Zapper: Subroutine 1 verursacht 3 Netzwerkschaden; 2 durch Shield verhindert, Ergebnis 1 Netzwerkschaden.",
      description: "Durch Schaden in die Ablage bewegt: 1 Karte.",
    });
  });

  it("names the program trashed by Banpei's trash-a-program subroutine", () => {
    const items = formatChronicleEffectItems(
      makeEvent("continue_run", {
        actor: "runner",
        encounterContinue: true,
        result: "ended",
        resolvedEffects: [
          {
            effectId: 0,
            kind: "resolve_subroutine",
            visibility: "public",
            side: "runner",
            sourceDefinitionId: 435,
            sourceTitle: "Banpei",
            subroutineIndex: 0,
            subroutineType: "trash_installed_program",
            cardDefinitionId: 591,
            cardTitle: "Simple Decoder",
            cardsTrashed: 1,
          },
          {
            effectId: 1,
            kind: "resolve_subroutine",
            visibility: "public",
            side: "runner",
            sourceDefinitionId: 435,
            sourceTitle: "Banpei",
            subroutineIndex: 1,
            subroutineType: "end_the_run",
            endedRun: true,
          },
        ],
      }),
      "runner",
    );

    expect(items.map((item) => item.title)).toEqual([
      "Banpei: Subroutine 1 trasht Simple Decoder.",
      "Banpei: Subroutine 2 beendet den Run.",
    ]);
    expect(items[0]).toMatchObject({ cardDefinitionId: 591, cardTitle: "Simple Decoder" });
    expect(items[0]?.chips).toEqual(expect.arrayContaining(["Banpei", "Subroutine 1"]));
    expect(items[1]?.cardDefinitionId).toBe(435);
  });

  it("shows a run-locking subroutine with its exact action duration", () => {
    const items = formatChronicleEffectItems(
      makeEvent("continue_run", {
        actor: "runner",
        encounterContinue: true,
        result: "ended",
        resolvedEffects: [
          {
            effectId: 0,
            kind: "resolve_subroutine",
            visibility: "public",
            side: "runner",
            sourceDefinitionId: 459,
            sourceTitle: "Haunting Inquisition",
            subroutineIndex: 0,
            subroutineType: "set_runner_run_lock_actions",
            amount: 4,
          },
        ],
      }),
      "runner",
    );

    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      title: "Haunting Inquisition: Subroutine 1 – der Runner kann während seiner nächsten 4 Aktionen keinen weiteren Run starten.",
      cardDefinitionId: 459, category: "run", importance: "important",
    });
    expect(items[0]?.chips).toEqual(expect.arrayContaining(["Haunting Inquisition", "Subroutine 1"]));
  });

  it("shows a skipped action for a separate subroutine and run end (controlled effects)", () => {
    const items = formatChronicleEffectItems(
      makeEvent("continue_run", {
        encounterContinue: true,
        resolvedEffects: [
          {
            effectId: 0,
            kind: "resolve_subroutine",
            visibility: "public",
            side: "runner",
            reason: "ice_subroutine",
            sourceDefinitionId: 483,
            sourceTitle: "TKO 2.0",
            subroutineIndex: 0,
            subroutineType: "set_runner_forgo_next_action",
            runnerForgoneActionOrdinal: 2,
          },
          {
            effectId: 1,
            kind: "resolve_subroutine",
            visibility: "public",
            side: "runner",
            reason: "ice_subroutine",
            sourceDefinitionId: 483,
            sourceTitle: "TKO 2.0",
            subroutineIndex: 1,
            subroutineType: "end_the_run",
            endedRun: true,
          },
        ],
      }),
      "corp",
    );

    const skipped = items.filter(
      (item) =>
        item.cardDefinitionId === 483 &&
        item.actor === "runner" &&
        item.title.includes("überspringt diese Aktion"),
    );
    expect(skipped).toHaveLength(1);
    expect(skipped[0]?.title).toContain("Aktion 2");
    expect(skipped[0]?.title).toContain("TKO 2.0");
    expect(skipped[0]?.chips).toEqual(expect.arrayContaining(["Aktion 2", "TKO 2.0"]));
    expect(items).toHaveLength(3);
    expect(items[2]?.title).toContain("Subroutine 2 beendet den Run");
  });

  it("suppresses redundant Encounter summaries when concrete subroutine lines exist", () => {
    const event = makeEvent("continue_run", {
      actor: "runner",
      encounterContinue: true,
      result: "ended",
      unbrokenSubroutineCount: 2,
      trashedCardDefinitionId: 11027,
      trashedCardType: "program",
      trashedCount: 1,
      resolvedEffects: [
        {
          effectId: 0,
          kind: "resolve_subroutine",
          visibility: "public",
          side: "runner",
          sourceDefinitionId: 435,
          sourceTitle: "Banpei",
          subroutineIndex: 0,
          subroutineType: "trash_installed_program",
          cardDefinitionId: 11027,
          cardTitle: "Self-Modifying Code",
          cardsTrashed: 1,
        },
        {
          effectId: 1,
          kind: "resolve_subroutine",
          visibility: "public",
          side: "runner",
          sourceDefinitionId: 435,
          sourceTitle: "Banpei",
          subroutineIndex: 1,
          subroutineType: "end_the_run",
          endedRun: true,
        },
      ],
    });
    const eventItem = formatChronicleEvent(event, "runner");
    const visibleItems = withChroniclePresentationForTest(event, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))
      ? formatChronicleEffectItems(event, "runner")
      : [eventItem, ...formatChronicleEffectItems(event, "runner")];

    expect(withChroniclePresentationForTest(event, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(true);
    expect(visibleItems.map((item) => item.title)).toEqual([
      "Banpei: Subroutine 1 trasht Self-Modifying Code.",
      "Banpei: Subroutine 2 beendet den Run.",
    ]);
    expect(JSON.stringify(visibleItems)).not.toContain(
      "ungebrochene Subroutinen ausgelöst",
    );
    expect(visibleItems[0]?.cardTitle).toBe("Self-Modifying Code");
    expect(visibleItems[0]?.chips).toEqual(expect.arrayContaining(["Banpei", "Subroutine 1"]));
  });

  it("suppresses declined rez windows as non-events in the visible chronicle", () => {
    const event = makeEvent("decline_rez", {
      actor: "corp",
      label: "Nicht rezzen",
      serverLabel: "Remote 1",
    });

    expect(formatChronicleEvent(event, "corp").title).toBe(
      "Du hast nicht gerezzt. Der Run geht weiter.",
    );
    expect(withChroniclePresentationForTest(event, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(true);
  });

  it("names Core Command Jettison Ice targets and paid rez costs in the chronicle", () => {
    const item = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "runner",
        v1922RunnerEventAbility:
          "successful_hq_run_pay_rez_cost_trash_rezzed_ice",
        targetCardDefinitionId: 589,
        targetServerLabel: "R&D",
        rezCostPaid: 3,
        trashedCount: 1,
      }),
      "runner",
      { cardTitle: "Simple Barrier ICE" },
    );

    expect(item.title).toContain("Simple Barrier ICE bei F&E getrasht");
    expect(item.title).toContain("3 Credits bezahlt");
    expect(item.category).toBe("run");
    expect(item.cardDefinitionId).toBe(589);
    expect(item.chips).toEqual([]);
  });

  it("summarizes Synchronized Attack on HQ retain choices without hidden card details", () => {
    const aiChoice = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "corp",
        v1922RunnerEventAbility: "successful_hq_run_corp_pay_to_retain_hq",
        sourceDefinitionId: 325,
        retainedCount: 2,
        discardedCount: 3,
        aiExplanation: "legal choice",
      }),
      "runner",
    );
    const humanChoice = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "corp",
        v1922RunnerEventAbility: "successful_hq_run_corp_pay_to_retain_hq",
        retainedCount: 1,
        discardedCount: 1,
      }),
      "runner",
    );
    const noDiscardChoice = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "corp",
        v1922RunnerEventAbility: "successful_hq_run_corp_pay_to_retain_hq",
        retainedCount: 3,
        discardedCount: 0,
        aiExplanation: "legal choice",
      }),
      "runner",
    );

    expect(aiChoice.title).toBe(
      "Der Korp-Bot: Synchronized Attack on HQ: 2 HQ-Karten behalten, 3 verdeckt abgeworfen, 4 Credits bezahlt.",
    );
    expect(aiChoice.category).toBe("hidden");
    expect(aiChoice.visibility).toBe("public");
    expect(aiChoice.cardDefinitionId).toBe(
      325,
    );
    expect(aiChoice.chips).toEqual(expect.arrayContaining(["Synchronized Attack on HQ"]));
    expect(JSON.stringify(aiChoice)).not.toContain("card-");
    expect(aiChoice.title).not.toContain("Entscheidung beantwortet");
    expect(humanChoice.title).toBe(
      "Die Korp: Synchronized Attack on HQ: 1 HQ-Karte behalten, 1 verdeckt abgeworfen, 2 Credits bezahlt.",
    );
    expect(noDiscardChoice.title).toBe(
      "Der Korp-Bot: Synchronized Attack on HQ: 3 HQ-Karten behalten, 0 verdeckt abgeworfen, 6 Credits bezahlt.",
    );
  });

  it("describes Corporate Shuffle without revealing the selected HQ card", () => {
    const event = makeEvent("resolve_choice", {
      actor: "corp",
      hiddenZoneBarrier: true,
      hiddenZoneAction: "classic_corporate_shuffle_hq_to_rd",
      sourceDefinitionId: 21,
      movedCount: 1,
      aiExplanation: "legal choice",
    });
    const item = formatChronicleEvent(event, "runner");

    expect(item.title).toBe(
      "Der Korp-Bot – mit Konzernrochade eine verdeckte HQ-Karte in F&E gemischt.",
    );
    expect(item.description).toBe(
      "Die Identität der gewählten HQ-Karte bleibt für den Runner verborgen.",
    );
    expect(JSON.stringify(item)).not.toContain("classic_hq_card");
    expect(withChroniclePresentationForTest(event, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
  });

  it("names revealed Reclamation Project ICE and handles an empty selection", () => {
    const revealed = makeEvent("resolve_choice", {
      actor: "corp",
      hiddenZoneBarrier: true,
      hiddenZoneAction: "v1922_corp_archives_to_hq",
      sourceDefinitionId: 22,
      movedCount: 2,
      archivesRevealCount: 2,
      archivesRevealDefinitionIds:
        "457,491",
      archivesRevealTitles: "Fire Wall|Wall of Static",
      aiExplanation: "legal choice",
    });
    const empty = makeEvent("resolve_choice", {
      actor: "corp",
      hiddenZoneBarrier: true,
      hiddenZoneAction: "v1922_corp_archives_to_hq",
      sourceDefinitionId: 22,
      movedCount: 0,
      archivesRevealCount: 0,
      archivesRevealDefinitionIds: "",
      archivesRevealTitles: "",
      aiExplanation: "legal choice",
    });

    expect(formatChronicleEvent(revealed, "runner")).toMatchObject({
      title:
        "Der Korp-Bot: mit Reclamation Project 2 ICE aus dem Archiv vorgezeigt und nach HQ genommen.",
      description: "Vorgezeigt: Fire Wall, Wall of Static.",
      visibility: "public",
      cardDefinitionId: 22,
    });
    expect(formatChronicleEvent(empty, "runner")).toMatchObject({
      title:
        "Der Korp-Bot: mit Reclamation Project kein ICE aus dem Archiv vorgezeigt oder nach HQ genommen.",
    });
    expect(formatChronicleEvent(empty, "runner").description).toBeUndefined();
  });

  it("suppresses generic resolved choices without a public narrative", () => {
    const event = makeEvent("resolve_choice", {
      actor: "corp",
      hiddenZoneBarrier: true,
      hiddenZoneAction: "private_unknown_choice",
      movedCount: 0,
      aiExplanation: "legal choice",
    });

    expect(formatChronicleEvent(event, "runner").title).toBe(
      "Der Korp-Bot: Auswahl aufgelöst.",
    );
    expect(withChroniclePresentationForTest(event, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(true);
  });

  it("keeps Dr. Dreff choice, temporary encounter, trash and decline in run language", () => {
    const chosen = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "corp",
        hiddenZoneBarrier: true,
        hiddenZoneAction: "successful_run_temporary_encounter",
        sourceDefinitionId: 570,
        publicRevealKind: "reveal",
        publicRevealDefinitionId: 473,
        rezCostPaid: 1,
        delayedSuccessfulRun: true,
        aiExplanation: "legal choice",
      }),
      "runner",
    );
    const passed = formatChronicleEvent(
      makeEvent("continue_run", {
        actor: "runner",
        sourceDefinitionId: 570,
        temporaryIceDefinitionId: 473,
        temporaryEncounterTrashed: true,
        successfulRunFinalizedAfterIntervention: true,
      }),
      "runner",
    );
    const declined = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "corp",
        hiddenZoneBarrier: true,
        hiddenZoneAction: "successful_run_intervention_declined",
        sourceDefinitionId: 570,
        delayedSuccessfulRun: false,
        aiExplanation: "legal choice",
      }),
      "runner",
    );

    expect(chosen).toMatchObject({
      title:
        "Der Korp-Bot: mit Dr. Dreff Quandary aus HQ für eine zusätzliche Begegnung gewählt.",
      category: "run",
      visibility: "public",
    });
    expect(chosen.description).toContain("noch nicht erfolgreich");
    expect(passed).toMatchObject({
      title:
        "Du hast Quandary passiert und nach der Dr. Dreff-Begegnung getrasht.",
      category: "run",
    });
    expect(declined).toMatchObject({
      title: "Der Korp-Bot: auf Dr. Dreff verzichtet.",
      category: "run",
    });
  });

  it("distinguishes central root and central-card accesses in the chronicle", () => {
    const root = formatChronicleEvent(
      makeEvent("access_card", {
        actor: "runner",
        cardDefinitionId: 570,
        title: "Dr. Dreff",
        serverLabel: "HQ",
        accessOrigin: "central_root",
      }),
      "runner",
      { cardTitle: "Dr. Dreff" },
    );
    const hq = formatChronicleEvent(
      makeEvent("access_card", {
        actor: "runner",
        cardDefinitionId: 596,
        title: "Simple Economy Operation",
        serverLabel: "HQ",
        accessOrigin: "hq",
      }),
      "runner",
      { cardTitle: "Simple Economy Operation" },
    );

    expect(root.title).toBe("Du hast auf Dr. Dreff im HQ-Root zugegriffen.");
    expect(root.chips).toContain("HQ-Root");
    expect(hq.title).toBe(
      "Du hast auf Simple Economy Operation in HQ zugegriffen.",
    );
    expect(hq.chips).toContain("HQ");
    expect(hq.chips).not.toContain("HQ-Root");
  });

  it("names Forged Activation Orders target and Corp rez-or-trash decisions in the chronicle", () => {
    const runnerChoice = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "runner",
        v1922RunnerEventAbility: "force_rez_or_trash_ice",
        targetServerLabel: "HQ",
        targetIcePositionLabel: "ICE 2 in HQ",
        targetVisibility: "installed_ice_position",
      }),
      "runner",
    );
    const corpRez = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "corp",
        v1922RunnerEventAbility: "force_rez_or_trash_ice",
        corpDecision: "rez_ice",
        targetCardDefinitionId: 589,
        targetServerLabel: "HQ",
        targetIcePositionLabel: "ICE 2 in HQ",
        rezCostPaid: 3,
        aiExplanation: "legal choice",
      }),
      "runner",
    );
    const corpTrash = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "corp",
        v1922RunnerEventAbility: "force_rez_or_trash_ice",
        corpDecision: "trash_ice",
        targetServerLabel: "HQ",
        targetIcePositionLabel: "ICE 2 in HQ",
        targetVisibility: "hidden_installed_ice_position",
        trashedCount: 1,
        aiExplanation: "legal choice",
      }),
      "runner",
    );

    expect(runnerChoice.title).toBe(
      "Du: ICE 2 in HQ für Forged Activation Orders gewählt; die Korp entscheidet zwischen Rezzen und Trashen.",
    );
    expect(runnerChoice.title).not.toContain("Entscheidung beantwortet");
    expect(runnerChoice.chips).toEqual([]);
    expect(corpRez.title).toBe(
      "Der Korp-Bot: für Forged Activation Orders Simple Barrier ICE bei ICE 2 in HQ gerezzt; 3 Credits bezahlt.",
    );
    expect(corpRez.title).toContain("3 Credits bezahlt");
    expect(corpRez.chips).toEqual([]);
    expect(corpTrash.title).toContain("ICE 2 in HQ");
    expect(corpTrash.title).toContain("getrasht");
    expect(corpTrash.title).not.toContain("Simple Barrier ICE");
    expect(corpTrash.chips).toEqual([]);
  });

  it("describes V1.8.1 Pattel and Pox run-success counters", () => {
    const cockroach = formatChronicleEffectItems(
      makeEvent("access_card", {
        actor: "runner",
        resolvedEffects: [
          {
            effectId: 0,
            kind: "counter_change",
            visibility: "public",
            side: "corp",
            amount: 2,
            counterType: "cockroach",
            addedCounterAmount: 1,
            remainingCounters: 2,
            reason: "runner_virus_successful_run",
            sourceDefinitionId: 225,
            sourceTitle: "Cockroach",
          },
        ],
      }),
      "runner",
    )[0]!;
    const pattel = () => formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "runner",
        abilityId: "broken_ice_virus_counter",
        targetCardDefinitionId: 491,
        brokenIceVirusCounterAdded: 1, remainingCounters: 2,
      }),
      "runner",
      { cardTitle: "Wall of Static" },
    );
    const pox = formatChronicleEffectItems(
      makeEvent("access_card", {
        actor: "runner",
        resolvedEffects: [{
          effectId: 0, kind: "counter_change", visibility: "public", side: "runner",
          reason: "runner_virus_successful_run", sourceDefinitionId: 261,
          sourceCardInstanceId: "pox-copy", runId: 1, serverId: "rd", counterType: "pox",
          addedCounterAmount: 1, remainingCounters: 3,
          fortVirusCounter: { pending: 0, prevented: 0, creditsPaid: 0, chargesSpent: 0 },
          counterMutation: { schemaVersion: "public-counter-mutation-v1", operation: "add", counterType: "pox", scope: { kind: "server", serverId: "rd" }, before: 2, amount: 1, after: 3 },
        }],
      }),
      "runner",
    )[0]!;

    expect(cockroach).toMatchObject({
      title: "Die Korp: durch Cockroach 1 Cockroach-Counter hinzugefügt; insgesamt 2.",
      cardDefinitionId: 225, category: "card", visibility: "public",
      chips: ["Korp", "Cockroach", "+1 Cockroach-Counter"],
    });
    expect(pattel).toThrow(/^chronicle_fort_virus_counter_receipt_missing$/);
    expect(pox).toMatchObject({
      title: "Pox: 1 Pox-Counter auf F&E hinzugefügt; dort insgesamt 3.",
      cardDefinitionId: 261, category: "run", visibility: "public",
    });
  });

  it("keeps a hidden Runner resource anonymous during pending installation payment", () => {
    const opening = makeEvent("install_card", {
      actor: "runner",
      redactedKind: "hidden_runner_resource",
      hiddenRunnerResourceInstall: true,
      runnerCostPenaltySupportWindowOpened: true,
    });
    for (const side of ["runner", "corp"] as const) {
      const entry = formatChronicleEvent(opening, side);
      expect(entry.title).toContain(
        "Verdeckte Ressource zur Installation ausgewählt. Die Zahlung steht noch aus.",
      );
      expect(entry.cardDefinitionId).toBeUndefined();
    }
  });

  it("describes recurring-credit installs and Pox ICE install tax", () => {
    const invisibility = formatChronicleEvent(
      makeEvent("install_card", {
        actor: "runner",
        title: "Invisibility",
        zoneLabel: "Rig",
        recurringCreditsLoaded: 9,
      }),
      "runner",
      { cardTitle: "Invisibility" },
    );
    const taxedIce = formatChronicleEvent(
      makeEvent("install_card", {
        actor: "corp",
        title: "Wall of Static",
        serverLabel: "R&D",
        zoneLabel: "ICE",
        iceInstallAdditionalCost: 2,
        iceInstallTotalCost: 5,
      }),
      "corp",
      { cardTitle: "Wall of Static" },
    );
    const paidProgram = formatChronicleEvent(
      makeEvent("install_card", {
        actor: "runner",
        title: "Hammer",
        zoneLabel: "Rig",
        installCostPaid: 2,
        runnerInstallNormalCreditsPaid: 1,
        runnerInstallHostedCreditsPaid: 1,
        runnerInstallRecurringCreditsPaid: 1,
        runnerInstallTemporaryCreditsPaid: 0,
        runnerInstallPaymentSourceDefinitionIds: "287",
      }),
      "runner",
      { cardTitle: "Hammer" },
    );
    const blackWidow = formatChronicleEvent(
      makeEvent("install_card", {
        actor: "runner",
        title: "Black Widow",
        zoneLabel: "Rig",
        selectedTargetLabel: "Coyote",
        selectedTargetServerLabel: "HQ",
        selectedTargetIcePosition: 2,
      }),
      "runner",
      { cardTitle: "Black Widow" },
    );

    expect(invisibility.description).toBe(
      "9 wiederkehrende Credits auf die Karte gelegt.",
    );
    expect(taxedIce.description).toBe(
      "Installationskosten: 5 Credits. Zusatzkosten: 2 Credits.",
    );
    expect(paidProgram.title).toBe(
      "Du: Hammer installiert. Installationskosten: 2 Credits. " +
        "Aus dem Creditpool bezahlt: 1 Credit. " +
        "1 Credit aus Kartenguthaben bezahlt (Zetatech Software Installer). " +
        "Davon 1 wiederkehrender Credit.",
    );
    expect(blackWidow.description).toBe("Gewähltes Ziel: Coyote – HQ, ICE 2.");
    // The localized formatter puts the amounts and target in the text.
    for (const entry of [invisibility, paidProgram, blackWidow])
      expect(entry.chips).toEqual(["Runner", "Karte"]);
    expect(taxedIce.chips).toEqual(["Korp", "Karte"]);
  });

  it("names older hardware decks trashed by Runner deck replacement", () => {
    const item = formatChronicleEvent(
      makeEvent("install_card", {
        actor: "runner",
        title: "Artemis 2020",
        cardDefinitionId: 334,
        zoneLabel: "Rig",
        deckUniqueReplacement: true,
        trashedDeckDefinitionIds: "349",
      }),
      "runner",
      { cardTitle: "Artemis 2020" },
    );

    expect(item.title).toBe(
      "Du hast Artemis 2020 im Rig installiert; Parraline 5750 wurde getrasht, weil nur ein Hardware-Deck installiert sein darf.",
    );
    expect(item.chips).toEqual(
      expect.arrayContaining(["Deck-Einzigartigkeit", "Trashen"]),
    );
  });

  it("names Restrictive Net Zoning selected servers in the chronicle", () => {
    const item = formatChronicleEvent(
      makeEvent("install_card", {
        actor: "runner",
        title: "Restrictive Net Zoning",
        zoneLabel: "Resource",
        selectedServerId: "r1",
        selectedServerLabel: "Remote 1",
      }),
      "runner",
      { cardTitle: "Restrictive Net Zoning" },
    );

    expect(item.title).toBe(
      "Du hast Restrictive Net Zoning auf Remote 1 ausgerichtet installiert.",
    );
    expect(item.chips).toEqual(
      expect.arrayContaining(["Install", "Resource", "Remote 1"]),
    );
  });

  it("names Security Net Optimization selected servers in the chronicle", () => {
    const item = formatChronicleEvent(
      makeEvent("score_agenda", {
        actor: "corp",
        title: "Security Net Optimization",
        cardDefinitionId: 427,
        selectedServerId: "r1",
        selectedServerLabel: "Remote 1",
      }),
      "runner",
      { cardTitle: "Security Net Optimization" },
    );

    expect(item.title).toBe(
      "Die Korp hat Security Net Optimization gescored und Remote 1 gewählt.",
    );
    expect(item.chips).toEqual(expect.arrayContaining(["Score", "Remote 1"]));
  });

  it("uses the localized display title from context for scored agendas", () => {
    const item = formatChronicleEvent(
      makeEvent("score_agenda", {
        actor: "corp",
        title: "AI Chief Financial Officer",
        cardDefinitionId: 400,
      }),
      "runner",
      { agendaPoints: 2, cardTitle: "KI-Finanzvorstand" },
    );

    expect(item.title).toBe(
      "Die Korp hat KI-Finanzvorstand gescored und 2 Agenda-Punkte erhalten.",
    );
    expect(item.cardTitle).toBe("KI-Finanzvorstand");
    expect(item.chips).toEqual(expect.arrayContaining(["Score", "+2 Agenda"]));
  });

  it("describes Data Fort Reclamation and Aardvark hidden-zone choices", () => {
    const dataFortInstall = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "corp",
        hiddenZoneBarrier: true,
        hiddenZoneAction: "v1922_data_fort_reclamation_install_sequence",
        installedCount: 3,
        installedIceCount: 2,
        installedRootCount: 1,
        temporaryCreditsProvided: 12,
        dataFortReclamationRezCandidateCount: 2,
      }),
      "runner",
    );
    const dataFortRez = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "corp",
        hiddenZoneBarrier: true,
        hiddenZoneAction: "v1922_data_fort_reclamation_rez_sequence",
        rezzedCount: 2,
        rezzedIceCount: 1,
        rezzedRootCount: 1,
        temporaryCreditsSpent: 4,
        corpCreditsSpent: 2,
      }),
      "corp",
    );
    const aardvark = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "corp",
        hiddenZoneBarrier: true,
        hiddenZoneAction: "aardvark_rez_trash_worm",
        publicRevealDefinitionId: 561,
        cardDefinitionId: 561,
        serverId: "r1",
        serverLabel: "Remote 1",
        canceledBreaker: { kind: "strength", breakerDefinitionId: 710 },
        rezCostPaid: 0,
        trashedCount: 1,
        trashedCardDefinitionId: 710,
      }),
      "runner",
    );

    expect(dataFortInstall.title).toBe(
      "Die Korp: mit Data Fort Reclamation 3 Karten verdeckt installiert (2 ICE, 1 Root-Karte); 12 temporäre Credits und 2 Rez-Kandidaten.",
    );
    expect(dataFortInstall.visibility).toBe("redacted");
    expect(dataFortInstall.chips).toEqual(
      [],
    );
    expect(dataFortRez.title).toBe(
      "Du: mit Data Fort Reclamation 2 Karten gerezzt (1 ICE, 1 Root-Karte); 4 temporäre und 2 normale Credits bezahlt.",
    );
    expect(dataFortRez.chips).toEqual(
      [],
    );
    expect(aardvark.title).toContain("Die Korp: Erdferkel");
    expect(aardvark.title).toContain("für 0 Credits gerezzt.");
    expect(aardvark.title).toContain("Verstärkung von Brechstange abgebrochen. Das Programm wurde getrasht.");
    expect(aardvark.cardDefinitionId).toBe(561);
    expect(aardvark.chips).toContain("Erdferkel");
  });

  it("names the ICE rezzed by Priority Requisition", () => {
    const item = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "corp",
        hiddenZoneBarrier: true,
        hiddenZoneAction: "v162_priority_requisition_free_rez",
        priorityRequisitionFreeRez: true,
        priorityRequisitionTargetDefinitionId: 442,
        rezCostPaid: 0,
      }),
      "corp",
      { cardTitle: "Cortical Scanner" },
    );

    expect(item.title).toBe(
      "Du: Cortical Scanner durch Priority Requisition gerezzt; Rez-Kosten 0 Credits.",
    );
    expect(item.category).toBe("card");
    expect(item.visibility).toBe("public");
    expect(item.cardDefinitionId).toBe(442);
    expect(item.chips).toEqual(
      [],
    );
  });

  it("summarizes Superior Net Barriers reveal and credit counts", () => {
    const item = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "corp",
        hiddenZoneBarrier: true,
        hiddenZoneAction: "superior_net_barriers_reveal_walls",
        sourceTitle: "Superior Net Barriers",
        agendaAbility: "superior_net_barriers",
        revealedCount: 2,
        rezzedMatchingIceCount: 1,
        countedMatchingIceCount: 3,
        gainedCredits: 3,
      }),
      "corp",
    );

    expect(item.title).toBe(
      "Du: mit Superior Net Barriers 2 ICE vorgezeigt und 3 Credits erhalten; 3 passende ICE gezählt, davon 1 bereits gerezzt.",
    );
    expect(item.category).toBe("agenda");
    expect(item.visibility).toBe("public");
    expect(item.title).toContain("3 passende ICE gezählt, davon 1 bereits gerezzt");
    expect(item.chips).toEqual(
      expect.arrayContaining(["Superior Net Barriers"]),
    );
  });

  it("keeps Encounter continuation chronicle text consistent when subroutines end the run", () => {
    const item = formatChronicleEvent(
      makeEvent("continue_run", {
        actor: "runner",
        result: "ended",
        encounterContinue: true,
        encounterWillEndRun: true,
        unbrokenSubroutineCount: 1,
      }),
      "runner",
    );

    expect(item.title).toBe(
      "Du hast ungebrochene Subroutinen ausgelöst und der Run endete.",
    );
    expect(item.chips).toContain("Subroutinen");
  });

  it("shows Tutor's triggered subroutine with its concrete run-wide effect", () => {
    const event = makeEvent("continue_run", {
      actor: "runner",
      result: "continued",
      encounterContinue: true,
      unbrokenSubroutineCount: 1,
      resolvedEffects: [
        {
          effectId: 0,
          kind: "resolve_subroutine",
          visibility: "public",
          side: "runner",
          sourceDefinitionId: 486,
          sourceTitle: "Tutor",
          subroutineIndex: 0,
          subroutineType: "set_run_future_end_the_run_subroutine",
        },
      ],
    });

    expect(withChroniclePresentationForTest(event, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(true);
    expect(
      formatChronicleEffectItems(event, "runner").map((item) => item.title),
    ).toEqual([
      "Tutor: Subroutine 1 – jedes weitere ICE in diesem Run erhält eine zusätzliche „Run beenden“-Subroutine.",
    ]);
  });

  it("includes trashed program titles in Encounter continuation summaries", () => {
    const item = formatChronicleEvent(
      makeEvent("continue_run", {
        actor: "runner",
        result: "ended",
        encounterContinue: true,
        encounterWillEndRun: true,
        unbrokenSubroutineCount: 2,
        trashedCardDefinitionId: 591,
        trashedCardType: "program",
        trashedCount: 1,
      }),
      "runner",
    );

    expect(item.title).toBe(
      "Du hast ungebrochene Subroutinen ausgelöst, Simple Decoder getrasht und der Run endete.",
    );
    expect(item.chips).toEqual(
      expect.arrayContaining([
        "Subroutinen",
        "Simple Decoder",
        "Programm getrasht",
      ]),
    );
  });

  it("shows fully broken Encounter continuation as passed ICE", () => {
    const item = formatChronicleEvent(
      makeEvent("continue_run", {
        actor: "runner",
        result: "continued",
        encounterContinue: true,
        encounterWillEndRun: false,
        unbrokenSubroutineCount: 0,
        sourceDefinitionId: 450,
      }),
      "runner",
    );

    expect(item.title).toBe("Du hast das ICE Data Wall 2.0 passiert.");
    expect(item.chips).toContain("ICE passiert");
    expect(JSON.stringify(item)).not.toContain("ungebrochene Subroutinen");
  });

  it("identifies unrezzed ICE by position when the run continues", () => {
    const item = formatChronicleEvent(
      makeEvent("continue_run", {
        actor: "runner",
        result: "continued",
        passedIcePosition: 4,
      }),
      "runner",
    );

    expect(item.title).toBe(
      "Du hast den Run nach dem Passieren von ICE 4 fortgesetzt.",
    );
    expect(item.chips).toContain("ICE 4 passiert");
    expect(JSON.stringify(item)).not.toContain("Simple");
  });

  it("does not summarize printed ICE damage text when fully broken ICE is passed", () => {
    const item = formatChronicleEvent(
      makeEvent("continue_run", {
        actor: "runner",
        result: "continued",
        encounterContinue: true,
        encounterWillEndRun: false,
        unbrokenSubroutineCount: 0,
        cardDefinitionId: 11029,
        title: "Cortical Scrub",
      }),
      "runner",
      {
        cardTitle: "Cortical Scrub",
        cardText: "[Subroutine] Do 1 Core Damage. [Subroutine] End the run.",
        cardType: "ice",
      },
    );

    expect(item.title).toBe("Du hast das ICE Cortical Scrub passiert.");
    expect(item.description).toBeUndefined();
    expect(item.chips).toContain("ICE passiert");
    expect(item.chips).toContain("Cortical Scrub");
    expect(item.chips).not.toContain("1 Core");
    expect(item.cardText).toContain("1 Core Damage");
  });

  it("describes breaker pump and break actions with action-specific effects", () => {
    const pump = formatChronicleEvent(
      makeEvent("pump_breaker", {
        actor: "runner",
        title: "Krash",
        aiReasonCode: "runner.encounter.pump_breaker",
        pumpStrengthAmount: 1,
        ...poolPump(2),
        breakerStrengthAfter: 1,
      }),
      "corp",
    );
    const breakAction = formatChronicleEvent(
      makeEvent("break_subroutine", {
        actor: "runner",
        title: "Krash",
        aiReasonCode: "runner.encounter.break_etr",
        breakSubroutineBaseCost: 2,
        subroutineIndex: 0,
        targetIceTitle: "Filter",
      }),
      "corp",
    );

    expect(pump.title).toBe(
      "Der Runner-Bot hat Krash gepumpt (+1 Stärke, Stärke 1). 2 Credits bezahlt.",
    );
    expect(pump.description).toBe(
      "+1 Stärke für diese Begegnung; Stärke danach 1.",
    );
    expect(pump.chips).toEqual(
      expect.arrayContaining(["Breaker", "+1 Stärke", "Stärke 1"]),
    );
    expect(breakAction.title).toBe(
      "Der Runner-Bot hat mit Krash Subroutine 1 auf Filter gebrochen.",
    );
    expect(breakAction.description).toBe(
      "2 Credits: Subroutine 1 auf Filter gebrochen.",
    );
    expect(breakAction.chips).toEqual(
      expect.arrayContaining([
        "Subroutine",
        "Subroutine 1",
        "Gebrochen",
        "2 Credits",
        "Krash",
        "Filter",
      ]),
    );
  });

  it("describes a coalesced AI breaker pump presentation", () => {
    const item = formatChronicleEvent(
      makeEvent("pump_breaker", {
        actor: "runner",
        title: "Krash",
        aiReasonCode: "runner.encounter.pump_breaker",
        aiPumpPresentation: true,
        pumpCount: 3,
        pumpStrengthStart: 0,
        pumpStrengthTotal: 3,
        ...poolPump(6),
        pumpCreditCostTotal: 6,
        breakerStrengthAfter: 3,
      }),
      "corp",
    );

    expect(item.title).toBe(
      "Der Runner-Bot hat Krash von Stärke 0 auf 3 gepumpt (3× gepumpt, +3 Stärke, 6 Credits insgesamt).",
    );
    expect(item.description).toBe(
      "3× gepumpt: +3 Stärke für diese Begegnung.",
    );
    expect(item.chips).toEqual(
      expect.arrayContaining([
        "Breaker",
        "3× gepumpt",
        "+3 Stärke",
        "Stärke 0 → 3",
      ]),
    );
  });

  it("describes successful Blink die rolls on break actions", () => {
    const item = formatChronicleEvent(
      makeEvent("break_subroutine", {
        actor: "runner",
        label: "Blink: Subroutine 1 brechen",
        cardDefinitionId: 219,
        aiReasonCode: "runner.encounter.break_etr",
        targetIceTitle: "Crystal Wall",
        subroutineIndex: 0,
        randomBreakOutcomeKind: "random_break_or_damage",
        randomBreakOutcomeRoll: 5,
        randomBreakOutcomeSuccess: true,
        randomBreakOutcomeDamageAmount: 0,
      }),
      "corp",
    );

    expect(item.title).toBe(
      "Der Runner-Bot hat mit Blink Subroutine 1 auf Crystal Wall nach Wurf 5 gebrochen.",
    );
    expect(item.description).toBe(
      "Blink würfelt eine 5: Subroutine 1 auf Crystal Wall wurde gebrochen.",
    );
    expect(item.cardDefinitionId).toBe(219);
    expect(item.cardTitle).toBe("Blink");
    expect(item.chips).toEqual(
      expect.arrayContaining(["Blink", "Wurf 5", "Gebrochen", "Crystal Wall"]),
    );
    expect(JSON.stringify(item)).not.toContain("Net Damage");
  });

  it("describes failed Blink die rolls without claiming a break", () => {
    const item = formatChronicleEvent(
      makeEvent("break_subroutine", {
        actor: "runner",
        title: "Blink",
        cardDefinitionId: 219,
        targetIceTitle: "Crystal Wall",
        subroutineIndex: 0,
        randomBreakOutcomeKind: "random_break_or_damage",
        randomBreakOutcomeRoll: 2,
        randomBreakOutcomeSuccess: false,
        randomBreakOutcomeDamageAmount: 2,
        damageResolved: true,
        damageType: "net",
        damageAmount: 2,
        cardsTrashed: 2,
      }),
      "runner",
    );

    expect(item.title).toBe(
      "Du hast mit Blink Subroutine 1 auf Crystal Wall nach Wurf 2 nicht gebrochen; der Runner erleidet 2 Netzwerkschaden.",
    );
    expect(item.description).toBe(
      "Blink würfelt eine 2: Subroutine 1 auf Crystal Wall wurde nicht gebrochen; der Runner erleidet 2 Netzwerkschaden.",
    );
    expect(item.importance).toBe("critical");
    expect(item.chips).toEqual(
      expect.arrayContaining([
        "Blink",
        "Wurf 2",
        "Nicht gebrochen",
        "2 Netzwerkschaden",
        "Crystal Wall",
      ]),
    );
    expect(JSON.stringify(item)).not.toContain("Hand");
    expect(JSON.stringify(item)).not.toContain("Ablage");
  });

  it("describes Dropp errata break as all subroutines and run-ending", () => {
    const item = formatChronicleEvent(
      makeEvent("break_subroutine", {
        actor: "runner",
        title: "Dropp™",
        aiReasonCode: "runner.encounter.break_etr",
        breakSubroutineBaseCost: 0,
        breakSubroutineCount: 2,
        subroutineIndexes: [0, 1],
        breakAllMatchingSubroutines: true,
        breakerEndsRunAfterBreak: true,
        targetIceTitle: "Banpei",
      }),
      "corp",
    );

    expect(item.title).toBe(
      "Der Runner-Bot hat mit Dropp™ alle Subroutinen auf Banpei gebrochen und den Run beendet.",
    );
    expect(item.description).toBe(
      "0 Credits: alle Subroutinen auf Banpei gebrochen; der Run endet durch diesen Break-Effekt, ohne dass das ICE als passiert gilt.",
    );
    expect(item.chips).toEqual(
      expect.arrayContaining([
        "Subroutine",
        "alle Subroutinen",
        "Gebrochen",
        "Run endet",
        "ICE nicht passiert",
        "Dropp™",
        "Banpei",
      ]),
    );
  });

  it("names visible Runner installs from the public label and Rig zone", () => {
    const item = formatChronicleEvent(
      makeEvent("install_card", {
        actor: "runner",
        label: "Simple Killer installieren",
        zoneLabel: "Rig",
      }),
      "runner",
    );

    expect(item.title).toBe("Du hast Simple Killer im Rig installiert.");
    expect(item.cardTitle).toBe("Simple Killer");
    expect(item.chips).toContain("Rig");
  });

  it("marks AI actions without showing explanation text as a chronicle reason line", () => {
    const item = formatChronicleEvent(
      makeEvent("play_operation", {
        actor: "corp",
        title: "Simple Economy Operation",
        aiReasonCode: "corp.economy.operation",
        aiExplanation: "Credits verbessern Rez- und Score-Fenster.",
      }),
      "runner",
      {
        cardTitle: "Simple Economy Operation",
        cardText: "Erhalte 4 Credits.",
      },
    );

    expect(item.title).toBe(
      "Der Korp-Bot hat Simple Economy Operation gespielt und Credits erhalten.",
    );
    expect(item.description).toBeUndefined();
    expect(item.chips).toContain("Computer");
    expect(JSON.stringify(item)).not.toContain(
      "Credits verbessern Rez- und Score-Fenster.",
    );
    expect(JSON.stringify(item)).not.toContain("corp.economy.operation");
  });

  it("merges simple play draw effects into the played card entry", () => {
    const event = makeEvent("play_operation", {
      actor: "corp",
      title: "Annual Reviews",
      cardDefinitionId: 494,
      aiReasonCode: "corp.draw.operation",
      resolvedEffects: [
        {
          effectId: 0,
          kind: "draw_cards",
          visibility: "public",
          side: "corp",
          amount: 3,
          sourceDefinitionId: 494,
          sourceTitle: "Annual Reviews",
          reason: "card_resolver",
        },
      ],
    });

    const item = formatChronicleEvent(event, "runner", {
      cardTitle: "Annual Reviews",
    });
    const effects = formatChronicleEffectItems(event, "runner");

    expect(item.title).toBe(
      "Der Korp-Bot hat Annual Reviews gespielt und 3 Karten gezogen.",
    );
    expect(item.chips).toContain("Operation");
    expect(item.chips).toContain("3 Karten");
    expect(effects).toEqual([]);
  });

  it("names Skivviss as the reason for automatic Corp extra draws", () => {
    const event = makeEvent("end_turn", {
      actor: "runner",
      resolvedEffects: [
        {
          effectId: 0,
          kind: "draw_cards",
          visibility: "public",
          side: "corp",
          amount: 2,
          sourceDefinitionId: 276,
          sourceTitle: "Skivviss",
          reason: "start_of_turn",
        },
      ],
    });

    const effects = formatChronicleEffectItems(event, "runner");

    expect(effects[0]?.title).toBe(
      "Die Korp: durch Skivviss zu Zugbeginn 2 zusätzliche Karten gezogen.",
    );
    expect(effects[0]?.description).toBe(
      "Grund: 2 Skivviss-Counter auf der Korp.",
    );
    expect(effects[0]).toMatchObject({ cardDefinitionId: 276, chips: ["Korp", "Automatisch"] });
    expect(formatChronicleEffectItems(event, "corp")[0]?.title).toBe(
      "Du: durch Skivviss zu Zugbeginn 2 zusätzliche Karten gezogen.",
    );
  });

  it("merges simple play credit effects into the played card entry", () => {
    const event = makeEvent("play_event", {
      actor: "runner",
      title: "Livewire's Contacts",
      cardDefinitionId: 309,
      resolvedEffects: [
        {
          effectId: 0,
          kind: "gain_credits",
          visibility: "public",
          side: "runner",
          amount: 3,
          sourceDefinitionId: 309,
          sourceTitle: "Livewire's Contacts",
          reason: "card_resolver",
        },
      ],
    });

    const item = formatChronicleEvent(event, "runner", {
      cardTitle: "Livewire's Contacts",
    });
    const effects = formatChronicleEffectItems(event, "runner");

    expect(item.title).toBe(
      "Du hast Livewire's Contacts gespielt und 3 Credits erhalten.",
    );
    expect(item.category).toBe("economy");
    expect(item.chips).toContain("Event");
    expect(item.chips).toContain("+3 Credits");
    expect(effects).toEqual([]);
  });

  it("shows the chosen Do the 'Drine damage amount in the chronicle", () => {
    const item = formatChronicleEvent(
      makeEvent("play_event", {
        actor: "runner",
        title: "Do the 'Drine",
        cardDefinitionId: 40,
        runnerEventAbility:
          "do_the_drine_unpreventable_core_damage_for_credits",
        xValue: 4,
        damageType: "core",
        damageAmount: 4,
        damageCannotBePrevented: true,
        cardsTrashed: 4,
        runnerMaxHandSizeAfter: 1,
        gainedCredits: 16,
        runnerCreditsAfter: 16,
      }),
      "runner",
    );

    expect(item.title).toBe(
      "Du hast Do the 'Drine gespielt: 4 Core Damage gewählt und 16 Credits erhalten.",
    );
    expect(item.description).toBe(
      "4 Karten wurden von der Hand in die Ablage bewegt; der Damage konnte nicht verhindert werden; Handlimit danach: 1.",
    );
    expect(item.category).toBe("danger");
    expect(item.importance).toBe("important");
    expect(item.chips).toEqual(
      expect.arrayContaining([
        "4 Core Damage",
        "+16 Credits",
        "4 Ablage",
        "Unverhinderbar",
      ]),
    );
  });

  it("merges simple play lose-credit effects into the played card entry", () => {
    const event = makeEvent("play_operation", {
      actor: "corp",
      title: "Closed Accounts",
      cardDefinitionId: 497,
      creditsLost: 7,
      runnerCreditsAfter: 0,
      resolvedEffects: [
        {
          effectId: 0,
          kind: "lose_credits",
          visibility: "public",
          side: "runner",
          amount: 7,
          sourceDefinitionId: 497,
          sourceTitle: "Closed Accounts",
          reason: "card_resolver",
        },
      ],
    });

    const item = formatChronicleEvent(event, "runner", {
      cardTitle: "Closed Accounts",
    });
    const effects = formatChronicleEffectItems(event, "runner");

    expect(item.title).toBe(
      "Die Korp hat Closed Accounts gespielt und Runner verliert 7 Credits.",
    );
    expect(item.category).toBe("danger");
    expect(item.chips).toEqual(
      expect.arrayContaining(["Operation", "Runner -7 Credits"]),
    );
    expect(effects).toEqual([]);
  });

  it("keeps add_tags in the played card entry and adds an explicit tag result", () => {
    const event = makeEvent("play_operation", {
      actor: "corp",
      title: "Datapool® by Zetatech",
      cardDefinitionId: 499,
      tagsAdded: 2,
      runnerTagsAfter: 3,
      resolvedEffects: [
        {
          effectId: 0,
          kind: "add_tags",
          visibility: "public",
          side: "runner",
          amount: 2,
          runnerTagsAfter: 3,
          sourceDefinitionId: 499,
          sourceTitle: "Datapool® by Zetatech",
          reason: "card_resolver",
        },
      ],
    });

    const item = formatChronicleEvent(event, "runner", {
      cardTitle: "Datapool® by Zetatech",
    });
    const effects = formatChronicleEffectItems(event, "runner");

    expect(item.title).toBe(
      "Die Korp hat Datapool® by Zetatech gespielt und Runner erhält 2 Tags.",
    );
    expect(item.category).toBe("danger");
    expect(item.chips).toEqual(
      expect.arrayContaining(["Operation", "+2 Tags"]),
    );
    expect(effects).toHaveLength(1);
    expect(effects[0]).toMatchObject({
      title: "Du: 2 Tags erhalten.",
      description: "Auslöser: Datapool® by Zetatech. Du hast jetzt 3 Tags.",
    });
  });

  it("keeps ordered Netwatch Credit Voucher effects and adds an explicit tag result", () => {
    const event = makeEvent("play_operation", {
      actor: "corp",
      title: "Netwatch Credit Voucher",
      cardDefinitionId: 505,
      tagsAdded: 1,
      runnerTagsAfter: 2,
      gainedCredits: 1,
      corpCreditsAfter: 6,
      resolvedEffects: [
        {
          effectId: 0,
          kind: "add_tags",
          visibility: "public",
          side: "runner",
          amount: 1,
          runnerTagsAfter: 2,
          sourceDefinitionId: 505,
          sourceTitle: "Netwatch Credit Voucher",
          reason: "card_resolver",
        },
        {
          effectId: 1,
          kind: "gain_credits",
          visibility: "public",
          side: "corp",
          amount: 1,
          sourceDefinitionId: 505,
          sourceTitle: "Netwatch Credit Voucher",
          reason: "card_resolver",
        },
      ],
    });

    const item = formatChronicleEvent(event, "runner", {
      cardTitle: "Netwatch Credit Voucher",
    });
    const effects = formatChronicleEffectItems(event, "runner");

    expect(item.title).toBe(
      "Die Korp hat Netwatch Credit Voucher gespielt und Runner erhält 1 Tag und Korp erhält 1 Credit.",
    );
    expect(item.title.indexOf("Runner erhält 1 Tag")).toBeLessThan(
      item.title.indexOf("Korp erhält 1 Credit"),
    );
    expect(item.category).toBe("danger");
    expect(item.chips).toEqual(
      expect.arrayContaining(["Operation", "+1 Tag", "+1 Credit"]),
    );
    expect(effects).toHaveLength(1);
    expect(effects[0]).toMatchObject({
      title: "Du: 1 Tag erhalten.",
      description: "Auslöser: Netwatch Credit Voucher. Du hast jetzt 2 Tags.",
    });
  });

  it("merges tagged Corp Operation damage effects into the played card entry", () => {
    for (const [title, cardDefinitionId, amount] of [
      ["Punitive Counterstrike", 513, 2],
      ["Scorched Earth", 514, 4],
      ["Urban Renewal", 519, 5],
    ] as const) {
      const event = makeEvent("play_operation", {
        actor: "corp",
        title,
        cardDefinitionId,
        damageResolved: true,
        damageType: "meat",
        damageAmount: amount,
        cardsTrashed: amount,
        resolvedEffects: [
          {
            effectId: 0,
            kind: "damage",
            visibility: "public",
            side: "runner",
            amount,
            damageType: "meat",
            cardsTrashed: amount,
            sourceDefinitionId: cardDefinitionId,
            sourceTitle: title,
            reason: "card_resolver",
          },
        ],
      });

      const item = formatChronicleEvent(event, "runner", { cardTitle: title });
      const effects = formatChronicleEffectItems(event, "runner");

      expect(item.title).toBe(
        `Die Korp hat ${title} gespielt und Runner erleidet ${amount} Meat Damage.`,
      );
      expect(item.category).toBe("danger");
      expect(item.chips).toEqual(
        expect.arrayContaining(["Operation", `${amount} Meat Damage`]),
      );
      expect(JSON.stringify(item)).not.toMatch(
        /grip|stack|cardInstances|privatePayload/,
      );
      expect(effects).toEqual([]);
    }
  });

  it("merges tagged activated meat-damage abilities into the ability entry", () => {
    for (const [title, cardDefinitionId, amount] of [
      ["Solo Squad", 554, 1],
      ["On-Call Solo Team", 420, 1],
      ["Strike Force Kali", 429, 2],
    ] as const) {
      const event = makeEvent("activated_card_ability", {
        actor: "corp",
        title,
        cardDefinitionId,
        cardImplementationAbility: "activated",
        damageResolved: true,
        damageType: "meat",
        damageAmount: amount,
        cardsTrashed: amount,
        resolvedEffects: [
          {
            effectId: 0,
            kind: "damage",
            visibility: "public",
            side: "runner",
            amount,
            damageType: "meat",
            cardsTrashed: amount,
            sourceDefinitionId: cardDefinitionId,
            sourceTitle: title,
            reason: "card_resolver",
          },
        ],
      });

      const item = formatChronicleEvent(event, "runner", { cardTitle: title });
      const effects = formatChronicleEffectItems(event, "runner");

      expect(item.title).toBe(
        `Die Korp hat ${title} genutzt und Runner erleidet ${amount} Meat Damage.`,
      );
      expect(item.title).not.toContain("gespielt");
      expect(item.category).toBe("danger");
      expect(item.chips).toEqual(
        expect.arrayContaining(["Ability", `${amount} Meat Damage`]),
      );
      expect(JSON.stringify(item)).not.toMatch(
        /grip|stack|cardInstances|privatePayload/,
      );
      expect(effects).toEqual([]);
    }
  });

  it("merges ordered Day Shift card resolver effects into the played card entry", () => {
    const event = makeEvent("play_operation", {
      actor: "corp",
      title: "Day Shift",
      cardDefinitionId: 500,
      drawnCards: 2,
      gainedCredits: 1,
      resolvedEffects: [
        {
          effectId: 0,
          kind: "draw_cards",
          visibility: "public",
          side: "corp",
          amount: 2,
          sourceDefinitionId: 500,
          sourceTitle: "Day Shift",
          reason: "card_resolver",
        },
        {
          effectId: 1,
          kind: "gain_credits",
          visibility: "public",
          side: "corp",
          amount: 1,
          sourceDefinitionId: 500,
          sourceTitle: "Day Shift",
          reason: "card_resolver",
        },
      ],
    });

    const item = formatChronicleEvent(event, "runner");
    const effects = formatChronicleEffectItems(event, "runner");

    expect(item.title).toBe(
      "Die Korp hat Day Shift gespielt und 2 Karten gezogen und 1 Credit erhalten.",
    );
    expect(item.title.indexOf("2 Karten gezogen")).toBeLessThan(
      item.title.indexOf("1 Credit erhalten"),
    );
    expect(item.chips).toEqual(
      expect.arrayContaining(["Operation", "2 Karten", "+1 Credit"]),
    );
    expect(JSON.stringify(item)).not.toContain("Jack 'n' Joe");
    expect(effects).toEqual([]);
  });

  it("merges Overtime Incentives action gain into the played operation entry", () => {
    const event = makeEvent("play_operation", {
      actor: "corp",
      title: "Overtime Incentives",
      cardDefinitionId: 509,
      aiReasonCode: "corp.operation.extra_actions",
      gainedActions: 2,
      resolvedEffects: [
        {
          effectId: 0,
          kind: "gain_actions",
          visibility: "public",
          side: "corp",
          amount: 2,
          sourceDefinitionId: 509,
          sourceTitle: "Overtime Incentives",
          reason: "card_resolver",
        },
      ],
    });

    const item = formatChronicleEvent(event, "runner");
    const effects = formatChronicleEffectItems(event, "runner");

    expect(item.title).toBe(
      "Der Korp-Bot hat Overtime Incentives gespielt und 2 zusätzliche Aktionen erhalten.",
    );
    expect(item.category).toBe("turn");
    expect(item.chips).toEqual(
      expect.arrayContaining(["Computer", "Operation", "+2 Aktionen"]),
    );
    expect(effects).toEqual([]);
  });

  it("merges ordered Night Shift card resolver effects into the played card entry", () => {
    const event = makeEvent("play_operation", {
      actor: "corp",
      title: "Night Shift",
      cardDefinitionId: 507,
      gainedCredits: 2,
      drawnCards: 1,
      resolvedEffects: [
        {
          effectId: 0,
          kind: "gain_credits",
          visibility: "public",
          side: "corp",
          amount: 2,
          sourceDefinitionId: 507,
          sourceTitle: "Night Shift",
          reason: "card_resolver",
        },
        {
          effectId: 1,
          kind: "draw_cards",
          visibility: "public",
          side: "corp",
          amount: 1,
          sourceDefinitionId: 507,
          sourceTitle: "Night Shift",
          reason: "card_resolver",
        },
      ],
    });

    const item = formatChronicleEvent(event, "runner");
    const effects = formatChronicleEffectItems(event, "runner");

    expect(item.title).toBe(
      "Die Korp hat Night Shift gespielt und 2 Credits erhalten und eine Karte gezogen.",
    );
    expect(item.title.indexOf("2 Credits erhalten")).toBeLessThan(
      item.title.indexOf("eine Karte gezogen"),
    );
    expect(item.chips).toEqual(
      expect.arrayContaining(["Operation", "+2 Credits", "Karte ziehen"]),
    );
    expect(effects).toEqual([]);
  });

  it("uses card resolver source titles when the play payload has no title", () => {
    const event = makeEvent("play_event", {
      actor: "runner",
      cardDefinitionId: 307,
      drawnCount: 3,
      resolvedEffects: [
        {
          effectId: 0,
          kind: "draw_cards",
          visibility: "public",
          side: "runner",
          amount: 3,
          sourceDefinitionId: 307,
          sourceTitle: "Jack 'n' Joe",
          reason: "card_resolver",
        },
      ],
    });

    const item = formatChronicleEvent(event, "corp");
    const effects = formatChronicleEffectItems(event, "corp");
    const serialized = JSON.stringify(item);

    expect(item.title).toBe(
      "Der Runner hat Jack 'n' Joe gespielt und 3 Karten gezogen.",
    );
    expect(serialized).toContain("Jack 'n' Joe");
    expect(serialized).toContain("3 Karten");
    expect(serialized).not.toContain("Score!");
    expect(serialized).not.toContain("Livewire");
    expect(effects).toEqual([]);
  });

  it("adds City Surveillance draw-tax details to card draw event chronicle entries", () => {
    const event = makeEvent("play_event", {
      actor: "runner",
      cardDefinitionId: 307,
      drawnCount: 3,
      citySurveillanceSourceCount: 1,
      citySurveillanceCreditsPaid: 2,
      citySurveillanceTagsAdded: 1,
      citySurveillanceTags: 1,
      runnerCreditsAfter: 0,
      runnerTagsAfter: 1,
      resolvedEffects: [
        {
          effectId: 0,
          kind: "draw_cards",
          visibility: "public",
          side: "runner",
          amount: 3,
          sourceDefinitionId: 307,
          sourceTitle: "Jack 'n' Joe",
          reason: "card_resolver",
        },
      ],
    });

    const item = formatChronicleEvent(event, "corp");
    const effects = formatChronicleEffectItems(event, "corp");

    expect(item.title).toBe(
      "Der Runner hat Jack 'n' Joe gespielt und 3 Karten gezogen.",
    );
    expect(item.description).toBe(
      "City Surveillance: Der Runner hat 2 Credits gezahlt und 1 Tag erhalten.",
    );
    expect(item.importance).toBe("important");
    expect(item.chips).toEqual(
      expect.arrayContaining(["City Surveillance", "-2 Credits", "+1 Tag"]),
    );
    expect(effects).toHaveLength(1);
    expect(effects[0]).toMatchObject({
      title: "Der Runner: 1 Tag erhalten.",
      description: "Auslöser: City Surveillance. Der Runner hat jetzt 1 Tag.",
      cardTitle: "City Surveillance",
    });
    expect(effects[0]?.cardDefinitionId).toBe(525);
  });

  it("adds City Surveillance draw-tax details to other runner draw card events", () => {
    const event = makeEvent("play_event", {
      actor: "runner",
      cardDefinitionId: 291,
      title: "Bodyweight™ Synthetic Blood",
      drawnCount: 5,
      citySurveillanceSourceCount: 1,
      citySurveillanceCreditsPaid: 5,
      citySurveillanceTagsAdded: 0,
      citySurveillanceTags: 0,
      runnerCreditsAfter: 1,
      runnerTagsAfter: 0,
      resolvedEffects: [
        {
          effectId: 0,
          kind: "draw_cards",
          visibility: "public",
          side: "runner",
          amount: 5,
          sourceDefinitionId: 291,
          sourceTitle: "Bodyweight™ Synthetic Blood",
          reason: "card_resolver",
        },
      ],
    });

    const item = formatChronicleEvent(event, "corp");

    expect(item.title).toBe(
      "Der Runner hat Bodyweight™ Synthetic Blood gespielt und 5 Karten gezogen.",
    );
    expect(item.description).toBe(
      "City Surveillance: Der Runner hat 5 Credits gezahlt und keinen Tag erhalten.",
    );
    expect(item.chips).toEqual(
      expect.arrayContaining(["City Surveillance", "-5 Credits", "Kein Tag"]),
    );
  });

  it("formats the actual City Surveillance Bodyweight sequence without duplicates or source confusion", () => {
    const bodyweight = makeEvent("play_event", {
      actor: "runner",
      cardDefinitionId: 291,
      title: "Bodyweight™ Synthetic Blood",
      drawCardsAmount: 5,
      drawnCount: 1,
      drawTaxSourceCount: 1,
      resolvedEffects: [
        {
          effectId: 0,
          kind: "draw_cards",
          visibility: "public",
          side: "runner",
          amount: 1,
          sourceDefinitionId: 291,
          sourceTitle: "Bodyweight™ Synthetic Blood",
          reason: "card_resolver",
        },
      ],
    });
    const paid = makeEvent("resolve_choice", {
      actor: "runner",
      aiReasonCode: "plan_first.engine_window",
      sourceDefinitionId: 525,
      drawTaxSourceCount: 1,
      drawTaxDecision: "pay",
      drawTaxCreditsPaid: 1,
      drawTaxTagsAdded: 0,
      runnerCreditsAfter: 2,
      runnerTagsAfter: 0,
    });
    const prevented = makeEvent("resolve_choice", {
      actor: "runner",
      aiReasonCode: "plan_first.engine_window",
      eventModificationDecision: "apply",
      eventModificationOutcome: "avoided",
      imminentEventType: "add_tag",
      originalAmount: 1,
      preventedTags: 1,
      finalAmount: 0,
      sourceDefinitionId: 373,
      eventModificationCauseDefinitionId: 525,
      sourceTrashed: true,
      trashedCardDefinitionId: 373,
      drawTaxSourceCount: 1,
      drawTaxDecision: "tag",
      drawTaxCreditsPaid: 0,
      drawTaxTagsAdded: 0,
    });
    const preventionOpened = makeEvent("resolve_choice", {
      actor: "runner",
      aiReasonCode: "plan_first.engine_window",
      sourceDefinitionId: 525,
      imminentEventType: "add_tag",
      imminentTagAmount: 1,
      eventModificationWindowOpened: true,
      candidateCount: 1,
      drawTaxSourceCount: 1,
      drawTaxDecision: "tag",
      drawTaxCreditsPaid: 0,
      drawTaxTagsAdded: 0,
    });
    const tagged = makeEvent("resolve_choice", {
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
    });

    const initialDraw = formatChronicleEvent(bodyweight, "corp");
    expect(initialDraw.title).toBe(
      "Der Runner hat Bodyweight™ Synthetic Blood gespielt und eine Karte gezogen.",
    );
    expect(initialDraw.description ?? "").not.toContain("City Surveillance");
    expect(formatChronicleEffectItems(bodyweight, "corp")).toEqual([]);
    expect(formatChronicleEvent(paid, "corp")).toMatchObject({
      title: "City Surveillance: Der Runner-Bot – 1 Credit bezahlt, 0 Tags erhalten.",
      cardDefinitionId: 525,
      cardTitle: "City Surveillance",
    });
    expect(formatChronicleEffectItems(paid, "corp")).toEqual([]);
    expect(withChroniclePresentationForTest(preventionOpened, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
    expect(formatChronicleEvent(preventionOpened, "corp").title).toBe("City Surveillance: Der Runner würde 1 Tag erhalten und wählt, ob er Tags vermeidet.");
    expect(formatChronicleEvent(prevented, "corp")).toMatchObject({
      title: "City Surveillance · Der Runner-Bot: Tag-Prävention mit Fall Guy – genutzt; 1 Tag verhindert, 0 Tags erhalten. Fall Guy wurde getrasht.",
      cardTitle: "Fall Guy",
      cardDefinitionId: 373,
    });
    expect(formatChronicleEvent(tagged, "corp")).toMatchObject({
      title: "City Surveillance: Der Runner-Bot – 0 Credits bezahlt, 1 Tag erhalten.",
      cardDefinitionId: 525,
      cardTitle: "City Surveillance",
    });
    expect(formatChronicleEffectItems(tagged, "corp")).toEqual([]);
    expect(withChroniclePresentationForTest(paid, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
    expect(withChroniclePresentationForTest(prevented, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
    expect(withChroniclePresentationForTest(tagged, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
  });

  it("names a lethal damage operation as the resulting flatline", () => {
    const event = makeEvent("play_operation", {
      actor: "corp",
      cardDefinitionId: 514,
      title: "Scorched Earth",
      damageResolved: true,
      damageType: "meat",
      damageAmount: 4,
      cardsTrashed: 0,
      flatline: true,
      runnerGripBefore: 3,
      runnerGripAfter: 0,
      gameEndReason: "flatline",
      resolvedEffects: [
        {
          effectId: 0,
          kind: "damage",
          visibility: "public",
          side: "runner",
          amount: 4,
          damageType: "meat",
          cardsTrashed: 0,
          sourceDefinitionId: 514,
          sourceTitle: "Scorched Earth",
          reason: "card_resolver",
        },
      ],
    });

    expect(formatChronicleEvent(event, "corp")).toMatchObject({
      title:
        "Du hast Scorched Earth gespielt und den Runner mit 4 Meat Damage flatlined.",
      category: "danger",
      importance: "critical",
    });
    expect(formatChronicleEvent(event, "corp").chips).toContain("Flatline");
  });

  it("merges activated card implementation credit effects with card context", () => {
    const event = makeEvent("activated_card_ability", {
      actor: "runner",
      title: "Newsgroup Filter",
      cardDefinitionId: 257,
      cardImplementationAbility: "activated",
      gainedCredits: 2,
      runnerCreditsAfter: 7,
      resolvedEffects: [
        {
          effectId: 0,
          kind: "gain_credits",
          visibility: "public",
          side: "runner",
          amount: 2,
          sourceDefinitionId: 257,
          sourceTitle: "Newsgroup Filter",
          reason: "card_resolver",
        },
      ],
    });

    const item = formatChronicleEvent(event, "runner");
    const effects = formatChronicleEffectItems(event, "runner");

    expect(item.title).toBe(
      "Du hast Newsgroup Filter genutzt und 2 Credits erhalten.",
    );
    expect(item.category).toBe("economy");
    expect(item.chips).toEqual(
      expect.arrayContaining(["Ability", "+2 Credits"]),
    );
    expect(effects).toEqual([]);
  });

  it("merges ESA Contract's native draw receipt without revealing either drawn card", () => {
    // Synthetic board, original Engine LegalAction and public opponent receipt.
    let state = createGameAfterSetup({
      seed: "chronicle-esa-private-draw",
      agendaPointsToWin: 99,
    });
    state = applyEngineAction(state, "corp", (action) => action.type === "mandatory_draw");
    state.corp.credits = 20;
    state.corp.clicks = 10;
    const sourceId = "chronicle-esa-source" as CardInstanceId;
    state.corp.servers.push({ id: "r1", kind: "remote", label: "Remote 1", ice: [], root: [sourceId] });
    state.cardInstances[sourceId] = {
      instanceId: sourceId, definitionId: 533, owner: "corp", controller: "corp",
      zone: { side: "corp", zone: "serverRoot", serverId: "r1" },
      faceup: true, rezzed: true, advancementCounters: 0, strengthModifier: 0,
    };
    const drawnIds = state.corp.rd.slice(0, 2);
    expect(drawnIds).toHaveLength(2);
    for (const [index, definitionId] of [588, 596].entries()) {
      const instanceId = drawnIds[index]!;
      state.cardInstances[instanceId] = { ...state.cardInstances[instanceId]!, definitionId };
    }
    state = applyEngineAction(state, "corp", (action) => action.type === "activated_card_ability" && action.payload?.cardId === sourceId);
    expect(state.corp.hq).toEqual(expect.arrayContaining(drawnIds));
    const receipt = state.eventLog.at(-1)!;
    const event = toPublicEventForSide(receipt, "runner");
    const item = formatChronicleEvent(event, "runner");
    const effects = formatChronicleEffectItems(event, "runner");
    expect(item.title).toBe("Die Korp hat ESA Contract genutzt und 2 Karten gezogen.");
    expect(item.cardDefinitionId).toBe(533);
    expect(item.chips).toEqual(expect.arrayContaining(["Ability", "2 Karten"]));
    const serialized = JSON.stringify([event.publicPayload, item, effects]);
    expect(serialized).not.toContain("Simple Agenda");
    expect(serialized).not.toContain("Simple Economy Operation");
    expect(serialized).not.toMatch(/\b(?:588|596)\b/);
    for (const id of drawnIds) expect(serialized).not.toContain(JSON.stringify(id));
    expect(effects).toEqual([]);
  });

  it("distinguishes Employee Empowerment optional start draw from its agenda action", () => {
    const optionalDraw = makeEvent("resolve_choice", {
      actor: "corp",
      sourceDefinitionId: 411,
      cardDefinitionId: 411,
      scoredAgendaStartDrawDecision: "draw",
      selectedAdditionalDrawCount: 1,
    });
    const skip = makeEvent("resolve_choice", {
      actor: "corp",
      sourceDefinitionId: 411,
      cardDefinitionId: 411,
      scoredAgendaStartDrawDecision: "skip",
      selectedAdditionalDrawCount: 0,
    });
    const action = makeEvent("activated_card_ability", {
      actor: "corp",
      title: "Employee Empowerment",
      cardDefinitionId: 411,
      cardImplementationAbility: "activated",
      drawnCards: 2,
      resolvedEffects: [
        {
          effectId: 0,
          kind: "draw_cards",
          visibility: "public",
          side: "corp",
          amount: 2,
          sourceDefinitionId: 411,
          sourceTitle: "Employee Empowerment",
          reason: "card_resolver",
        },
      ],
    });

    expect(formatChronicleEvent(optionalDraw, "runner").title).toBe(
      "Die Korp: für das Pflichtziehen mit Stärkung der Belegschaft 1 zusätzliche Karte gewählt.",
    );
    expect(formatChronicleEvent(skip, "runner").title).toBe(
      "Die Korp: auf das zusätzliche Ziehen durch Stärkung der Belegschaft verzichtet.",
    );
    expect(formatChronicleEvent(action, "runner").title).toBe(
      "Die Korp hat Employee Empowerment genutzt und 2 Karten gezogen.",
    );
  });

  it("merges activated economy ability effects with card context", () => {
    for (const [title, cardDefinitionId, amount] of [
      ["Marine Arcology", 418, 3],
      ["Political Overthrow", 422, 3],
      ["South African Mining Corp", 555, 6],
    ] as const) {
      const event = makeEvent("activated_card_ability", {
        actor: "corp",
        title,
        cardDefinitionId,
        cardImplementationAbility: "activated",
        gainedCredits: amount,
        corpCreditsAfter: 10 + amount,
        resolvedEffects: [
          {
            effectId: 0,
            kind: "gain_credits",
            visibility: "public",
            side: "corp",
            amount,
            sourceDefinitionId: cardDefinitionId,
            sourceTitle: title,
            reason: "card_resolver",
          },
        ],
      });

      const item = formatChronicleEvent(event, "runner", { cardTitle: title });
      const effects = formatChronicleEffectItems(event, "runner");

      expect(item.title).toBe(
        `Die Korp hat ${title} genutzt und ${amount} Credits erhalten.`,
      );
      expect(item.title).not.toContain("gespielt");
      expect(item.chips).toEqual(
        expect.arrayContaining(["Ability", `+${amount} Credits`]),
      );
      expect(effects).toEqual([]);
    }
  });

  it("shows Too Many Doors as paid by both sides after reveal", () => {
    const event = makeEvent("resolve_choice", {
      actor: "runner",
      sourceDefinitionId: 484,
      secretSpendRevealed: true,
      secretSpendCorp: 1,
      secretSpendRunner: 2,
      tooManyDoorsEndRun: true,
      corpCreditsAfter: 4,
      runnerCreditsAfter: 3,
    });

    const item = formatChronicleEvent(event, "runner");

    expect(item.title).toBe(
      "Too Many Doors aufgedeckt: Korp 1 Credit, Runner 2 Credits; Run beendet.",
    );
    expect(item.description).toBe(
      "Guthaben nach der Zahlung: Korp 4 Credits, Runner 3 Credits.",
    );
    expect(item.chips).toEqual(
      expect.arrayContaining(["Too Many Doors"]),
    );
  });

  it("merges Silicon Saloon Franchise native gain and draw in order without revealing the drawn card", () => {
    // Synthetic board, original Engine LegalAction and public opponent receipt.
    let state = createGameAfterSetup({
      seed: "chronicle-silicon-private-draw",
      agendaPointsToWin: 99,
    });
    state.corp.maxHandSize = 100;
    state = applyEngineAction(state, "corp", (action) => action.type === "mandatory_draw");
    state = applyEngineAction(state, "corp", (action) => action.type === "end_turn");
    state.runner.credits = 5;
    state.runner.clicks = 10;
    const sourceId = state.runner.grip[0]!;
    removeRunnerCardFromZones(state, sourceId);
    state.runner.rig.resources.push(sourceId);
    state.cardInstances[sourceId] = { ...state.cardInstances[sourceId]!, definitionId: 391, zone: { side: "runner", zone: "rig" }, faceup: true, rezzed: true };
    const drawnId = state.runner.stack[0]!;
    state.cardInstances[drawnId] = { ...state.cardInstances[drawnId]!, definitionId: 591 };
    state = applyEngineAction(state, "runner", (action) => action.type === "activated_card_ability" && action.payload?.cardId === sourceId);
    expect(state.runner.credits).toBe(6);
    expect(state.runner.grip).toContain(drawnId);
    const event = toPublicEventForSide(state.eventLog.at(-1)!, "corp");
    const item = formatChronicleEvent(event, "corp", { cardTitle: "Silicon Saloon Franchise" });
    const effects = formatChronicleEffectItems(event, "corp");
    expect(item.title).toBe("Der Runner hat Silicon Saloon Franchise genutzt und 1 Credit erhalten und eine Karte gezogen.");
    expect(item.title).not.toContain("gespielt");
    expect(item.title.indexOf("1 Credit erhalten")).toBeLessThan(item.title.indexOf("eine Karte gezogen"));
    expect(item.chips).toEqual(expect.arrayContaining(["Ability", "+1 Credit", "Karte ziehen"]));
    expect(item.cardDefinitionId).toBe(391);
    const serialized = JSON.stringify([event.publicPayload, item, effects]);
    expect(serialized).not.toContain("Simple Decoder");
    expect(serialized).not.toMatch(/\b591\b/);
    expect(serialized).not.toContain(JSON.stringify(drawnId));
    expect(effects).toEqual([]);
  });

  it("merges hosted-credit lifecycle effects into rez, install and score entries", () => {
    for (const [
      actionType,
      actor,
      title,
      cardDefinitionId,
      amount,
      expectedTitle,
    ] of [
      [
        "rez_ice",
        "corp",
        "BBS Whispering Campaign",
        521,
        16,
        "Die Korp hat BBS Whispering Campaign gerezzt und 16 Credits auf die Karte gelegt.",
      ],
      [
        "rez_ice",
        "corp",
        "Rockerboy Promotion",
        549,
        15,
        "Die Korp hat Rockerboy Promotion gerezzt und 15 Credits auf die Karte gelegt.",
      ],
      [
        "install_card",
        "runner",
        "Short-Term Contract",
        390,
        12,
        "Du hast Short-Term Contract im Rig installiert und 12 Credits auf die Karte gelegt.",
      ],
      [
        "score_agenda",
        "corp",
        "Corporate Coup",
        405,
        15,
        "Die Korp hat Corporate Coup gescored und 15 Credits auf die Karte gelegt.",
      ],
      [
        "score_agenda",
        "corp",
        "Political Coup",
        421,
        12,
        "Die Korp hat Political Coup gescored und 12 Credits auf die Karte gelegt.",
      ],
      [
        "rez_ice",
        "corp",
        "Braindance Campaign",
        523,
        12,
        "Die Korp hat Braindance Campaign gerezzt und 12 Credits auf die Karte gelegt.",
      ],
      [
        "rez_ice",
        "corp",
        "Holovid Campaign",
        538,
        12,
        "Die Korp hat Holovid Campaign gerezzt und 12 Credits auf die Karte gelegt.",
      ],
      [
        "score_agenda",
        "corp",
        "Detroit Police Contract",
        410,
        12,
        "Die Korp hat Detroit Police Contract gescored und 12 Credits auf die Karte gelegt.",
      ],
    ] as const) {
      const event = makeEvent(actionType, {
        actor,
        title,
        cardDefinitionId,
        hostedCreditsAdded: amount,
        hostedCreditsAfter: amount,
        resolvedEffects: [
          {
            effectId: 0,
            kind: "add_hosted_credits",
            visibility: "public",
            side: actor,
            amount,
            remainingCounters: amount,
            sourceDefinitionId: cardDefinitionId,
            sourceTitle: title,
            reason: "card_resolver",
          },
        ],
      });

      const item = formatChronicleEvent(event, "runner", { cardTitle: title });
      const effects = formatChronicleEffectItems(event, "runner");

      expect(item.title).toBe(expectedTitle);
      expect(item.chips).toEqual(
        expect.arrayContaining([`+${amount} Credits auf Karte`]),
      );
      expect(JSON.stringify(item)).not.toMatch(
        /"cardInstances"|"privatePayload"|"hq"|"rd"|"grip"|"stack"/,
      );
      expect(effects).toEqual([]);
    }
  });

  it("names Remote Facility's non-ICE rez and immediate action", () => {
    const event = makeEvent("rez_card", {
      actor: "corp",
      title: "Remote Facility",
      cardDefinitionId: 547,
      rezCostPaid: 5,
      resolvedEffects: [
        {
          effectId: 0,
          kind: "gain_actions",
          visibility: "public",
          side: "corp",
          amount: 1,
          sourceDefinitionId: 547,
          sourceTitle: "Remote Facility",
          reason: "card_resolver",
        },
      ],
    });

    const item = formatChronicleEvent(event, "runner", {
      cardTitle: "Remote Facility",
    });

    expect(item.title).toBe(
      "Die Korp hat Remote Facility gerezzt und 1 zusätzliche Aktion erhalten.",
    );
    expect(item.description).toBe("Rez-Kosten: 5 Credits.");
    expect(item.chips).toEqual(
      expect.arrayContaining(["Rez", "+1 Aktion", "5 Credits"]),
    );
    expect(formatChronicleEffectItems(event, "runner")).toEqual([]);
  });

  it("describes a rezzed card that shuffles itself into R&D", () => {
    const item = formatChronicleEvent(
      makeEvent("rez_card", {
        actor: "corp",
        title: "Bel-Digmo Antibody",
        cardDefinitionId: 112,
        sourceDefinitionId: 112,
        hiddenZoneBarrier: true,
        hiddenZoneAction: "shuffle_source_into_corp_rd",
        movedCardCount: 1,
      }),
      "runner",
    );

    expect(item.title).toBe(
      "Die Korp hat Bel-Digmo Antibody gerezzt und durch seine Fähigkeit in F&E gemischt.",
    );
    expect(item.chips).toEqual(
      expect.arrayContaining(["Rez", "Bel-Digmo Antibody", "F&E", "Gemischt"]),
    );
  });

  it("formats Corporate War score credit swings from score payload fields", () => {
    const success = formatChronicleEvent(
      makeEvent("score_agenda", {
        actor: "corp",
        title: "Corporate War",
        cardDefinitionId: 408,
        corporateWarThresholdMet: true,
        onScoreGainCredits: 12,
        corpCreditsAfter: 24,
      }),
      "runner",
      { cardTitle: "Corporate War" },
    );
    const miss = formatChronicleEvent(
      makeEvent("score_agenda", {
        actor: "corp",
        title: "Corporate War",
        cardDefinitionId: 408,
        corporateWarThresholdMet: false,
        onScoreGainCredits: 0,
        onScoreLostAllCredits: true,
        corpCreditsAfter: 0,
      }),
      "runner",
      { cardTitle: "Corporate War" },
    );

    expect(success.title).toBe(
      "Die Korp hat Corporate War gescored und 12 Credits erhalten.",
    );
    expect(success.category).toBe("economy");
    expect(success.chips).toEqual(
      expect.arrayContaining(["Score", "+12 Credits"]),
    );
    expect(miss.title).toBe(
      "Die Korp hat Corporate War gescored und alle Credits verloren.",
    );
    expect(miss.category).toBe("danger");
    expect(miss.chips).toEqual(
      expect.arrayContaining(["Score", "Alle Credits verloren"]),
    );
    expect(JSON.stringify([success, miss])).not.toMatch(
      /"cardInstances"|"privatePayload"|"hq"|"rd"|"grip"|"stack"/,
    );
  });

  it("merges score-agenda credit resolver effects into score entries", () => {
    const event = makeEvent("score_agenda", {
      actor: "corp",
      title: "Hostile Takeover",
      cardDefinitionId: 415,
      resolvedEffects: [
        {
          effectId: 0,
          kind: "gain_credits",
          visibility: "public",
          side: "corp",
          amount: 5,
          reason: "card_resolver",
          sourceDefinitionId: 415,
          sourceTitle: "Hostile Takeover",
        },
      ],
    });

    const item = formatChronicleEvent(event, "runner", {
      cardTitle: "Hostile Takeover",
    });
    const effects = formatChronicleEffectItems(event, "runner");

    expect(item.title).toBe(
      "Die Korp hat Hostile Takeover gescored und 5 Credits erhalten.",
    );
    expect(item.category).toBe("economy");
    expect(item.chips).toEqual(expect.arrayContaining(["Score", "+5 Credits"]));
    expect(effects).toEqual([]);
  });

  it("merges hosted-credit take effects into activated ability entries", () => {
    for (const [
      actor,
      title,
      cardDefinitionId,
      amount,
      remaining,
      expectedTitle,
    ] of [
      [
        "corp",
        "BBS Whispering Campaign",
        521,
        2,
        14,
        "Die Korp hat BBS Whispering Campaign genutzt und 2 Credits von der Karte genommen.",
      ],
      [
        "corp",
        "Rockerboy Promotion",
        549,
        3,
        12,
        "Die Korp hat Rockerboy Promotion genutzt und 3 Credits von der Karte genommen.",
      ],
      [
        "runner",
        "Short-Term Contract",
        390,
        2,
        10,
        "Du hast Short-Term Contract genutzt und 2 Credits von der Karte genommen.",
      ],
      [
        "corp",
        "Corporate Coup",
        405,
        3,
        12,
        "Die Korp hat Corporate Coup genutzt und 3 Credits von der Karte genommen.",
      ],
      [
        "corp",
        "Political Coup",
        421,
        3,
        9,
        "Die Korp hat Political Coup genutzt und 3 Credits von der Karte genommen.",
      ],
      [
        "runner",
        "Broker",
        366,
        6,
        0,
        "Du hast Broker genutzt und 6 Credits von der Karte genommen.",
      ],
      [
        "corp",
        "Department of Truth Enhancement",
        530,
        6,
        0,
        "Die Korp hat Department of Truth Enhancement genutzt und 6 Credits von der Karte genommen.",
      ],
    ] as const) {
      const event = makeEvent("activated_card_ability", {
        actor,
        title,
        cardDefinitionId,
        cardImplementationAbility: "activated",
        hostedCreditsTaken: amount,
        hostedCreditsAfter: remaining,
        gainedCredits: amount,
        resolvedEffects: [
          {
            effectId: 0,
            kind: "take_hosted_credits",
            visibility: "public",
            side: actor,
            amount,
            remainingCounters: remaining,
            sourceDefinitionId: cardDefinitionId,
            sourceTitle: title,
            reason: "card_resolver",
          },
        ],
      });

      const item = formatChronicleEvent(event, "runner", { cardTitle: title });
      const effects = formatChronicleEffectItems(event, "runner");

      expect(item.title).toBe(expectedTitle);
      expect(item.title).not.toContain("gespielt");
      expect(item.chips).toEqual(
        expect.arrayContaining([
          "Ability",
          `+${amount} Credits`,
          `${amount} Credits von Karte`,
          `${remaining} Credits übrig`,
        ]),
      );
      expect(effects).toEqual([]);
    }
  });

  it("does not repeat a Hidden-Bank activation as a generic redacted effect", () => {
    const event = makeEvent("activated_card_ability", {
      actor: "runner",
      title: "Swiss Bank Account",
      cardDefinitionId: 210,
      cardImplementationAbility: "activated",
      cardImplementationAbilityTiming: "runner_cost_penalty_support",
      sourceDefinitionId: 210,
      sourceTrashed: true,
      trashedCardDefinitionId: 210,
      gainedCredits: 6,
      paymentSupport: { gainEffectId: 0, paidCredits: 3 },
      resolvedEffects: [
        {
          effectId: 0,
          kind: "gain_credits",
          visibility: "hidden_info_barrier",
          side: "runner",
          amount: 6,
          sourceDefinitionId: 210,
          sourceTitle: "Swiss Bank Account",
          reason: "card_resolver",
        },
      ],
    });

    const item = formatChronicleEvent(event, "runner", {
      cardTitle: "Swiss Bank Account",
    });
    const effects = formatChronicleEffectItems(event, "runner");

    expect(item.title).toBe(
      "Du: 3 Credits bezahlt und Swiss Bank Account getrasht, um 6 Credits zu erhalten.",
    );
    expect(effects).toEqual([]);
  });

  it("merges Spinn Public Relations hosted-credit loading into activated ability entries", () => {
    const event = makeEvent("activated_card_ability", {
      actor: "corp",
      title: "Spinn Public Relations",
      cardDefinitionId: 556,
      cardImplementationAbility: "activated",
      hostedCreditsAdded: 3,
      hostedCreditsAfter: 3,
      resolvedEffects: [
        {
          effectId:
            0,
          kind: "add_hosted_credits",
          visibility: "public",
          side: "corp",
          amount: 3,
          remainingCounters: 3,
          sourceDefinitionId: 556,
          sourceTitle: "Spinn Public Relations",
          reason: "card_resolver",
        },
      ],
    });

    const item = formatChronicleEvent(event, "runner", {
      cardTitle: "Spinn Public Relations",
    });
    const effects = formatChronicleEffectItems(event, "runner");

    expect(item.title).toBe(
      "Die Korp hat Spinn Public Relations genutzt und 3 Credits auf die Karte gelegt.",
    );
    expect(item.title).not.toContain("gespielt");
    expect(item.chips).toEqual(
      expect.arrayContaining(["Ability", "+3 Credits auf Karte"]),
    );
    expect(effects).toEqual([]);
  });

  it("merges manual hosted-credit loading into activated ability entries", () => {
    for (const [actor, title, cardDefinitionId, expectedTitle] of [
      [
        "runner",
        "Broker",
        366,
        "Du hast Broker genutzt und 3 Credits auf die Karte gelegt.",
      ],
      [
        "corp",
        "Department of Truth Enhancement",
        530,
        "Die Korp hat Department of Truth Enhancement genutzt und 3 Credits auf die Karte gelegt.",
      ],
    ] as const) {
      const event = makeEvent("activated_card_ability", {
        actor,
        title,
        cardDefinitionId,
        cardImplementationAbility: "activated",
        hostedCreditsAdded: 3,
        hostedCreditsAfter: 3,
        resolvedEffects: [
          {
            effectId: 0,
            kind: "add_hosted_credits",
            visibility: "public",
            side: actor,
            amount: 3,
            remainingCounters: 3,
            sourceDefinitionId: cardDefinitionId,
            sourceTitle: title,
            reason: "card_resolver",
          },
        ],
      });

      const item = formatChronicleEvent(event, "runner", { cardTitle: title });
      const effects = formatChronicleEffectItems(event, "runner");

      expect(item.title).toBe(expectedTitle);
      expect(item.title).not.toContain("gespielt");
      expect(item.chips).toEqual(
        expect.arrayContaining(["Ability", "+3 Credits auf Karte"]),
      );
      expect(effects).toEqual([]);
    }
  });

  it("shows trash-on-empty for hosted-credit campaign and contract abilities", () => {
    const event = makeEvent("activated_card_ability", {
      actor: "runner",
      title: "Short-Term Contract",
      cardDefinitionId: 390,
      cardImplementationAbility: "activated",
      hostedCreditsTaken: 1,
      hostedCreditsAfter: 0,
      gainedCredits: 1,
      sourceTrashed: true,
      resolvedEffects: [
        {
          effectId:
            0,
          kind: "take_hosted_credits",
          visibility: "public",
          side: "runner",
          amount: 1,
          remainingCounters: 0,
          sourceDefinitionId: 390,
          sourceTitle: "Short-Term Contract",
          reason: "card_resolver",
        },
        {
          effectId:
            1,
          kind: "trash_source_when_empty",
          visibility: "public",
          side: "runner",
          amount: 1,
          sourceDefinitionId: 390,
          sourceTitle: "Short-Term Contract",
          reason: "card_resolver",
        },
      ],
    });

    const item = formatChronicleEvent(event, "corp", {
      cardTitle: "Short-Term Contract",
    });
    const effects = formatChronicleEffectItems(event, "corp");

    expect(item.title).toBe(
      "Der Runner hat Short-Term Contract genutzt und 1 Credit von der Karte genommen und Short-Term Contract getrasht.",
    );
    expect(item.chips).toEqual(
      expect.arrayContaining([
        "1 Credit von Karte",
        "0 Credits übrig",
        "Quelle getrasht",
      ]),
    );
    expect(effects).toEqual([]);
  });

  it("shows Loan from Chiba install credit gains as a public economy effect", () => {
    const items = formatChronicleEffectItems(
      makeEvent("install_card", {
        actor: "runner",
        title: "Loan from Chiba",
        cardDefinitionId: 380,
        resolvedEffects: [
          {
            effectId: 0,
            kind: "gain_credits",
            visibility: "public",
            side: "runner",
            amount: 12,
            sourceDefinitionId: 380,
            sourceTitle: "Loan from Chiba",
            reason: "card_resolver",
          },
        ],
      }),
      "runner",
    );

    expect(items).toHaveLength(1);
    expect(items[0]?.title).toBe(
      "Du: 12 Credits durch Loan from Chiba erhalten.",
    );
    expect(items[0]?.category).toBe("economy");
    expect(items[0]?.cardDefinitionId).toBe(380);
    expect(items[0]?.chips).toEqual(expect.arrayContaining(["+12 Credits"]));
  });

  it("shows Loan from Chiba leave-play payment and loss effects", () => {
    const paidItems = formatChronicleEffectItems(
      makeEvent("end_turn", {
        actor: "runner",
        cardDefinitionId: 380,
        title: "Loan from Chiba",
        resolvedEffects: [
          {
            effectId: 0,
            kind: "pay_credits_or_lose_game",
            visibility: "public",
            side: "runner",
            amount: 10,
            paidCredits: 10,
            gameLost: false,
            sourceDefinitionId: 380,
            sourceTitle: "Loan from Chiba",
            reason: "source_left_play",
          },
        ],
      }),
      "runner",
    );
    expect(paidItems[0]).toMatchObject({
      title: "Du: Loan from Chiba verlässt das Spiel. 10 Credits bezahlt.",
      importance: "important", category: "economy", cardDefinitionId: 380,
    });

    const lostItems = formatChronicleEffectItems(
      makeEvent("end_turn", {
        actor: "runner",
        cardDefinitionId: 380,
        title: "Loan from Chiba",
        resolvedEffects: [
          {
            effectId: 0,
            kind: "pay_credits_or_lose_game",
            visibility: "public",
            side: "runner",
            amount: 10,
            paidCredits: 0,
            gameLost: true,
            winner: "corp",
            sourceDefinitionId: 380,
            sourceTitle: "Loan from Chiba",
            reason: "source_left_play",
          },
        ],
      }),
      "runner",
    );
    expect(lostItems[0]).toMatchObject({
      title: "Du: Loan from Chiba verlässt das Spiel. Zahlung von 10 Credits nicht möglich. Spiel verloren.",
      importance: "critical", category: "danger", cardDefinitionId: 380,
    });
  });

  it("highlights stolen agendas with visible agenda points", () => {
    const item = formatChronicleEvent(
      makeEvent("steal_agenda", {
        actor: "runner",
        title: "Project Agenda",
        agendaPoints: 2,
      }),
      "runner",
      {
        cardTitle: "Project Agenda",
      },
    );

    expect(item.title).toBe(
      "Du hast Project Agenda gestohlen und 2 Agenda-Punkte erhalten.",
    );
    expect(item.category).toBe("agenda");
    expect(item.importance).toBe("critical");
    expect(item.chips).toContain("+2 Agenda");
  });

  it("names Red Herrings payments when a paid agenda steal resolves", () => {
    const item = formatChronicleEvent(
      makeEvent("steal_agenda", {
        actor: "runner",
        title: "Project Agenda",
        agendaPoints: 2,
        stealAdditionalCost: 5,
        stealCost: 5,
        stealCostSourceTitles: "Red Herrings",
      }),
      "runner",
      {
        cardTitle: "Project Agenda",
      },
    );

    expect(item.title).toBe(
      "Du hast Project Agenda gestohlen und 2 Agenda-Punkte erhalten und 5 Credits wegen Red Herrings bezahlt.",
    );
    expect(item.chips).toEqual(
      expect.arrayContaining(["+2 Agenda", "5 Credits", "Red Herrings"]),
    );
  });

  it("describes a Bizarre Encryption Scheme replacement without claiming a steal or agenda points", () => {
    const item = formatChronicleEvent(
      makeEvent("steal_agenda", {
        actor: "runner",
        title: "Hostile Takeover",
        serverLabel: "Remote 1",
        accessOrigin: "server_root",
        agendaAccessReplacement: "delay_score_until_runner_next_turn_start",
        delayedAgendaAccessScoreScheduled: true,
        delayedAgendaAccessSourceDefinitionId:
          563,
      }),
      "runner",
      {
        cardTitle: "Hostile Takeover",
      },
    );

    expect(item.title).toBe(
      "Du hast Hostile Takeover aus Remote 1 wegen Bizarre Encryption Scheme noch nicht gestohlen.",
    );
    expect(item.description).toBe(
      "Die Agenda bleibt im Fort; ihre Wertung ist bis zum Beginn des nächsten Runner-Zugs verzögert.",
    );
    expect(item.chips).toEqual(
      expect.arrayContaining([
        "Agenda",
        "Verzögert",
        "Remote 1",
        "Bizarre Encryption Scheme",
      ]),
    );
    expect(item.chips).not.toContain("+2 Agenda");
    expect(item.title).not.toContain("Agenda-Punkte erhalten");
  });

  it("names accessed cards when the access event reveals one", () => {
    const item = formatChronicleEvent(
      makeEvent("access_card", {
        actor: "runner",
        title: "Simple Economy Operation",
        serverLabel: "HQ",
      }),
      "runner",
      {
        cardTitle: "Simple Economy Operation",
      },
    );

    expect(item.title).toBe(
      "Du hast auf Simple Economy Operation in HQ zugegriffen.",
    );
    expect(item.cardTitle).toBe("Simple Economy Operation");
    expect(item.chips).toContain("HQ");
  });

  it("keeps the accessed server visible for access follow-up actions", () => {
    const steal = formatChronicleEvent(
      makeEvent("steal_agenda", {
        actor: "runner",
        title: "Project Agenda",
        agendaPoints: 2,
        serverLabel: "HQ",
      }),
      "runner",
      { cardTitle: "Project Agenda" },
    );
    const trash = formatChronicleEvent(
      makeEvent("trash_accessed_card", {
        actor: "runner",
        title: "PAD Campaign",
        serverLabel: "R&D",
      }),
      "runner",
      { cardTitle: "PAD Campaign" },
    );
    const done = formatChronicleEvent(
      makeEvent("decline_trash", {
        actor: "runner",
        serverLabel: "Archives",
      }),
      "runner",
    );

    expect(steal.title).toBe(
      "Du hast Project Agenda aus HQ gestohlen und 2 Agenda-Punkte erhalten.",
    );
    expect(trash.title).toBe("Du hast PAD Campaign aus F&E getrasht.");
    expect(done.title).toBe("Du hast den Archiv-Zugriff abgeschlossen.");
    expect(steal.chips).toContain("HQ");
    expect(trash.chips).toContain("F&E");
    expect(done.chips).toContain("Archiv");
  });

  it("describes public stack-search reveals with the selected card and destination", () => {
    const item = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "runner",
        hiddenZoneBarrier: true,
        hiddenZoneAction: "search_stack",
        searchReveal: "public",
        searchDestination: "grip",
        searchShuffleAfter: true,
        selectedCount: 1,
        cardDefinitionId: 248,
        title: "Jackhammer",
      }),
      "runner",
    );

    expect(item.title).toBe(
      "Du: Jackhammer aus dem Stack vorgezeigt und auf die Hand genommen.",
    );
    expect(item.category).toBe("card");
    expect(item.visibility).toBe("public");
    expect(item.cardDefinitionId).toBe(248);
    expect(item.chips).toEqual(expect.arrayContaining(["Jackhammer"]));
  });

  it("describes card-implementation stack-to-hand searches with the revealed selected card", () => {
    const item = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "runner",
        hiddenZoneBarrier: true,
        hiddenZoneAction: "p3_37_search_stack_to_grip",
        sourceDefinitionId: 326,
        selectedCount: 1,
        movedCardCount: 1,
        searchDestination: "runner_grip",
        publicRevealKind: "reveal",
        publicRevealDefinitionId: 251,
        cardDefinitionId: 251,
        shuffled: true,
        aiReasonCode: "runner_stack_search_program",
      }),
      "corp",
    );

    expect(item.title).toBe(
      "Der Runner-Bot: mit Temple Microcode Outlet Krash aus dem Stack vorgezeigt und auf die Hand genommen.",
    );
    expect(item.category).toBe("card");
    expect(item.visibility).toBe("public");
    expect(item.cardDefinitionId).toBe(251);
    expect(item.chips).toEqual(expect.arrayContaining(["Runner","Karte","Temple Microcode Outlet","Krash"]));
    expect(item.title).not.toContain("Entscheidung beantwortet");
  });

  it("redacts private card-implementation stack-to-hand searches", () => {
    const item = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "runner",
        hiddenZoneBarrier: true,
        hiddenZoneAction: "p3_37_search_stack_to_grip",
        sourceDefinitionId: 11030,
        selectedCount: 1,
        movedCardCount: 1,
        searchDestination: "runner_grip",
        shuffled: true,
        aiReasonCode: "runner_stack_search_card",
      }),
      "corp",
    );

    expect(item.title).toBe(
      "Der Runner-Bot: 1 Karte verdeckt aus dem Stack auf die Hand genommen.",
    );
    expect(item.category).toBe("hidden");
    expect(item.visibility).toBe("redacted");
    expect(item.cardDefinitionId).toBeUndefined();
    expect(JSON.stringify(item)).not.toContain("Mantis");
    expect(item.chips).toEqual([]);
  });

  it("names the public heap card returned by Gideon’s Pawnshop", () => {
    const event = makeEvent("resolve_choice", {
      actor: "runner",
      hiddenZoneBarrier: true,
      hiddenZoneAction: "p3_37_search_trash_to_grip",
      sourceDefinitionId: 301,
      selectedCount: 1,
      movedCardCount: 1,
      searchedZone: "runner_heap",
      searchDestination: "runner_grip",
      publicRevealKind: "reveal",
      publicRevealDefinitionId: 591,
      cardDefinitionId: 591,
      shufflePerformed: false,
      aiReasonCode: "runner_heap_search_card",
    });
    const item = formatChronicleEvent(event, "corp");

    expect(item.title).toBe(
      "Der Runner-Bot: mit Gideon’s Pawnshop Simple Decoder aus der Ablage auf die Hand genommen (1 Karte).",
    );
    expect(item.category).toBe("card");
    expect(item.importance).toBe("important");
    expect(item.visibility).toBe("public");
    expect(item.cardDefinitionId).toBe(591);
    expect(item.cardTitle).toBe("Simple Decoder");
    expect(item.chips).toEqual(expect.arrayContaining(["Gideon’s Pawnshop"]));
    expect(item.title).not.toContain("Entscheidung beantwortet");
    expect(withChroniclePresentationForTest(event, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
  });

  it("names the public heap card returned by Junkyard BBS", () => {
    const item = formatChronicleEvent(
      makeEvent("activated_card_ability", {
        actor: "runner",
        hiddenZoneBarrier: true,
        hiddenZoneAction: "p3_38_move_top_trash_to_grip",
        sourceDefinitionId: 377,
        cardDefinitionId: 377,
        returnedCardDefinitionId: 369,
        returnedCount: 1,
        sourceZone: "heap",
        destinationZone: "grip",
        returnedToGrip: true,
      }),
      "runner",
    );

    expect(item.title).toBe(
      "Du hast Junkyard BBS genutzt und Crash Everett, Inventive Fixer aus der Ablage auf die Hand genommen.",
    );
    expect(item.category).toBe("card");
    expect(item.importance).toBe("important");
    expect(item.visibility).toBe("public");
    expect(item.cardDefinitionId).toBe(
      369,
    );
    expect(item.cardTitle).toBe("Crash Everett, Inventive Fixer");
    expect(item.chips).toEqual(expect.arrayContaining([
      "Runner",
      "Junkyard BBS",
      "Ablage",
      "Hand",
      "Crash Everett, Inventive Fixer",
    ]));
  });

  it("describes Aujourd'Oui top-five program choices with revealed selected programs only", () => {
    const item = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "runner",
        hiddenZoneBarrier: true,
        hiddenZoneAction: "v1911_aujourdoui_top5",
        sourceDefinitionId: 363,
        selectedCount: 2,
        publicRevealKind: "reveal",
        publicRevealDefinitionId: 591,
        publicRevealDefinitionIds: "591,597",
        shuffled: true,
      }),
      "runner",
    );

    expect(item.title).toBe(
      "Du: mit Aujourd'Oui 2 Programme aus den obersten 5 Stack-Karten vorgezeigt und auf die Hand genommen: Simple Decoder, Simple Fracter.",
    );
    expect(item.category).toBe("card");
    expect(item.visibility).toBe("public");
    expect(item.cardDefinitionId).toBe(591);
    expect(item.chips).toEqual(expect.arrayContaining(["Aujourd’Oui"]));
  });

  it("describes Aujourd'Oui empty top-five choices with the required shuffle", () => {
    const item = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "runner",
        hiddenZoneBarrier: true,
        hiddenZoneAction: "v1911_aujourdoui_top5",
        sourceDefinitionId: 363,
        selectedCount: 0,
        shuffled: true,
      }),
      "runner",
    );

    expect(item.title).toBe(
      "Du: mit Aujourd'Oui keine Programme aus den obersten 5 Stack-Karten genommen.",
    );
    expect(item.category).toBe("card");
    expect(item.visibility).toBe("public");
    expect(item.chips).toEqual(expect.arrayContaining(["Aujourd’Oui"]));
  });

  it("describes hidden stack-search moves without leaking the selected card", () => {
    const item = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "runner",
        hiddenZoneBarrier: true,
        hiddenZoneAction: "search_stack",
        searchReveal: "hidden",
        searchDestination: "grip",
        selectedCount: 1,
        cardDefinitionId: 248,
        title: "Jackhammer",
      }),
      "corp",
    );

    expect(item.title).toBe(
      "Der Runner: 1 Karte verdeckt aus dem Stack auf die Hand genommen.",
    );
    expect(item.category).toBe("hidden");
    expect(item.visibility).toBe("redacted");
    expect(item.cardDefinitionId).toBeUndefined();
    expect(JSON.stringify(item)).not.toContain("Jackhammer");
    expect(item.chips).toEqual([]);
  });

  it("describes Trace start, bids, and outcome with public bid amounts", () => {
    const started = formatChronicleEvent(
      makeEvent("continue_run", {
        actor: "runner",
        encounterContinue: true,
        traceStarted: true,
        sourceDefinitionId: 461,
        traceLimit: 4,
      }),
      "runner",
      { cardTitle: "Hunter" },
    );
    const corpBid = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "corp",
        aiReasonCode: "corp.trace.bid",
        traceStep: "corp_bid",
        sourceDefinitionId: 461,
        traceLimit: 4,
        corpBid: 2,
        traceValue: 6,
        runnerLink: 0,
      }),
      "runner",
    );
    const runnerBid = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "runner",
        traceStep: "runner_bid",
        sourceDefinitionId: 461,
        traceLimit: 4,
        corpBid: 2,
        traceValue: 6,
        runnerLink: 0,
        runnerBid: 1,
        runnerStrength: 1,
        traceSuccessful: true,
        tagsAdded: 1,
      }),
      "runner",
    );

    expect(started.title).toBe(
      "Du hast mit Hunter einen Trace mit Limit 4 ausgelöst.",
    );
    expect(started.category).toBe("danger");
    expect(started.cardDefinitionId).toBe(461);
    expect(corpBid.title).toBe("Der Korp-Bot: im Trace 2 Credits geboten.");
    expect(corpBid.description).toBe("Trace-Wert: 6, Runner-Link: 0.");
    expect(corpBid.chips).toContain("Korp 2");
    expect(runnerBid.title).toBe(
      "Trace-Stärke 6 gegen Runner-Link 1: Trace erfolgreich; du hast 1 Tag erhalten.",
    );
    expect(runnerBid.description).toBe(
      "Gebote: Korp 2 Credits, Du 1 Credit. Endstand: Trace 6 gegen Runner-Stärke 1.",
    );
    expect(runnerBid.chips).toEqual(expect.arrayContaining(["Runner","Gefahr","Trace","Korp 2","Runner 1","6:1","Trace erfolgreich","+1 Tag"]));
  });

  it("shows Manhunt tag gain explicitly in the trace line and as its own chronicle item", () => {
    const event = makeEvent("resolve_choice", {
      actor: "runner",
      traceStep: "runner_bid",
      sourceDefinitionId: 108,
      corpBid: 0,
      traceValue: 6,
      runnerBid: 0,
      runnerStrength: 0,
      traceSuccessful: true,
      tagsAdded: 6,
      runnerTagsAfter: 6,
    });

    const runnerTrace = formatChronicleEvent(event, "runner");
    const runnerEffects = formatChronicleEffectItems(event, "runner");
    const corpEffects = formatChronicleEffectItems(event, "corp");

    expect(runnerTrace.title).toBe(
      "Trace-Stärke 6 gegen Runner-Link 0: Trace erfolgreich; du hast 6 Tags erhalten.",
    );
    expect(runnerEffects).toHaveLength(1);
    expect(runnerEffects[0]).toMatchObject({
      id: `${event.eventId}:tag-gain`,
      title: "Du: 6 Tags erhalten.",
      description: "Auslöser: Manhunt. Du hast jetzt 6 Tags.",
      cardDefinitionId: 108,
      cardTitle: "Manhunt",
      importance: "important",
      visibility: "public",
    });
    expect(runnerEffects[0]?.chips).toEqual(
      expect.arrayContaining([
        "Tag erhalten",
        "+6 Tags",
        "Jetzt 6 Tags",
        "Manhunt",
      ]),
    );
    expect(corpEffects[0]?.title).toBe("Der Runner: 6 Tags erhalten.");
  });

  it("describes trace base-link and post-bid link choices", () => {
    const baseLink = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "runner",
        traceStep: "base_link",
        sourceDefinitionId: 496,
        corpBid: 1,
        traceValue: 6,
        baseLinkUsed: true,
        traceBaseLinkSourceDefinitionId: 215,
        traceBaseLinkCostPaid: 0,
        baseLinkValue: 1,
        runnerLink: 1,
      }),
      "runner",
    );
    const postBidLink = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "runner",
        traceStep: "post_bid_link",
        eventModificationDecision: "apply",
        sourceDefinitionId: 496,
        postBidTraceLinkSourceDefinitionId: 215,
        postBidTraceLinkCostPaid: 1,
        runnerCreditsSpent: 1,
        traceBidsRevealed: true,
        postBidTraceLinkDelta: 1,
        postBidTraceLinkBonus: 1,
        corpBid: 1,
        traceValue: 6,
        runnerLink: 2,
        runnerBid: 4,
        runnerStrength: 6,
        traceSuccessful: false,
        tagsAdded: 0,
      }),
      "runner",
    );
    const postBidPass = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "runner",
        traceStep: "post_bid_link",
        sourceDefinitionId: 496,
        postBidTraceLinkBonus: 1,
        corpBid: 1,
        traceValue: 6,
        runnerLink: 2,
        runnerBid: 4,
        runnerStrength: 6,
        traceSuccessful: false,
      }),
      "runner",
    );

    expect(baseLink.title).toBe(
      "Du: Baedeker’s Net Map als Base Link 1 genutzt, 0 Credits bezahlt; Runner-Link 1.",
    );
    expect(baseLink.title).toContain("Runner-Link 1");
    expect(baseLink.chips).toEqual(
      expect.arrayContaining(["Baedeker’s Net Map"]),
    );
    expect(baseLink.title).not.toContain("Entscheidung beantwortet");
    expect(postBidLink.title).toContain("Trace-Stärke 6 gegen Runner-Link 6: Trace abgewehrt.");
    expect(postBidLink.title).toContain("Baedeker’s Net Map");
    expect(postBidLink.title).toContain("1 Credit");
    expect(postBidLink.description).toBe(
      "Gebote: Korp 1 Credit, Du 4 Credits. Endstand: Trace 6 gegen Runner-Stärke 6. Runner-Link: 2; Runner-Stärke: 6; Linkbonus insgesamt: 1.",
    );
    expect(postBidLink.chips).toEqual(
      expect.arrayContaining([
        "Trace",
        "Korp 1",
        "Runner 4",
        "6:6",
        "Trace abgewehrt",
      ]),
    );
    expect(postBidLink.title).not.toContain("Entscheidung beantwortet");
    expect(postBidPass.title).toBe(
      "Trace-Stärke 6 gegen Runner-Link 6: Trace abgewehrt.",
    );
    expect(postBidPass.description).toBe(
      "Gebote: Korp 1 Credit, Du 4 Credits. Endstand: Trace 6 gegen Runner-Stärke 6. Runner-Link: 2; Runner-Stärke: 6; Linkbonus insgesamt: 1.",
    );
  });

  it("keeps Cinderella trace outcome and break costs distinct", () => {
    const traceEvent = makeEvent("resolve_choice", {
      actor: "runner",
      traceStep: "runner_bid",
      sourceDefinitionId: 440,
      corpBid: 1,
      traceValue: 7,
      runnerBid: 0,
      runnerStrength: 0,
      traceSuccessful: true,
      traceSuccessEffect: "hardware_trash_meat_damage_end_run",
      traceHardware: {
        step: "noTarget", traceId: 1, runId: 1, serverId: "rd", subroutineIndex: 0,
        sourceDefinitionId: 440, printedDamageAmount: 2, damagePending: false,
      },
      damageResolved: true,
      damageAmount: 2,
      damageType: "meat",
      damageCannotBePrevented: true,
    });
    const trace = formatChronicleEvent(traceEvent, "runner");
    const traceEffects = formatChronicleEffectItems(traceEvent, "runner");
    const breakAction = formatChronicleEvent(
      makeEvent("break_subroutine", {
        actor: "runner",
        title: "Replicator",
        subroutineIndex: 0,
        targetIceTitle: "Cinderella",
        breakSubroutineBaseCost: 0,
      }),
      "runner",
    );

    expect(trace.title).toBe(
      "Trace-Stärke 7 gegen Runner-Link 0: Trace erfolgreich.",
    );
    expect(trace.description).toBe("Gebote: Korp 1 Credit, Du 0 Credits. Endstand: Trace 7 gegen Runner-Stärke 0.");
    expect(trace.chips).toEqual(expect.arrayContaining(["Runner","Gefahr","Trace","Korp 1","Runner 0","7:0","Trace erfolgreich"]));
    expect(traceEffects).toHaveLength(1);
    expect(traceEffects[0]).toMatchObject({
      cardDefinitionId: 440, cardTitle: "Aschenputtel",
      title: "Aschenputtel beendet den Run auf F&E. Es ist keine Hardware installiert. 2 nicht verhinderbarer Fleischschaden.",
    });
    expect(breakAction.title).toBe(
      "Du hast mit Replicator Subroutine 1 auf Cinderella gebrochen.",
    );
    expect(breakAction.description).toBe(
      "0 Credits: Subroutine 1 auf Cinderella gebrochen.",
    );
    expect(breakAction.chips).toEqual(
      expect.arrayContaining([
        "Subroutine 1",
        "0 Credits",
        "Replicator",
        "Cinderella",
      ]),
    );
  });

  it("describes Hacker Tracker, Fang 2.0 and Arasaka Owns You follow-up payloads", () => {
    const trace = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "runner",
        traceStep: "runner_bid",
        sourceDefinitionId: 453,
        corpBid: 6,
        traceValue: 11,
        runnerBid: 0,
        runnerStrength: 0,
        traceSuccessful: true,
        tagsAdded: 0,
        fangRunEnded: true,
        runnerRunEnded: true,
        runnerRunLockCreditCost: 2,
        hackerTrackerCountersAdded: 1,
      }),
      "runner",
    );
    const lockCleared = formatChronicleEvent(
      makeEvent("trigger_ability", {
        actor: "runner",
        abilityId: "pay_to_remove_run_lock",
        actionCostClicks: 1,
        runnerRunLockCreditCost: 2,
        runnerRunLockCleared: true,
      }),
      "runner",
    );
    const arasaka = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "runner",
        v1919RunnerEventAbility: "arasaka_owns_you_flatline_replacement",
        sourceDefinitionId: 290,
        originalAmount: 4,
        preventedAmount: 4,
        drawnCards: 4,
        removedTags: 2,
        coreDamageRemoved: 1,
        futureAgendaPointForfeitPending: 3,
      }),
      "runner",
      { cardTitle: "Arasaka Owns You" },
    );

    expect(trace.title).toContain("Fang 2.0 hat den Run beendet.");
    expect(trace.title).toContain("eine Aktion ausgeben und 2 Credits bezahlen");
    expect(trace.title).toContain("Hacker Tracker Central erhält 1 Credit");
    expect(lockCleared.title).toBe(
      "Du: 2 Credits bezahlt und die Run-Sperre entfernt.",
    );
    expect(arasaka.title).toBe(
      "Du: mit Arasaka Owns You 4 Schaden ersetzt; 4 Karten gezogen, 10 Credits erhalten, 2 Tags und 1 Core Damage entfernt. Die nächsten 3 Agendapunkte werden aufgegeben.",
    );
    expect(arasaka.importance).toBe("critical");
  });

  it("describes Fall Guy tag prevention during Marked Accounts access", () => {
    const event = makeEvent("resolve_choice", {
      actor: "runner",
      eventModificationDecision: "apply",
      eventModificationOutcome: "avoided",
      imminentEventType: "add_tag",
      originalAmount: 1,
      preventedTags: 1,
      finalAmount: 0,
      sourceDefinitionId: 373,
      sourceTrashed: true,
      trashedCardDefinitionId: 373,
      ambushDefinitionId: 63,
      eventModificationCauseDefinitionId: 63,
      accessEffectSourceDefinitionId: 63,
      accessedFromZone: "rd",
      hiddenZoneBarrier: true,
      hiddenZoneAction: "v1917_access_ambush",
    });

    const runnerItem = formatChronicleEvent(event, "runner");
    const corpItem = formatChronicleEvent(event, "corp");

    expect(runnerItem.title).toBe(
      "Marked Accounts · Du: Tag-Prävention mit Fall Guy – genutzt; 1 Tag verhindert, 0 Tags erhalten. Fall Guy wurde getrasht.",
    );
    expect(corpItem.title).toBe(
      "Marked Accounts · Der Runner: Tag-Prävention mit Fall Guy – genutzt; 1 Tag verhindert, 0 Tags erhalten. Fall Guy wurde getrasht.",
    );
    expect(runnerItem.category).toBe("danger");
    expect(runnerItem.importance).toBe("important");
    expect(runnerItem.cardDefinitionId).toBe(373);
    expect(runnerItem.chips).toEqual(
      expect.arrayContaining(["Fall Guy"]),
    );
    expect(runnerItem.title).not.toContain("Entscheidung beantwortet");
  });

  it("describes complex card payloads from the Originalset spot-check clearly", () => {
    const valuPak = formatChronicleEvent(
      makeEvent("play_event", {
        actor: "runner",
        cardDefinitionId: 329,
        title: "Valu-Pak Software Bundle",
        v1922RunnerEventAbility: "program_install_action_bundle",
        gainedActions: 5,
        temporaryProgramInstallCredits: 1,
        valuPakProgramInstallActionsRemaining: 5,
      }),
      "runner",
    );
    const edgerunner = formatChronicleEvent(
      makeEvent("play_operation", {
        actor: "corp",
        cardDefinitionId: 501,
        title: "Edgerunner, Inc., Temps",
        v1922CorpOperationAbility: "install_action_bundle",
        gainedActions: 3,
        edgerunnerTempsInstallActionsRemaining: 3,
      }),
      "runner",
    );
    const securityPurge = formatChronicleEvent(
      makeEvent("score_agenda", {
        actor: "corp",
        cardDefinitionId: 428,
        title: "Security Purge",
        agendaAbility: "agenda_purge",
        publicRevealDefinitionIds:
          "486,596,594",
        revealedCount: 3,
        revealedIceCount: 1,
        pendingTrashCount: 2,
        installedIceCount: 0,
        trashedCount: 0,
        agendaPurgeRunnerReviewOpened: true,
        agendaPurgeTargetChoiceOpened: false,
      }),
      "runner",
    );
    const securityPurgeReview = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "runner",
        sourceDefinitionId: 428,
        agendaAbility: "agenda_purge",
        hiddenZoneAction: "agenda_purge_runner_review_completed",
        publicRevealDefinitionIds:
          "486,596,594",
        revealedCount: 3,
        revealedIceCount: 1,
        pendingTrashCount: 2,
        installedIceCount: 0,
        trashedCount: 0,
        agendaPurgeRunnerReviewResolved: true,
        agendaPurgeTargetChoiceOpened: true,
      }),
      "runner",
    );
    const securityPurgeResolve = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "corp",
        sourceDefinitionId: 428,
        agendaAbility: "agenda_purge",
        hiddenZoneAction: "agenda_purge_install_targets",
        revealedCount: 3,
        revealedIceCount: 1,
        installedIceCount: 1,
        trashedCount: 2,
        agendaPurgeRunnerReviewResolved: true,
        agendaPurgeTargetChoiceResolved: true,
        publicRevealDefinitionIds:
          "486,596,594",
        installedIceDefinitionIds: "486",
        installedIceServerLabels: "R&D",
        trashedDefinitionIds: "596,594",
      }),
      "runner",
    );
    const securityPurgeNoIce = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "runner",
        sourceDefinitionId: 428,
        agendaAbility: "agenda_purge",
        hiddenZoneAction: "agenda_purge_runner_review_completed",
        publicRevealDefinitionIds:
          "596,594",
        revealedCount: 2,
        revealedIceCount: 0,
        installedIceCount: 0,
        trashedCount: 2,
        trashedDefinitionIds: "596,594",
        agendaPurgeRunnerReviewResolved: true,
        agendaPurgeTargetChoiceOpened: false,
        agendaPurgeTargetChoiceResolved: true,
      }),
      "runner",
    );
    const shield = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "runner",
        sourceDefinitionId: 273,
        title: "Shield",
        eventModificationDecision: "apply",
        preventedAmount: 2,
        damageAmount: 0,
      }),
      "runner",
    );
    const boardwalk = formatChronicleEvent(
      makeEvent("gain_credit", {
        actor: "runner",
        sourceDefinitionId: 220,
        title: "Boardwalk",
        v1921RunnerProgramAbility: "deterministic_die_probe",
        v1921DieRoll: 4,
      }),
      "runner",
    );
    const flak = formatChronicleEvent(
      makeEvent("break_subroutine", {
        actor: "runner",
        cardDefinitionId: 239,
        title: "Flak",
      }),
      "runner",
    );

    expect(valuPak.title).toBe(
      "Du hast Valu-Pak Software Bundle gespielt und 5 Programminstall-Aktionen erhalten.",
    );
    expect(valuPak.description).toBe(
      "1 temporärer Credit ist nur für Programminstallationen verfügbar.",
    );
    expect(valuPak.chips).toContain("+5 Aktionen");
    expect(edgerunner.title).toBe(
      "Die Korp hat Edgerunner, Inc., Temps gespielt und 3 Installaktionen erhalten.",
    );
    expect(edgerunner.chips).toContain("3 offen");
    expect(securityPurge.title).toBe(
      "Die Korp hat Security Purge gescored und 3 F&E-Karten aufgedeckt.",
    );
    expect(securityPurge.description).toContain(
      "Aufgedeckt: Tutor, Simple Economy Operation, Simple Economy Asset.",
    );
    expect(securityPurge.description).toContain(
      "Der Runner sieht die Karten an; erst nach seiner Bestätigung wird der Effekt fortgesetzt.",
    );
    expect(securityPurgeReview.title).toBe(
      "Security Purge: 3 Karten aufgedeckt, 1 ICE gefunden, 0 ICE installiert und gerezzt, 0 Karten getrasht. Aufgedeckt: Tutor, Simple Economy Operation, Simple Economy Asset.",
    );
    expect(securityPurgeReview.description).toContain(
      "Die Korp wählt jetzt die Zielserver für die gefundenen ICE.",
    );
    expect(securityPurgeResolve.title).toBe(
      "Security Purge: 3 Karten aufgedeckt, 1 ICE gefunden, 1 ICE installiert und gerezzt, 2 Karten getrasht. Aufgedeckt: Tutor, Simple Economy Operation, Simple Economy Asset.",
    );
    expect(securityPurgeResolve.description).toContain("Installiert und gerezzt: Tutor vor F&E.");
    expect(securityPurgeResolve.description).toContain("Offen getrasht: Simple Economy Operation, Simple Economy Asset.");
    expect(securityPurgeNoIce.title).toBe(
      "Security Purge: 2 Karten aufgedeckt, 0 ICE gefunden, 0 ICE installiert und gerezzt, 2 Karten getrasht. Aufgedeckt: Simple Economy Operation, Simple Economy Asset.",
    );
    expect(securityPurgeNoIce.description).toContain(
      "Offen getrasht: Simple Economy Operation, Simple Economy Asset.",
    );
    expect(shield.title).toBe("Du: mit Shield 2 Schaden verhindert; 0 Schaden bleibt übrig.");
    expect(shield.title).toContain("2 Schaden verhindert");
    expect(boardwalk.title).toBe(
      "Du hast Boardwalk aktiviert und eine 4 gewürfelt.",
    );
    expect(boardwalk.chips).toContain("Wurf 4");
    expect(flak.title).toBe("Du hast mit Flak eine Subroutine gebrochen.");
  });

  it("describes Project Zurich overadvance and recurring Corp start credits", () => {
    const scoreItem = formatChronicleEvent(
      makeEvent("score_agenda", {
        actor: "corp",
        cardDefinitionId: 66,
        title: "Project Zurich",
        agendaPoints: 2,
        projectZurichOveradvance: 4,
        overadvanceRecurringCredits: 2,
      }),
      "runner",
    );
    const startItems = formatChronicleEffectItems(
      makeEvent("end_turn", {
        actor: "runner",
        resolvedEffects: [
          {
            effectId: 0,
            kind: "gain_credits",
            visibility: "public",
            side: "corp",
            amount: 2,
            reason: "start_of_turn",
            sourceDefinitionId: 66,
            sourceTitle: "Project Zurich",
          },
        ],
      }),
      "runner",
    );

    expect(scoreItem.title).toBe(
      "Die Korp hat Project Zurich gescored und 2 Agenda-Punkte erhalten und 2 Credits zu Beginn jedes Korp-Zugs vorbereitet.",
    );
    expect(scoreItem.description).toBe(
      "Overadvance: 4 zusätzliche Advancement-Counter. Project Zurich gibt der Korp zu Beginn jedes ihrer Züge 2 Credits.",
    );
    expect(scoreItem.chips).toEqual(
      expect.arrayContaining([
        "Project Zurich",
        "Overadvance 4",
        "+2 Credits/Zug",
      ]),
    );
    expect(startItems[0]?.title).toBe("Die Korp: 2 Credits durch Project Zurich erhalten.");
    expect(startItems[0]?.chips).toEqual(
      expect.arrayContaining(["+2 Credits", "Automatisch"]),
    );
  });

  it("describes Corp advances as installations and developments without leaking hidden titles", () => {
    const hidden = formatChronicleEvent(
      makeEvent("advance_card", {
        actor: "corp",
        serverLabel: "Remote 2",
        redactedKind: "installed_card",
        cardDefinitionId: 588,
        title: "Simple Agenda",
      }),
      "runner",
      {
        cardTitle: "Simple Agenda",
        cardType: "agenda",
      },
    );
    const visibleAgenda = formatChronicleEvent(
      makeEvent("advance_card", {
        actor: "corp",
        serverLabel: "Remote 2",
      }),
      "runner",
      {
        cardTitle: "Hostile Takeover",
        cardType: "agenda",
      },
    );

    expect(hidden.title).toBe(
      "Die Korp hat eine Installation in Remote 2 ausgebaut.",
    );
    expect(hidden.visibility).toBe("redacted");
    expect(hidden.chips).toEqual(expect.arrayContaining([
      "Korp",
      "+1 Entwicklung",
      "Remote 2",
      "Verdeckt",
    ]));
    expect(hidden.cardDefinitionId).toBeUndefined();
    expect(JSON.stringify(hidden)).not.toContain("Simple Agenda");
    expect(visibleAgenda.title).toBe(
      "Die Korp hat das Projekt Hostile Takeover weiterentwickelt.",
    );
    expect(visibleAgenda.chips).toContain("+1 Entwicklung");
  });

  it("exposes action ordinal metadata only for entries that spent actions", () => {
    const paid = formatChronicleEvent(
      makeEvent("install_card", {
        actor: "corp",
        actionCostClicks: 1,
        turnActionOrdinalStart: 2,
        turnActionOrdinalEnd: 2,
        redactedKind: "installed_card",
      }),
      "runner",
    );
    const free = formatChronicleEvent(
      makeEvent("rez_ice", { actor: "corp" }),
      "runner",
    );
    const multi = formatChronicleEvent(
      makeEvent("purge_virus_counters", {
        actor: "corp",
        actionCostClicks: 3,
        purgedCounterType: "virus",
        purgedVirusCounters: 4,
        turnActionOrdinalStart: 1,
        turnActionOrdinalEnd: 3,
      }),
      "runner",
    );

    expect(paid.actionUse).toMatchObject({
      label: "2",
      title: "2. Aktion in diesem Zug",
      clicks: 1,
    });
    expect(free.actionUse).toBeUndefined();
    expect(multi.actionUse).toMatchObject({
      label: "1-3",
      title: "Aktionen 1 bis 3 in diesem Zug",
      clicks: 3,
    });
    expect(multi.title).toBe("Die Korp hat 4 Virus-Counter entfernt.");
    expect(multi.description).toBe("Kosten: 3 Aktionen; keine Credits.");
    expect(multi.chips).toEqual(
      expect.arrayContaining(["Purge", "3 Aktionen", "4 entfernt"]),
    );
  });

  it("describes Proteus Runner-virus purge and action-debt payments", () => {
    const purge = formatChronicleEvent(
      makeEvent("purge_runner_virus_counters", {
        actor: "corp",
        purgeModel: "future_action_debt",
        purgedCounterType: "runner_virus",
        purgedRunnerVirusCounters: 3,
        purgedCounterSummary: "corp:garbage=2;corp:highlighter=1",
        actionDebtAdded: 3,
        corpActionDebtTotalAfter: 3,
      }),
      "runner",
    );
    const ownPurge = formatChronicleEvent(
      makeEvent("purge_runner_virus_counters", {
        actor: "corp",
        purgedRunnerVirusCounters: 2,
        purgedCounterSummary: "corp:garbage=2",
        actionDebtAdded: 3,
      }),
      "corp",
    );
    const firstDebtAction = formatChronicleEvent(
      makeEvent("forgo_action", {
        actor: "corp",
        actionCostClicks: 1,
        turnActionOrdinalStart: 1,
        turnActionOrdinalEnd: 1,
        actionDebtPaid: 1,
        corpActionDebtTotalBefore: 3,
        corpActionDebtTotalAfter: 2,
      }),
      "runner",
    );
    const finalDebtAction = formatChronicleEvent(
      makeEvent("forgo_action", {
        actor: "corp",
        actionCostClicks: 1,
        turnActionOrdinalStart: 3,
        turnActionOrdinalEnd: 3,
        actionDebtPaid: 1,
        corpActionDebtTotalBefore: 1,
        corpActionDebtTotalAfter: 0,
      }),
      "runner",
    );

    expect(purge.title).toBe(
      "Die Korp hat 3 Runner-Virus-Counter entfernt und muss 3 Aktionen aussetzen.",
    );
    expect(purge.description).toBe(
      "Entfernt: 2 Garbage-Counter und 1 Highlighter-Counter. Die Korp muss dafür die nächsten 3 Aktionen aussetzen.",
    );
    expect(purge.chips).toEqual(
      expect.arrayContaining([
        "Runner-Virus-Purge",
        "3 Aktionen Schuld",
        "3 entfernt",
        "2 Garbage-Counter",
      ]),
    );
    expect(ownPurge.title).toBe(
      "Du hast 2 Runner-Virus-Counter entfernt und musst 3 Aktionen aussetzen.",
    );
    expect(ownPurge.description).toBe(
      "Entfernt: 2 Garbage-Counter. Du musst dafür die nächsten 3 Aktionen aussetzen.",
    );
    expect(firstDebtAction.title).toBe("Die Korp setzt Aktion 1 von 3 aus.");
    expect(firstDebtAction.description).toBe(
      "Aktionsschuld: noch 2 Aktionen offen.",
    );
    expect(firstDebtAction.actionUse).toMatchObject({
      label: "1",
      title: "1. Aktion in diesem Zug",
      clicks: 1,
    });
    expect(firstDebtAction.chips).toEqual(
      expect.arrayContaining(["Aktionsschuld", "Ausgesetzt", "1/3", "2 offen"]),
    );
    expect(finalDebtAction.title).toBe("Die Korp setzt Aktion 3 von 3 aus.");
    expect(finalDebtAction.description).toBe(
      "Die Aktionsschuld ist vollständig abgetragen.",
    );
    expect(finalDebtAction.actionUse).toMatchObject({
      label: "3",
      title: "3. Aktion in diesem Zug",
    });
    expect(finalDebtAction.chips).toContain("Schuld beglichen");
  });

  it("derives chronicle action numbers across extra actions when payload ordinals reset", () => {
    const events = [
      makeEvent("gain_credit", {
        actor: "corp",
        eventId: 2,
        actionCostClicks: 1,
        turnActionOrdinalStart: 1,
        turnActionOrdinalEnd: 1,
      }),
      makeEvent("gain_credit", {
        actor: "corp",
        eventId: 3,
        actionCostClicks: 1,
        turnActionOrdinalStart: 2,
        turnActionOrdinalEnd: 2,
      }),
      makeEvent("play_operation", {
        actor: "corp",
        eventId: 107,
        actionCostClicks: 1,
        turnActionOrdinalStart: 3,
        turnActionOrdinalEnd: 3,
        cardDefinitionId: 509,
        title: "Overtime Incentives",
      }),
      makeEvent("gain_credit", {
        actor: "corp",
        eventId: 108,
        actionCostClicks: 1,
        turnActionOrdinalStart: 2,
        turnActionOrdinalEnd: 2,
      }),
      makeEvent("gain_credit", {
        actor: "corp",
        eventId: 109,
        actionCostClicks: 1,
        turnActionOrdinalStart: 3,
        turnActionOrdinalEnd: 3,
      }),
    ].map((event) => ({
      ...event,
      stateVersionBefore: event.eventId - 1,
      stateVersionAfter: event.eventId,
    }));
    const actionUseByEventId = chronicleActionUseByEventId(events);
    const firstExtraActionUse = actionUseByEventId[108];
    const secondExtraActionUse = actionUseByEventId[109];
    expect(firstExtraActionUse).toBeDefined();
    expect(secondExtraActionUse).toBeDefined();
    const firstExtra = formatChronicleEvent(events[3]!, "runner", {
      actionUse: firstExtraActionUse ?? null,
    });
    const secondExtra = formatChronicleEvent(events[4]!, "runner", {
      actionUse: secondExtraActionUse ?? null,
    });

    expect(actionUseByEventId[107]).toMatchObject({
      label: "3",
      title: "3. Aktion in diesem Zug",
    });
    expect(firstExtra.actionUse).toMatchObject({
      label: "4",
      title: "4. Aktion in diesem Zug",
    });
    expect(secondExtra.actionUse).toMatchObject({
      label: "5",
      title: "5. Aktion in diesem Zug",
    });
  });

  it("shows turn numbers for turn entries when provided by context", () => {
    const runnerTurnEnd = formatChronicleEvent(
      makeEvent("end_turn", {
        actor: "runner",
      }),
      "runner",
      { turnNumber: 6 },
    );
    const corpMandatoryDraw = formatChronicleEvent(
      makeEvent("mandatory_draw", {
        actor: "corp",
      }),
      "runner",
      { turnNumber: 5 },
    );

    expect(runnerTurnEnd.title).toBe(
      "Du hast den Zug beendet (Zug 6 - Runner).",
    );
    expect(runnerTurnEnd.chips).toContain("Zug 6 - Runner");
    expect(runnerTurnEnd.groupLabel).toBe("Zug 6 - Runner");
    expect(corpMandatoryDraw.chips).toContain("Zug 5 - Korp");
    expect(corpMandatoryDraw.groupLabel).toBe("Zug 5 - Korp");
  });

  it("counts Korp and Runner turns as one shared sequence", () => {
    const events = [
      makeEvent("mandatory_draw", {
        actor: "corp",
        eventId: 110,
      }),
      makeEvent("gain_credit", { actor: "corp", eventId: 111 }),
      makeEvent("end_turn", { actor: "corp", eventId: 112 }),
      makeEvent("resolve_choice", {
        actor: "corp",
        eventId: 113,
        nextTurnSide: "runner",
        discardResolved: true,
        hiddenZoneAction: "discard_phase",
      }),
      makeEvent("draw_card", { actor: "runner", eventId: 114, amount: 1 }),
      makeEvent("play_event", {
        actor: "runner",
        eventId: 115,
        cardDefinitionId: 298,
      }),
      makeEvent("resolve_choice", {
        actor: "corp",
        eventId: 116,
        v1922RunnerEventAbility: "force_rez_or_trash_ice",
      }),
      makeEvent("end_turn", { actor: "runner", eventId: 117 }),
      makeEvent("resolve_choice", {
        actor: "runner",
        eventId: 118,
        nextTurnSide: "corp",
        discardResolved: true,
        hiddenZoneAction: "discard_phase",
      }),
      makeEvent("mandatory_draw", {
        actor: "corp",
        eventId: 119,
      }),
      makeEvent("end_turn", { actor: "corp", eventId: 120, nextTurnSide: "runner" }),
      makeEvent("end_turn", { actor: "runner", eventId: 121, nextTurnSide: "corp" }),
    ];
    const turnNumbers = chronicleTurnNumberByEventId(events);
    const turnSides = chronicleTurnSideByEventId(events);

    expect(turnNumbers).toMatchObject({
      110: 1,
      112: 1,
      113: 1,
      114: 2,
      115: 2,
      116: 2,
      117: 2,
      118: 2,
      119: 3,
      120: 3,
      121: 4,
    });
    expect(turnSides[116]).toBe("runner");

    expect(turnSides[117]).toBe("runner");
  });

  it("groups start-turn effects carried by discard resolution under the next turn", () => {
    const discardEvent = makeEvent("resolve_choice", {
      actor: "runner",
      discardResolved: true,
      hiddenZoneAction: "discard_phase",
      nextTurnSide: "corp",
      resolvedEffects: [
        {
          atTurnStart: true,
          effectId: 0,
          kind: "draw_cards",
          visibility: "public",
          side: "corp",
          amount: 3,
          reason: "start_of_turn",
          sourceDefinitionId: 276,
          sourceTitle: "Skivviss",
        },
      ],
    });
    const skivvissItem = formatChronicleEffectItems(discardEvent, "runner")[0];

    expect(skivvissItem?.title).toBe(
      "Die Korp: durch Skivviss zu Zugbeginn 3 zusätzliche Karten gezogen.",
    );
    expect(
      skivvissItem
        ? chronicleStartTurnEffectGroupFromEvent(discardEvent, 30, skivvissItem)
        : null,
    ).toEqual({ label: "Zug 31 - Korp", kind: "corp" });
  });

  it("formats resolved automatic effects as separate chronicle items", () => {
    const items = formatChronicleEffectItems(
      makeEvent("continue_run", {
        actor: "runner",
        result: "ended",
        resolvedEffects: [
          {
            effectId: 0,
            kind: "gain_credits",
            visibility: "public",
            side: "corp",
            amount: 2,
            sourceDefinitionId: 583,
            sourceTitle: "Tokyo-Chiba Infighting",
            serverLabel: "Remote 1",
            reason: "unsuccessful_run",
          },
        ],
      }),
      "corp",
    );

    expect(items).toHaveLength(1);
    expect(items[0]?.title).toBe(
      "Du: 2 Credits durch Tokyo-Chiba Infighting erhalten.",
    );
    expect(items[0]?.category).toBe("economy");
    expect(items[0]?.cardDefinitionId).toBe(
      583,
    );
    expect(items[0]?.cardTitle).toBe("Tokyo-Chiba Infighting");
    expect(items[0]?.chips).toContain("+2 Credits");
  });

  it("shows Quest for Cattekin die rolls and outcomes for start-turn effects", () => {
    const items = formatChronicleEffectItems(
      makeEvent("end_turn", {
        actor: "corp",
        resolvedEffects: [
          {
            effectId: 0,
            kind: "counter_change",
            visibility: "public",
            side: "runner",
            amount: 0,
            reason: "start_of_turn",
            sourceDefinitionId: 384,
            sourceTitle: "Quest for Cattekin",
            dieRoll: 4,
            randomEffectOutcome: "no_effect",
          },
          {
            effectId: 1,
            kind: "damage",
            visibility: "public",
            side: "runner",
            amount: 1,
            reason: "start_of_turn",
            sourceDefinitionId: 384,
            sourceTitle: "Quest for Cattekin",
            dieRoll: 1,
            randomEffectOutcome: "core_damage",
            damageCannotBePrevented: true,
            damageType: "core",
          },
          {
            effectId: 2,
            kind: "damage",
            visibility: "public",
            side: "runner",
            amount: 1,
            reason: "start_of_turn",
            sourceDefinitionId: 384,
            sourceTitle: "Quest for Cattekin",
            dieRoll: 2,
            randomEffectOutcome: "net_damage",
            damageCannotBePrevented: true,
            damageType: "net",
          },
          {
            effectId: 3,
            kind: "gain_actions",
            visibility: "public",
            side: "runner",
            amount: 1,
            reason: "start_of_turn",
            sourceDefinitionId: 384,
            sourceTitle: "Quest for Cattekin",
            dieRoll: 6,
            randomEffectOutcome: "permanent_action",
            sourceTrashed: true,
            permanentActionGain: true,
          },
        ],
      }),
      "runner",
    );

    expect(items.map((item) => item.title)).toEqual([
      "Quest for Cattekin: Wurf 4 – kein weiterer Effekt.",
      "Du: Quest for Cattekin: Wurf 1 – 1 Hirnschaden erlitten.",
      "Du: Quest for Cattekin: Wurf 2 – 1 Netzwerkschaden erlitten.",
      "Du: Quest for Cattekin: Wurf 6 – dauerhaft 1 zusätzliche Aktion erhalten.",
    ]);
    expect(items.map(item => item.cardDefinitionId)).toEqual([384, 384, 384, 384]);
    expect(items[1]?.description).toBe(
      "Der Schaden von Quest for Cattekin kann nicht verhindert werden.",
    );
    expect(items[3]?.description).toBe(
      "Quest for Cattekin wurde getrasht. Die zusätzliche Aktion gilt ab diesem und in allen folgenden Runner-Zügen.",
    );
  });

  it("shows Omnitech Spinal Tap start-turn die rolls and groups them under the Runner turn", () => {
    const sourceDefinitionId = 52;
    const sourceTitle = 'Omnitech "Spinal Tap" Cybermodem';
    const damageEvent = makeEvent("end_turn", {
      actor: "corp",
      eventId: 122,
      nextTurnSide: "runner",
      resolvedEffects: [
        {
          atTurnStart: true,
          effectId: 0,
          kind: "damage",
          visibility: "public",
          side: "runner",
          amount: 2,
          reason: "start_of_turn",
          sourceDefinitionId,
          sourceTitle,
          dieRoll: 1,
          randomEffectOutcome: "core_damage",
          damageCannotBePrevented: true,
          damageType: "core",
        },
      ],
    });
    const noEffectEvent = makeEvent("end_turn", {
      actor: "corp",
      eventId: 123,
      nextTurnSide: "runner",
      resolvedEffects: [
        {
          atTurnStart: true,
          effectId: 0,
          kind: "counter_change",
          visibility: "public",
          side: "runner",
          amount: 0,
          reason: "start_of_turn",
          sourceDefinitionId,
          sourceTitle,
          dieRoll: 4,
          randomEffectOutcome: "no_effect",
        },
      ],
    });

    const damageItem = formatChronicleEffectItems(damageEvent, "runner")[0];
    const noEffectItem = formatChronicleEffectItems(noEffectEvent, "runner")[0];

    expect(damageItem?.title).toBe(
      'Du: Omnitech "Spinal Tap" Cybermodem: Wurf 1 – 2 Hirnschaden erlitten.',
    );
    expect(damageItem?.description).toBe(
      'Der Schaden von Omnitech "Spinal Tap" Cybermodem kann nicht verhindert werden.',
    );
    expect(damageItem).toMatchObject({ cardDefinitionId: 52, importance: "critical" });
    expect(damageItem?.chips).toContain("2 Hirnschaden");
    expect(
      damageItem
        ? chronicleStartTurnEffectGroupFromEvent(damageEvent, 11, damageItem)
        : null,
    ).toEqual({ label: "Zug 12 - Runner", kind: "runner" });
    expect(noEffectItem).toMatchObject({
      title: 'Omnitech "Spinal Tap" Cybermodem: Wurf 4 – kein weiterer Effekt.',
      cardDefinitionId: 52, category: "card",
    });
    expect(
      noEffectItem
        ? chronicleStartTurnEffectGroupFromEvent(
            noEffectEvent,
            11,
            noEffectItem,
          )
        : null,
    ).toEqual({ label: "Zug 12 - Runner", kind: "runner" });
  });

  it("formats auto-rezzed region effects", () => {
    const items = formatChronicleEffectItems(
      makeEvent("install_card", {
        actor: "corp",
        resolvedEffects: [
          {
            effectId: 0,
            kind: "rez_card",
            visibility: "public",
            side: "corp",
            cardDefinitionId: 583,
            cardTitle: "Tokyo-Chiba Infighting",
            sourceDefinitionId: 583,
            sourceTitle: "Tokyo-Chiba Infighting",
            reason: "region_install",
          },
        ],
      }),
      "corp",
    );

    expect(items[0]?.title).toBe(
      "Tokyo-Chiba Infighting wurde automatisch gerezzt.",
    );
    expect(items[0]?.importance).toBe("important");
    expect(items[0]?.chips).toContain("Automatisch");
  });

  it("formats generic rez-on-install effects", () => {
    const items = formatChronicleEffectItems(
      makeEvent("install_card", {
        actor: "corp",
        resolvedEffects: [
          {
            effectId: 0,
            kind: "rez_card",
            visibility: "public",
            side: "corp",
            cardDefinitionId: 573,
            cardTitle: "Namatoki Plaza",
            sourceDefinitionId: 573,
            sourceTitle: "Namatoki Plaza",
            reason: "install_rez",
          },
        ],
      }),
      "runner",
    );

    expect(items[0]?.title).toBe("Namatoki Plaza wurde automatisch gerezzt.");
    expect(items[0]?.importance).toBe("important");
    expect(items[0]?.visibility).toBe("public");
    expect(items[0]?.chips).toContain("Automatisch");
    expect(items[0]?.cardDefinitionId).toBe(573);
  });

  it("formats region replacement trash effects without leaking hidden old names", () => {
    const visibleItems = formatChronicleEffectItems(
      makeEvent("install_card", {
        actor: "corp",
        resolvedEffects: [
          {
            effectId: 0,
            kind: "trash_card",
            visibility: "public",
            side: "corp",
            reason: "region_limit",
            cardDefinitionId: 567,
            cardTitle: "Crystal Palace Station Grid",
            sourceDefinitionId: 577,
            sourceTitle: "Paris City Grid",
            serverLabel: "Remote 1",
          },
        ],
      }),
      "corp",
    );
    expect(visibleItems[0]?.title).toBe(
      "Crystal Palace Station Grid wurde durch Paris City Grid ins Archiv gelegt.",
    );
    expect(visibleItems[0]?.chips).toContain("Region");

    const hiddenItems = formatChronicleEffectItems(
      makeEvent("install_card", {
        actor: "corp",
        resolvedEffects: [
          {
            effectId: 0,
            kind: "trash_card",
            visibility: "public",
            side: "corp",
            reason: "region_limit",
            redactedKind: "installed_card",
            cardDefinitionId: 567,
            cardTitle: "Crystal Palace Station Grid",
            sourceDefinitionId: 577,
            sourceTitle: "Paris City Grid",
            serverLabel: "Remote 1",
          },
        ],
      }),
      "runner",
    );
    expect(hiddenItems[0]?.title).toBe(
      "Eine vorhandene Region wurde durch Paris City Grid ins Archiv gelegt.",
    );
    expect(JSON.stringify(hiddenItems)).not.toContain(
      "Crystal Palace Station Grid",
    );
    expect(JSON.stringify(hiddenItems)).not.toContain(
      567,
    );
  });

  it("formats self-trash effects without repeating the source card name", () => {
    const items = formatChronicleEffectItems(
      makeEvent("start_run", {
        actor: "runner",
        resolvedEffects: [
          {
            effectId: 0,
            kind: "trash_source",
            visibility: "public",
            side: "runner",
            sourceDefinitionId: 396,
            sourceTitle: "Top Runners' Conference",
            reason: "run_start",
          },
        ],
      }),
      "runner",
    );

    expect(items[0]?.title).toBe(
      "Top Runners' Conference wurde wegen des Runstarts getrasht.",
    );
    expect(items[0]?.chips).toContain("Automatisch");
  });

  it("redacts automatic hidden card movements before titles and card fields are exposed", () => {
    const hiddenBarrierItems = formatChronicleEffectItems(
      makeEvent("install_card", {
        actor: "corp",
        resolvedEffects: [
          {
            effectId: 0,
            kind: "trash_card",
            visibility: "hidden_info_barrier",
            side: "corp",
            cardDefinitionId: 588,
            cardTitle: "Simple Agenda",
            sourceDefinitionId: 11032,
            sourceTitle: "Secret Region Upgrade",
            redactedKind: "region_replacement",
          },
        ],
      }),
      "runner",
    );
    const privateSideItems = formatChronicleEffectItems(
      makeEvent("end_turn", {
        actor: "runner",
        resolvedEffects: [
          {
            effectId: 0,
            kind: "trash_card",
            visibility: "private_to_side",
            side: "runner",
            cardDefinitionId: 248,
            cardTitle: "Jackhammer",
            sourceDefinitionId: 11033,
            sourceTitle: "Runner Secret Source",
          },
        ],
      }),
      "corp",
    );

    expect(hiddenBarrierItems[0]?.title).toBe(
      "Ein verdecktes Region-Upgrade wurde ersetzt.",
    );
    expect(hiddenBarrierItems[0]?.visibility).toBe("redacted");
    expect(hiddenBarrierItems[0]?.category).toBe("hidden");
    expect(hiddenBarrierItems[0]?.cardDefinitionId).toBeUndefined();
    expect(hiddenBarrierItems[0]?.cardTitle).toBeUndefined();
    expect(JSON.stringify(hiddenBarrierItems[0])).not.toMatch(
      /Simple Agenda|simple_agenda|Secret Region Upgrade|secret_region_upgrade/,
    );
    expect(privateSideItems[0]?.title).toBe(
      "Eine verdeckte Karte wurde auf die Ablage gelegt.",
    );
    expect(privateSideItems[0]?.visibility).toBe("redacted");
    expect(JSON.stringify(privateSideItems[0])).not.toMatch(
      /Jackhammer|onr_v1_036_jackhammer|Runner Secret Source|runner_secret_source/,
    );
  });

  it("shows Top Runners' Conference start-of-turn credits from automatic effects", () => {
    const items = formatChronicleEffectItems(
      makeEvent("end_turn", {
        actor: "corp",
        resolvedEffects: [
          {
            effectId: 0,
            kind: "gain_credits",
            visibility: "public",
            side: "runner",
            amount: 2,
            sourceDefinitionId: 396,
            sourceTitle: "Top Runners' Conference",
            reason: "start_of_turn",
          },
        ],
      }),
      "runner",
    );

    expect(items).toHaveLength(1);
    expect(items[0]?.title).toBe(
      "Du: 2 Credits durch Top Runners' Conference erhalten.",
    );
    expect(items[0]?.category).toBe("economy");
    expect(items[0]?.cardDefinitionId).toBe(
      396,
    );
    expect(items[0]?.chips).toEqual(
      expect.arrayContaining(["+2 Credits", "Automatisch"]),
    );
  });

  it("shows P3.7 turn-start credit and action effects with card names", () => {
    const items = formatChronicleEffectItems(
      makeEvent("end_turn", {
        actor: "runner",
        resolvedEffects: [
          {
            effectId: 0,
            kind: "gain_credits",
            visibility: "public",
            side: "corp",
            amount: 1,
            sourceDefinitionId: 423,
            sourceTitle: "Polymer Breakthrough",
            reason: "start_of_turn",
          },
          {
            effectId: 1,
            kind: "gain_actions",
            visibility: "public",
            side: "corp",
            amount: 1,
            sourceDefinitionId: 547,
            sourceTitle: "Remote Facility",
            reason: "start_of_turn",
          },
          {
            effectId: 2,
            kind: "gain_actions",
            visibility: "public",
            side: "corp",
            amount: 1,
            sourceDefinitionId: 430,
            sourceTitle: "Subsidiary Branch",
            reason: "start_of_turn",
          },
        ],
      }),
      "runner",
    );

    expect(items).toHaveLength(3);
    expect(items[0]?.title).toBe("Die Korp: 1 Credit durch Polymer Breakthrough erhalten.");
    expect(items[1]?.title).toBe("Die Korp: durch Remote Facility 1 zusätzliche Aktion erhalten.");
    expect(items[2]?.title).toBe("Die Korp: durch Subsidiary Branch 1 zusätzliche Aktion erhalten.");
    expect(JSON.stringify(items)).not.toContain("genutzt");
  });

  it("shows P3.7 Runner turn-start hosted-credit and credit effects", () => {
    const items = formatChronicleEffectItems(
      makeEvent("end_turn", {
        actor: "corp",
        resolvedEffects: [
          {
            effectId: 0,
            kind: "gain_credits",
            visibility: "public",
            side: "runner",
            amount: 1,
            sourceDefinitionId: 375,
            sourceTitle: "Floating Runner BBS",
            reason: "start_of_turn",
          },
          {
            effectId: 1,
            kind: "take_hosted_credits",
            visibility: "public",
            side: "runner",
            amount: 1,
            counterType: "bit",
            removedCounterAmount: 1,
            remainingCounters: 11,
            sourceDefinitionId: 386,
            sourceTitle: "Rigged Investments",
            reason: "start_of_turn",
          },
        ],
      }),
      "runner",
    );

    expect(items).toHaveLength(2);
    expect(items[0]?.title).toBe("Du: 1 Credit durch Floating Runner BBS erhalten.");
    expect(items[1]).toMatchObject({
      title: "Du: 1 Credit von Rigged Investments erhalten.",
      description: "Auf der Karte bleiben 11 Credits.",
      category: "economy", cardDefinitionId: 386, chips: ["Runner", "Automatisch"],
    });
  });

  it("shows Bargain with Viacox's die roll and forced action without revealing its hand target", () => {
    const event = makeEvent("end_turn", {
      actor: "corp",
      resolvedEffects: [
        {
          effectId: 0,
          kind: "gain_actions",
          visibility: "public",
          side: "runner",
          amount: 1,
          reason: "start_of_turn",
          sourceDefinitionId: 189,
          sourceTitle: "Bargain with Viacox",
          dieRoll: 6,
          restrictedActionFamily: "play_or_install_card",
          targetCardInstanceId: "runner_grip_secret",
        },
      ],
    });

    for (const side of ["runner", "corp"] as const) {
      const [item] = formatChronicleEffectItems(event, side);
      const subject = side === "runner" ? "Du" : "Der Runner";
      expect(item).toMatchObject({
        title: `Bargain with Viacox würfelt eine 6. ${subject}: 1 Zusatzaktion, vorgeschrieben ist „eine zufällige Handkarte offenlegen und spielen oder installieren“.`,
        groupLabel: "Zug - Runner", cardDefinitionId: 189,
      });
      expect(JSON.stringify(item)).not.toContain("runner_grip_secret");
    }
  });

  it("shows Bargain with Viacox's remote choice without inventing a fixed target", () => {
    const [item] = formatChronicleEffectItems(
      makeEvent("end_turn", {
        actor: "corp",
        resolvedEffects: [
          {
            effectId: 0,
            kind: "gain_actions",
            visibility: "public",
            side: "runner",
            amount: 1,
            reason: "start_of_turn",
            sourceDefinitionId: 189,
            sourceTitle: "Bargain with Viacox",
            dieRoll: 5,
            restrictedActionFamily: "start_run_remote",
          },
        ],
      }),
      "runner",
    );

    expect(item).toMatchObject({
      title: "Bargain with Viacox würfelt eine 5. Du: 1 Zusatzaktion, vorgeschrieben ist „einen Run auf eine Tochter-Datenfestung starten“.",
      groupLabel: "Zug - Runner", cardDefinitionId: 189,
    });
  });

  it("shows recurring-credit refreshes from automatic start-of-turn effects", () => {
    const items = formatChronicleEffectItems(
      makeEvent("end_turn", {
        actor: "corp",
        resolvedEffects: [
          {
            effectId: 0,
            kind: "counter_change",
            visibility: "public",
            side: "runner",
            amount: 1,
            counterType: "recurring_credit",
            remainingCounters: 1,
            addedCounterAmount: 1,
            sourceDefinitionId: 388,
            sourceTitle: "The Shell Traders",
            reason: "start_of_turn",
          },
        ],
      }),
      "runner",
    );

    expect(items[0]).toMatchObject({
      title: "The Shell Traders erhält 1 Credit und hat jetzt 1 Credit.",
      category: "economy", cardDefinitionId: 388, chips: ["Runner", "Automatisch"],
    });
  });

  it("merges an installed economy recurring-credit payout into one chronicle item", () => {
    const payoutEvent = makeEvent("end_turn", {
      actor: "runner",
      resolvedEffects: [
        {
          effectId: 0,
          kind: "gain_credits",
          visibility: "public",
          side: "corp",
          amount: 1,
          reason: "installed_economy_start_of_corp_turn",
          sourceDefinitionId: 541,
          sourceCardInstanceId: "investment_firm_1",
          sourceTitle: "Investment Firm",
        },
        {
          effectId: 1,
          kind: "counter_change",
          visibility: "public",
          side: "corp",
          amount: 1,
          reason: "installed_economy_start_of_corp_turn",
          counterType: "recurring_credit",
          removedCounterAmount: 1,
          remainingCounters: 1,
          sourceDefinitionId: 541,
          sourceCardInstanceId: "investment_firm_1",
          sourceTitle: "Investment Firm",
        },
      ],
    });

    const corpItems = formatChronicleEffectItems(payoutEvent, "corp");
    const runnerItems = formatChronicleEffectItems(payoutEvent, "runner");

    expect(corpItems).toHaveLength(1);
    expect(runnerItems).toHaveLength(1);
    expect(corpItems[0]?.title).toBe("Du: 1 Credit durch Investment Firm erhalten.");
    expect(runnerItems[0]?.title).toBe(
      "Die Korp: 1 Credit durch Investment Firm erhalten.",
    );
    expect(JSON.stringify([corpItems, runnerItems])).not.toContain(
      "1 Recurring Credits",
    );
  });

  it("shows Shell Traders start-of-turn counter removal on the prepared target card", () => {
    const items = formatChronicleEffectItems(
      makeEvent("end_turn", {
        actor: "corp",
        resolvedEffects: [
          {
            effectId: 0,
            kind: "counter_change",
            visibility: "public",
            side: "runner",
            amount: 1,
            counterType: "shell",
            removedCounterAmount: 1,
            remainingCounters: 1,
            delayedInstallChoiceOpened:false,delayedInstallInstalledTarget:false,delayedInstallRemovedFromGame:false,
            sourceDefinitionId: 388,
            sourceTitle: "The Shell Traders",
            cardDefinitionId: 597,
            cardTitle: "Simple Fracter",
            reason: "start_of_turn",
          },
        ],
      }),
      "runner",
    );

    expect(items[0]).toMatchObject({
      title: "The Shell Traders: 1 Shell-Counter von Simple Fracter entfernt. Noch 1 Shell-Counter.",
      groupLabel: "Karten", cardDefinitionId: 597, cardTitle: "Simple Fracter",
      chips: ["The Shell Traders", "Simple Fracter"],
    });
  });

  it("shows Braindance Campaign turn-start drain as one credit message", () => {
    const items = formatChronicleEffectItems(
      makeEvent("end_turn", {
        actor: "runner",
        resolvedEffects: [
          {
            effectId: 0,
            kind: "take_hosted_credits",
            visibility: "public",
            side: "corp",
            amount: 2,
            counterType: "bit",
            removedCounterAmount: 2,
            remainingCounters: 10,
            sourceDefinitionId: 523,
            sourceTitle: "Braindance Campaign",
            reason: "start_of_turn",
          },
        ],
      }),
      "corp",
    );

    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      title: "Du: 2 Credits von Braindance Campaign erhalten.",
      category: "economy", description: "Auf der Karte bleiben 10 Credits.",
      cardDefinitionId: 523, chips: ["Korp", "Automatisch"],
    });
    expect(JSON.stringify(items)).not.toContain("genutzt");
    expect(JSON.stringify(items)).not.toContain("gespielt");
  });

  it("shows hosted-credit start-of-turn trash-on-empty as a follow-up effect", () => {
    const items = formatChronicleEffectItems(
      makeEvent("end_turn", {
        actor: "runner",
        resolvedEffects: [
          {
            effectId: 0,
            kind: "take_hosted_credits",
            visibility: "public",
            side: "corp",
            amount: 1,
            counterType: "bit",
            removedCounterAmount: 1,
            remainingCounters: 0,
            sourceDefinitionId: 538,
            sourceTitle: "Holovid Campaign",
            reason: "start_of_turn",
          },
          {
            effectId: 1,
            kind: "trash_source_when_empty",
            visibility: "public",
            side: "corp",
            amount: 1,
            sourceDefinitionId: 538,
            sourceTitle: "Holovid Campaign",
            reason: "start_of_turn",
          },
        ],
      }),
      "runner",
    );

    expect(items).toHaveLength(2);
    expect(items[0]?.title).toBe(
      "Die Korp: 1 Credit von Holovid Campaign erhalten.",
    );
    expect(items[0]?.description).toBe("Auf der Karte bleiben 0 Credits.");
    expect(items[1]?.title).toBe("Holovid Campaign wurde getrasht.");
  });

  it("shows Detroit and Spinn start-of-turn hosted-credit takes with card names", () => {
    for (const [title, definitionId, amount, remaining, expectedTitle] of [
      [
        "Detroit Police Contract",
        410,
        2,
        10,
        "Die Korp: 2 Credits von Detroit Police Contract erhalten.",
      ],
      [
        "Spinn Public Relations",
        556,
        1,
        2,
        "Die Korp: 1 Credit von Spinn Public Relations erhalten.",
      ],
    ] as const) {
      const items = formatChronicleEffectItems(
        makeEvent("end_turn", {
          actor: "runner",
          resolvedEffects: [
            {
              effectId: 0,
              kind: "take_hosted_credits",
              visibility: "public",
              side: "corp",
              amount,
              counterType: "bit",
              removedCounterAmount: amount,
              remainingCounters: remaining,
              sourceDefinitionId: definitionId,
              sourceTitle: title,
              reason: "start_of_turn",
            },
          ],
        }),
        "runner",
      );

      expect(items).toHaveLength(1);
      expect(items[0]?.title).toBe(expectedTitle);
      expect(items[0]?.description).toBe(`Auf der Karte bleiben ${remaining} Credits.`);
      expect(items[0]?.cardTitle).toBe(title);
      expect(JSON.stringify(items)).not.toContain("genutzt");
    }
  });

  it("shows delayed agenda scoring from automatic start-of-turn effects", () => {
    const items = formatChronicleEffectItems(
      makeEvent("end_turn", {
        actor: "corp",
        resolvedEffects: [
          {
            effectId: 0,
            kind: "score_agenda",
            visibility: "public",
            side: "runner",
            amount: 2,
            cardDefinitionId: 415,
            cardTitle: "Hostile Takeover",
            sourceDefinitionId: 563,
            sourceTitle: "Bizarre Encryption Scheme",
            reason: "start_of_turn",
          },
        ],
      }),
      "runner",
    );

    expect(items[0]).toMatchObject({
      title: "Du: Hostile Takeover durch Bizarre Encryption Scheme gewertet. 2 Agendapunkte.",
      category: "agenda", groupLabel: "Agenden", cardDefinitionId: 415, importance: "critical",
    });
  });

  it("names access-effect damage with source and discarded cards", () => {
    const items = formatChronicleEffectItems(
      makeEvent("resolve_choice", {
        actor: "corp",
        ambushDefinitionId: 112,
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
            sourceDefinitionId: 112,
            sourceTitle: "Bel-Digmo Antibody",
          },
        ],
      }),
      "runner",
    );

    expect(items).toMatchObject([{
      title: "Du: durch Bel-Digmo Antibody beim Zugriff 1 Netzwerkschaden erlitten.",
      description: "Durch Schaden in die Ablage bewegt: 1 Karte.",
      cardDefinitionId: 112, visibility: "public", groupLabel: "Gefahr",
      impact: { kind: "access_damage" },
    }]);
  });

  it("explains additional R&D accesses from Highlighter counters", () => {
    const firstAccess = formatChronicleEvent(
      makeEvent("access_card", {
        actor: "runner",
        title: "Pattel Antibody",
        cardDefinitionId: 126,
        serverLabel: "R&D",
        accessIndex: 0,
        serverCardOrigin: "rd", currentAccessGroup: "server_cards",
        serverCardsAccessed: 1, serverCardsTotal: 3,
        installedUpgradesAccessed: 0, installedUpgradesTotal: 0,
        baseAccessCount: 1,
        highlighterCounterCount: 3,
        highlighterAccessBonus: 2,
        effectiveAccessCount: 3,
      }),
      "runner",
    );
    const secondAccess = formatChronicleEvent(
      makeEvent("access_card", {
        actor: "runner",
        title: "Bel-Digmo Antibody",
        cardDefinitionId: 11034,
        serverLabel: "R&D",
        accessIndex: 1,
        serverCardOrigin: "rd", currentAccessGroup: "server_cards",
        serverCardsAccessed: 2, serverCardsTotal: 3,
        installedUpgradesAccessed: 0, installedUpgradesTotal: 0,
        baseAccessCount: 1,
        highlighterCounterCount: 3,
        highlighterAccessBonus: 2,
        effectiveAccessCount: 3,
      }),
      "runner",
    );

    expect(firstAccess.title).toBe(
      "Du hast auf Pattel Antibody in F&E zugegriffen.",
    );
    expect(secondAccess.title).toBe(
      "Du hast auf Bel-Digmo Antibody in F&E zugegriffen, weil die Korp 3 Highlighter-Counter hat.",
    );
    expect(secondAccess.description).toBe(
      "Das ist Zugriff 2 von 3; Highlighter erlaubt diesen zusätzlichen F&E-Zugriff.",
    );
    expect(secondAccess.chips).toEqual(
      expect.arrayContaining(["3 Highlighter", "Zugriff 2/3"]),
    );
  });

  it("explains Proteus free trash for normally untrashable access cards", () => {
    const item = formatChronicleEvent(
      makeEvent("trash_accessed_card", {
        actor: "runner",
        title: "Dog Pile",
        freeAccessTrash: true,
        proteusRunnerVirusFreeTrashCounterType: "garbage",
      }),
      "runner",
    );

    expect(item.title).toBe("Du hast Dog Pile getrasht.");
    expect(item.description).toBe(
      "Garbage In erlaubt dieses kostenlose Trashen auch für Karten, die normalerweise nicht getrasht werden können.",
    );
    expect(item.chips).toEqual(
      expect.arrayContaining(["Trashen", "Garbage In", "Kostenlos"]),
    );
  });

  it("shows Proteus successful-run counters with their concrete target", () => {
    const items = formatChronicleEffectItems(
      makeEvent("decline_trash", {
        actor: "runner",
        resolvedEffects: [
          {
            effectId: 0,
            kind: "counter_change",
            visibility: "public",
            side: "corp",
            amount: 1,
            counterType: "highlighter",
            addedCounterAmount: 1,
            remainingCounters: 1,
            reason: "runner_virus_successful_run",
            sourceDefinitionId: 148,
            sourceTitle: "Highlighter",
          },
          {
            effectId: 1,
            kind: "counter_change",
            visibility: "public",
            side: "corp",
            amount: 1,
            counterType: "socket_rd",
            addedCounterAmount: 1,
            remainingCounters: 1,
            reason: "runner_virus_successful_run",
            sourceDefinitionId: 157,
            sourceTitle: "Viral Pipeline",
            serverLabel: "R&D",
          },
          {
            effectId: 2,
            kind: "counter_change",
            visibility: "public",
            side: "corp",
            amount: 1,
            counterType: "cascade",
            addedCounterAmount: 1,
            remainingCounters: 1,
            reason: "runner_virus_successful_run",
            sourceDefinitionId: 222,
            sourceTitle: "Cascade",
            serverLabel: "R&D",
          },
        ],
      }),
      "runner",
    );

    expect(items.map((item) => item.title)).toEqual([
      "Die Korp: durch Highlighter 1 Highlighter-Counter hinzugefügt; insgesamt 1.",
      "Die Korp: durch Viral Pipeline 1 Socket-Counter auf F&E gelegt; insgesamt 1.",
      "Die Korp: durch Cascade 1 Cascade-Counter hinzugefügt; insgesamt 1.",
    ]);
    expect(items.map(item => item.cardDefinitionId)).toEqual([148, 157, 222]);
    expect(items[2]?.chips).toEqual(["Korp", "Cascade", "+1 Cascade-Counter"]);
  });

  it("describes Pattel access counters by affected icebreakers or absence", () => {
    const withTargets = withChroniclePresentationForTest(makeEvent("resolve_choice", {
        actor: "corp",
        targetCount: 2,
        targetCardDefinitionIds:
          "217,286",
        resolvedEffects: [
          {
            effectId: 0,
            kind: "counter_change",
            visibility: "public",
            side: "runner",
            amount: 2,
            counterType: "breaker_strength_penalty",
            addedCounterAmount: 2,
            remainingCounters: 2,
            reason: "access_effect",
            sourceDefinitionId: 126,
            sourceTitle: "Pattel Antibody",
          },
        ],
      }), presentation => formatChronicleEffectItemsWithoutCatalog(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), "runner", { 217: { title: "Bartmoss Memorial Icebreaker" }, 286: { title: "Worm" } });
    const withoutTargets = formatChronicleEffectItems(
      makeEvent("resolve_choice", {
        actor: "corp",
        targetCount: 0,
        targetCardDefinitionIds: "",
        resolvedEffects: [
          {
            effectId: 0,
            kind: "counter_change",
            visibility: "public",
            side: "runner",
            amount: 0,
            counterType: "breaker_strength_penalty",
            addedCounterAmount: 0,
            remainingCounters: 0,
            reason: "access_effect",
            sourceDefinitionId: 126,
            sourceTitle: "Pattel Antibody",
          },
        ],
      }),
      "runner",
    );
    const sourceNameOnly = formatChronicleEffectItems(
      makeEvent("resolve_choice", {
        actor: "corp",
        targetCount: 1,
        resolvedEffects: [
          {
            effectId: 0,
            kind: "counter_change",
            visibility: "public",
            side: "runner",
            amount: 1,
            counterType: "breaker_strength_penalty",
            addedCounterAmount: 1,
            sourceDefinitionId: 126,
            sourceTitle: "Pattel Antibody",
          },
        ],
      }),
      "runner",
    );

    expect(withTargets[0]).toMatchObject({
      title: "Pattel Antibody: 2 Icebrecher erhalten je 1 −1-Stärkemarker.",
      description: "Bartmoss Memorial Icebreaker, Worm",
      groupLabel: "Run",
    });
    expect(withoutTargets[0]?.title).toBe(
      "Pattel Antibody: Keine Icebrecher installiert. Es wurden keine Marker gelegt.",
    );
    expect(sourceNameOnly[0]?.title).toBe(
      "Du: durch Pattel Antibody 1 −1-Stärkemarker hinzugefügt; insgesamt 1.",
    );
  });

  it("keeps a public Pattel counter separate from any access payment", () => {
    const event = makeEvent("resolve_choice", {
      actor: "corp", targetCount: 1, targetCardDefinitionIds: "591",
      resolvedEffects: [
        {
          effectId: 0,
          kind: "counter_change",
          visibility: "public",
          side: "runner",
          amount: 1,
          counterType: "breaker_strength_penalty",
          addedCounterAmount: 1,
          remainingCounters: 1,
          reason: "access_effect",
          sourceDefinitionId: 126,
          sourceTitle: "Pattel Antibody",
        },
      ],
    });
    expect(withChroniclePresentationForTest(event, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(true);
    expect(formatChronicleEvent(event, "runner").title).not.toContain("Credits");
    expect(formatChronicleEffectItems(event, "runner")).toMatchObject([{
      cardDefinitionId: 126, visibility: "public", title: expect.stringContaining("Pattel Antibody"),
      description: "Simple Decoder",
    }]);
    const paid = { ...event, publicPayload: { ...event.publicPayload, ambushDefinitionId: 126, ambushPaidCost: 3 } };
    expect(withChroniclePresentationForTest(paid, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
    expect(formatChronicleEvent(paid, "runner").title).toBe(
      "Die Korp: 3 Credits für den Zugriffseffekt von Pattel Antibody bezahlt.",
    );
  });

  it("describes a Blind Trace commitment without inventing or exposing a bid", () => {
    const item = formatChronicleEvent(
      makeEvent("resolve_choice", {
        actor: "corp",
        traceId: 1,
        traceStep: "corp_bid",
        traceRulesProfile: "classic_blind",
        traceBidsRevealed: false,
        traceBidCommittedSide: "corp",
      }),
      "runner",
    );

    expect(item.title).toBe("Die Korp: ein verdecktes Trace-Gebot abgegeben.");
    expect(item.chips).toContain("Verdecktes Gebot");
    expect(JSON.stringify(item)).not.toMatch(/Korp-Gebot \d|Trace-Wert/);
  });
});

function makeEvent(
  actionType: string,
  payload: Record<string, unknown> = {},
): PublicGameEvent {
  const actor =
    sideValue(payload.actor) ??
    (actionType === "mandatory_draw" || actionType === "play_operation"
      ? "corp"
      : "runner");
  const eventId =
    typeof payload.eventId === "number" ? payload.eventId : 1;
  const payloadWithoutEventId = { ...payload };
  delete payloadWithoutEventId.eventId;
  return {
    eventId,
    type: actionType,
    stateVersionBefore: 4,
    stateVersionAfter: 5,
    publicPayload: {
      actor,
      actionType,
      label: `${actor}.${actionType}`,
      ...payloadWithoutEventId,
    },
  };
}

function realCorporateShuffleEvents(): [PublicGameEvent, PublicGameEvent] {
  let state = createGameAfterSetup({
    seed: "chronicle-real-corporate-shuffle-spg",
    agendaPointsToWin: 99,
  });
  state = applyEngineAction(
    state,
    "corp",
    (action) => action.type === "mandatory_draw",
  );
  state.corp.credits = 20;
  state.corp.clicks = 10;
  state.corp.maxHandSize = 100;
  const operationId = state.corp.hq[0];
  if (!operationId) throw new Error("Corporate-Shuffle-Testquelle fehlt.");
  state.cardInstances[operationId] = {
    ...state.cardInstances[operationId]!,
    definitionId: 21,
  };
  const spgId = "chronicle-real-spg" as CardInstanceId;
  state.corp.servers.push({
    id: "r1",
    kind: "remote",
    label: "Remote 1",
    ice: [],
    root: [spgId],
  });
  state.cardInstances[spgId] = {
    instanceId: spgId,
    definitionId: 29,
    owner: "corp",
    controller: "corp",
    zone: { side: "corp", zone: "serverRoot", serverId: "r1" },
    faceup: true,
    rezzed: true,
    advancementCounters: 0,
    strengthModifier: 0,
  };

  state = applyEngineAction(
    state,
    "corp",
    (action) =>
      action.type === "play_operation" && action.source === operationId,
  );
  state = applyEngineAction(
    state,
    "corp",
    (action) => action.type === "resolve_choice",
  );
  const spgEvent = state.eventLog.at(-1);
  state = applyEngineAction(
    state,
    "corp",
    (action) => action.type === "resolve_choice",
  );
  const hqShuffleEvent = state.eventLog.at(-1);
  if (!spgEvent || !hqShuffleEvent)
    throw new Error("Corporate-Shuffle-Chronikereignisse fehlen.");
  return [spgEvent, hqShuffleEvent];
}

function realRunnerProgramTrashBeforeInstallEvents(): [
  PublicGameEvent,
  PublicGameEvent,
] {
  let state = createGameAfterSetup({
    seed: "chronicle-real-runner-program-trash-before-install",
    agendaPointsToWin: 99,
  });
  state.corp.maxHandSize = 100;
  state = applyEngineAction(
    state,
    "corp",
    (action) => action.type === "mandatory_draw",
  );
  state = applyEngineAction(
    state,
    "corp",
    (action) => action.type === "end_turn",
  );
  state.runner.credits = 40;
  state.runner.clicks = 10;

  const runnerCardIds = [...state.runner.grip, ...state.runner.stack];
  if (runnerCardIds.length < 5)
    throw new Error("Runner-Programmkarten für den Chroniktest fehlen.");
  const installedDefinitionIds = [
    247,
    247,
    226,
    218,
  ];
  const installedIds = runnerCardIds.slice(0, 4);
  for (const [index, cardId] of installedIds.entries()) {
    removeRunnerCardFromZones(state, cardId);
    state.runner.rig.programs.push(cardId);
    state.cardInstances[cardId] = {
      ...state.cardInstances[cardId]!,
      definitionId: installedDefinitionIds[index]!,
      zone: { side: "runner", zone: "rig" },
      faceup: true,
      rezzed: true,
    };
  }
  state.runner.memoryUsed = 4;

  const loonyGoonId = runnerCardIds[4]!;
  removeRunnerCardFromZones(state, loonyGoonId);
  state.runner.grip.unshift(loonyGoonId);
  state.cardInstances[loonyGoonId] = {
    ...state.cardInstances[loonyGoonId]!,
    definitionId: 252,
    zone: { side: "runner", zone: "grip" },
    faceup: false,
    rezzed: false,
  };

  state = applyEngineAction(
    state,
    "runner",
    (action) =>
      action.type === "install_card" &&
      action.payload?.cardId === loonyGoonId &&
      action.payload.runnerProgramTrashBeforeInstall === true,
  );
  const pendingEvent = state.eventLog.at(-1);
  const invisibilityId = installedIds[0]!;
  const trashOptionId = state.pendingChoice?.options.find(
    (option) => option.value === invisibilityId,
  )?.id;
  if (!pendingEvent || !trashOptionId)
    throw new Error("MU-Programmtrash-Auswahl für den Chroniktest fehlt.");
  state = applyEngineChoice(state, "runner", trashOptionId);
  const resolvedEvent = state.eventLog.at(-1);
  if (!resolvedEvent)
    throw new Error("MU-Programmtrash-Ergebnis für den Chroniktest fehlt.");

  return [pendingEvent, resolvedEvent];
}

function removeRunnerCardFromZones(
  state: GameState,
  cardId: CardInstanceId,
): void {
  state.runner.grip = state.runner.grip.filter((id) => id !== cardId);
  state.runner.stack = state.runner.stack.filter((id) => id !== cardId);
  state.runner.heap = state.runner.heap.filter((id) => id !== cardId);
  state.runner.rig.programs = state.runner.rig.programs.filter(
    (id) => id !== cardId,
  );
}

function applyEngineChoice(
  state: GameState,
  side: Side,
  selectedOptionId: string,
): GameState {
  const action = getLegalActions(state, side).find(
    (candidate) => candidate.type === "resolve_choice",
  );
  if (!action || !state.pendingChoice)
    throw new Error(`Engine-Choice für ${side} fehlt.`);
  const result = applyAction(state, {
    matchId: state.matchId,
    side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    selectedChoices: {
      choiceId: state.pendingChoice.choiceId,
      selectedOptionIds: [selectedOptionId],
    },
    idempotencyKey: `chronicle-choice:${side}:${state.stateVersion}:${action.actionId}`,
  });
  if (!result.ok) throw new Error(result.error.message);
  return result.state;
}

function applyEngineAction(
  state: GameState,
  side: Side,
  predicate: (action: LegalAction) => boolean,
): GameState {
  const action = getLegalActions(state, side).find(predicate);
  if (!action) throw new Error(`Engine-Testaktion für ${side} fehlt.`);
  const result = applyAction(state, {
    matchId: state.matchId,
    side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(action.type === "resolve_choice" && state.pendingChoice
      ? {
          selectedChoices: {
            choiceId: state.pendingChoice.choiceId,
            selectedOptionIds: [String(state.pendingChoice.options[0]?.id)],
          },
        }
      : {}),
    idempotencyKey: `chronicle:${side}:${state.stateVersion}:${action.actionId}`,
  });
  if (!result.ok) throw new Error(result.error.message);
  return result.state;
}

function sideValue(value: unknown): Side | undefined {
  return value === "corp" || value === "runner" ? value : undefined;
}
