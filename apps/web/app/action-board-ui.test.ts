import { orderedActionGroups } from "./action-board/run-actions";
import { testCardTitle } from "../../../tests/fixtures/card-title";
import { submitAutomaticAction } from "../features/actions/useAutomaticActions";
import { describe, expect, it, vi } from "vitest";
import { buildMatchPlayerOffer } from "@netgrid/engine";
import { runHeaderIceTitle } from "../features/game-board/run-header";
import { runHeaderTargetLabel } from "../features/game-board/run-header";
import deMessages from "../messages/de.json";
import enMessages from "../messages/en.json";
import frMessages from "../messages/fr.json";
import type {
  LegalAction,
  PlayerView,
  PublicGameEvent,
  Side,
  VisibleCard,
  VisibleServerCostModifierStatus,
  VisibleServerStatus,
} from "@netgrid/shared";
import {
  DEFAULT_CUE_POSITION,
  accessRevealStatusLabel,
  actionButtonLabel as actionButtonLabelWithoutCatalog,
  actionButtonTone,
  actionContextTitle,
  actionContextStillVisible,
  actionConsumesClick,
  actionCostChips,
  actionMatchesContext,
  actionSlotCapacityForTurn,
  actionSlotDisplay,
  activeRunIceInstanceId,
  advancementCounterDisplay,
  approachIceExposeViewingIceId,
  actionInteractionAmbience,
  actionCueInteractionAmbience,
  aiAdvanceRequestMode,
  aiPacingFallbackDelayMs,
  aiPacingForGame,
  aiPacingDelayMs,
  armoredFridgeAblativeCounterBadge,
  actionsInteractionAmbience,
  automaticCorpMandatoryDrawAction,
  automaticCorpRunPassAction,
  automaticEndTurnAction,
  breachHighlighterAccessHint,
  breachProgressLabel,
  breakSubroutineActionTooltip,
  cardChoiceIsReadonlyPrivateLook,
  cardChoiceReadonlyConfirmationOptionId,
  cardCreditCounterVisual,
  cardChoiceUsesOrderedSelection,
  cardChoiceUsesReadableCards,
  choiceInteractionAmbience,
  choiceOptionPresentationLabel,
  choicePromptPresentationLabel,
  choiceOptionCostChips,
  counterDisplayUsesCreditBadge,
  counterDisplayUsesRefreshingCreditBadge,
  counterDisplayBadgeView,
  counterDisplayTooltipText,
  counterDisplaysForRendering,
  clampCuePosition,
  contextualCardActionLabel as contextualCardActionLabelWithoutCatalog,
  boardCardActionLabel,
  corpInstalledCardState,
  corpRootCardsForDisplay,
  fieldCardChoiceInfo,
  fieldCardChoiceOptionForCard,
  fieldCardChoiceOptionsForCard,
  installedCorpExposeReviewCardId,
  isDataFortReclamationHqChoice,
  isDataFortReclamationRezChoice,
  isAutomaticCorpRunPassAction,
  isInstalledCorpExposeReviewChoice,
  isSingleInstalledCorpExposeChoice,
  showInstalledCorpState,
  shouldUseFieldCardChoice,
  shouldUseCardChoicePanel,
  shouldShowEmptyLegalActionMessage,
  splitArchiveCardsForDisplay,
  currentRunTimelineStep,
  groupRunnerRigCards,
  hostedOnDetailLabel,
  humanCorpRunServerActionBlocksAutomaticRunnerAiAdvance,
  iceModifierBadgesForServer,
  identityCounterChipsForDisplays,
  inactiveCardZoneAriaSuffix,
  inactiveCardZoneBadgeLabel,
  inactiveCardZoneClassName,
  interactionAmbienceClassName,
  latestRetainableAccessRevealEvent,
  isConcealedRunnerResourceCard,
  newBloodReorderTargetLabel,
  newBloodReorderTargets,
  opponentRunnerRigCardActions,
  orderedCardContextActions,
  parseCuePositionPreference,
  retainedAccessRevealEvent,
  retainedExposeReviewEvent,
  runBreakerActionHint,
  runAwareActionButtonLabel,
  runCurrentIceLabel,
  runWindowInteractionAmbience,
  runnerProgramInstallTrashChoiceInfo,
  runPositionStatusLabel,
  runPhaseOpportunityKinds,
  runStepOpportunities,
  runTargetServerIds,
  runWindowActionButtonLabel,
  runWindowActionInstanceDetail,
  runWindowActions,
  runWindowStatusLabel,
  exposedCardInstanceIdsForEvent,
  runnerHostedCardsForHost,
  runnerRigCardInstanceMarker,
  runnerRigMemorySummary,
  serverBoardRows,
  serverCounterChipsForDisplays,
  serverStatusChips,
  serverStatusTooltip,
  variableIceSubtypeBadgeForCard,
  serverDisplayLabel,
  serverTargetIdForAction,
  serverTargetIdForChoiceOption,
  selectedSubtypeDetailLabel,
  selectedTargetDisplayLabel,
  selectedTargetDetailLabel,
  splitLegalActions,
  splitRunWindowActionsByServer,
  storedCreditAmount,
  storedCreditSourceLabel,
} from "./action-board-ui";

const TEST_CARD_PRESENTATIONS = {
  597: { title: "Simple Fracter", type: "program" },
  149: { title: "Lockjaw", type: "program" },
  248: { title: "Jackhammer", type: "program" },
} as const;

const actionButtonLabel: typeof actionButtonLabelWithoutCatalog = (action) =>
  actionButtonLabelWithoutCatalog(action, TEST_CARD_PRESENTATIONS);
const contextualCardActionLabel: typeof contextualCardActionLabelWithoutCatalog =
  (action) =>
    contextualCardActionLabelWithoutCatalog(action, TEST_CARD_PRESENTATIONS);

describe("localized action presentation", () => {
  it.each([
    [
      "de",
      "Scaffolding: liegen lassen",
      "Scaffolding: nach HQ zurücknehmen (+1 Credit)",
    ],
    [
      "en",
      "Scaffolding: leave installed",
      "Scaffolding: return to HQ (+1 credit)",
    ],
    [
      "fr",
      "Scaffolding : laisser installé",
      "Scaffolding : reprendre en HQ (+1 crédit)",
    ],
  ] as const)(
    "keeps Scaffolding post-pass decisions distinct in %s",
    (locale, keepLabel, returnLabel) => {
      const presentations = { 95: { title: "Scaffolding", type: "ice" } };
      const actions = ["decline", "return_to_hq"].map((decision) =>
        legalAction(
          "corp",
          "continue_run",
          `passed-scaffolding.${decision}`,
          decision === "decline"
            ? "Scaffolding: liegen lassen"
            : "Scaffolding: nach HQ zurücknehmen",
          {
            corpPostPassIceAbility: "return_passed_ice_to_hq",
            sourceCardId: "passed-scaffolding",
            sourceDefinitionId: 95,
            passedIceId: "passed-scaffolding",
            passedIceDefinitionId: 95,
            serverId: "r2",
            decision,
            ...(decision === "return_to_hq" ? { gainCredits: 1 } : {}),
          },
          "run.jack_out_window",
        ),
      );
      const before = structuredClone(actions);
      for (const position of [
        { kind: "ice", serverId: "r2", iceIndex: 0 },
        { kind: "server", serverId: "r2" },
      ] as const) {
        const running = view("corp", {
          phase: "run",
          timingPoint: "run.jack_out_window",
          servers: [
            {
              id: "r2",
              label: "Remote 2",
              ice: [
                card("next-scaffolding", "Scaffolding", "ice"),
                card("passed-scaffolding", "Scaffolding", "ice"),
              ],
              root: [],
            },
          ],
          run: {
            attackedServerId: "r2",
            phase: "movement",
            position,
            successful: false,
          },
        });
        for (const label of [
          (action: LegalAction) =>
            actionButtonLabelWithoutCatalog(action, presentations, locale),
          (action: LegalAction) =>
            runAwareActionButtonLabel(running, action, presentations, locale),
          (action: LegalAction) =>
            runWindowActionButtonLabel(running, action, presentations, locale),
        ]) {
          expect(actions.map(label)).toEqual([keepLabel, returnLabel]);
        }
      }
      expect(actions).toEqual(before);
    },
  );

  it.each([
    ["de", "Marionette: 1 Credit zahlen", "Marionette: nach HQ zurücknehmen"],
    ["en", "Marionette: pay 1 credit", "Marionette: return to HQ"],
    ["fr", "Marionette : payer 1 crédit", "Marionette : reprendre en HQ"],
  ] as const)(
    "preserves paid post-pass decisions without inventing a return reward in %s",
    (locale, payLabel, returnLabel) => {
      const running = view("corp", {
        phase: "run",
        run: {
          attackedServerId: "r2",
          phase: "movement",
          position: { kind: "ice", serverId: "r2", iceIndex: 0 },
          successful: false,
        },
      });
      const actions = ["pay", "return_to_hq"].map((decision) => ({
        ...legalAction(
          "corp",
          "continue_run",
          "marionette",
          "Unused author label",
          {
            corpPostPassIceAbility: "return_passed_ice_to_hq",
            sourceDefinitionId: 87,
            decision,
            ...(decision === "pay" ? { paymentAmount: 1 } : {}),
          },
        ),
        costs: decision === "pay" ? [{ credits: 1 }] : [],
      }));
      expect(
        actions.map((action) =>
          runWindowActionButtonLabel(
            running,
            action,
            { 87: { title: "Marionette" } },
            locale,
          ),
        ),
      ).toEqual([payLabel, returnLabel]);
    },
  );

  it.each(["de", "en", "fr"] as const)(
    "distinguishes Rasmin pass payments from ending the run in %s",
    (locale) => {
      const running = view("runner", {
        run: {
          attackedServerId: "r1",
          phase: "movement",
          position: { kind: "ice", serverId: "r1", iceIndex: 0 },
          successful: false,
        },
      });
      const labels = {
        de: [
          "Fort-Pass-Kosten zahlen (1 Credit)",
          "Fort-Pass-Kosten zahlen (2 Credits)",
          "Run beenden",
        ],
        en: [
          "Pay fort-pass costs (1 credit)",
          "Pay fort-pass costs (2 credits)",
          "End the run",
        ],
        fr: [
          "Payer les frais de passage (1 crédit)",
          "Payer les frais de passage (2 crédits)",
          "Terminer le piratage",
        ],
      }[locale];
      for (const paymentAmount of [1, 2]) {
        const actions = ["pay", "end_run"].map((decision) =>
          legalAction(
            "runner",
            "continue_run",
            "game_rule",
            "Unused author label",
            {
              fortRunWindowAbility:
                "runner_pay_or_end_run_after_passing_ice_on_this_fort",
              sourceDefinitionId: 128,
              sourceDefinitionIds: Array(paymentAmount).fill(128).join(","),
              paymentAmount,
              decision,
            },
          ),
        );
        expect(
          actions.map((action) =>
            runWindowActionButtonLabel(running, action, undefined, locale),
          ),
        ).toEqual([labels[paymentAmount - 1], labels[2]]);
      }
    },
  );

  it.each([
    [
      "de",
      "Coyote: Stärke-Bonus +1 verhindern (2 Credits)",
      "Coyote: Stärke-Bonus +1 zulassen",
    ],
    [
      "en",
      "Coyote: prevent +1 strength bonus (2 credits)",
      "Coyote: allow +1 strength bonus",
    ],
    [
      "fr",
      "Coyote : empêcher le bonus de force +1 (2 crédits)",
      "Coyote : autoriser le bonus de force +1",
    ],
  ] as const)(
    "distinguishes optional Coyote strength payments in %s",
    (locale, payLabel, continueLabel) => {
      const running = view("runner", {
        run: {
          attackedServerId: "r1",
          phase: "movement",
          position: { kind: "ice", serverId: "r1", iceIndex: 0 },
          successful: false,
        },
      });
      const actions = ["pay", "continue"].map((decision) =>
        legalAction(
          "runner",
          "continue_run",
          "game_rule",
          "Unused author label",
          {
            postPassFutureStrengthAbility: "cancel_future_ice_strength_bonus",
            sourceDefinitionId: 74,
            paymentAmount: 2,
            strengthBonusAmount: 1,
            decision,
          },
        ),
      );
      expect(
        actions.map((action) =>
          runWindowActionButtonLabel(
            running,
            action,
            { 74: { title: "Coyote" } },
            locale,
          ),
        ),
      ).toEqual([payLabel, continueLabel]);
    },
  );

  it.each([
    { decision: "pay" },
    { decision: "return_to_hq", gainCredits: -1 },
    { decision: "other" },
    { decision: "decline", sourceDefinitionId: 0 },
  ])("rejects incomplete post-pass presentation data: %j", (payload) => {
    const action = legalAction(
      "corp",
      "continue_run",
      "scaffolding",
      "Unused author label",
      {
        corpPostPassIceAbility: "return_passed_ice_to_hq",
        sourceDefinitionId: 95,
        ...payload,
      },
    );
    expect(() =>
      actionButtonLabelWithoutCatalog(action, { 95: { title: "Scaffolding" } }),
    ).toThrow("run_post_pass_label_invalid:");
  });

  it.each(["de", "en", "fr"] as const)(
    "keeps ICE, agenda, asset and upgrade installation destinations distinct in %s",
    (locale) => {
      const remote = locale === "fr" ? "Serveur distant 3" : "Remote 3";
      const rootLabel = (server: string) =>
        locale === "de"
          ? `In ${server}`
          : locale === "en"
            ? `Install in ${server}`
            : `Installer dans ${server}`;
      const iceLabel = (server: string) =>
        locale === "de"
          ? `Vor ${server}`
          : locale === "en"
            ? `Protect ${server}`
            : `Devant ${server}`;
      const newRemote =
        locale === "de"
          ? "Neues Remote erstellen"
          : locale === "en"
            ? "Create new remote"
            : "Créer un serveur distant";
      const archives = locale === "de" ? "Archiv" : "Archives";
      for (const [type, title] of [
        ["ice", "Wall of Static"],
        ["agenda", "Project Zurich"],
        ["asset", "Syd Meyer Superstores"],
        ["upgrade", "Dr. Dreff"],
      ] as const) {
        const destinations =
          type === "ice" || type === "upgrade"
            ? [
                ["hq", locale === "fr" ? "QG" : "HQ"],
                ["rd", locale === "de" ? "F&E" : "R&D"],
                ["archives", archives],
                ["r3", remote],
                ["new_remote", newRemote],
              ]
            : [
                ["r3", remote],
                ["new_remote", newRemote],
              ];
        const actions = destinations.map(([serverId]) =>
          legalAction(
            "corp",
            "install_card",
            "hand_card",
            `${title} installieren`,
            {
              cardId: "hand_card",
              cardTitle: title,
              serverId: serverId!,
              placement: type === "ice" ? "ice" : "root",
            },
          ),
        );
        const before = structuredClone(actions);
        const labels = actions.map((action) =>
          contextualCardActionLabelWithoutCatalog(action, undefined, locale),
        );
        expect(labels).toEqual(
          destinations.map(([id, server]) =>
            id === "new_remote"
              ? newRemote
              : type === "ice"
                ? iceLabel(server!)
                : rootLabel(server!),
          ),
        );
        expect(new Set(labels).size).toBe(actions.length);
        if (locale !== "de")
          expect(
            actions.map((action) =>
              actionButtonLabelWithoutCatalog(action, undefined, locale),
            ),
          ).toEqual(labels);
        expect(actions).toEqual(before);
      }
      const replacement = legalAction(
        "corp",
        "install_card",
        "agenda",
        "Agenda installieren und Node ersetzen",
        {
          cardId: "agenda",
          serverId: "r3",
          placement: "root",
          rootReplacement: "asset_to_agenda",
        },
      );
      expect(
        contextualCardActionLabelWithoutCatalog(replacement, undefined, locale),
      ).toBe(
        locale === "de"
          ? "In Remote 3 (Node ersetzen)"
          : locale === "en"
            ? "Install in Remote 3 (replace asset)"
            : "Installer dans Serveur distant 3 (remplacer l’actif)",
      );
      const nodeReplacement = legalAction(
        "corp",
        "install_card",
        "node",
        "Node installieren",
        {
          cardId: "node",
          serverId: "r3",
          placement: "root",
          rootReplacement: "asset_to_asset",
          replacedRootCardId: "old-node",
          replacedRootCardTitle: "Rockerboy Promotion",
          replacedRootCardPosition: 2,
        },
      );
      const replacementLabel =
        locale === "de"
          ? "In Remote 3 (Rockerboy Promotion ersetzen, als 2. Karte installiert)"
          : locale === "en"
            ? "Install in Remote 3 (replace Rockerboy Promotion, installed as card 2)"
            : "Installer dans Serveur distant 3 (remplacer Rockerboy Promotion, ordre d’installation 2)";
      expect(
        contextualCardActionLabelWithoutCatalog(
          nodeReplacement,
          undefined,
          locale,
        ),
      ).toBe(replacementLabel);
      expect(
        actionButtonLabelWithoutCatalog(nodeReplacement, undefined, locale),
      ).toBe(replacementLabel);
    },
  );

  it("distinguishes Syd Meyer Superstores ICE targets by server and board position", () => {
    const first = card("colonel_hq", "Colonel Failure", "ice");
    const second = card("colonel_remote", "Colonel Failure", "ice");
    const coyote = card("coyote_remote", "Coyote", "ice");
    const playerView = view("corp", {
      servers: [
        { id: "hq", label: "HQ", ice: [first], root: [] },
        { id: "r3", label: "Remote 3", ice: [coyote, second], root: [] },
      ],
    });
    const actions = [first, second, coyote].map((target) =>
      legalAction(
        "corp",
        "activated_card_ability",
        "syd",
        `Syd Meyer Superstores: ${target.title} trashen`,
        {
          targetCardId: target.instanceId,
          targetDefinitionId: target.definitionId!,
          gainedCredits: 4,
        },
      ),
    );
    const before = structuredClone(actions);
    expect(
      actions.map((action) => boardCardActionLabel(playerView, action)),
    ).toEqual([
      "Colonel Failure trashen (HQ ICE 1)",
      "Colonel Failure trashen (Remote 3 ICE 2)",
      "Coyote trashen (Remote 3 ICE 1)",
    ]);
    playerView.servers[0]!.ice.unshift({
      instanceId: "hidden_ice",
      known: false,
    });
    expect(boardCardActionLabel(playerView, actions[0]!)).toBe(
      "Colonel Failure trashen (HQ ICE 2)",
    );
    expect(
      boardCardActionLabel(playerView, actions[0]!, undefined, "en"),
    ).toContain("HQ ICE 2");
    expect(
      boardCardActionLabel(playerView, actions[0]!, undefined, "fr"),
    ).toContain("QG ICE 2");
    expect(actions).toEqual(before);
    const basic = legalAction(
      "corp",
      "gain_credit",
      "basic_action",
      "Credit nehmen",
    );
    expect(boardCardActionLabel(playerView, basic)).toBe(
      contextualCardActionLabel(basic),
    );
  });

  it.each(["Lisa Blight", "Marcel DeSoleil", "Sterdroid"])(
    "disambiguates %s ICE targets and copied subroutines",
    (source) => {
      const playerView = view("corp", {
        servers: [
          {
            id: "r3",
            label: "Remote 3",
            ice: [
              card("ice_a", "Colonel Failure", "ice"),
              card("ice_b", "Colonel Failure", "ice"),
            ],
            root: [],
          },
        ],
      });
      const copying = source !== "Sterdroid";
      const actions = ["ice_a", "ice_b"].flatMap((targetCardId) =>
        (copying ? [0, 1] : [undefined]).map((subroutineIndex) =>
          legalAction(
            "corp",
            "activated_card_ability",
            "source",
            `${source}: Colonel Failure ${copying ? "Subroutine kopieren" : "stärken"}`,
            {
              targetCardId,
              ...(subroutineIndex !== undefined ? { subroutineIndex } : {}),
            },
          ),
        ),
      );
      const before = structuredClone(actions);
      for (const locale of ["de", "en", "fr"] as const) {
        const labels = actions.map((action) =>
          boardCardActionLabel(playerView, action, undefined, locale),
        );
        expect(new Set(labels).size).toBe(actions.length);
        const windowLabels = actions.map((action) =>
          runWindowActionButtonLabel(playerView, action, undefined, locale),
        );
        expect(new Set(windowLabels).size).toBe(actions.length);
        expect(windowLabels[0]).toContain("ICE 1");
        expect(labels[0]).toContain("ICE 1");
        expect(labels.at(-1)).toContain("ICE 2");
        if (copying)
          expect(labels[1]).toContain(
            locale === "fr" ? "Routine 2" : "Subroutine 2",
          );
      }
      expect(actions).toEqual(before);
    },
  );

  it.each([
    ["de", "Credit nehmen", "Karte ziehen", "Zug beenden"],
    ["en", "Take credit", "Draw card", "End turn"],
    ["fr", "Prendre un crédit", "Piocher une carte", "Terminer le tour"],
  ] as const)(
    "renders the three primary action-panel actions in %s",
    (locale, creditLabel, drawLabel, endTurnLabel) => {
      const credit = legalAction(
        "runner",
        "gain_credit",
        "basic_action",
        "Credit nehmen",
      );
      const draw = legalAction(
        "runner",
        "draw_card",
        "basic_action",
        "Karte ziehen",
      );
      const endTurn = legalAction(
        "runner",
        "end_turn",
        "game_rule",
        "Zug beenden",
      );

      expect(
        actionButtonLabelWithoutCatalog(
          credit,
          TEST_CARD_PRESENTATIONS,
          locale,
        ),
      ).toBe(creditLabel);
      expect(
        actionButtonLabelWithoutCatalog(draw, TEST_CARD_PRESENTATIONS, locale),
      ).toBe(drawLabel);
      expect(
        actionButtonLabelWithoutCatalog(
          endTurn,
          TEST_CARD_PRESENTATIONS,
          locale,
        ),
      ).toBe(endTurnLabel);
    },
  );

  it("uses structured action semantics instead of translating the German label", () => {
    const run = legalAction(
      "runner",
      "start_run",
      "basic_action",
      "Run auf Archive",
      { serverId: "archives" },
    );
    const install = legalAction(
      "runner",
      "install_card",
      "runner_card_1",
      "Simple Fracter installieren",
      { cardDefinitionId: 597 },
    );

    expect(
      actionButtonLabelWithoutCatalog(run, TEST_CARD_PRESENTATIONS, "en"),
    ).toBe("Run on Archives");
    expect(
      actionButtonLabelWithoutCatalog(install, TEST_CARD_PRESENTATIONS, "fr"),
    ).toBe("Installer Simple Fracter");
    expect(
      contextualCardActionLabelWithoutCatalog(
        install,
        TEST_CARD_PRESENTATIONS,
        "en",
      ),
    ).toBe("Install normally");
  });

  it("keeps runner install routes distinct in localized card actions", () => {
    const normalInstall = legalAction(
      "runner",
      "install_card",
      "krash_1",
      "Krash installieren",
      { cardId: "krash_1" },
    );
    const hostedInstall = legalAction(
      "runner",
      "install_card",
      "krash_1",
      "Krash in Eurocorpse (TM) Spin Chip hosten",
      { cardId: "krash_1", hostOnCardId: "spin_chip_1" },
    );
    const replacementInstall = legalAction(
      "runner",
      "install_card",
      "krash_1",
      "Krash mit Programmtrash installieren",
      { cardId: "krash_1", runnerProgramTrashBeforeInstall: true },
    );

    expect(
      [normalInstall, hostedInstall, replacementInstall].map((action) =>
        contextualCardActionLabelWithoutCatalog(
          action,
          TEST_CARD_PRESENTATIONS,
          "en",
        ),
      ),
    ).toEqual([
      "Install normally",
      "Install in Eurocorpse (TM) Spin Chip",
      "Install with program replacement",
    ]);
    expect(
      [normalInstall, hostedInstall, replacementInstall].map((action) =>
        contextualCardActionLabelWithoutCatalog(
          action,
          TEST_CARD_PRESENTATIONS,
          "fr",
        ),
      ),
    ).toEqual([
      "Installer normalement",
      "Installer dans Eurocorpse (TM) Spin Chip",
      "Effacer des programmes et installer",
    ]);
  });

  it("renders a run-aware action without changing its action identity", () => {
    const action = legalAction(
      "runner",
      "end_turn",
      "game_rule",
      "Zug beenden",
    );
    const runnerView = view("runner");
    const before = structuredClone(action);

    expect(
      runAwareActionButtonLabel(
        runnerView,
        action,
        TEST_CARD_PRESENTATIONS,
        "en",
      ),
    ).toBe("End turn");
    expect(action).toEqual(before);
  });

  it("localizes the complete Lockjaw strength-boost action from structured semantics", () => {
    const action = legalAction(
      "runner",
      "trigger_ability",
      "lockjaw_1",
      "Lockjaw: Jackhammer +2",
      {
        cardId: "lockjaw_1",
        sourceCardDefinitionId: 149,
        targetCardId: "jackhammer_1",
        targetCardDefinitionId: 248,
        runnerAbility: "boost_icebreaker_for_run",
        strengthBoostAmount: 2,
        strengthBoostMode: "safe",
        strengthBoostDuration: "current_run",
      },
    );

    expect(
      actionButtonLabelWithoutCatalog(action, TEST_CARD_PRESENTATIONS, "en"),
    ).toBe("Give Jackhammer +2 strength for this run");
    expect(
      actionButtonLabelWithoutCatalog(action, TEST_CARD_PRESENTATIONS, "fr"),
    ).toBe("Donner +2 de force à Jackhammer pour ce piratage");
  });

  it("localizes common structured choices and adjacent run presentation", () => {
    const setupChoice = {
      choiceId: "setup_1",
      side: "runner",
      source: "setup.mulligan",
      prompt: "Hand behalten oder Mulligan?",
      minSelections: 1,
      maxSelections: 1,
      options: [
        { id: "keep", label: "Hand behalten" },
        { id: "mulligan", label: "Mulligan nehmen" },
      ],
    } as NonNullable<PlayerView["pendingChoice"]>;
    expect(
      setupChoice.options.map((option) =>
        choiceOptionPresentationLabel(setupChoice, option, "en"),
      ),
    ).toEqual(["Keep hand", "Take a mulligan"]);
    expect(
      choiceOptionPresentationLabel(setupChoice, setupChoice.options[0]!, "fr"),
    ).toBe("Garder la main");
    expect(
      actionContextTitle({ kind: "server", id: "rd", label: "rd" }, "fr"),
    ).toBe("Serveur sélectionné : R&D");

    const running = view("runner");
    running.run = {
      attackedServerId: "rd",
      phase: "access",
      position: { kind: "server", serverId: "rd" },
    } as NonNullable<PlayerView["run"]>;
    expect(runPositionStatusLabel(running, "en")).toBe(
      "Current: accessing the server",
    );
    expect(runWindowStatusLabel(running, "fr")).toBe("Accès au serveur");
  });

  it.each(["de", "en", "fr"] as const)(
    "renders Social Engineering hide and guess amounts in %s",
    (locale) => {
      for (const stage of ["hide", "guess"] as const) {
        const pendingChoice = {
          ...choice(stage === "hide" ? "runner" : "corp"),
          source: `hidden_zone.secret_spend_guess_then_targeted_bypass_run.${stage}:social:1`,
          kind: "bid_amount" as const,
          presentationKey: "generic_bid_amount" as const,
          visibility: "hidden_info_barrier" as const,
          options: Array.from({ length: 8 }, (_, index) => ({
            id: `${stage}_${index + 2}`,
            label: String(index + 2),
            publicLabel:
              stage === "hide" ? "Versteckte Credits" : "Geratene Credits",
            value: index + 2,
          })),
        };
        const before = structuredClone(pendingChoice);
        expect(
          pendingChoice.options.map((option) =>
            choiceOptionPresentationLabel(pendingChoice, option, locale),
          ),
        ).toEqual(["2", "3", "4", "5", "6", "7", "8", "9"]);
        expect(pendingChoice).toEqual(before);
      }
    },
  );

  it("formats generic amounts from structured values and preserves explicit bids", () => {
    const pendingChoice = {
      ...choice("corp"),
      kind: "bid_amount" as const,
      presentationKey: "generic_bid_amount" as const,
    };
    const amount = { id: "guess_1234", label: "untranslated", value: 1234 };
    expect(choiceOptionPresentationLabel(pendingChoice, amount, "de")).toBe(
      "1.234",
    );
    expect(choiceOptionPresentationLabel(pendingChoice, amount, "en")).toBe(
      "1,234",
    );
    expect(
      choiceOptionPresentationLabel(
        pendingChoice,
        { id: "bid_2", label: "2 Credits bieten", value: 2 },
        "en",
      ),
    ).toBe("Bid 2 credits");
    for (const value of [
      undefined,
      "2",
      Number.NaN,
      Number.POSITIVE_INFINITY,
    ]) {
      expect(
        choiceOptionPresentationLabel(
          pendingChoice,
          {
            id: "guess_2",
            label: "2",
            ...(value !== undefined ? { value } : {}),
          },
          "en",
        ),
      ).toBe("[missing choice option: generic_bid_amount/guess_2]");
    }
  });

  it.each(["de", "en", "fr"] as const)(
    "names the four maintenance choice windows and their actual options in %s",
    (locale) => {
      const scored: NonNullable<PlayerView["pendingChoice"]> = {
        ...choice("corp"),
        kind: "select_option" as const,
        source:
          "card_implementation.score_install_hq_ice_on_distinct_forts:agenda",
        sourceCardInstanceId: "agenda",
        presentationKey: "corp_scored_ice_install" as const,
        prompt: "RAW ENGINE PROMPT",
        options: [
          {
            id: "install_0",
            value: "hq-ice",
            label: "RAW ENGINE OPTION",
            metadata: {
              cardTitle: "Wall of Static",
              creditCost: 1,
              targetServerId: "hq",
            },
          },
        ],
      };
      const archives: NonNullable<PlayerView["pendingChoice"]> = {
        ...choice("corp"),
        kind: "select_option",
        source: "corp.archives_root_install_rez",
        presentationKey: "corp_archives_root_rez" as const,
        prompt: "RAW ENGINE PROMPT",
        options: [
          {
            id: "rez",
            label: "RAW ENGINE OPTION",
            metadata: { cardTitle: "Sterdroid", creditCost: 3 },
          },
          { id: "decline", label: "RAW ENGINE OPTION" },
        ],
      };
      const payment: NonNullable<PlayerView["pendingChoice"]> = {
        ...choice("corp"),
        kind: "select_option",
        source: "corp.ice_rez_payment",
        presentationKey: "corp_ice_rez_payment" as const,
        prompt: "RAW ENGINE PROMPT",
        options: [{ id: "ice_rez_credit:reserve", label: "On Standby" }],
      };
      const cashout: NonNullable<PlayerView["pendingChoice"]> = {
        ...choice("runner"),
        kind: "select_option",
        source: "successful_run.credit_gain_replacement:run:1",
        presentationKey: "successful_run_credit_replacement" as const,
        prompt: "RAW ENGINE PROMPT",
        options: [
          { id: "access", value: "access", label: "RAW ENGINE OPTION" },
          {
            id: "gain_credits",
            value: 4,
            label: "RAW ENGINE OPTION",
            metadata: { amount: 4 },
          },
        ],
      };
      const choices = [scored, archives, payment, cashout];
      const before = structuredClone(choices);
      for (const pending of choices) {
        const prompt = choicePromptPresentationLabel(pending, locale);
        expect(prompt).not.toContain("RAW ENGINE");
        expect(prompt).not.toContain("[missing");
        for (const option of pending.options) {
          const label = choiceOptionPresentationLabel(pending, option, locale);
          expect(label).not.toContain("RAW ENGINE");
          expect(label).not.toContain("[missing");
        }
        const offered = buildMatchPlayerOffer({
          ...view(pending.side),
          pendingChoice: pending,
        }).pendingChoice!;
        expect(typeof offered.options[0]!.id).toBe("number");
        expect(choicePromptPresentationLabel(offered, locale)).toBe(prompt);
        for (let index = 0; index < pending.options.length; index += 1)
          expect(
            choiceOptionPresentationLabel(
              offered,
              offered.options[index]!,
              locale,
            ),
          ).toBe(
            choiceOptionPresentationLabel(
              pending,
              pending.options[index]!,
              locale,
            ),
          );
      }
      expect(
        choiceOptionPresentationLabel(scored, scored.options[0]!, locale),
      ).toContain("Wall of Static");
      expect(
        choiceOptionPresentationLabel(archives, archives.options[0]!, locale),
      ).toContain("Sterdroid");
      expect(
        choiceOptionPresentationLabel(payment, payment.options[0]!, locale),
      ).toBe("On Standby");
      const gain = choiceOptionPresentationLabel(
        cashout,
        cashout.options[1]!,
        locale,
      );
      expect(gain).toContain("4");
      expect(gain).toContain(
        locale === "de" ? "Credits" : locale === "en" ? "credits" : "crédits",
      );
      expect(
        choiceOptionPresentationLabel(cashout, cashout.options[0]!, locale),
      ).toBe(
        locale === "de"
          ? "Regulär zugreifen"
          : locale === "en"
            ? "Access normally"
            : "Effectuer les accès normaux",
      );
      expect(choices).toEqual(before);
    },
  );

  it("does not invent a price or target for incomplete maintenance choice data", () => {
    const scored = {
      ...choice("corp"),
      presentationKey: "corp_scored_ice_install" as const,
    };
    const cashout = {
      ...choice("runner"),
      presentationKey: "successful_run_credit_replacement" as const,
    };
    for (const locale of ["de", "en", "fr"]) {
      expect(
        choiceOptionPresentationLabel(
          scored,
          { id: "install_0", label: "raw" },
          locale,
        ),
      ).toBe("[missing choice option: corp_scored_ice_install/install_0]");
      expect(
        choiceOptionPresentationLabel(
          cashout,
          { id: "gain_credits", label: "raw" },
          locale,
        ),
      ).toBe(
        "[missing choice option: successful_run_credit_replacement/gain_credits]",
      );
    }
  });

  it.each([
    ["de", "Keine passende Basis-Link-Karte", "nur 0 Credits bieten"],
    ["en", "No suitable Base Link card", "only bid 0 credits"],
    ["fr", "Aucune carte de liaison de base", "miser que 0 crédit"],
  ])("explains the Classic zero-only bid in %s", (locale, reason, limit) => {
    const pendingChoice = {
      ...choice("runner"),
      kind: "bid_amount" as const,
      presentationKey: "classic_runner_bid_without_base_link" as const,
      prompt: "Technical prompt must not supply the localized explanation",
      options: [{ id: "bid_0", label: "0 Credits bieten", value: 0 }],
    };
    const prompt = choicePromptPresentationLabel(pendingChoice, locale);
    expect(prompt).toContain(reason);
    expect(prompt).toContain(limit);
    expect(prompt).not.toContain(pendingChoice.prompt);
    const label = choiceOptionPresentationLabel(
      pendingChoice,
      pendingChoice.options[0]!,
      locale,
    );
    expect(label).toContain("0");
    expect(label).not.toContain("[missing");
  });

  it.each(["de", "en", "fr"] as const)(
    "names the source of successful-run ICE intervention choices in %s",
    (locale) => {
      for (const sourceTitle of ["Dr. Dreff", "Jenny Jett"]) {
        const pendingChoice = {
          ...choice("corp"),
          sourceCardDefinitionId: 11006,
          presentationKey: "delayed_success" as const,
        };
        const before = structuredClone(pendingChoice);
        const label = choicePromptPresentationLabel(pendingChoice, locale, {
          11006: { title: sourceTitle },
        });
        expect(label).toBe(
          locale === "de"
            ? `${sourceTitle}: ICE aus HQ einsetzen?`
            : locale === "en"
              ? `${sourceTitle}: Use ICE from HQ?`
              : `${sourceTitle} : Utiliser une glace du QG ?`,
        );
        expect(pendingChoice).toEqual(before);
      }
    },
  );

  it.each([
    ["de", "Wähle ein installiertes Runner-Programm zum Trashen."],
    ["en", "Choose an installed Runner program to trash."],
    ["fr", "Choisissez un programme installé du Runner à effacer."],
  ])("explains the program-trash selection in %s", (locale, expected) => {
    const pendingChoice = {
      ...choice("corp"),
      presentationKey: "trash_installed_program" as const,
      prompt: "Colonel Failure: installiertes Programm zum Trashing wählen.",
      options: [{ id: "card_krash", label: "Krash", value: "krash" }],
    };
    expect(choicePromptPresentationLabel(pendingChoice, locale)).toBe(expected);
    expect(
      choiceOptionPresentationLabel(
        pendingChoice,
        pendingChoice.options[0]!,
        locale,
      ),
    ).toBe("Krash");
  });

  it.each([
    [
      "de",
      "2-fache Summe ihrer Agendapunkte",
      "zeige sie dem Runner",
      "in F&E gemischt",
    ],
    [
      "en",
      "2 times their combined agenda points",
      "show them to the Runner",
      "shuffle the chosen cards into R&D",
    ],
    [
      "fr",
      "2 fois la somme de leurs points de projet",
      "montrez-les au Runner",
      "Mélangez ensuite les cartes choisies dans R&D",
    ],
  ])(
    "explains the HQ agenda credit and shuffle choice in %s",
    (locale, payout, reveal, shuffle) => {
      const pendingChoice = {
        ...choice("corp"),
        presentationKey: "scored_agenda_hq_shuffle_credits" as const,
        hqAgendaShuffleCreditsPresentation: { creditPerAgendaPoint: 2 },
        prompt: "Technical prompt must not supply the explanation",
      };
      const before = structuredClone(pendingChoice);
      const prompt = choicePromptPresentationLabel(pendingChoice, locale);
      expect(prompt).toContain(payout);
      expect(prompt).toContain(reveal);
      expect(prompt).toContain(shuffle);
      expect(prompt).not.toContain(pendingChoice.prompt);
      expect(pendingChoice).toEqual(before);
      expect(
        choicePromptPresentationLabel(
          {
            ...pendingChoice,
            hqAgendaShuffleCreditsPresentation: { creditPerAgendaPoint: 3 },
          },
          locale,
        ),
      ).toContain("3");
    },
  );

  it("reports missing HQ agenda credit facts instead of guessing the payout", () => {
    const pendingChoice = {
      ...choice("corp"),
      presentationKey: "scored_agenda_hq_shuffle_credits" as const,
    };
    for (const presentation of [
      undefined,
      { creditPerAgendaPoint: 0 },
      { creditPerAgendaPoint: Number.NaN },
    ])
      expect(
        choicePromptPresentationLabel({
          ...pendingChoice,
          ...(presentation
            ? { hqAgendaShuffleCreditsPresentation: presentation }
            : {}),
        }),
      ).toBe("[missing choice context: scored_agenda_hq_shuffle_credits]");
  });

  it("reports missing source presentation instead of attributing an ability to a guessed card", () => {
    expect(
      choicePromptPresentationLabel(
        { ...choice("corp"), presentationKey: "delayed_success" },
        "en",
        {},
      ),
    ).toBe("[missing choice source: delayed_success]");
  });

  it.each(["de", "en", "fr"] as const)(
    "localizes Shell Traders host placement in %s",
    (locale) => {
      const choice: NonNullable<PlayerView["pendingChoice"]> = {
        choiceId: "shell_destination",
        side: "runner",
        source: "runner.delayed_install_destination:shell:target:paid:1",
        prompt: "nicht auswerten",
        presentationKey: "delayed_install_destination",
        sourceCardDefinitionId: 388,
        kind: "select_option",
        options: [
          { id: "rig", value: "rig", label: "nicht auswerten" },
          {
            id: "host_afreet",
            value: "afreet",
            label: "nicht auswerten",
            metadata: { cardTitle: "Afreet" },
          },
        ],
        minSelections: 1,
        maxSelections: 1,
        stateVersion: 1,
        visibility: "public",
      };
      expect(
        choicePromptPresentationLabel(choice, locale, {
          388: {
            title: "The Shell Traders",
            localizations: {
              de: { title: "Die Muschelhändler", rulesText: "" },
            },
          },
        }),
      ).toContain(testCardTitle(388, locale));
      expect(
        choiceOptionPresentationLabel(choice, choice.options[1]!, locale),
      ).toBe(
        {
          de: "Auf Afreet installieren",
          en: "Install on Afreet",
          fr: "Installer sur Afreet",
        }[locale],
      );
      expect(
        choiceOptionPresentationLabel(choice, choice.options[0]!, locale),
      ).toBe(
        {
          de: "Im Programmspeicher installieren (bei Bedarf Programme trashen)",
          en: "Install in program memory (trash programs if needed)",
          fr: "Installer en mémoire (effacer des programmes si nécessaire)",
        }[locale],
      );
    },
  );

  it("localizes City Surveillance prompts and options without reading German labels", () => {
    const choice = {
      choiceId: "runner_draw_draw_tax_12_0_13",
      side: "runner",
      source: "runner_draw.draw_tax:12:city_1:0",
      prompt: "absichtlich nicht auswerten",
      presentationKey: "runner_draw_tax",
      kind: "select_option",
      options: [
        { id: "pay_credit", label: "nicht auswerten" },
        { id: "take_tag", label: "nicht auswerten" },
      ],
      minSelections: 1,
      maxSelections: 1,
      stateVersion: 13,
      visibility: "public",
    } as NonNullable<PlayerView["pendingChoice"]>;

    const presentations = { 525: { title: "City Surveillance" } };
    expect(choicePromptPresentationLabel(choice, "en", presentations)).toBe(
      "City Surveillance: pay 1 credit or take 1 tag?",
    );
    expect(
      choice.options.map((option) =>
        choiceOptionPresentationLabel(choice, option, "en"),
      ),
    ).toEqual(["Pay 1 credit", "Take 1 tag"]);
    expect(choicePromptPresentationLabel(choice, "fr", presentations)).toBe(
      "Surveillance urbaine : payer 1 crédit ou prendre 1 tag ?",
    );
  });

  it("localizes representative dynamic card-choice options from structured values", () => {
    const choice = (
      presentationKey: NonNullable<
        PlayerView["pendingChoice"]
      >["presentationKey"],
      option: NonNullable<PlayerView["pendingChoice"]>["options"][number],
    ) =>
      ({
        choiceId: `choice_${presentationKey}`,
        side: "runner",
        source: "test",
        prompt: "nicht auswerten",
        presentationKey,
        kind: "select_option",
        options: [option],
        minSelections: 1,
        maxSelections: 1,
        stateVersion: 1,
        visibility: "public",
      }) as NonNullable<PlayerView["pendingChoice"]>;

    const investment = choice("investment_firm_redirect", {
      id: "redirect_2",
      label: "nicht auswerten",
      value: 2,
    });
    expect(
      choiceOptionPresentationLabel(investment, investment.options[0]!, "en", {
        541: { title: "Investment Firm" },
      }),
    ).toBe("Redirect 2 and place 4 credits on each copy of Investment Firm");

    const playfulAi = choice("playful_ai_split", {
      id: "gain_3_set_aside_2",
      label: "nicht auswerten",
      value: 3,
      metadata: { amount: 3, secondaryAmount: 2 },
    });
    expect(
      choiceOptionPresentationLabel(playfulAi, playfulAi.options[0]!, "fr"),
    ).toBe("Prendre 3 crédits ; mettre de côté 2 dés");

    const advancement = choice("advancement_move", {
      id: "move_a_b_2",
      label: "nicht auswerten",
      metadata: {
        amount: 2,
        sourceTitle: "City Surveillance",
        sourceDefinitionId: 313,
        targetTitle: "Laser Wire",
        targetDefinitionId: 253,
        placements: [],
      },
    });
    expect(
      choiceOptionPresentationLabel(advancement, advancement.options[0]!, "en"),
    ).toBe("Move 2 advancement counters from City Surveillance to Laser Wire");

    const traceLink = choice("trace_post_bid_link", {
      id: "trace_link_card_1",
      label: "nicht auswerten",
      metadata: {
        cardTitle: "Fait Accompli",
        postBidTraceLinkDelta: 2,
      },
    });
    expect(
      choiceOptionPresentationLabel(traceLink, traceLink.options[0]!, "en"),
    ).toBe("Fait Accompli: +2 link");

    const crash = choice("crash_draw", {
      id: "top_card_1",
      label: "nicht auswerten",
      metadata: { cardTitle: "Jackhammer", optionKind: "top_of_stack" },
    });
    expect(choiceOptionPresentationLabel(crash, crash.options[0]!, "fr")).toBe(
      "Placer Jackhammer au-dessus de la Pile",
    );
  });
});

describe("V1.0.5 action board UI helpers", () => {
  it("keeps stage cues dim and highlights only the current offered actions", () => {
    const actions = [{ type: "rez_card" }, { type: "decline_rez" }] as const;
    expect(runStepOpportunities("movement", "movement", actions)).toEqual([
      { kind: "card_rez", active: true },
      { kind: "ability", active: false },
      { kind: "continue", active: false },
      { kind: "jack_out", active: false },
      { kind: "pass", active: true },
    ]);
    const approach = runStepOpportunities("approach_ice", "movement", actions);
    expect(approach).toContainEqual({ kind: "ice_rez", active: false });
    expect(approach.every((cue) => !cue.active)).toBe(true);
    expect(runPhaseOpportunityKinds([{ type: "rez_ice" }])).toEqual([
      "ice_rez",
    ]);
    expect(runStepOpportunities("movement", "movement", [])).toHaveLength(5);
    expect(
      runStepOpportunities("access", "access", [{ type: "resolve_choice" }]),
    ).toContainEqual({ kind: "choice", active: true });
  });

  it("formats persisted card state as readable card detail labels", () => {
    expect(selectedSubtypeDetailLabel({ selectedSubtypeLabel: "Sentry" })).toBe(
      "Gewählter Typ: Sentry",
    );
    expect(
      selectedTargetDetailLabel({
        selectedTargetLabel: "ICE auf R&D Position 1",
      }),
    ).toBe("Ziel-ICE: ICE auf R&D Position 1");
    expect(
      selectedTargetDisplayLabel({
        selectedTargetLabel: "Mastermind",
        selectedTargetServerLabel: "HQ",
        selectedTargetIcePosition: 2,
      }),
    ).toBe("HQ – ICE 2 – Mastermind");
    expect(
      hostedOnDetailLabel({ hostedOnLabel: "Eurocorpse (TM) Spin Chip" }),
    ).toBe("Gehostet auf: Eurocorpse (TM) Spin Chip");
  });

  it("keeps global and decision actions in the main panel while card actions move to context", () => {
    const iceA = card("corp_ice_a", "Wall A", "ice");
    const iceB = card("corp_ice_b", "Wall B", "ice");
    const actions = [
      legalAction("corp", "gain_credit", "basic_action", "Credit nehmen"),
      legalAction("corp", "start_run", "basic_action", "Run auf R&D", {
        serverId: "rd",
      }),
      legalAction(
        "corp",
        "install_card",
        iceA.instanceId,
        "ICE vor HQ installieren",
        { cardId: iceA.instanceId, serverId: "hq", placement: "ice" },
      ),
      legalAction(
        "corp",
        "install_card",
        iceB.instanceId,
        "ICE vor HQ installieren",
        { cardId: iceB.instanceId, serverId: "hq", placement: "ice" },
      ),
      legalAction(
        "corp",
        "rez_ice",
        "corp_ice_installed",
        "Wall rezzen",
        { cardId: "corp_ice_installed" },
        "run.approach_ice",
      ),
    ];

    const split = splitLegalActions(actions);

    expect(split.primaryActions.map((action) => action.type)).toEqual([
      "gain_credit",
      "rez_ice",
    ]);
    expect(split.contextualActions.map((action) => action.source)).toEqual([
      "basic_action",
      iceA.instanceId,
      iceB.instanceId,
    ]);
    expect(
      split.contextualActions.filter((action) =>
        actionMatchesContext(action, {
          kind: "card",
          id: iceA.instanceId,
          label: iceA.title!,
        }),
      ),
    ).toEqual([actions[2]]);
    expect(
      split.contextualActions.filter((action) =>
        actionMatchesContext(action, {
          kind: "card",
          id: iceB.instanceId,
          label: iceB.title!,
        }),
      ),
    ).toEqual([actions[3]]);
    expect(
      split.contextualActions.filter((action) =>
        actionMatchesContext(action, {
          kind: "server",
          id: "rd",
          label: "R&D",
        }),
      ),
    ).toEqual([actions[1]]);
    expect(actionButtonLabel(actions[1]!)).toBe("Run auf F&E");
  });

  it("keeps payment-support abilities and bound continuations directly visible in the main panel", () => {
    const swissSupport = legalAction(
      "runner",
      "activated_card_ability",
      "runner_swiss_1",
      "Swiss Bank Account: 6 Credits nehmen",
      {
        cardId: "runner_swiss_1",
        cardImplementationAbilityTiming: "runner_cost_penalty_support",
        costPenaltySupportWindowId: 217,
      },
      "runner_action.main",
    );
    const runningInterferenceContinuation = legalAction(
      "runner",
      "play_event",
      "running_interference_1",
      "Ohne weiteren Bank-Support fortfahren: Running Interference auf HQ",
      {
        cardId: "running_interference_1",
        serverId: "hq",
        runnerCostPenaltySupportContinuation: true,
        runnerCostPenaltySupportWindowId: 217,
      },
      "runner_action.main",
    );
    const breakerContinuation = legalAction(
      "runner",
      "break_subroutine",
      "runner_breaker_1",
      "Ohne weiteren Bank-Support fortfahren: Subroutine brechen",
      {
        breakerId: "runner_breaker_1",
        subroutineIndex: 0,
        runnerCostPenaltySupportContinuation: true,
        runnerCostPenaltySupportWindowId: 218,
      },
      "run.encounter_ice",
    );

    const split = splitLegalActions([
      swissSupport,
      runningInterferenceContinuation,
      breakerContinuation,
    ]);

    expect(split.primaryActions).toEqual([
      swissSupport,
      runningInterferenceContinuation,
      breakerContinuation,
    ]);
    expect(split.contextualActions).toEqual([]);
    expect(
      runWindowActionButtonLabel(
        view("runner", {
          run: {
            runId: 3,
            attackedServerId: "hq",
            phase: "encounter_ice",
            successful: false,
          },
        }),
        breakerContinuation,
      ),
    ).toBe("Zahlung abschließen: Subroutine brechen");
  });

  it("keeps the explicit restricted-sequence closeout visible and labeled", () => {
    const stopSequence = legalAction(
      "runner",
      "stop_restricted_action_sequence",
      "game_rule",
      "Valu-Pak-Installationssequenz beenden",
      {
        v1922ValuPakSequenceStop: true,
        restrictedActionGrantRemainingActions: 1,
      },
      "runner_action.main",
    );

    const split = splitLegalActions([stopSequence]);

    expect(split.primaryActions).toEqual([stopSequence]);
    expect(split.contextualActions).toEqual([]);
    expect(actionButtonLabel(stopSequence)).toBe(
      "Valu-Pak-Installationssequenz beenden",
    );
  });

  it("keeps equivalent card-bound actions contextual outside payment support", () => {
    const ordinaryEvent = legalAction(
      "runner",
      "play_event",
      "running_interference_1",
      "Running Interference auf HQ",
      { cardId: "running_interference_1", serverId: "hq" },
      "runner_action.main",
    );
    const ordinaryBreak = legalAction(
      "runner",
      "break_subroutine",
      "runner_breaker_1",
      "Subroutine brechen",
      { breakerId: "runner_breaker_1", subroutineIndex: 0 },
      "run.encounter_ice",
    );

    const split = splitLegalActions([ordinaryEvent, ordinaryBreak]);

    expect(split.primaryActions).toEqual([]);
    expect(split.contextualActions).toEqual([ordinaryEvent, ordinaryBreak]);
  });

  it("does not show the empty-action message while contextual actions are available", () => {
    expect(
      shouldShowEmptyLegalActionMessage({
        primaryActionCount: 0,
        hasSelectedContext: false,
        cardContextActive: false,
        hasHiddenContextActions: true,
      }),
    ).toBe(false);
    expect(
      shouldShowEmptyLegalActionMessage({
        primaryActionCount: 0,
        hasSelectedContext: false,
        cardContextActive: false,
        hasHiddenContextActions: false,
      }),
    ).toBe(true);
  });

  it("keeps All-Nighter bonus run choices visible in the main action panel", () => {
    const bonusRun = legalAction(
      "runner",
      "start_run",
      "basic_action",
      "Bonus-Run auf HQ",
      { serverId: "hq", bonusRunNoClick: true },
    );

    const split = splitLegalActions([bonusRun]);

    expect(split.primaryActions).toEqual([bonusRun]);
    expect(split.contextualActions).toEqual([]);
    expect(actionButtonLabel(bonusRun)).toBe("Bonus-Run auf HQ");
  });

  it("keeps Bodyweight bonus runs and their immediate decline visible together", () => {
    const bonusRun = legalAction(
      "runner",
      "start_run",
      "basic_action",
      "Bonus-Run auf R&D",
      {
        serverId: "rd",
        bonusRunNoClick: true,
        bonusRunSource: 335,
      },
      "runner_action.main",
    );
    const decline = legalAction(
      "runner",
      "trigger_ability",
      "bodyweight_1",
      "Bodyweight Data Crèche: keinen Bonus-Run starten",
      {
        cardId: "bodyweight_1",
        sourceDefinitionId: 335,
        runnerAbility: "decline_successful_run_extra_run",
        successfulRunExtraRunDecision: "decline",
      },
      "runner_action.main",
    );

    const split = splitLegalActions([bonusRun, decline]);

    expect(split.primaryActions).toEqual([bonusRun, decline]);
    expect(split.contextualActions).toEqual([]);
    expect(actionButtonLabel(decline)).toBe(
      "Bodyweight Data Crèche: keinen Bonus-Run starten",
    );
  });

  it("preserves English card names containing Access in action labels", () => {
    const rezMisleadingAccessMenus = legalAction(
      "corp",
      "rez_ice",
      "misleading_access_menus_1",
      "Misleading Access Menus rezzen",
      { cardId: "misleading_access_menus_1" },
      "run.approach_ice",
    );
    const useAccessToKiribati = legalAction(
      "runner",
      "activated_card_ability",
      "access_to_kiribati_1",
      "Access to Kiribati: Base Link 1 nutzen",
      { cardId: "access_to_kiribati_1" },
    );

    expect(actionButtonLabel(rezMisleadingAccessMenus)).toBe(
      "Misleading Access Menus rezzen",
    );
    expect(actionButtonLabel(useAccessToKiribati)).toBe(
      "Access to Kiribati: Base Link 1 nutzen",
    );
  });

  it("keeps Corp Spy-counter removal visible in the main action panel", () => {
    const removeSpyCounter = legalAction(
      "corp",
      "trigger_ability",
      "game_rule",
      "Spy-Counter in Remote 1 entfernen",
      {
        serverId: "r1",
        corpAbility: "remove_spy_counter",
        counterType: "spy",
        removedCounterAmount: 1,
      },
    );

    const split = splitLegalActions([removeSpyCounter]);

    expect(split.primaryActions).toEqual([removeSpyCounter]);
    expect(split.contextualActions).toEqual([]);
    expect(actionButtonLabel(removeSpyCounter)).toBe(
      "Spy-Counter in Remote 1 entfernen",
    );
  });

  it("keeps Olivia Salazar reduced rez source and paid cost visible in the button label", () => {
    const action = legalAction(
      "corp",
      "rez_ice",
      "ice_1",
      "Olivia Salazar: Crystal Wall für 2 Credits rezzen",
      {
        cardId: "ice_1",
        oliviaSalazarRezSourceCardId: "olivia_1",
        oliviaSalazarRezSourceDefinitionId: 575,
        oliviaSalazarRezCostBase: 4,
        oliviaSalazarTemporaryDerez: true,
        rezCostPaid: 2,
      },
      "run.approach_ice",
    );

    expect(actionButtonLabel(action)).toBe(
      "Olivia Salazar: Crystal Wall für 2 Credits rezzen",
    );
  });

  it.each(["de", "en", "fr"] as const)(
    "names the rez target in standalone %s actions and omits it on the card",
    (locale) => {
      for (const [title, type] of [
        ["Dr. Dreff", "upgrade"],
        ["Syd Meyer Superstores", "asset"],
        ["Haunting Inquisition", "ice"],
      ] as const) {
        const target = card("rez_target", title, type, false);
        const action = legalAction(
          "corp",
          type === "ice" ? "rez_ice" : "rez_card",
          target.instanceId,
          `${title} rezzen`,
          { cardId: target.instanceId, serverId: "r1" },
          "run.approach_ice",
        );
        const running = view("corp", {
          servers: [
            {
              id: "r1",
              label: "Remote 1",
              ice: type === "ice" ? [target] : [],
              root: type === "ice" ? [] : [target],
            },
          ],
          run: {
            attackedServerId: "r1",
            phase: "approach_ice",
            position: { kind: "ice", serverId: "r1", iceIndex: 0 },
            successful: false,
          },
        });
        const before = structuredClone(action);
        const expected =
          locale === "de"
            ? `${title} rezzen`
            : locale === "fr"
              ? `Activer ${title}`
              : `Rez ${title}`;
        expect(
          runWindowActionButtonLabel(running, action, undefined, locale),
        ).toBe(expected);
        expect(
          runAwareActionButtonLabel(running, action, undefined, locale),
        ).toBe(expected);
        expect(boardCardActionLabel(running, action, undefined, locale)).toBe(
          locale === "de" ? "Rezzen" : locale === "fr" ? "Activer" : "Rez",
        );
        expect(
          contextualCardActionLabelWithoutCatalog(
            action,
            undefined,
            locale,
            target,
          ),
        ).toBe(
          locale === "de" ? "Rezzen" : locale === "fr" ? "Activer" : "Rez",
        );
        expect(action).toEqual(before);
        const { run: _run, ...outsideRun } = running;
        expect(
          runAwareActionButtonLabel(outsideRun, action, undefined, locale),
        ).toBe(expected);
      }
    },
  );

  it.each(["en", "fr"] as const)(
    "does not use an unrelated or concealed card as the rez name in %s",
    (locale) => {
      const action = legalAction("corp", "rez_card", "dreff", "Rezzen", {
        cardId: "dreff",
      });
      const generic = locale === "en" ? "Rez" : "Activer";
      expect(
        contextualCardActionLabelWithoutCatalog(
          action,
          undefined,
          locale,
          card("other", "Wrong card", "upgrade"),
        ),
      ).toBe(generic);
      expect(
        contextualCardActionLabelWithoutCatalog(action, undefined, locale, {
          ...card("dreff", "Hidden name", "upgrade"),
          known: false,
        }),
      ).toBe(generic);
    },
  );

  it("labels inactive heap and archive cards distinctly from installed card state", () => {
    expect(inactiveCardZoneBadgeLabel("heap")).toBe("Ablage");
    expect(inactiveCardZoneBadgeLabel("archives")).toBe("Archiv");
    expect(inactiveCardZoneAriaSuffix("heap")).toBe(", in der Ablage abgelegt");
    expect(inactiveCardZoneAriaSuffix("archives")).toBe(", im Archiv abgelegt");
    expect(inactiveCardZoneClassName("heap")).toBe("inactiveZoneHeap");
    expect(inactiveCardZoneClassName("archives")).toBe("inactiveZoneArchives");
    expect(inactiveCardZoneClassName("heap")).not.toBe("unrezzedInstalled");
  });

  it("only offers automatic end turn when end turn is the sole remaining own action", () => {
    const board = view("corp", {
      activeSide: "corp",
      own: { ...view("corp").own, clicks: 0 },
    });
    const endTurn = legalAction("corp", "end_turn", "game_rule", "Zug beenden");
    const scoreAgenda = legalAction(
      "corp",
      "score_agenda",
      "agenda_1",
      "Agenda scoren",
      { cardId: "agenda_1" },
    );

    expect(automaticEndTurnAction(board, [endTurn], "corp")).toBe(endTurn);
    for (const interaction of [
      "accessRevealVisible",
      "exposeReviewVisible",
      "damageImpactVisible",
      "confirmationVisible",
      "actionCueVisible",
    ] as const) {
      expect(
        automaticEndTurnAction(board, [endTurn], "corp", {
          [interaction]: true,
        }),
        interaction,
      ).toBeUndefined();
    }
    expect(
      automaticEndTurnAction(
        {
          ...board,
          run: {
            attackedServerId: "hq",
            phase: "access",
            position: { kind: "server", serverId: "hq" },
            successful: true,
          },
        },
        [endTurn],
        "corp",
      ),
    ).toBeUndefined();
    expect(
      automaticEndTurnAction(board, [endTurn, scoreAgenda], "corp"),
    ).toBeUndefined();
    expect(
      automaticEndTurnAction(
        {
          ...board,
          pendingChoice: {
            choiceId: "choice_1",
            side: "corp",
            source: "test",
            prompt: "Wählen",
            kind: "confirm",
            minSelections: 1,
            maxSelections: 1,
            stateVersion: 1,
            visibility: "public",
            options: [],
          },
        },
        [endTurn],
        "corp",
      ),
    ).toBeUndefined();
    expect(
      automaticEndTurnAction(
        { ...board, activeSide: "runner" },
        [endTurn],
        "corp",
      ),
    ).toBeUndefined();
  });

  it("only offers automatic Corp mandatory draw when no other Corp action is available", () => {
    const board = view("corp", { activeSide: "corp" });
    const mandatoryDraw = legalAction(
      "corp",
      "mandatory_draw",
      "game_rule",
      "Korp Pflichtkarte ziehen",
      {},
      "corp_draw.mandatory_draw",
    );
    const scoreAgenda = legalAction(
      "corp",
      "score_agenda",
      "agenda_1",
      "Agenda scoren",
      { cardId: "agenda_1" },
      "corp_draw.mandatory_draw",
    );
    const rezIce = legalAction(
      "corp",
      "rez_ice",
      "ice_1",
      "ICE rezzen",
      { cardId: "ice_1" },
      "corp_draw.mandatory_draw",
    );

    expect(
      automaticCorpMandatoryDrawAction(board, [mandatoryDraw], "corp"),
    ).toBe(mandatoryDraw);
    expect(
      automaticCorpMandatoryDrawAction(
        board,
        [mandatoryDraw, scoreAgenda],
        "corp",
      ),
    ).toBeUndefined();
    expect(
      automaticCorpMandatoryDrawAction(board, [mandatoryDraw, rezIce], "corp"),
    ).toBeUndefined();
    expect(
      automaticCorpMandatoryDrawAction(board, [mandatoryDraw], "runner"),
    ).toBeUndefined();
    expect(
      automaticCorpMandatoryDrawAction(
        { ...board, pendingChoice: choice("corp") },
        [mandatoryDraw],
        "corp",
      ),
    ).toBeUndefined();
  });

  it("auto-passes only the single explicit cost-free Corp decline action in the current Run", () => {
    const running = view("corp", {
      phase: "run",
      timingPoint: "run.approach_ice",
      run: {
        runId: 7,
        attackedServerId: "rd",
        phase: "approach_ice",
        position: { kind: "ice", serverId: "rd", iceIndex: 0 },
        successful: false,
      },
    });
    const decline = legalAction(
      "corp",
      "decline_rez",
      "game_rule",
      "Nicht rezzen",
      undefined,
      "run.approach_ice",
    );
    const rez = legalAction(
      "corp",
      "rez_ice",
      "ice_1",
      "ICE rezzen",
      { cardId: "ice_1" },
      "run.approach_ice",
    );
    const approachRootPass = legalAction(
      "corp",
      "decline_rez",
      "game_rule",
      "Keine weitere Karte rezzen / Begegnung beginnen",
      { runApproachRootRezPass: true },
      "run.approach_ice",
    );

    const session = { matchId: "example", side: "corp" as const };
    const submitAction = vi
      .fn()
      .mockReturnValueOnce(false)
      .mockReturnValue(true);
    const input: Parameters<typeof submitAutomaticAction>[0] = {
      session,
      payload: {
        ...session,
        matchVersion: 1,
        playerView: { ...running, legalActions: [rez, decline] },
      },
      connection: "online",
      corpRunAutoPassKey: "example:7",
      gameplaySettingsLoaded: false,
      autoCorpMandatoryDrawEnabled: false,
      autoEndTurnEnabled: false,
      autoDiscardEnabled: false,
      overlays: {},
      activeDiscardChoice: null,
      selectedDiscardOptionIds: [],
      submitAction,
      submitChoiceOptions: vi.fn(),
    };
    const last = { current: null };
    submitAutomaticAction(
      { ...input, reinforcedWindowHoldEnabled: true },
      last,
    );
    expect(submitAction).not.toHaveBeenCalled();
    submitAutomaticAction({ ...input, corpRunAutoPassKey: "example:6" }, last);
    submitAutomaticAction(
      { ...input, session: { ...session, matchId: "another" } },
      last,
    );
    submitAutomaticAction({ ...input, connection: "offline" }, last);
    expect(submitAction).not.toHaveBeenCalled();
    submitAutomaticAction(input, last);
    submitAutomaticAction(input, last);
    submitAutomaticAction(input, last);
    expect(submitAction).toHaveBeenCalledTimes(2);
    expect(submitAction).toHaveBeenLastCalledWith(decline, {
      confirmationAudio: false,
    });
    submitAutomaticAction(
      { ...input, payload: { ...input.payload!, matchVersion: 2 } },
      last,
    );
    expect(submitAction).toHaveBeenCalledTimes(3);
    expect(isAutomaticCorpRunPassAction(decline)).toBe(true);
    expect(actionButtonLabel(approachRootPass)).toBe(
      "Keine weitere Karte rezzen / Begegnung beginnen",
    );
    expect(automaticCorpRunPassAction(running, [rez, decline], "corp")).toBe(
      decline,
    );
    expect(
      automaticCorpRunPassAction(
        { ...running, pendingChoice: choice("corp") },
        [decline],
        "corp",
      ),
    ).toBeUndefined();
    expect(
      automaticCorpRunPassAction(running, [decline], "runner"),
    ).toBeUndefined();
    expect(
      automaticCorpRunPassAction(view("corp"), [decline], "corp"),
    ).toBeUndefined();
  });

  it("does not treat choices, paid actions or ambiguous pass actions as automatic Run passes", () => {
    const running = view("corp", {
      phase: "run",
      run: {
        runId: 8,
        attackedServerId: "hq",
        phase: "movement",
        position: { kind: "server", serverId: "hq" },
        successful: false,
      },
    });
    const decline = legalAction(
      "corp",
      "decline_rez",
      "game_rule",
      "Nichts rezzen / Weiter",
      undefined,
      "run.jack_out_window",
    );
    const paidDecline = { ...decline, costs: [{ credits: 1 }] };
    const choicePass = legalAction(
      "corp",
      "resolve_choice",
      "game_rule",
      "Nicht nutzen",
      undefined,
      "run.encounter_ice",
    );

    expect(isAutomaticCorpRunPassAction(paidDecline)).toBe(false);
    expect(isAutomaticCorpRunPassAction(choicePass)).toBe(false);
    expect(
      automaticCorpRunPassAction(
        running,
        [decline, { ...decline, actionId: "second" }],
        "corp",
      ),
    ).toBeUndefined();
  });

  it("labels the German run abort with the offered cost", () => {
    const action = legalAction(
      "runner",
      "jack_out",
      "game_rule",
      "Jack out",
      undefined,
      "run.jack_out_window",
    );
    expect(actionButtonLabel(action)).toBe("Run abbrechen");
    expect(actionButtonLabel({ ...action, costs: [{ credits: 1 }] })).toBe(
      "Run abbrechen (1 Credit)",
    );
    expect(actionButtonLabel({ ...action, costs: [{ credits: 2 }] })).toBe(
      "Run abbrechen (2 Credits)",
    );
  });

  it("maps RunTimeline state, active target and server labels without raw V1.0.5 labels", () => {
    const ice1 = card("ice_1", "Inner ICE", "ice");
    const ice2 = card("ice_2", "Middle ICE", "ice");
    const ice3 = card("ice_3", "Outer ICE", "ice");
    const running = view("runner", {
      servers: [
        { id: "hq", label: "HQ", ice: [], root: [] },
        { id: "rd", label: "R&D", ice: [ice1, ice2, ice3], root: [] },
      ],
      run: {
        attackedServerId: "rd",
        phase: "movement",
        position: { kind: "ice", serverId: "rd", iceIndex: 2 },
        successful: false,
      },
    });

    expect(
      currentRunTimelineStep(running, [
        legalAction(
          "runner",
          "jack_out",
          "basic_action",
          "Jack out",
          undefined,
          "run.jack_out_window",
        ),
      ]),
    ).toBe("movement");
    expect(runTargetServerIds(running)).toEqual(["rd"]);
    expect(activeRunIceInstanceId(running)).toBe("ice_3");
    expect(runCurrentIceLabel(running)).toBe("ICE 3");
    expect(runPositionStatusLabel(running)).toBe(
      "Aktuell: vor ICE 3 (1 von 3)",
    );
    expect(runWindowStatusLabel(running)).toBe("ICE 3 (1 von 3)");
    expect(
      runPhaseOpportunityKinds([
        legalAction(
          "corp",
          "rez_card",
          "root_1",
          "Node rezzen",
          undefined,
          "run.movement_rez_window",
        ),
        legalAction(
          "runner",
          "continue_run",
          "game_rule",
          "Run fortsetzen",
          undefined,
          "run.jack_out_window",
        ),
        legalAction(
          "runner",
          "jack_out",
          "game_rule",
          "Jack-out",
          undefined,
          "run.jack_out_window",
        ),
        legalAction(
          "corp",
          "decline_rez",
          "game_rule",
          "Nichts rezzen / Weiter",
          undefined,
          "run.movement_rez_window",
        ),
      ]),
    ).toEqual(["card_rez", "continue", "jack_out", "pass"]);
    expect(
      runAwareActionButtonLabel(
        running,
        legalAction(
          "runner",
          "jack_out",
          "game_rule",
          "Jack-out",
          undefined,
          "run.jack_out_window",
        ),
      ),
    ).toBe("Run vor ICE 3 abbrechen");
    expect(
      runAwareActionButtonLabel(
        running,
        legalAction(
          "runner",
          "continue_run",
          "game_rule",
          "Run fortsetzen",
          undefined,
          "run.jack_out_window",
        ),
      ),
    ).toBe("Weiterlaufen: zu ICE 3");
    expect(serverDisplayLabel("rd")).toBe("F&E");
    expect(serverDisplayLabel("archives")).toBe("Archiv");
    expect(serverDisplayLabel("r2")).toBe("Remote 2");
    expect(serverDisplayLabel("Remote 3")).toBe("Remote 3");
    expect(
      actionButtonLabel(
        legalAction(
          "corp",
          "advance_card",
          "basic_action",
          "Agenda in Remote 2 advancen",
        ),
      ),
    ).toBe("Installation ausbauen");
    expect(
      actionButtonLabel(
        legalAction(
          "runner",
          "continue_run",
          "game_rule",
          "Subroutinen auslösen (Run endet)",
          undefined,
          "run.encounter_ice",
        ),
      ),
    ).toBe("Subroutinen auslösen (Run endet)");
  });

  it("derives the selected server for action and choice icons", () => {
    expect(
      serverTargetIdForAction(
        legalAction("corp", "score_agenda", "agenda_1", "Agenda scoren", {
          serverId: "hq",
          selectedServerId: "rd",
        }),
      ),
    ).toBe("rd");
    expect(
      serverTargetIdForAction(
        legalAction("runner", "start_run", "basic_action", "Run auf HQ", {
          targetServerId: "r1",
          serverId: "hq",
        }),
      ),
    ).toBe("r1");
    expect(
      serverTargetIdForChoiceOption(
        { id: "fort_rd", label: "R&D", value: "rd" },
        ["hq", "rd", "archives", "r1"],
      ),
    ).toBe("rd");
    expect(
      serverTargetIdForChoiceOption(
        { id: "fort_none", label: "Keine Karten exposen", value: "none" },
        ["hq", "rd", "archives", "r1"],
      ),
    ).toBeNull();
  });

  it("classifies interaction ambience from safe UI actions, choices, and run phase", () => {
    const movementRun = view("runner", {
      phase: "run",
      run: {
        attackedServerId: "rd",
        phase: "movement",
        position: { kind: "server", serverId: "rd" },
        successful: false,
      },
    });
    const movementAction = legalAction(
      "runner",
      "continue_run",
      "game_rule",
      "ICE passieren",
      undefined,
      "run.jack_out_window",
    );
    const pumpAction = legalAction(
      "runner",
      "pump_breaker",
      "breaker_1",
      "Simple Decoder pumpen",
      { breakerId: "breaker_1", iceId: "ice_1" },
      "run.encounter_ice",
    );
    const trashAction = legalAction(
      "runner",
      "trash_accessed_card",
      "game_rule",
      "PAD Campaign trashen",
      undefined,
      "access.resolve_card",
    );
    const traceChoice = {
      ...choice("runner"),
      source: "trace.link_bid",
      prompt: "Trace-Gebot wählen",
      options: [
        { id: "bid_0", label: "0 Credits", value: "0" },
        { id: "bid_2", label: "2 Credits", value: "2" },
      ],
    };

    expect(interactionAmbienceClassName("damage")).toBe("ambience-damage");
    expect(interactionAmbienceClassName("agenda")).toBe("ambience-agenda");
    expect(actionInteractionAmbience(trashAction)).toBe("trash");
    expect(actionInteractionAmbience(pumpAction)).toBe("pump");
    expect(actionsInteractionAmbience([movementAction, trashAction])).toBe(
      "trash",
    );
    expect(choiceInteractionAmbience(traceChoice)).toBe("trace");
    expect(
      actionInteractionAmbience(
        legalAction(
          "corp",
          "gain_credit",
          "scored_agenda_1",
          "Agenda-Fähigkeit nutzen",
          { agendaAbility: "hosted_credit" },
        ),
      ),
    ).toBe("agenda");
    expect(
      choiceInteractionAmbience({
        ...choice("corp"),
        source: "scored_agenda.choose_target",
        prompt: "Ziel wählen",
      }),
    ).toBe("agenda");
    expect(
      actionCueInteractionAmbience({
        actionType: "activated_card_ability",
        title: "Die Korp-KI hat Marine Arcology genutzt.",
        cardType: "agenda",
        visibility: "public",
      }),
    ).toBe("agenda");
    expect(
      actionCueInteractionAmbience({
        actionType: "continue_run",
        title: "Der Runner hat Simple Barrier ICE passiert.",
        visibility: "public",
      }),
    ).toBe("movement");
    expect(
      actionCueInteractionAmbience({
        actionType: "access_card",
        title: "Der Runner greift auf eine Karte zu.",
        visibility: "public",
      }),
    ).toBe("access");
    expect(
      actionCueInteractionAmbience({
        actionType: "trash_accessed_card",
        title: "Der Runner trasht die Karte.",
        visibility: "public",
      }),
    ).toBe("trash");
    expect(
      actionCueInteractionAmbience({
        actionType: "install_card",
        title: "Die Korp installiert eine verdeckte Karte.",
        cardType: "agenda",
        visibility: "redacted",
      }),
    ).toBeNull();
    expect(
      runWindowInteractionAmbience(movementRun, [movementAction], "movement"),
    ).toBe("movement");
    expect(
      runWindowInteractionAmbience(movementRun, [pumpAction], "break"),
    ).toBe("pump");
  });

  it("marks ICE in a server with rezzed Tesseract Fort Construction", () => {
    const tesseract = {
      ...card("tesseract_1", "Tesseract Fort Construction", "upgrade", true),
      definitionId: 582,
    };
    const server = {
      id: "r1" as const,
      label: "Remote 1",
      ice: [card("ice_1", "Wall of Static", "ice")],
      root: [tesseract],
    };

    expect(iceModifierBadgesForServer(server)).toEqual([
      {
        key: "tesseract-additional-subroutine",
        sourceDefinitionId: 582,
        shortLabel: "+Sub",
        ariaLabel:
          "Tesseract Fort Construction: zusätzliche Subroutine auf diesem ICE",
        tooltip: "Tesseract Fort Construction: zusätzliche Subroutine",
        testId: "tesseract-ice-subroutine-badge",
      },
    ]);
    expect(
      iceModifierBadgesForServer({
        ...server,
        root: [{ ...tesseract, rezzed: false }],
      }),
    ).toEqual([]);
    expect(
      iceModifierBadgesForServer({
        ...server,
        root: [{ ...tesseract, known: false }],
      }),
    ).toEqual([]);
  });

  it("marks only an explicitly active alternate ICE subtype", () => {
    expect(
      variableIceSubtypeBadgeForCard({
        ...card("caryatid_1", "Caryatid", "ice", true),
        subtypes: ["code_gate"],
        printedSubtypes: ["wall"],
        alternateIceSubtypeActive: true,
      }),
    ).toEqual({
      key: "variable-subtype-caryatid_1-code_gate",
      shortLabel: "Code Gate",
      ariaLabel: "Caryatid ist aktuell als Code Gate gerezzt",
      tooltip:
        "Caryatid ist aktuell als Code Gate gerezzt. Gedruckte Subtypen: Wall.",
      testId: "variable-ice-subtype-badge",
      icon: "none",
      tone: "subtype",
    });
    expect(
      variableIceSubtypeBadgeForCard({
        ...card("caryatid_2", "Caryatid", "ice", true),
        subtypes: ["wall"],
        printedSubtypes: ["wall"],
        alternateIceSubtypeActive: true,
      }),
    ).toBeNull();
    expect(
      variableIceSubtypeBadgeForCard({
        ...card("asp_1", "Asp", "ice", true),
        subtypes: ["sentry"],
        printedSubtypes: ["flatline", "sentry"],
      }),
    ).toBeNull();
  });

  it("keeps card-sourced gain-credit actions on their specific labels", () => {
    const basic = legalAction(
      "corp",
      "gain_credit",
      "basic_action",
      "1 Credit nehmen",
    );
    const privatePolice = legalAction(
      "corp",
      "gain_credit",
      "private_police_1",
      "Private Cybernet Police: Trace 5 starten",
      {
        cardId: "private_police_1",
        agendaAbility: "private_cybernet_police",
        traceValue: 5,
      },
    );
    const seeya = legalAction(
      "runner",
      "gain_credit",
      "seeya_1",
      "SeeYa: Karte in HQ expose",
      {
        cardId: "seeya_1",
        serverId: "hq",
      },
    );

    const split = splitLegalActions([basic, privatePolice, seeya]);

    expect(split.primaryActions).toEqual([basic]);
    expect(split.contextualActions).toEqual([privatePolice, seeya]);
    expect(actionButtonLabel(basic)).toBe("Credit nehmen");
    expect(actionButtonLabel(privatePolice)).toBe(
      "Private Cybernet Police: Trace 5 starten",
    );
    expect(
      actionMatchesContext(seeya, {
        kind: "card",
        id: "seeya_1",
        label: "SeeYa",
      }),
    ).toBe(true);
    expect(contextualCardActionLabel(seeya)).toBe("Karte in HQ expose");
  });

  it("removes redundant installed asset names from card-context action labels", () => {
    const bbs = legalAction(
      "corp",
      "gain_credit",
      "bbs_1",
      "BBS Whispering Campaign: 2 Credits",
      {
        cardId: "bbs_1",
        v1917AssetAbility: "gain_credits",
        gainCreditsAmount: 2,
      },
    );
    const bloodCat = legalAction(
      "corp",
      "gain_credit",
      "blood_cat_1",
      "Blood Cat: Trace 5 starten",
      {
        cardId: "blood_cat_1",
        v1917AssetAbility: "trace_3_tag",
        traceValue: 5,
      },
    );
    const southAfrican = legalAction(
      "corp",
      "gain_credit",
      "south_african_1",
      "South African Mining Corp: 6 Credits und trashen",
      {
        cardId: "south_african_1",
        v1920AssetAbility: "south_african_mining_corp_gain_6_trash",
        gainCreditsAmount: 6,
      },
    );
    const trashNode = legalAction(
      "runner",
      "trash_accessed_card",
      "node_1",
      "South African Mining Corp trashen",
      {
        accessedCardId: "node_1",
      },
    );

    expect(actionButtonLabel(bbs)).toBe("BBS Whispering Campaign: 2 Credits");
    expect(contextualCardActionLabel(bbs)).toBe("2 Credits");
    expect(contextualCardActionLabel(bloodCat)).toBe("Trace 3 starten");
    expect(actionButtonLabel(southAfrican)).toBe(
      "South African Mining Corp: 6 Credits und trashen",
    );
    expect(contextualCardActionLabel(southAfrican)).toBe("6 Credits nehmen");
    expect(contextualCardActionLabel(trashNode)).toBe("Trashen");
  });

  it("uses compact labels for scored agenda credit actions in card context", () => {
    const corporateCoup = legalAction(
      "corp",
      "gain_credit",
      "coup_1",
      "Corporate Coup: 3 Credits aus Coup-Counter",
      {
        cardId: "coup_1",
        agendaAbility: "corporate_coup",
        gainCreditsAmount: 3,
        removePowerCounterAmount: 3,
      },
    );

    expect(actionButtonLabel(corporateCoup)).toBe(
      "Corporate Coup: 3 Credits aus Coup-Counter",
    );
    expect(contextualCardActionLabel(corporateCoup)).toBe("3 Credits nehmen");
  });

  it("drops the card-name prefix for a CardSpec card menu action", () => {
    const aujourdOui = legalAction(
      "runner",
      "activated_card_ability",
      "aujourdoui_1",
      "Aujourd'Oui: Top 5 nach Programmen prüfen",
      {
        cardId: "aujourdoui_1",
      },
    );

    expect(actionButtonLabel(aujourdOui)).toBe(
      "Aujourd'Oui: Top 5 nach Programmen prüfen",
    );
    expect(contextualCardActionLabel(aujourdOui)).toBe(
      "Top 5 nach Programmen prüfen",
    );
  });

  it.each(["movement", "approach_ice", "encounter_ice"] as const)(
    "shows the known ICE name in the run header during %s",
    (phase) => {
      const ice = card(
        "ice_1",
        "A very long ICE name that must remain complete in the tooltip",
        "ice",
      );
      const running = view("corp", {
        servers: [{ id: "hq", label: "HQ", ice: [ice], root: [] }],
        run: {
          attackedServerId: "hq",
          phase,
          position: { kind: "ice", serverId: "hq", iceIndex: 0 },
          successful: false,
        },
      });
      expect(runHeaderIceTitle(running)).toBe(ice.title);
      ice.known = false;
      expect(runHeaderIceTitle(running)).toBeNull();
    },
  );

  it.each([
    ["de", deMessages, "Weiter zur Annäherung", "Weiter zum Zugriff"],
    ["en", enMessages, "Continue to approach", "Continue to access"],
    ["fr", frMessages, "Passer à l’approche", "Passer à l’accès"],
  ] as const)(
    "distinguishes movement and approach in two header rows (%s)",
    (locale, messages, approachPass, accessPass) => {
      const shock = card("shock", "Shock.r", "ice", false);
      const running = view("corp", {
        timingPoint: "run.movement_rez_window",
        servers: [
          {
            id: "r1",
            label: "Remote 1",
            ice: [card("inner", "Inner ICE", "ice"), shock],
            root: [],
          },
        ],
        run: {
          attackedServerId: "r1",
          phase: "movement",
          position: { kind: "ice", serverId: "r1", iceIndex: 1 },
          successful: false,
        },
      });
      const pass = legalAction(
        "corp",
        "decline_rez",
        "game_rule",
        "Nichts rezzen / Weiter",
        { runRootRezPass: true },
        "run.movement_rez_window",
      );
      expect(runAwareActionButtonLabel(running, pass, undefined, locale)).toBe(
        approachPass,
      );
      expect(runWindowActionButtonLabel(running, pass, undefined, locale)).toBe(
        approachPass,
      );
      expect(runHeaderTargetLabel(running, messages.Board.run.hiddenIce)).toBe(
        "→ ICE 2 · Shock.r",
      );
      running.run!.phase = "approach_ice";
      running.timingPoint = "run.approach_ice";
      const declineIce = legalAction(
        "corp",
        "decline_rez",
        "game_rule",
        "ICE nicht rezzen",
        undefined,
        "run.approach_ice",
      );
      expect(runHeaderTargetLabel(running, messages.Board.run.hiddenIce)).toBe(
        "ICE 2 · Shock.r",
      );
      expect(
        runWindowActionButtonLabel(running, declineIce, undefined, locale),
      ).not.toBe(approachPass);

      running.run!.phase = "movement";
      running.timingPoint = "run.movement_rez_window";
      running.run!.encounteredIce = card(
        "passed",
        "Haunting Inquisition",
        "ice",
      );
      expect(runHeaderIceTitle(running)).toBe("Shock.r");
      shock.known = false;
      expect(runHeaderTargetLabel(running, messages.Board.run.hiddenIce)).toBe(
        `→ ICE 2 · ${messages.Board.run.hiddenIce}`,
      );
      running.run!.position = { kind: "server", serverId: "r1" };
      expect(
        runHeaderTargetLabel(running, messages.Board.run.hiddenIce),
      ).toBeNull();
      expect(runWindowActionButtonLabel(running, pass, undefined, locale)).toBe(
        accessPass,
      );
      running.timingPoint = "run.jack_out_window";
      const fortPass = legalAction(
        "corp",
        "decline_rez",
        "game_rule",
        "Keine Fort-Aktion / Weiter",
        { runFortPassPass: true },
        "run.jack_out_window",
      );
      expect(
        runWindowActionButtonLabel(running, fortPass, undefined, locale),
      ).not.toBe(accessPass);
    },
  );

  it("uses the temporary encountered ICE and clears the header name at the server", () => {
    const running = view("runner", {
      servers: [
        {
          id: "hq",
          label: "HQ",
          ice: [card("ice_1", "Data Wall", "ice")],
          root: [],
        },
      ],
      run: {
        attackedServerId: "hq",
        phase: "encounter_ice",
        position: { kind: "ice", serverId: "hq", iceIndex: 0 },
        encounteredIce: card("temporary_ice", "Marionette", "ice"),
        successful: false,
      },
    });
    expect(runHeaderIceTitle(running)).toBe("Marionette");
    running.run!.position = { kind: "server", serverId: "hq" };
    expect(runHeaderIceTitle(running)).toBeNull();
    expect(runHeaderIceTitle(view("runner"))).toBeNull();
  });

  it("labels encounter breaker actions against the current ICE", () => {
    const encounteredIce = card("ice_2", "Data Wall", "ice");
    const running = view("runner", {
      servers: [
        {
          id: "hq",
          label: "HQ",
          ice: [card("ice_1", "Inner ICE", "ice"), encounteredIce],
          root: [],
        },
      ],
      run: {
        attackedServerId: "hq",
        phase: "encounter_ice",
        position: { kind: "ice", serverId: "hq", iceIndex: 1 },
        encounteredIce,
        successful: false,
      },
    });
    const pump = legalAction(
      "runner",
      "pump_breaker",
      "breaker_1",
      "Replicator: Stärke +1",
      { breakerId: "breaker_1", iceId: "ice_2" },
      "run.encounter_ice",
    );
    const passIce = legalAction(
      "runner",
      "continue_run",
      "game_rule",
      "ICE passieren",
      { encounterContinue: true, unbrokenSubroutineCount: 0 },
      "run.encounter_ice",
    );

    expect(runPositionStatusLabel(running)).toBe(
      "Aktuell: Begegnung mit ICE 2 (1 von 2)",
    );
    expect(runWindowStatusLabel(running)).toBe("ICE 2 (1 von 2)");
    expect(runAwareActionButtonLabel(running, pump)).toBe(
      "Stärke +1 (HQ ICE 2 · Data Wall)",
    );
    expect(runAwareActionButtonLabel(running, passIce)).toBe("ICE 2 passieren");
  });

  it.each(["corp", "runner"] as const)(
    "highlights end turn only while %s has unused actions",
    (side) => {
      const board = view(side, { own: { ...view(side).own, clicks: 1 } });
      const endTurn = legalAction(side, "end_turn", "game_rule", "Zug beenden");
      const credit = legalAction(
        side,
        "gain_credit",
        "game_rule",
        "Credit nehmen",
      );
      const draw = legalAction(side, "draw_card", "game_rule", "Karte ziehen");

      expect(actionButtonTone(board, endTurn)).toBe("danger");
      expect(actionButtonTone(board, credit)).toBe("default");
      expect(actionButtonTone(board, draw)).toBe("default");

      const spent = { ...board, own: { ...board.own, clicks: 0 } };
      expect(actionButtonTone(spent, endTurn)).toBe("default");
      expect(orderedActionGroups(spent, [endTurn]).preferred).toBe(endTurn);
      expect(orderedActionGroups(board, [endTurn]).reserve).toBe(true);
    },
  );

  it("marks voluntary run aborts and unnecessary breaker pumps with action tones", () => {
    const decoder = {
      ...card("breaker_1", "Simple Decoder", "program"),
      subtypes: ["icebreaker"],
      rulesText:
        "1 Credit: Break code gate subroutine.\n1 Credit: +1 strength.",
      strength: 3,
    } satisfies VisibleCard;
    const underStrengthDecoder = {
      ...decoder,
      strength: 2,
    } satisfies VisibleCard;
    const encounteredIce = {
      ...card("ice_1", "Data Wall", "ice"),
      subtypes: ["code_gate"],
      strength: 3,
    } satisfies VisibleCard;
    const running = view("runner", {
      activeSide: "runner",
      phase: "run",
      timingPoint: "run.encounter_ice",
      own: {
        ...view("runner").own,
        rig: [decoder],
      },
      run: {
        attackedServerId: "rd",
        phase: "encounter_ice",
        position: { kind: "ice", serverId: "rd", iceIndex: 0 },
        encounteredIce,
        successful: false,
      },
    });
    const underStrengthRunning = {
      ...running,
      own: {
        ...running.own,
        rig: [underStrengthDecoder],
      },
    } satisfies PlayerView;
    const jackOut = legalAction(
      "runner",
      "jack_out",
      "game_rule",
      "Jack-out",
      undefined,
      "run.jack_out_window",
    );
    const continueRun = legalAction(
      "runner",
      "continue_run",
      "game_rule",
      "Subroutinen auslösen (Run endet)",
      { encounterContinue: true, unbrokenSubroutineCount: 1 },
      "run.encounter_ice",
    );
    const passIce = legalAction(
      "runner",
      "continue_run",
      "game_rule",
      "ICE passieren",
      { encounterContinue: true, unbrokenSubroutineCount: 0 },
      "run.encounter_ice",
    );
    const paySnowbank = legalAction(
      "runner",
      "continue_run",
      "game_rule",
      "Subroutinen auslösen (Runner zahlt 1 Credit)",
      {
        encounterContinue: true,
        encounterWillEndRun: false,
        unbrokenSubroutineCount: 1,
        payOrEndRunSubroutinePayment: 1,
      },
      "run.encounter_ice",
      { payOrEndRunSubroutineIndexes: [0] },
    );
    const payWithDamage = legalAction(
      "runner",
      "continue_run",
      "game_rule",
      "Subroutinen auslösen (Runner zahlt 1 Credit)",
      {
        encounterContinue: true,
        encounterWillEndRun: false,
        unbrokenSubroutineCount: 2,
        payOrEndRunSubroutinePayment: 1,
      },
      "run.encounter_ice",
      { payOrEndRunSubroutineIndexes: [1] },
    );
    const pump = legalAction(
      "runner",
      "pump_breaker",
      "breaker_1",
      "Simple Decoder: Stärke +1",
      { breakerId: "breaker_1", iceId: "ice_1" },
      "run.encounter_ice",
    );

    expect(actionButtonTone(running, jackOut)).toBe("danger");
    expect(actionButtonTone(running, continueRun)).toBe("danger");
    expect(actionButtonTone(running, passIce)).toBe("default");
    expect(actionButtonTone(running, paySnowbank)).toBe("warning");
    expect(actionButtonTone(running, payWithDamage)).toBe("danger");
    expect(actionButtonTone(running, pump)).toBe("warning");
    expect(actionButtonTone(underStrengthRunning, pump)).toBe("default");

    const mismatch = {
      ...underStrengthRunning,
      run: { ...running.run!, mismatchedPumpBreakerIds: ["breaker_1"] },
    };
    expect(actionButtonTone(mismatch, pump)).toBe("warning");
    const risky = orderedActionGroups(mismatch, [pump, continueRun, jackOut]);
    expect(
      risky.entries.map(({ entry }) => entry.kind === "action" && entry.action),
    ).toEqual([jackOut, continueRun, pump]);
    expect(risky.reserve).toBe(true);
    expect(risky.preferred).toBeUndefined();
    const advance = orderedActionGroups(running, [passIce, pump]);
    expect(advance.preferred).toBe(passIce);
    expect(advance.reserve).toBe(false);
  });

  it("keeps breaker actions on the breaker card, not the encountered ICE", () => {
    const pump = legalAction(
      "runner",
      "pump_breaker",
      "breaker_1",
      "Simple Decoder: Stärke +1",
      { breakerId: "breaker_1", iceId: "ice_1" },
      "run.encounter_ice",
    );
    pump.targetRequirements = [
      { id: "encountered_ice", kind: "card", sourceIceRef: "ice_1" },
    ];

    expect(
      actionMatchesContext(pump, {
        kind: "card",
        id: "breaker_1",
        label: "Simple Decoder",
      }),
    ).toBe(true);
    expect(
      actionMatchesContext(pump, {
        kind: "card",
        id: "breaker_2",
        label: "Simple Decoder",
      }),
    ).toBe(false);
    expect(
      actionMatchesContext(pump, {
        kind: "card",
        id: "ice_1",
        label: "Fetch 4.0.1",
      }),
    ).toBe(false);
  });

  it("places main-phase rez actions for installed upgrades on the card context", () => {
    const upgradeRez = legalAction(
      "corp",
      "rez_ice",
      "game_rule",
      "Karte in Remote 1 rezzen",
      { cardId: "upgrade_1", serverId: "r1" },
    );
    const runIceRez = legalAction(
      "corp",
      "rez_ice",
      "game_rule",
      "ICE rezzen",
      { cardId: "ice_1", serverId: "r1" },
      "run.approach_ice",
    );

    const split = splitLegalActions([upgradeRez, runIceRez]);

    expect(split.contextualActions).toEqual([upgradeRez]);
    expect(split.primaryActions).toEqual([runIceRez]);
    expect(
      actionMatchesContext(upgradeRez, {
        kind: "card",
        id: "upgrade_1",
        label: "Tesseract Fort Construction",
      }),
    ).toBe(true);
    expect(contextualCardActionLabel(upgradeRez)).toBe("Rezzen");
  });

  it("shows access progress only from PlayerView breach data", () => {
    const firstAccess = view("runner", {
      run: {
        attackedServerId: "hq",
        phase: "access",
        successful: true,
        breach: {
          breachId: "breach_1",
          serverId: "hq",
          currentIndex: 0,
          remainingCount: 2,
          completed: false,
        },
      },
    });
    const secondAccess = view("runner", {
      run: {
        attackedServerId: "hq",
        phase: "access",
        successful: true,
        breach: {
          breachId: "breach_1",
          serverId: "hq",
          currentIndex: 1,
          remainingCount: 1,
          completed: false,
        },
      },
    });

    expect(currentRunTimelineStep(secondAccess, [])).toBe("access");
    expect(breachProgressLabel(firstAccess)).toBe("Zugriff 1 von 2");
    expect(breachProgressLabel(secondAccess)).toBe("Zugriff 2 von 2");
  });

  it("explains additional R&D accesses from Highlighter counters", () => {
    const corpIdentity = {
      ...card("corp_identity", "Korp Identity", "identity"),
      counterDisplays: [
        {
          id: "runner_virus_corp_highlighter",
          amount: 3,
          displayKind: "virus",
          label: "Highlighter-Counter",
          ariaLabel: "3 Highlighter-Counter",
          counterType: "highlighter",
          usageHint: "status_marker",
        },
      ],
    } satisfies VisibleCard;
    const secondAccess = view("runner", {
      opponent: {
        ...view("runner").opponent,
        identity: corpIdentity,
      },
      run: {
        attackedServerId: "rd",
        phase: "access",
        successful: true,
        breach: {
          breachId: "breach_1",
          serverId: "rd",
          currentIndex: 1,
          remainingCount: 2,
          completed: false,
        },
      },
    });

    expect(breachHighlighterAccessHint(secondAccess)).toBe(
      "Zusätzlicher F&E-Zugriff 2 von 3: Die Korp hat 3 Highlighter-Counter.",
    );
  });

  it("groups public Runner rig cards without implying hidden cards", () => {
    const groups = groupRunnerRigCards([
      card("program_1", "Program", "program"),
      card("hardware_1", "Hardware", "hardware"),
      card("resource_1", "Resource", "resource"),
    ]);

    expect(groups.map((group) => group.key)).toEqual([
      "program",
      "hardware",
      "resource",
    ]);
    expect(
      groups.flatMap((group) => group.cards.map((entry) => entry.instanceId)),
    ).toEqual(["program_1", "hardware_1", "resource_1"]);
  });

  it("keeps hosted Runner programs beside their visible host instead of in the MU lane", () => {
    const host = card("spin_chip_1", "Eurocorpse (TM) Spin Chip", "hardware");
    const hostedKrash = {
      ...card("krash_1", "Krash", "program"),
      hostedOn: host.instanceId,
      hostedOnLabel: "Eurocorpse (TM) Spin Chip",
    } satisfies VisibleCard;
    const regularProgram = card("cloak_1", "Cloak", "program");
    const cards = [hostedKrash, regularProgram, host];
    const groups = groupRunnerRigCards(cards);

    expect(
      groups.flatMap((group) => group.cards.map((entry) => entry.instanceId)),
    ).toEqual(["cloak_1", "spin_chip_1"]);
    expect(runnerHostedCardsForHost(cards, host.instanceId)).toEqual([
      hostedKrash,
    ]);
  });

  it("can keep the Runner program group visible for an empty MU display", () => {
    const defaultGroups = groupRunnerRigCards([]);
    const visibleProgramGroups = groupRunnerRigCards([], {
      includeEmptyProgramGroup: true,
    });

    expect(defaultGroups).toEqual([]);
    expect(visibleProgramGroups).toEqual([{ key: "program", cards: [] }]);
  });

  it("summarizes public Runner MU for the Corp rig view", () => {
    const corpView = view("corp", {
      opponent: {
        ...view("corp").opponent,
        rig: [
          card("killer_1", "Simple Killer", "program"),
          card("chip_1", "Memory Chip", "hardware"),
        ],
        memoryUsed: 2,
        memoryLimit: 4,
      },
    });

    expect(runnerRigMemorySummary(corpView, "opponent")).toEqual({
      used: 2,
      limit: 4,
      text: "2/4",
    });

    const updatedCorpView = view("corp", {
      opponent: {
        ...corpView.opponent,
        rig: [card("killer_1", "Simple Killer", "program")],
        memoryUsed: 1,
      },
    });

    expect(runnerRigMemorySummary(updatedCorpView, "opponent")?.text).toBe(
      "1/4",
    );
  });

  it("keeps Corp installed rez state side-safe", () => {
    expect(
      corpInstalledCardState({
        instanceId: "hidden_ice",
        known: false,
        rezzed: false,
      }),
    ).toBe("hidden");
    expect(corpInstalledCardState(card("corp_ice", "Wall", "ice", false))).toBe(
      "unrezzed",
    );
    expect(
      corpInstalledCardState(card("rezzed_ice", "Wall", "ice", true)),
    ).toBe("rezzed");
  });

  it("identifies concealed Runner hidden-resource cards for board rendering", () => {
    expect(
      isConcealedRunnerResourceCard({
        concealed: true,
        hiddenRunnerResource: true,
        type: "resource",
        subtypes: ["hidden"],
      }),
    ).toBe(true);
    expect(
      isConcealedRunnerResourceCard({
        concealed: true,
        type: "resource",
        subtypes: ["hidden_runner_resource"],
      }),
    ).toBe(true);
    expect(
      isConcealedRunnerResourceCard({
        concealed: false,
        hiddenRunnerResource: true,
        type: "resource",
        subtypes: ["hidden"],
      }),
    ).toBe(false);
    expect(
      isConcealedRunnerResourceCard({
        concealed: true,
        type: "resource",
        subtypes: ["connection"],
      }),
    ).toBe(false);
  });

  it("shows installed state only for installed corp lanes, not Archives root cards", () => {
    expect(showInstalledCorpState("archives", "root")).toBe(false);
    expect(showInstalledCorpState("archives", "ice")).toBe(true);
    expect(showInstalledCorpState("hq", "root")).toBe(true);
    expect(showInstalledCorpState("r1", "root")).toBe(true);
  });

  it("groups open remote roots while hidden cards and private access views keep their slots", () => {
    const leakedUpgradeA: VisibleCard = {
      instanceId: "upgrade_a",
      known: false,
      rezzed: false,
      title: "Simple Upgrade",
      definitionId: 606,
      type: "upgrade",
      trashCost: 4,
    };
    const rezzedNode = card(11007, "Simple Economy Asset", "asset", true);
    const privatelyViewedUpgrade = card(
      11008,
      "Simple Upgrade",
      "upgrade",
      false,
    );
    const leakedUpgradeB: VisibleCard = {
      instanceId: "upgrade_b",
      known: false,
      rezzed: false,
      title: "Simple Upgrade",
      definitionId: 606,
      type: "upgrade",
      trashCost: 4,
    };

    const rezzedUpgrade = card("open_upgrade", "Open Upgrade", "upgrade");
    const runnerCards = corpRootCardsForDisplay("runner", "r1", [
      leakedUpgradeA,
      rezzedUpgrade,
      rezzedNode,
      privatelyViewedUpgrade,
      leakedUpgradeB,
    ]);

    expect(runnerCards.map((entry) => entry.instanceId)).toEqual([
      "11007",
      "upgrade_b",
      "11008",
      "upgrade_a",
      "open_upgrade",
    ]);
    expect(runnerCards[0]).toMatchObject({
      known: true,
      title: "Simple Economy Asset",
      definitionId: 11007,
      type: "asset",
      rezzed: true,
    });
    expect(runnerCards[2]).toMatchObject({
      known: true,
      title: "Simple Upgrade",
      definitionId: 11008,
      type: "upgrade",
      rezzed: false,
    });
    expect(corpInstalledCardState(runnerCards[2]!)).toBe("unrezzed");
    for (const hiddenCard of [runnerCards[1], runnerCards[3]]) {
      expect(hiddenCard).toMatchObject({ known: false, rezzed: false });
      expect(hiddenCard).not.toHaveProperty("title");
      expect(hiddenCard).not.toHaveProperty("definitionId");
      expect(hiddenCard).not.toHaveProperty("type");
      expect(hiddenCard).not.toHaveProperty("trashCost");
    }

    expect(corpRootCardsForDisplay("corp", "r1", [leakedUpgradeA])).toEqual([
      leakedUpgradeA,
    ]);
  });

  it.each(["upgrade", "agenda", "asset"] as const)(
    "keeps the newest concealed %s in the same slot for both players when another upgrade is rezzed",
    (newType) => {
      const older = card("first", "Older upgrade", "upgrade", false);
      const middle = card("second", "Another upgrade", "upgrade", false);
      const newest = card("third", "New installation", newType, false);
      for (const viewer of ["corp", "runner"] as const) {
        const concealed = (entry: VisibleCard) =>
          viewer === "corp"
            ? entry
            : { instanceId: entry.instanceId, known: false };
        const order = (cards: VisibleCard[]) =>
          corpRootCardsForDisplay(viewer, "r1", cards).map(
            (entry) => entry.instanceId,
          );
        const installations = [older, middle, newest].map(concealed);
        expect(order(installations)).toEqual(["third", "second", "first"]);
        expect(
          order([
            concealed(older),
            { ...middle, rezzed: true },
            concealed(newest),
          ]),
        ).toEqual(["third", "first", "second"]);
        expect(installations.map((entry) => entry.instanceId)).toEqual([
          "first",
          "second",
          "third",
        ]);
      }
    },
  );

  it("anchors publicly exposed agendas and upgrades even while unrezzed, only in remotes", () => {
    const openAgenda: VisibleCard = {
      ...card("a", "Agenda", "agenda", false),
      publiclyExposedInRoot: true,
    };
    const openUpgrade: VisibleCard = {
      ...card("u", "Upgrade", "upgrade", false),
      publiclyExposedInRoot: true,
    };
    const newerUpgrade = card("u2", "Second upgrade", "upgrade");
    const cards = [
      openUpgrade,
      openAgenda,
      newerUpgrade,
      { instanceId: "back", known: false },
    ];
    for (const viewer of ["corp", "runner"] as const) {
      const order = (server: "r1" | "hq" | "rd" | "archives") =>
        corpRootCardsForDisplay(viewer, server, cards).map(
          (entry) => entry.instanceId,
        );
      expect(order("r1")).toEqual(["a", "back", "u2", "u"]);
      for (const central of ["hq", "rd", "archives"] as const) {
        expect(order(central)).toEqual(["u", "a", "u2", "back"]);
      }
    }
  });

  it("splits archives into faceup and facedown stacks for runner and corp views", () => {
    const faceupA = card("archive_a", "Faceup A", "asset", true);
    const faceupB = card("archive_b", "Faceup B", "operation", true);
    const facedown = card("archive_c", "Facedown C", "agenda", false);

    const runnerSplit = splitArchiveCardsForDisplay(
      "runner",
      [faceupA, faceupB],
      3,
    );
    expect(runnerSplit.faceupCards.map((entry) => entry.instanceId)).toEqual([
      "archive_a",
      "archive_b",
    ]);
    expect(runnerSplit.facedownCards).toEqual([]);
    expect(runnerSplit.facedownCount).toBe(1);

    const corpSplit = splitArchiveCardsForDisplay(
      "corp",
      [faceupA, facedown, faceupB],
      3,
    );
    expect(corpSplit.faceupCards.map((entry) => entry.instanceId)).toEqual([
      "archive_a",
      "archive_b",
    ]);
    expect(corpSplit.facedownCards.map((entry) => entry.instanceId)).toEqual([
      "archive_c",
    ]);
    expect(corpSplit.facedownCount).toBe(1);
  });
  it("keeps cue position local, resettable and clamped", () => {
    expect(parseCuePositionPreference(null)).toEqual(DEFAULT_CUE_POSITION);
    expect(
      parseCuePositionPreference(
        JSON.stringify({ kind: "preset", preset: "center" }),
      ),
    ).toEqual({ kind: "preset", preset: "center" });
    expect(parseCuePositionPreference("{bad json")).toEqual(
      DEFAULT_CUE_POSITION,
    );
    expect(clampCuePosition(98, 98, 400, 300, 180, 120)).toEqual({
      kind: "custom",
      xPercent: 52,
      yPercent: 56,
    });
  });

  it("orders server rows by viewer side perspective", () => {
    const servers = [
      { id: "hq", label: "HQ", ice: [], root: [] },
      { id: "rd", label: "R&D", ice: [], root: [] },
      { id: "archives", label: "Archives", ice: [], root: [] },
      { id: "r10", label: "Remote 10", ice: [], root: [] },
      { id: "r2", label: "Remote 2", ice: [], root: [] },
      { id: "r1", label: "Remote 1", ice: [], root: [] },
    ];

    expect(
      serverBoardRows(servers, "runner").map((row) => [
        row.kind,
        row.servers.map((server) => server.id),
      ]),
    ).toEqual([
      ["centrals", ["archives", "rd", "hq"]],
      ["remotes", ["r1", "r2", "r10"]],
    ]);

    expect(
      serverBoardRows(servers, "corp").map((row) => [
        row.kind,
        row.servers.map((server) => server.id),
      ]),
    ).toEqual([
      ["remotes", ["r1", "r2", "r10"]],
      ["centrals", ["archives", "rd", "hq"]],
    ]);
  });

  it("keeps paced AI moving even when an action cue remains visible", () => {
    expect(aiPacingDelayMs("manual", true, 0)).toBeNull();
    expect(aiPacingDelayMs("paced", false, 2500)).toBe(650);
    expect(aiPacingDelayMs("paced", true, 0)).toBe(900);
    expect(aiPacingDelayMs("fast", true, 6000)).toBe(6000);
  });

  it("pauses automatic Runner AI only for Corp Run actions sourced from the attacked server", () => {
    const vaporOps = card("vapor_1", "Vapor Ops", "asset");
    const remoteTwoVaporOps = card("vapor_2", "Vapor Ops", "asset");
    const running = view("corp", {
      activeSide: "runner",
      phase: "run",
      timingPoint: "run.jack_out_window",
      run: {
        runId: 9,
        attackedServerId: "r1",
        phase: "movement",
        position: { kind: "server", serverId: "r1" },
        successful: false,
      },
      servers: [
        {
          id: "r1",
          label: "Remote 1",
          ice: [],
          root: [vaporOps],
        },
        {
          id: "r2",
          label: "Remote 2",
          ice: [],
          root: [remoteTwoVaporOps],
        },
      ],
    });
    const attackedServerCashout = legalAction(
      "corp",
      "activated_card_ability",
      "card_implementation",
      "Vapor Ops: Advancement-Counter für 1 Credit ausgeben",
      { cardId: vaporOps.instanceId },
      "run.jack_out_window",
    );
    const otherServerCashout = legalAction(
      "corp",
      "activated_card_ability",
      "card_implementation",
      "Vapor Ops: Advancement-Counter für 1 Credit ausgeben",
      { cardId: remoteTwoVaporOps.instanceId },
      "run.jack_out_window",
    );
    const notRunning = { ...running };
    delete notRunning.run;

    expect(
      humanCorpRunServerActionBlocksAutomaticRunnerAiAdvance(
        running,
        [attackedServerCashout],
        false,
      ),
    ).toBe(true);
    expect(
      humanCorpRunServerActionBlocksAutomaticRunnerAiAdvance(
        running,
        [otherServerCashout],
        false,
      ),
    ).toBe(false);
    expect(
      humanCorpRunServerActionBlocksAutomaticRunnerAiAdvance(
        running,
        [attackedServerCashout],
        true,
      ),
    ).toBe(false);
    expect(
      humanCorpRunServerActionBlocksAutomaticRunnerAiAdvance(
        notRunning,
        [attackedServerCashout],
        false,
      ),
    ).toBe(false);
  });

  it("debounces the AI fallback controls during automatic pacing", () => {
    expect(aiPacingFallbackDelayMs("manual", false)).toBe(0);
    expect(aiPacingFallbackDelayMs("paced", false)).toBe(4000);
    expect(aiPacingFallbackDelayMs("fast", false)).toBe(4000);
    expect(aiPacingFallbackDelayMs("paced", true)).toBeNull();
  });

  it("uses window hold as the only player step control, including fast mode", () => {
    for (const saved of ["manual", "paced", "fast"] as const) {
      const tempo = saved === "manual" ? "paced" : saved;
      expect(aiPacingForGame(saved, false, false)).toEqual({
        tempo,
        trigger: tempo,
      });
      const held = aiPacingForGame(saved, false, true);
      expect(held.tempo).toBe(tempo);
      expect(aiPacingDelayMs(held.trigger, false, 0)).toBeNull();
      expect(aiPacingFallbackDelayMs(held.trigger, false)).toBe(0);
      expect(aiAdvanceRequestMode(held.trigger, false)).toBe("single_step");
      for (const hold of [true, false]) {
        expect(aiPacingForGame(saved, true, hold)).toEqual({
          tempo: saved,
          trigger: saved,
        });
      }
    }
  });

  it("keeps every observed AI-vs-AI advance to one visible server step", () => {
    expect(aiAdvanceRequestMode("fast", true)).toBe("single_step");
    expect(aiAdvanceRequestMode("paced", true)).toBe("single_step");
    expect(aiAdvanceRequestMode("manual", true)).toBe("single_step");
    expect(aiAdvanceRequestMode("fast", false)).toBe("until_human");
  });

  it("routes hidden multi-card choices through the explicit selection panel", () => {
    const organDonorChoice: NonNullable<PlayerView["pendingChoice"]> = {
      choiceId: "v1922_runner_grip_trash_1",
      side: "runner",
      source: "v1922.runner_grip_trash_gain_credits:organ_donor:1",
      prompt: "Handkarten trashen",
      kind: "select_cards",
      options: [
        { id: "card_a", label: "Karte A", value: "a" },
        { id: "card_b", label: "Karte B", value: "b" },
      ],
      minSelections: 0,
      maxSelections: 2,
      stateVersion: 1,
      visibility: "hidden_info_barrier",
    };
    const exactSingleChoice: NonNullable<PlayerView["pendingChoice"]> = {
      ...organDonorChoice,
      choiceId: "single_card_choice",
      minSelections: 1,
      maxSelections: 1,
    };
    const forgottenBackupChoice: NonNullable<PlayerView["pendingChoice"]> = {
      ...exactSingleChoice,
      choiceId: "v1911_search_stack_7",
      source: "v1911.search_stack:7",
      prompt: "Stack durchsuchen",
    };
    const heapSearchChoice: NonNullable<PlayerView["pendingChoice"]> = {
      ...exactSingleChoice,
      choiceId: "p3_37_search_trash_to_grip_7",
      source:
        "p3_37.search_trash_to_grip:source:onr_v1_087_forgotten-backup-chip:program:7",
      prompt: "Heap durchsuchen",
      cardSearchPresentation: {
        sourceZone: "heap",
        selectableFilter: "program",
        reveal: "hidden",
        destination: "grip",
        shuffleAfter: false,
        showNonMatchingCards: true,
      },
    };
    const offSiteBackupsChoice: NonNullable<PlayerView["pendingChoice"]> = {
      ...exactSingleChoice,
      choiceId: "v1922_corp_archives_to_hq_7",
      side: "corp",
      source: "v1922.corp_archives_to_hq:onr_v1_296_off-site-backups_1:7",
      prompt: "Archives-Karte nach HQ nehmen",
      options: [
        {
          id: "card_archives_1",
          label: "Archived Agenda",
          value: "corp_archives_1",
        },
      ],
    };
    const strategicPlanningGroupChoice: NonNullable<
      PlayerView["pendingChoice"]
    > = {
      ...exactSingleChoice,
      choiceId: "strategic_planning_group_draw_7",
      side: "corp",
      source: "card_implementation.strategic_planning_group_draw:spg-instance",
      prompt: "Eine der gezogenen Karten unter R&D legen",
      options: [
        {
          id: "bottom_drawn_agenda",
          label: "Agenda",
          value: "drawn_agenda",
          card: card("drawn_agenda", "Agenda", "agenda"),
        },
        {
          id: "bottom_drawn_operation",
          label: "Operation",
          value: "drawn_operation",
          card: card("drawn_operation", "Operation", "operation"),
        },
        ...Array.from({ length: 4 }, (_, index) => ({
          id: `bottom_drawn_extra_${index + 1}`,
          label: `Gezogene Karte ${index + 3}`,
          value: `drawn_extra_${index + 1}`,
          card: card(
            `drawn_extra_${index + 1}`,
            `Gezogene Karte ${index + 3}`,
            "asset",
          ),
        })),
      ],
    };
    const stackTopFiveChoice: NonNullable<PlayerView["pendingChoice"]> = {
      ...organDonorChoice,
      choiceId: "p3_37_runner_stack_top5_7",
      source: "p3_37.runner_stack_top5_choose_one_arrange_rest:source:7",
      prompt: "Stack-Spitze wählen und anordnen",
      options: [
        {
          id: "card_stack_a",
          label: "Stack A",
          value: "stack_a",
          card: card("stack_a", "Stack A", "program"),
        },
        {
          id: "card_stack_b",
          label: "Stack B",
          value: "stack_b",
          card: card("stack_b", "Stack B", "event"),
        },
      ],
      minSelections: 2,
      maxSelections: 2,
    };
    const technicianPrivateLookChoice: NonNullable<
      PlayerView["pendingChoice"]
    > = {
      ...exactSingleChoice,
      choiceId: "p3_33_private_look_rd_7",
      source: "p3_33.private_look:ability:runner_resource_1:rd:7",
      prompt: "R&D ansehen (1)",
      options: [
        {
          id: "card_corp_rd_1",
          label: "Agenda",
          value: "corp_rd_1",
          selectable: false,
          card: card("corp_rd_1", "Agenda", "agenda", false),
        },
        { id: "done", label: "Fertig", value: "done" },
      ],
    };
    const protocolFilesPrivateLookChoice: NonNullable<
      PlayerView["pendingChoice"]
    > = {
      ...technicianPrivateLookChoice,
      choiceId: "p3_33_private_look_rd_9",
      prompt: "R&D ansehen (2)",
      options: [
        ...technicianPrivateLookChoice.options.slice(0, 1),
        {
          id: "card_corp_rd_2",
          label: "ICE",
          value: "corp_rd_2",
          selectable: false,
          card: card("corp_rd_2", "ICE", "ice", false),
        },
        { id: "done", label: "Fertig", value: "done" },
      ],
    };
    const mysteryBoxCorpReviewChoice: NonNullable<PlayerView["pendingChoice"]> =
      {
        ...technicianPrivateLookChoice,
        choiceId: "p3_38_revealed_stack_program_install_corp_review_7",
        side: "corp",
        source:
          "p3_38.revealed_stack_program_install_corp_review:box:255:stack_a,stack_b:7",
        prompt: "Mystery Box: Stack-Spitze ansehen",
        options: [
          {
            id: "shown_stack_a",
            label: "Stack A",
            value: "stack_a",
            selectable: false,
            card: card("stack_a", "Stack A", "program"),
          },
          {
            id: "shown_stack_b",
            label: "Stack B",
            value: "stack_b",
            selectable: false,
            card: card("stack_b", "Stack B", "event"),
          },
          { id: "done", label: "Gesehen", value: "done" },
        ],
        cardSearchPresentation: {
          sourceZone: "stack",
          selectableFilter: "matching_cards",
          reveal: "public",
          destination: "install_program",
          shuffleAfter: true,
          publicRevealKind: "reveal",
          showNonMatchingCards: true,
        },
      };
    const securityPurgeRunnerReviewChoice: NonNullable<
      PlayerView["pendingChoice"]
    > = {
      ...technicianPrivateLookChoice,
      choiceId: "choice_agenda_purge_runner_review_8",
      side: "runner",
      source:
        "card_implementation.agenda_purge_runner_review:security_purge:corp_rd_1,corp_rd_2:8",
      prompt: "Security Purge: die aufgedeckten R&D-Karten ansehen.",
      options: [
        {
          id: "agenda_purge_revealed_corp_rd_1",
          label: "Agenda",
          value: "corp_rd_1",
          selectable: false,
          card: card("corp_rd_1", "Agenda", "agenda", false),
        },
        {
          id: "agenda_purge_revealed_corp_rd_2",
          label: "ICE",
          value: "corp_rd_2",
          selectable: false,
          card: card("corp_rd_2", "ICE", "ice", false),
        },
        { id: "done", label: "Ansehen beenden", value: "done" },
      ],
      visibility: "public",
    };

    expect(shouldUseCardChoicePanel(organDonorChoice)).toBe(true);
    expect(shouldUseCardChoicePanel(exactSingleChoice)).toBe(false);
    expect(shouldUseCardChoicePanel(forgottenBackupChoice)).toBe(true);
    expect(shouldUseCardChoicePanel(heapSearchChoice)).toBe(true);
    expect(shouldUseCardChoicePanel(offSiteBackupsChoice)).toBe(true);
    expect(shouldUseCardChoicePanel(strategicPlanningGroupChoice)).toBe(true);
    expect(strategicPlanningGroupChoice.options).toHaveLength(6);
    expect(shouldUseCardChoicePanel(stackTopFiveChoice)).toBe(true);
    expect(shouldUseCardChoicePanel(technicianPrivateLookChoice)).toBe(true);
    expect(shouldUseCardChoicePanel(protocolFilesPrivateLookChoice)).toBe(true);
    expect(shouldUseCardChoicePanel(mysteryBoxCorpReviewChoice)).toBe(true);
    expect(shouldUseCardChoicePanel(securityPurgeRunnerReviewChoice)).toBe(
      true,
    );
    expect(cardChoiceUsesReadableCards(organDonorChoice)).toBe(false);
    expect(cardChoiceUsesReadableCards(forgottenBackupChoice)).toBe(true);
    expect(cardChoiceUsesReadableCards(heapSearchChoice)).toBe(true);
    expect(cardChoiceUsesReadableCards(stackTopFiveChoice)).toBe(true);
    expect(cardChoiceUsesReadableCards(strategicPlanningGroupChoice)).toBe(
      true,
    );
    expect(cardChoiceUsesReadableCards(technicianPrivateLookChoice)).toBe(true);
    expect(cardChoiceUsesReadableCards(mysteryBoxCorpReviewChoice)).toBe(true);
    expect(cardChoiceUsesReadableCards(securityPurgeRunnerReviewChoice)).toBe(
      true,
    );
    expect(cardChoiceIsReadonlyPrivateLook(technicianPrivateLookChoice)).toBe(
      true,
    );
    expect(
      cardChoiceIsReadonlyPrivateLook(protocolFilesPrivateLookChoice),
    ).toBe(true);
    expect(cardChoiceIsReadonlyPrivateLook(mysteryBoxCorpReviewChoice)).toBe(
      true,
    );
    expect(
      cardChoiceIsReadonlyPrivateLook(securityPurgeRunnerReviewChoice),
    ).toBe(true);
    expect(
      cardChoiceReadonlyConfirmationOptionId(technicianPrivateLookChoice),
    ).toBe("done");
    expect(
      cardChoiceReadonlyConfirmationOptionId(mysteryBoxCorpReviewChoice),
    ).toBe("done");
    expect(
      cardChoiceReadonlyConfirmationOptionId(securityPurgeRunnerReviewChoice),
    ).toBe("done");
    expect(cardChoiceUsesOrderedSelection(stackTopFiveChoice)).toBe(true);
    expect(cardChoiceUsesOrderedSelection(organDonorChoice)).toBe(false);
  });

  it("derives explicit target slots for New Blood ordered ICE choices", () => {
    const newBloodChoice: NonNullable<PlayerView["pendingChoice"]> = {
      choiceId: "conceal_and_reorder_installed_ice_7",
      side: "corp",
      source: "hidden_zone.conceal_and_reorder_installed_ice:new_blood_1:7",
      prompt: "Installierte ICE neu anordnen.",
      kind: "select_cards",
      options: [
        {
          id: "card_hq_ice",
          label: "Quandary (HQ ICE 1)",
          publicLabel: "HQ ICE 1",
          value: "hq_ice",
        },
        {
          id: "card_rd_ice",
          label: "Data Wall (R&D ICE 1)",
          publicLabel: "R&D ICE 1",
          value: "rd_ice",
        },
        {
          id: "card_remote_ice",
          label: "Iceberg (Remote 1 ICE 1)",
          value: "remote_ice",
        },
      ],
      minSelections: 3,
      maxSelections: 3,
      stateVersion: 7,
      visibility: "hidden_info_barrier",
    };

    expect(shouldUseCardChoicePanel(newBloodChoice)).toBe(true);
    expect(cardChoiceUsesOrderedSelection(newBloodChoice)).toBe(true);
    expect(cardChoiceUsesReadableCards(newBloodChoice)).toBe(false);
    expect(newBloodReorderTargetLabel(newBloodChoice, 0)).toBe("HQ ICE 1");
    expect(newBloodReorderTargetLabel(newBloodChoice, 1)).toBe("F&E ICE 1");
    expect(newBloodReorderTargetLabel(newBloodChoice, 2)).toBe(
      "Remote 1 ICE 1",
    );
    expect(newBloodReorderTargets(newBloodChoice)).toBe(
      "HQ ICE 1 → F&E ICE 1 → Remote 1 ICE 1",
    );
    expect(newBloodReorderTargets(newBloodChoice, "en")).toBe(
      "HQ ICE 1 → R&D ICE 1 → Remote 1 ICE 1",
    );
  });

  it("routes Data Fort Reclamation through an ordered selection and per-card rez dialog", () => {
    const hqChoice: NonNullable<PlayerView["pendingChoice"]> = {
      choiceId: "data_fort_reclamation_hq_8",
      side: "corp",
      source:
        "card_implementation_primitive.score_install_hq_cards_into_new_remote_then_rez:data_fort_agenda:8",
      prompt: "Bis zu 4 HQ-Karten für den neuen Datenfort wählen.",
      kind: "select_cards",
      options: [
        {
          id: "card_corp_ice_1",
          label: "ICE",
          value: "corp_ice_1",
          card: card("corp_ice_1", "ICE", "ice"),
        },
      ],
      minSelections: 0,
      maxSelections: 4,
      stateVersion: 8,
      visibility: "hidden_info_barrier",
    };
    const rezChoice: NonNullable<PlayerView["pendingChoice"]> = {
      ...hqChoice,
      choiceId: "data_fort_reclamation_rez_9",
      source:
        "card_implementation_primitive.score_install_hq_cards_into_new_remote_then_rez.rez:data_fort_agenda:r1:corp_ice_1:1:9",
      prompt:
        "Data Fort Reclamation: Karte 1 von 1 rezzen (10 temporäre Credits verfügbar).",
      maxSelections: 1,
    };
    const board = view("corp", {
      servers: [
        {
          id: "r1",
          label: "Remote 1",
          ice: [card("corp_ice_1", "ICE", "ice")],
          root: [],
        },
      ],
    });

    expect(isDataFortReclamationHqChoice(hqChoice)).toBe(true);
    expect(isDataFortReclamationRezChoice(hqChoice)).toBe(false);
    expect(shouldUseCardChoicePanel(hqChoice)).toBe(true);
    expect(cardChoiceUsesOrderedSelection(hqChoice)).toBe(true);
    expect(isDataFortReclamationHqChoice(rezChoice)).toBe(false);
    expect(isDataFortReclamationRezChoice(rezChoice)).toBe(true);
    expect(shouldUseCardChoicePanel(rezChoice)).toBe(true);
    expect(shouldUseFieldCardChoice(rezChoice, board)).toBe(false);
  });

  it("detects field-card choices for installed board cards only", () => {
    const bbs = card("corp_bbs_1", "BBS Whispering Campaign", "asset", false);
    const ice = card("corp_ice_1", "Wall", "ice", false);
    const ice2 = card("corp_ice_2", "Barrier", "ice", false);
    const runnerProgram = card("runner_program_1", "Virus Program", "program");
    const board = view("runner", {
      own: {
        ...view("runner").own,
        rig: [runnerProgram],
      },
      servers: [{ id: "r1", label: "Remote 1", ice: [ice, ice2], root: [bbs] }],
    });
    const fieldChoice: NonNullable<PlayerView["pendingChoice"]> = {
      choiceId: "hunt_club_bbs_choice",
      side: "runner",
      source: "v1912.hunt_club_bbs_expose:bbs:1",
      prompt: "Installierte Korp-Karten ansehen",
      kind: "select_cards",
      options: [
        { id: "card_bbs", label: "Remote 1 Root", value: "corp_bbs_1" },
        { id: "card_ice", label: "Remote 1 ICE", value: "corp_ice_1" },
      ],
      minSelections: 0,
      maxSelections: 3,
      stateVersion: 1,
      visibility: "hidden_info_barrier",
    };
    const handChoice: NonNullable<PlayerView["pendingChoice"]> = {
      ...fieldChoice,
      choiceId: "grip_choice",
      source: "v1922.runner_grip_trash_gain_credits:organ_donor:1",
      options: [
        { id: "card_hand", label: "Handkarte", value: "runner_hand_1" },
      ],
    };
    const stackChoice: NonNullable<PlayerView["pendingChoice"]> = {
      ...fieldChoice,
      choiceId: "stack_choice",
      source: "v1911.search_stack:1",
      stackSearchResolution: {
        reveal: "hidden",
        destination: "grip",
        shuffleAfter: true,
      },
    };
    const runnerRigChoice: NonNullable<PlayerView["pendingChoice"]> = {
      ...fieldChoice,
      choiceId: "viral_15_choice",
      source: "v1922.viral_15_program_trash:virus:1",
      prompt: "Installiertes Runner-Programm wählen",
      options: [
        {
          id: "card_runner_program",
          label: "Runner-Programm",
          value: "runner_program_1",
        },
      ],
      minSelections: 1,
      maxSelections: 1,
    };
    const singleExposeChoice: NonNullable<PlayerView["pendingChoice"]> = {
      ...fieldChoice,
      choiceId: "seeya_expose_choice",
      source:
        "p3_36.expose_installed_card:seeya_1:onr_v1_058_seeya:any_installed:1",
      prompt: "Installierte Korp-Karte exposen",
      options: [
        { id: "card_corp_bbs_1", label: "Remote 1 Root 1" },
        { id: "card_corp_ice_1", label: "Remote 1 ICE 1" },
      ],
      minSelections: 1,
      maxSelections: 1,
    };
    const hiddenSlot = { ...ice, instanceId: "hr1.i0", known: false };
    const hiddenSlotBoard = view("runner", {
      servers: [{ id: "r1", label: "Remote 1", ice: [hiddenSlot], root: [] }],
    });
    const hiddenSlotSingleExposeChoice: NonNullable<
      PlayerView["pendingChoice"]
    > = {
      ...singleExposeChoice,
      options: [{ id: "card_hr1.i0", label: "Remote 1 ICE 1" }],
    };
    const reviewChoice: NonNullable<PlayerView["pendingChoice"]> = {
      choiceId: "seeya_expose_review",
      side: "runner",
      source:
        "p3_36.expose_installed_card_review:corp_ice_1:seeya_1:onr_v1_058_seeya:any_installed:2",
      prompt: "Karte ansehen",
      kind: "select_option",
      options: [{ id: "done", label: "Ansehen beenden", value: "done" }],
      minSelections: 1,
      maxSelections: 1,
      stateVersion: 2,
      visibility: "hidden_info_barrier",
    };
    const offSiteArchiveChoice: NonNullable<PlayerView["pendingChoice"]> = {
      ...fieldChoice,
      choiceId: "v1922_corp_archives_to_hq_7",
      side: "corp",
      source: "v1922.corp_archives_to_hq:onr_v1_296_off-site-backups_1:7",
      prompt: "Archives-Karte nach HQ nehmen",
      options: [
        {
          id: "card_archived_agenda",
          label: "Archived Agenda",
          value: "corp_archive_1",
        },
      ],
      minSelections: 1,
      maxSelections: 1,
    };
    const hermanChoice: NonNullable<PlayerView["pendingChoice"]> = {
      ...fieldChoice,
      choiceId: "fort_ice_reorder_7",
      side: "corp",
      source: "corp.start_of_run_redirect.herman_reorder:run_1:herman_1:r1",
      prompt: "Wähle die ICE in der neuen Reihenfolge vor diesem Server.",
      options: [
        { id: "card_corp_ice_1", label: "Wall", value: "corp_ice_1" },
        { id: "card_corp_ice_2", label: "Barrier", value: "corp_ice_2" },
      ],
      minSelections: 2,
      maxSelections: 2,
    };
    const corpArchivesBoard = view("corp", {
      servers: [
        { id: "hq", label: "HQ", ice: [], root: [] },
        {
          id: "archives",
          label: "Archive",
          ice: [],
          root: [card("corp_archive_1", "Archived Agenda", "agenda", false)],
        },
      ],
    });

    for (const source of [
      "corp.start_of_run_redirect.herman_reorder:1:herman_1:r1",
      "hidden_zone.successful_run_fort_ice_reorder:event_1:r1:7",
      "hidden_zone.conceal_and_reorder_installed_ice:operation_1:7",
    ]) {
      const reorder = { ...hermanChoice, source };
      expect(shouldUseFieldCardChoice(reorder, board)).toBe(false);
      expect(shouldUseCardChoicePanel(reorder)).toBe(true);
    }
    expect(shouldUseFieldCardChoice(fieldChoice, board)).toBe(true);
    expect(shouldUseFieldCardChoice(runnerRigChoice, board)).toBe(true);
    expect(shouldUseFieldCardChoice(singleExposeChoice, board)).toBe(true);
    expect(
      shouldUseFieldCardChoice(hiddenSlotSingleExposeChoice, hiddenSlotBoard),
    ).toBe(true);
    expect(isSingleInstalledCorpExposeChoice(singleExposeChoice)).toBe(true);
    expect(isInstalledCorpExposeReviewChoice(reviewChoice)).toBe(true);
    expect(installedCorpExposeReviewCardId(reviewChoice)).toBe("corp_ice_1");
    expect(shouldUseCardChoicePanel(fieldChoice)).toBe(true);
    expect(shouldUseCardChoicePanel(singleExposeChoice)).toBe(false);
    expect(fieldCardChoiceOptionForCard(fieldChoice, board, bbs)?.id).toBe(
      "card_bbs",
    );
    expect(
      fieldCardChoiceOptionForCard(fieldChoice, board, runnerProgram),
    ).toBeNull();
    expect(
      fieldCardChoiceOptionForCard(runnerRigChoice, board, runnerProgram)?.id,
    ).toBe("card_runner_program");
    const multiCreditRunnerRigChoice: NonNullable<PlayerView["pendingChoice"]> =
      {
        ...runnerRigChoice,
        choiceId: "pile_driver_stealth_loss",
        source: "runner.noisy_breaker_stealth_loss:pile_driver:1",
        prompt: "Wähle 3 Credits von Karten mit Tarnung.",
        options: [
          {
            id: "stealth_runner_program_1",
            label: "Raven Microcyb Owl: 1 Stealth-Credit verlieren",
            value: "runner_program_1",
          },
          {
            id: "stealth_runner_program_2",
            label: "Raven Microcyb Owl: 1 Stealth-Credit verlieren",
            value: "runner_program_1",
          },
          {
            id: "stealth_runner_program_3",
            label: "Raven Microcyb Owl: 1 Stealth-Credit verlieren",
            value: "runner_program_1",
          },
        ],
        minSelections: 3,
        maxSelections: 3,
      };
    expect(
      fieldCardChoiceOptionsForCard(
        multiCreditRunnerRigChoice,
        board,
        runnerProgram,
      ).map((option) => option.id),
    ).toEqual([
      "stealth_runner_program_1",
      "stealth_runner_program_2",
      "stealth_runner_program_3",
    ]);
    expect(
      fieldCardChoiceOptionForCard(
        multiCreditRunnerRigChoice,
        board,
        runnerProgram,
      )?.id,
    ).toBe("stealth_runner_program_1");
    expect(
      fieldCardChoiceOptionForCard(singleExposeChoice, board, ice)?.id,
    ).toBe("card_corp_ice_1");
    expect(
      fieldCardChoiceOptionForCard(
        hiddenSlotSingleExposeChoice,
        hiddenSlotBoard,
        hiddenSlot,
      )?.id,
    ).toBe("card_hr1.i0");
    expect(fieldCardChoiceInfo(fieldChoice, ["card_bbs"])).toMatchObject({
      title: "Feldkarten auswählen",
      counterLabel: "1/0-3",
      canSubmit: true,
      canClear: true,
      submitLabel: "Auswahl übernehmen",
    });
    expect(fieldCardChoiceInfo(singleExposeChoice, [])).toMatchObject({
      title: "Feldkarte auswählen",
      prompt: "Installierte Korp-Karte exposen",
      counterLabel: "0/1",
      canSubmit: false,
    });
    expect(shouldUseFieldCardChoice(handChoice, board)).toBe(false);
    expect(shouldUseFieldCardChoice(stackChoice, board)).toBe(false);
    expect(
      shouldUseFieldCardChoice(offSiteArchiveChoice, corpArchivesBoard),
    ).toBe(false);
    expect(shouldUseFieldCardChoice(hermanChoice, board)).toBe(false);
    expect(shouldUseCardChoicePanel(offSiteArchiveChoice)).toBe(true);
    expect(shouldUseCardChoicePanel(hermanChoice)).toBe(true);
    expect(cardChoiceUsesReadableCards(stackChoice)).toBe(true);
    expect(cardChoiceUsesReadableCards(hermanChoice)).toBe(true);
    expect(cardChoiceUsesOrderedSelection(hermanChoice)).toBe(true);
  });

  it("labels Runner program install trash choices for optional and required MU cases", () => {
    const sourceProgram = {
      ...card("new_program", "New Program", "program"),
      memoryCost: 2,
    };
    const oldBreaker = {
      ...card("old_breaker", "Old Breaker", "program"),
      memoryCost: 1,
    };
    const oldUtility = {
      ...card("old_utility", "Old Utility", "program"),
      memoryCost: 2,
    };
    const pendingChoice: NonNullable<PlayerView["pendingChoice"]> = {
      choiceId: "runner_program_trash_before_install_7",
      side: "runner",
      source: "runner_program_trash_before_install:new_program:7",
      sourceCardDefinitionId: 257,
      programInstallMemory: {
        requiredMemoryToFree: 2,
        freedByCard: { old_breaker: 1, old_utility: 2 },
      },
      prompt: "Programme vor Installation trashen",
      kind: "select_cards",
      options: [
        { id: "card_old_breaker", label: "Old Breaker", value: "old_breaker" },
        { id: "card_old_utility", label: "Old Utility", value: "old_utility" },
      ],
      minSelections: 0,
      maxSelections: 2,
      stateVersion: 7,
      visibility: "hidden_info_barrier",
    };
    const optionalView = view("runner", {
      own: {
        ...view("runner").own,
        gripOrHq: [sourceProgram],
        rig: [oldBreaker, oldUtility],
        memoryUsed: 1,
        memoryLimit: 4,
      },
    });
    const requiredView = view("runner", {
      own: {
        ...view("runner").own,
        gripOrHq: [sourceProgram],
        rig: [oldBreaker, oldUtility],
        memoryUsed: 4,
        memoryLimit: 4,
      },
    });

    expect(
      runnerProgramInstallTrashChoiceInfo(
        {
          ...pendingChoice,
          programInstallMemory: {
            ...pendingChoice.programInstallMemory!,
            requiredMemoryToFree: 0,
          },
        },
        optionalView,
        [],
      ),
    ).toMatchObject({
      title: "Newsgroup-Filter installieren",
      submitLabel: "Ohne Trashen installieren",
      canSubmit: true,
      requiredMemoryToFree: 0,
      selectedMemoryFreed: 0,
    });
    expect(
      runnerProgramInstallTrashChoiceInfo(pendingChoice, requiredView, [
        "card_old_breaker",
      ]),
    ).toMatchObject({
      title: "Newsgroup-Filter installieren",
      submitLabel: "Auswahl bestätigen",
      canSubmit: false,
      requiredMemoryToFree: 2,
      selectedMemoryFreed: 1,
    });
    expect(
      runnerProgramInstallTrashChoiceInfo(pendingChoice, requiredView, [
        "card_old_utility",
      ]),
    ).toMatchObject({
      title: "Newsgroup-Filter installieren",
      question: "2/2 MU gewählt. Auswahl bestätigen?",
      submitLabel: "Auswahl bestätigen",
      canSubmit: true,
      selectedMemoryFreed: 2,
    });
    expect(
      runnerProgramInstallTrashChoiceInfo(pendingChoice, requiredView, []),
    ).toMatchObject({
      submitLabel: "Nicht installieren",
      canSubmit: true,
    });
  });
});

describe("V1.0.6 resource and card-display helpers", () => {
  it("renders action slot states for normal Runner, Corp and spent-action cases", () => {
    const runnerStart = actionSlotDisplay("runner", 4, 4, true);
    expect(runnerStart.available).toBe(4);
    expect(runnerStart.slots).toHaveLength(4);
    expect(runnerStart.slots.every((slot) => slot.state === "available")).toBe(
      true,
    );

    const runnerAfterAction = actionSlotDisplay("runner", 3, 4, true);
    expect(runnerAfterAction.spent).toBe(1);
    expect(runnerAfterAction.slots.map((slot) => slot.state)).toEqual([
      "spent",
      "available",
      "available",
      "available",
    ]);

    const corpStart = actionSlotDisplay("corp", 3, 3, true);
    expect(corpStart.slots).toHaveLength(3);
    expect(corpStart.spent).toBe(0);
  });

  it("keeps off-turn and bonus-action displays conservative and local", () => {
    const offTurn = actionSlotDisplay("runner", 0, 4, false);
    expect(offTurn.available).toBe(0);
    expect(offTurn.slots).toEqual([]);

    const bonus = actionSlotDisplay("runner", 5, 4, true);
    expect(bonus.capacity).toBe(5);
    expect(bonus.slots.filter((slot) => slot.bonus)).toHaveLength(1);
    expect(bonus.slots.every((slot) => slot.state === "available")).toBe(true);

    const extendedBonus = actionSlotDisplay("runner", 6, 4, true);
    expect(extendedBonus.capacity).toBe(6);
    expect(extendedBonus.slots).toHaveLength(6);
    expect(extendedBonus.slots.filter((slot) => slot.bonus)).toHaveLength(2);
  });

  it("derives bonus-action slot capacity from current turn action history", () => {
    const events = [
      publicEvent(2, "mandatory_draw", {
        actor: "corp",
        actionType: "mandatory_draw",
      }),
      publicEvent(3, "play_operation", {
        actor: "corp",
        actionType: "play_operation",
        actionCostClicks: 1,
        turnActionOrdinalStart: 1,
        turnActionOrdinalEnd: 1,
        gainedActions: 2,
      }),
    ];

    expect(actionSlotCapacityForTurn("corp", 4, events)).toBe(5);
    expect(
      actionSlotDisplay(
        "corp",
        4,
        actionSlotCapacityForTurn("corp", 4, events),
        true,
      ).slots.map((slot) => `${slot.state}:${slot.bonus}`),
    ).toEqual([
      "spent:false",
      "available:false",
      "available:false",
      "available:true",
      "available:true",
    ]);
  });

  it("counts a continued payment-support action only once", () => {
    const events = [
      publicEvent(2, "draw_card", {
        actor: "runner",
        actionType: "draw_card",
        actionCostClicks: 1,
        turnActionOrdinalStart: 1,
        turnActionOrdinalEnd: 1,
      }),
      publicEvent(3, "install_card", {
        actor: "runner",
        actionType: "install_card",
        actionCostClicks: 1,
        turnActionOrdinalStart: 2,
        turnActionOrdinalEnd: 2,
      }),
      publicEvent(4, "play_event", {
        actor: "runner",
        actionType: "play_event",
        actionCostClicks: 1,
        turnActionOrdinalStart: 3,
        turnActionOrdinalEnd: 3,
        costPenaltySupportWindowId: 227,
      }),
      publicEvent(5, "activated_card_ability", {
        actor: "runner",
        actionType: "activated_card_ability",
        costPenaltySupportWindowId: 227,
      }),
      publicEvent(6, "play_event", {
        actor: "runner",
        actionType: "play_event",
        actionCostClicks: 1,
        turnActionOrdinalStart: 3,
        turnActionOrdinalEnd: 3,
        runnerCostPenaltySupportContinuation: true,
        costPenaltySupportWindowId: 227,
      }),
    ];

    expect(actionSlotCapacityForTurn("runner", 1, events)).toBe(4);
  });

  it("keeps action-cost history additive when ordinal metadata is absent", () => {
    const events = [
      publicEvent(2, "play_event", {
        actor: "runner",
        actionType: "play_event",
        actionCostClicks: 2,
      }),
    ];

    expect(actionSlotCapacityForTurn("runner", 3, events)).toBe(5);
  });

  it("formats action and credit costs as user-facing chips", () => {
    expect(actionCostChips({ costs: [{ clicks: 1, credits: 2 }] })).toEqual([
      { kind: "action", amount: 1, label: "1 Aktion" },
      { kind: "credit", amount: 2, label: "2 Credits" },
    ]);
    expect(actionCostChips({ costs: [{ clicks: 3 }, { credits: 1 }] })).toEqual(
      [
        { kind: "action", amount: 3, label: "3 Aktionen" },
        { kind: "credit", amount: 1, label: "1 Credit" },
      ],
    );
    expect(
      JSON.stringify(actionCostChips({ costs: [{ clicks: 1, credits: 2 }] })),
    ).not.toContain("{ clicks");
    expect(actionConsumesClick({ costs: [{ clicks: 1, credits: 2 }] })).toBe(
      true,
    );
    expect(actionConsumesClick({ costs: [{ credits: 2 }] })).toBe(false);
    expect(actionConsumesClick({ costs: [] })).toBe(false);
  });

  it("formats choice-specific credit costs as the existing credit chip", () => {
    expect(choiceOptionCostChips({ metadata: { creditCost: 2 } })).toEqual([
      { kind: "credit", amount: 2, label: "2 Credits" },
    ]);
    expect(choiceOptionCostChips({ metadata: { creditCost: 0 } })).toEqual([
      { kind: "credit", amount: 0, label: "0 Credits" },
    ]);
    expect(choiceOptionCostChips({})).toEqual([]);
  });

  it("keeps paid ability costs in chips instead of duplicating them in labels", () => {
    const paidAbility: LegalAction = {
      ...legalAction(
        "runner",
        "trigger_ability",
        "ability_1",
        "Bezahlte Fähigkeit ausführen",
        { cardId: "ability_1" },
      ),
      costs: [{ clicks: 1 }, { credits: 2 }],
    };

    expect(actionButtonLabel(paidAbility)).toBe("Bezahlte Fähigkeit ausführen");
    expect(contextualCardActionLabel(paidAbility)).toBe(
      "Bezahlte Fähigkeit ausführen",
    );
    expect(actionCostChips(paidAbility)).toEqual([
      { kind: "action", amount: 1, label: "1 Aktion" },
      { kind: "credit", amount: 2, label: "2 Credits" },
    ]);
  });

  it("maps CounterDisplay stored credits to the existing card credit badge pattern", () => {
    const brokerAfterLoad: VisibleCard = {
      ...card("broker_1", "Broker", "resource"),
      counterDisplays: [
        {
          id: "stored_credits",
          amount: 3,
          displayKind: "stored_credits",
          label: "Credits",
          ariaLabel: "3 gespeicherte Credits",
          counterType: "bit",
          usageHint: "spendable",
        },
      ],
    };
    const brokerTenPlus: VisibleCard = {
      ...brokerAfterLoad,
      instanceId: "broker_2",
      counterDisplays: [
        {
          ...brokerAfterLoad.counterDisplays![0]!,
          amount: 12,
          ariaLabel: "12 gespeicherte Credits",
        },
      ],
    };
    const shortTerm: VisibleCard = {
      ...card("short_term_1", "Short-Term Contract", "resource"),
      counterDisplays: [
        {
          ...brokerAfterLoad.counterDisplays![0]!,
          amount: 10,
          ariaLabel: "10 gespeicherte Credits",
        },
      ],
    };
    const bbsUnderTen: VisibleCard = {
      ...card("bbs_1", "BBS Whispering Campaign", "asset"),
      counterDisplays: [
        {
          ...brokerAfterLoad.counterDisplays![0]!,
          amount: 8,
          ariaLabel: "8 gespeicherte Credits",
        },
      ],
    };
    const bbsTenPlus: VisibleCard = {
      ...bbsUnderTen,
      instanceId: "bbs_2",
      counterDisplays: [
        {
          ...brokerAfterLoad.counterDisplays![0]!,
          amount: 10,
          ariaLabel: "10 gespeicherte Credits",
        },
      ],
    };
    const braindanceTenPlus: VisibleCard = {
      ...card("braindance_1", "Braindance Campaign", "asset"),
      counterDisplays: [
        {
          ...brokerAfterLoad.counterDisplays![0]!,
          amount: 12,
          ariaLabel: "12 gespeicherte Credits",
        },
      ],
    };
    const departmentAfterLoad: VisibleCard = {
      ...card("department_1", "Department of Truth Enhancement", "asset"),
      counterDisplays: [
        {
          ...brokerAfterLoad.counterDisplays![0]!,
          amount: 3,
          ariaLabel: "3 gespeicherte Credits",
        },
      ],
    };
    const unknownPowerCard: VisibleCard = {
      ...card("unknown_1", "Unknown Power Counter Card", "asset"),
      counters: { power: 8 },
    };

    expect(storedCreditSourceLabel(brokerAfterLoad)).toBe("Credits");
    expect(storedCreditAmount(brokerAfterLoad)).toBe(3);
    expect(
      cardCreditCounterVisual(storedCreditAmount(brokerAfterLoad)),
    ).toMatchObject({
      safeAmount: 3,
      showCount: false,
      iconCount: 3,
    });
    expect(storedCreditAmount(brokerTenPlus)).toBe(12);
    expect(
      cardCreditCounterVisual(storedCreditAmount(brokerTenPlus)),
    ).toMatchObject({
      safeAmount: 12,
      showCount: true,
      iconCount: 1,
    });
    expect(storedCreditSourceLabel(shortTerm)).toBe("Credits");
    expect(storedCreditAmount(shortTerm)).toBe(10);
    expect(storedCreditSourceLabel(bbsUnderTen)).toBe("Credits");
    expect(storedCreditAmount(bbsUnderTen)).toBe(8);
    expect(
      cardCreditCounterVisual(storedCreditAmount(bbsUnderTen)),
    ).toMatchObject({
      safeAmount: 8,
      showCount: false,
      iconCount: 8,
    });
    expect(storedCreditAmount(bbsTenPlus)).toBe(10);
    expect(
      cardCreditCounterVisual(storedCreditAmount(bbsTenPlus)),
    ).toMatchObject({
      safeAmount: 10,
      showCount: true,
      iconCount: 1,
    });
    expect(storedCreditSourceLabel(braindanceTenPlus)).toBe("Credits");
    expect(storedCreditAmount(braindanceTenPlus)).toBe(12);
    expect(
      cardCreditCounterVisual(storedCreditAmount(braindanceTenPlus)),
    ).toMatchObject({
      safeAmount: 12,
      showCount: true,
      iconCount: 1,
    });
    expect(storedCreditSourceLabel(departmentAfterLoad)).toBe("Credits");
    expect(storedCreditAmount(departmentAfterLoad)).toBe(3);
    expect(
      counterDisplaysForRendering(departmentAfterLoad).map(
        (display) => display.id,
      ),
    ).toEqual(["stored_credits"]);
    expect(storedCreditAmount(unknownPowerCard)).toBe(0);
  });

  it("does not use legacy stored-credit card tables when CounterDisplays are missing", () => {
    const brokerRawOnly: VisibleCard = {
      ...card("broker_legacy", "Broker", "resource"),
      definitionId: 366,
      counters: { bit: 3 },
    };
    const unknownRawOnly: VisibleCard = {
      ...card("unknown_1", "Unknown Power Counter Card", "asset"),
      counters: { power: 8 },
    };
    expect(storedCreditSourceLabel(brokerRawOnly)).toBeNull();
    expect(storedCreditAmount(brokerRawOnly)).toBe(0);
    expect(storedCreditAmount(unknownRawOnly)).toBe(0);
  });

  it("does not select raw counters for board rendering when CounterDisplays are missing", () => {
    const rawOnly: VisibleCard = {
      ...card("broker_raw_only", "Broker", "resource"),
      definitionId: 366,
      counters: { bit: 3, recurring_credit: 2, shell: 1 },
    };
    const displayCard: VisibleCard = {
      ...card("broker_display", "Broker", "resource"),
      counters: { bit: 99 },
      counterDisplays: [
        {
          id: "stored_credits",
          amount: 3,
          displayKind: "stored_credits",
          label: "Credits",
          ariaLabel: "3 gespeicherte Credits",
          counterType: "bit",
          usageHint: "spendable",
        },
        {
          id: "advancement",
          amount: 2,
          displayKind: "advancement",
          label: "Entwicklung",
          ariaLabel: "2 Entwicklungen",
        },
      ],
    };
    expect(counterDisplaysForRendering(rawOnly)).toEqual([]);
    expect(
      counterDisplaysForRendering(displayCard).map((display) => display.id),
    ).toEqual(["stored_credits"]);
  });

  it("renders the Remap counter on a scored agenda and explains its use in every locale", () => {
    const display: NonNullable<VisibleCard["counterDisplays"]>[number] = {
      id: "remap",
      amount: 1,
      displayKind: "generic_counter",
      label: "Remap-Counter",
      ariaLabel: "1 Remap-Counter",
      counterType: "remap",
      usageHint: "status_marker",
    };
    const agenda = {
      ...card("remap", "Data Fort Remapping", "agenda"),
      counterDisplays: [display],
    };
    expect(counterDisplaysForRendering(agenda)).toEqual([display]);
    expect(counterDisplayTooltipText(display, "de")).toBe(
      "1 Remap: Gib 1 Remap-Counter aus, um den Run zu beenden.",
    );
    expect(counterDisplayTooltipText(display, "en")).toBe(
      "1 Remap: Spend 1 Remap counter to end the run.",
    );
    expect(counterDisplayTooltipText(display, "fr")).toBe(
      "1 Remap : Dépensez 1 compteur Remap pour mettre fin au piratage.",
    );
  });

  it("maps CounterDisplay special counters to compact badge models", () => {
    const rawArmoredFridge: VisibleCard = {
      ...card("fridge_1", "Armored Fridge", "hardware"),
      definitionId: 333,
      counters: { power: 7 },
    };
    const rawEmptyArmoredFridge: VisibleCard = {
      ...card("fridge_1", "Armored Fridge", "hardware"),
      definitionId: 333,
      counters: { power: 0 },
    };
    const rawDataRaven: VisibleCard = {
      ...card("data_raven_1", "Data Raven", "ice"),
      definitionId: 448,
      counters: { power: 2 },
    };
    const rawUnknownPowerCard: VisibleCard = {
      ...card("unknown_power_1", "Unknown Power Card", "resource"),
      counters: { power: 3 },
    };

    expect(
      armoredFridgeAblativeCounterBadge({
        ...card("fridge_1", "Armored Fridge", "hardware"),
        counterDisplays: [
          {
            id: "ablative",
            amount: 7,
            displayKind: "damage_prevention",
            label: "Ablative-Counter",
            ariaLabel: "7 Ablative-Counter",
            counterType: "ablative",
            usageHint: "status_marker",
          },
        ],
      }),
    ).toEqual({
      amount: 7,
      label: "7 Ablative-Counter",
      ariaLabel: "7 Ablative-Counter",
      shortLabel: "7 Ablative",
      testId: "ablative-counter-badge",
      tooltip: "7 Ablative-Counter",
    });
    expect(
      counterDisplayBadgeView(
        {
          id: "trace_tag_counter",
          amount: 2,
          displayKind: "trace",
          label: "Data-Raven-Counter",
          ariaLabel: "2 Data-Raven-Counter",
          counterType: "trace_tag_counter",
          usageHint: "status_marker",
        },
        "data-raven-counter-badge",
      ),
    ).toMatchObject({
      amount: 2,
      label: "2 Data-Raven-Counter",
      ariaLabel: "2 Data-Raven-Counter",
      shortLabel: "2 Data-Raven",
    });
    expect(
      counterDisplayBadgeView(
        {
          id: "trauma",
          amount: 3,
          displayKind: "damage_prevention",
          label: "Trauma-Counter",
          ariaLabel: "3 Trauma-Counter",
          counterType: "trauma",
          usageHint: "status_marker",
        },
        "counter-display-badge",
      ),
    ).toMatchObject({
      amount: 3,
      label: "3 Trauma-Counter",
      ariaLabel: "3 Trauma-Counter",
      shortLabel: "3 Trauma",
    });
    expect(armoredFridgeAblativeCounterBadge(rawArmoredFridge)).toBeNull();
    expect(armoredFridgeAblativeCounterBadge(rawEmptyArmoredFridge)).toBeNull();
    expect(armoredFridgeAblativeCounterBadge(rawDataRaven)).toBeNull();
    expect(armoredFridgeAblativeCounterBadge(rawUnknownPowerCard)).toBeNull();
  });

  it("explains Proteus counter effects for badge and identity tooltips", () => {
    expect(
      counterDisplayBadgeView(
        {
          id: "cockroach",
          amount: 2,
          displayKind: "virus",
          label: "Cockroach-Counter",
          ariaLabel: "2 Cockroach-Counter",
          counterType: "cockroach",
          usageHint: "status_marker",
        },
        "cockroach-counter-badge",
      ),
    ).toEqual({
      amount: 2,
      label: "2 Cockroach-Counter",
      ariaLabel: "2 Cockroach-Counter",
      shortLabel: "2 Cockroach",
      testId: "cockroach-counter-badge",
      tooltip:
        "Cockroach: 2 Cockroach-Counter machen HQ-Discards zufällig. Diese Cockroach-Counter zählen als Virus-Counter, weil Cockroach ein Programm-Virus ist, und werden durch Virus-Purge entfernt.",
    });
    expect(
      counterDisplayTooltipText({
        id: "runner_virus_corp_highlighter",
        amount: 3,
        displayKind: "virus",
        label: "Highlighter-Counter",
        ariaLabel: "3 Highlighter-Counter",
        counterType: "highlighter",
        usageHint: "status_marker",
      }),
    ).toBe(
      "Highlighter: 3 Highlighter geben dem Runner 2 zusätzliche F&E-Karten beim Zugriff auf F&E. Purgefähig: Die Korp kann alle Runner-Virus-Counter entfernen; danach muss sie ihre nächsten 3 Aktionen aussetzen.",
    );
    expect(
      counterDisplayTooltipText({
        id: "runner_virus_corp_cascade",
        amount: 2,
        displayKind: "virus",
        label: "Cascade-Counter",
        ariaLabel: "2 Cascade-Counter auf der Korp",
        counterType: "cascade",
        usageHint: "status_marker",
      }),
    ).toBe(
      "Cascade: Je 2 Cascade-Counter zwingen die Korp zu Beginn ihres Zugs, 1 offene Karte aus F&E ins Archiv zu legen. Aktuell sind das 1 Karte. Purgefähig: Die Korp kann alle Runner-Virus-Counter entfernen; danach muss sie ihre nächsten 3 Aktionen aussetzen.",
    );
    expect(
      counterDisplayTooltipText({
        id: "runner_virus_corp_vienna",
        amount: 2,
        displayKind: "virus",
        label: "Vienna-Counter",
        ariaLabel: "2 Vienna-Counter",
        counterType: "vienna",
        usageHint: "status_marker",
      }),
    ).toBe(
      "Vienna 22: 2 Vienna geben dem Runner 2 zusätzliche HQ-Karten beim Zugriff auf HQ. Purgefähig: Die Korp kann alle Runner-Virus-Counter entfernen; danach muss sie ihre nächsten 3 Aktionen aussetzen.",
    );
    expect(
      counterDisplayTooltipText({
        id: "pattel",
        amount: 2,
        displayKind: "virus",
        label: "Pattel-Counter",
        ariaLabel: "2 Pattel-Counter",
        counterType: "virus",
        usageHint: "status_marker",
      }),
    ).toBe(
      "Pattel’s Virus: Jeder Pattel-Counter reduziert die Stärke dieses ICE um 1. Die Pattel-Counter gelten technisch als Virus-Counter und werden durch Virus-Purge entfernt.",
    );
    const pattelDisplay = {
      id: "pattel",
      amount: 2,
      displayKind: "virus" as const,
      label: "Pattel-Counter",
      ariaLabel: "2 Pattel-Counter",
      counterType: "virus" as const,
      usageHint: "status_marker" as const,
    };
    expect(counterDisplayTooltipText(pattelDisplay, "en")).toBe(
      "Pattel’s Virus: Each Pattel counter reduces the strength of this ICE by 1. Pattel counters count as virus counters and are removed by a virus purge.",
    );
    expect(counterDisplayTooltipText(pattelDisplay, "fr")).toBe(
      "Virus de Pattel : chaque pion Pattel réduit de 1 la force de cette glace. Les pions Pattel comptent comme des pions Virus et sont retirés par une purge de virus.",
    );
    expect(counterDisplayTooltipText(pattelDisplay, "es")).toBe(
      counterDisplayTooltipText(pattelDisplay, "en"),
    );
    expect(
      counterDisplayTooltipText({
        id: "breaker_strength_penalty",
        amount: 1,
        displayKind: "generic_counter",
        label: "Pattel-Counter",
        ariaLabel: "1 Pattel-Counter",
        counterType: "breaker_strength_penalty",
        usageHint: "status_marker",
      }),
    ).toBe(
      "Jeder Marker senkt die Stärke dieses Icebreakers um 1. Er ist kein Virusmarker und bleibt erhalten, bis der Icebreaker das Spiel verlässt.",
    );
    expect(
      counterDisplayTooltipText({
        id: "ice_mark_modifier",
        amount: 1,
        displayKind: "generic_counter",
        label: "ICE-Modifikator",
        ariaLabel: "1 ICE-Mark-Modifikator",
        counterType: "mark",
        usageHint: "status_marker",
      }),
    ).toBe(
      "Ice Transmutation gibt diesem ICE +1 Stärke. Jede eigene Subroutine steht 2-mal direkt hintereinander.",
    );
    expect(
      counterDisplayTooltipText({
        id: "corporate_retreat_active",
        amount: 1,
        displayKind: "generic_counter",
        label: "Noch aktiv",
        ariaLabel: "1 Corporate Retreat noch aktiv",
        counterType: "mark",
        usageHint: "status_marker",
      }),
    ).toBe(
      "Corporate Retreat: Die Agenda-Fähigkeit ist noch aktiv. Die Korp kann für 1 Aktion 2 Credits nehmen. Sobald die Korp eine Karte installiert oder rezzt, erlischt die Fähigkeit und der Marker verschwindet.",
    );
    expect(
      counterDisplayTooltipText({
        id: "project_venice_actions_per_turn",
        amount: 2,
        displayKind: "generic_counter",
        label: "Aktion/Zug",
        ariaLabel: "2 Project Venice zusätzliche Aktionen pro Corp-Zug",
        counterType: "mark",
        usageHint: "status_marker",
      }),
    ).toBe(
      "Project Venice: 2 zusätzliche Aktionen pro Corp-Zug. Beim Scoren wurde der aktuelle Zug sofort angepasst; spätere Corp-Züge erhalten den Wert zu Zugbeginn.",
    );
    expect(
      counterDisplayTooltipText({
        id: "project_zurich_credits_per_turn",
        amount: 2,
        displayKind: "generic_counter",
        label: "Credit/Zug",
        ariaLabel: "2 Project Zurich zusätzlicher Credit pro Corp-Zug",
        counterType: "mark",
        usageHint: "status_marker",
      }),
    ).toBe(
      "Project Zurich: 2 zusätzliche Credits zu Beginn jedes Corp-Zugs. Der Wert stammt aus den Overadvance-Countern beim Scoren.",
    );
  });

  it("maps source-bound effects to generic server status chips", () => {
    const statuses: VisibleServerStatus[] = [
      {
        id: "server_status:r1:run_prohibited:card_7:fort_activity_gate",
        kind: "run_prohibited",
        scope: "target_server",
        reason: "required_corp_activity_during_latest_corp_turn_missing",
        targetServerId: "r1",
        sourceCardInstanceId: "card_7",
        sourceAbilityId: "fort_activity_gate",
        sourceTitle: "Öffentliche Sperrquelle",
        sourceSide: "corp",
      },
      {
        id: "server_status:rd:corp_ice_install:increase:card_8:0",
        kind: "cost_modifier",
        scope: "target_server",
        costKind: "corp_ice_install",
        operation: "increase",
        amount: 2,
        targetServerId: "rd",
        sourceCardInstanceId: "card_8",
        sourceTitle: "Öffentliche Runner-Kostenquelle",
        sourceSide: "runner",
      },
      {
        id: "server_status:r1:corp_ice_install:reduce:card_9:0",
        kind: "cost_modifier",
        scope: "target_server",
        costKind: "corp_ice_install",
        operation: "reduce",
        amount: 1,
        targetServerId: "r1",
        sourceCardInstanceId: "card_9",
        sourceTitle: "Öffentliche Korp-Kostenquelle",
        sourceSide: "corp",
      },
      {
        id: "server_status:r1:run_payment_restriction:card_10:stealth_bits",
        kind: "run_payment_restriction",
        scope: "target_server",
        restriction: "runner_stealth_bit_payment_sources",
        targetServerId: "r1",
        sourceCardInstanceId: "card_10",
        sourceTitle: "Öffentliche Zahlungsbeschränkung",
        sourceSide: "corp",
      },
      {
        id: "server_status:r1:during_run_ice_rez_support:card_11",
        kind: "during_run_ice_rez_support",
        scope: "target_server",
        costModel: "half_rez_cost_rounded_down",
        target: "unrezzed_ice_on_this_fort",
        limit: "once_per_run_per_source",
        targetServerId: "r1",
        sourceCardInstanceId: "card_11",
        sourceTitle: "Öffentliche Rez-Unterstützung",
        sourceSide: "corp",
      },
    ];

    const runTooltip =
      "Öffentliche Sperrquelle: Runs auf diesen Server sind derzeit gesperrt, weil die Korp im maßgeblichen Korpzug keine Karte in oder vor diesem Server installiert und dort keine Karte entwickelt hat. Nach einer passenden Installation oder Entwicklung ist der Run wieder erlaubt.";
    expect(serverStatusTooltip(statuses[0]!)).toBe(runTooltip);
    expect(serverStatusChips(statuses)).toEqual([
      {
        key: statuses[0]!.id,
        label: "Run gesperrt",
        ariaLabel: runTooltip,
        tooltip: runTooltip,
        tone: "blocking",
      },
      {
        key: "server_status:rd:corp_ice_install:increase",
        label: "ICE-Install +2",
        ariaLabel:
          "Öffentliche Runner-Kostenquelle: Die Korp muss 2 zusätzliche Credits zahlen, um ICE vor diesem Server zu installieren.",
        tooltip:
          "Öffentliche Runner-Kostenquelle: Die Korp muss 2 zusätzliche Credits zahlen, um ICE vor diesem Server zu installieren.",
        tone: "cost_increase",
      },
      {
        key: "server_status:r1:corp_ice_install:reduce",
        label: "ICE-Install −1",
        ariaLabel:
          "Öffentliche Korp-Kostenquelle: Die Kosten der Korp, ICE vor diesem Server zu installieren, sind um 1 Credit reduziert.",
        tooltip:
          "Öffentliche Korp-Kostenquelle: Die Kosten der Korp, ICE vor diesem Server zu installieren, sind um 1 Credit reduziert.",
        tone: "cost_reduction",
      },
      {
        key: statuses[3]!.id,
        label: "Credits aus Quellen mit Tarnung gesperrt",
        ariaLabel:
          "Öffentliche Zahlungsbeschränkung: Der Runner kann während Runs auf diesen Server keine Credits aus Quellen mit Tarnung verwenden.",
        tooltip:
          "Öffentliche Zahlungsbeschränkung: Der Runner kann während Runs auf diesen Server keine Credits aus Quellen mit Tarnung verwenden.",
        tone: "payment_restriction",
      },
      {
        key: statuses[4]!.id,
        label: "ICE-Rez ½",
        ariaLabel:
          "Öffentliche Rez-Unterstützung: Die Korp darf während eines Runs auf diesen Server einmal pro Run und Quelle ein unrezztes ICE dieses Forts für die Hälfte der Rezkosten (abgerundet) rezzen.",
        tooltip:
          "Öffentliche Rez-Unterstützung: Die Korp darf während eines Runs auf diesen Server einmal pro Run und Quelle ein unrezztes ICE dieses Forts für die Hälfte der Rezkosten (abgerundet) rezzen.",
        tone: "rez_support",
      },
    ]);
    expect(serverStatusChips(statuses.slice(0, 2), "en")).toMatchObject([
      {
        label: "Run prohibited",
        tooltip: expect.stringContaining(
          "Runs on this server are currently prohibited",
        ),
      },
      {
        label: "ICE-Install +2",
        tooltip: expect.stringContaining("2 additional credits"),
      },
    ]);
    expect(serverStatusChips(statuses.slice(0, 2), "fr")).toMatchObject([
      {
        label: "Piratage interdit",
        tooltip: expect.stringContaining(
          "les piratages de ce serveur sont interdits",
        ),
      },
      {
        label: "ICE-Install +2",
        tooltip: expect.stringContaining("2 crédits supplémentaires"),
      },
    ]);
  });

  it("sums server status cost badges by server, cost kind and direction", () => {
    const chester: VisibleServerCostModifierStatus = {
      id: "chester_1_discount",
      kind: "cost_modifier",
      scope: "target_server",
      costKind: "corp_ice_install",
      operation: "reduce",
      amount: 2,
      targetServerId: "r1",
      sourceCardInstanceId: "chester_1",
      sourceTitle: "Chester Mix",
      sourceSide: "corp",
    };
    const secondChester = {
      ...chester,
      id: "chester_2_discount",
      sourceCardInstanceId: "chester_2",
    };
    const zoning: VisibleServerCostModifierStatus = {
      ...chester,
      id: "zoning_surcharge",
      sourceCardInstanceId: "zoning",
      sourceTitle: "Restrictive Net Zoning",
      sourceSide: "runner",
      operation: "increase",
    };
    const chips = serverStatusChips([
      chester,
      zoning,
      {
        ...chester,
        targetServerId: "r2",
        id: "chester_3_discount",
        sourceCardInstanceId: "chester_3",
      },
      secondChester,
      {
        ...zoning,
        id: "other_surcharge",
        sourceCardInstanceId: "other",
        sourceTitle: "Zusatzquelle",
        amount: 1,
      },
    ]);
    const tooltip =
      "2× Chester Mix: Die Kosten der Korp, ICE vor diesem Server zu installieren, sind um 4 Credits reduziert.";
    expect(chips).toMatchObject([
      {
        label: "ICE-Install −4",
        tone: "cost_reduction",
        ariaLabel: tooltip,
        tooltip,
      },
      {
        label: "ICE-Install +3",
        tooltip: expect.stringContaining(
          "Restrictive Net Zoning + Zusatzquelle",
        ),
      },
      {
        label: "ICE-Install −2",
        tooltip: expect.stringContaining("Chester Mix:"),
      },
    ]);
    expect(serverStatusChips([secondChester])).toMatchObject([
      {
        key: chips[0]!.key,
        label: "ICE-Install −2",
        tooltip: serverStatusTooltip(secondChester),
      },
    ]);
    expect(serverStatusChips([])).toEqual([]);
  });

  it("keeps advancement counters as separate gems until ten counters", () => {
    expect(
      advancementCounterDisplay({ known: false, advancementCounters: 5 }),
    ).toEqual({
      amount: 5,
      ariaLabel: "5 öffentliche Advancement-Counter",
      visibleGemCount: 5,
      overflowLabel: null,
    });
    expect(
      advancementCounterDisplay({ known: true, advancementCounters: 5 }),
    ).toEqual({
      amount: 5,
      ariaLabel: "5 Entwicklungen",
      visibleGemCount: 5,
      overflowLabel: null,
    });
    expect(
      advancementCounterDisplay({ known: true, advancementCounters: 9 }),
    ).toEqual({
      amount: 9,
      ariaLabel: "9 Entwicklungen",
      visibleGemCount: 9,
      overflowLabel: null,
    });
    expect(
      advancementCounterDisplay({ known: false, advancementCounters: 10 }),
    ).toEqual({
      amount: 10,
      ariaLabel: "10 öffentliche Advancement-Counter",
      visibleGemCount: 1,
      overflowLabel: "10",
    });
    expect(
      advancementCounterDisplay({ known: false, advancementCounters: 0 }),
    ).toBeNull();
  });

  it("maps public identity CounterDisplays to narrow status chips", () => {
    expect(
      identityCounterChipsForDisplays([
        {
          id: "runner_virus_corp_highlighter",
          amount: 2,
          displayKind: "virus",
          label: "Highlighter-Counter",
          ariaLabel: "2 Highlighter-Counter",
          counterType: "highlighter",
          usageHint: "status_marker",
        },
        {
          id: "runner_virus_corp_tax",
          amount: 1,
          displayKind: "virus",
          label: "Tax-Counter",
          ariaLabel: "1 Tax-Counter",
          counterType: "tax",
          usageHint: "status_marker",
        },
        {
          id: "bad_publicity",
          amount: 6,
          displayKind: "bad_publicity",
          label: "Bad Publicity",
          ariaLabel: "6 Bad Publicity",
          counterType: "bad_publicity",
          usageHint: "status_marker",
        },
        {
          id: "advancement",
          amount: 3,
          displayKind: "advancement",
          label: "Entwicklung",
          ariaLabel: "3 öffentliche Advancement-Counter",
          usageHint: "score_modifier",
        },
        {
          id: "runner_virus_corp_empty",
          amount: 0,
          displayKind: "virus",
          label: "Empty-Counter",
          ariaLabel: "0 Empty-Counter",
          counterType: "highlighter",
          usageHint: "status_marker",
        },
      ]),
    ).toEqual([
      {
        key: "runner_virus_corp_highlighter",
        amount: 2,
        label: "Highlighter",
        ariaLabel: "2 Highlighter-Counter",
        tooltip:
          "Highlighter: 2 Highlighter geben dem Runner 1 zusätzliche F&E-Karte beim Zugriff auf F&E. Purgefähig: Die Korp kann alle Runner-Virus-Counter entfernen; danach muss sie ihre nächsten 3 Aktionen aussetzen.",
      },
      {
        key: "runner_virus_corp_tax",
        amount: 1,
        label: "Tax",
        ariaLabel: "1 Tax-Counter",
        tooltip:
          "Taxman: Je 2 Tax-Counter verliert die Korp zu Beginn ihres Zugs 1 Credit. Purgefähig: Die Korp kann alle Runner-Virus-Counter entfernen; danach muss sie ihre nächsten 3 Aktionen aussetzen.",
      },
      {
        key: "bad_publicity",
        amount: 6,
        label: "Bad Publicity",
        ariaLabel: "6 Bad Publicity",
        tooltip:
          "Bad Publicity: Jede Bad Publicity gibt dem Runner zu Beginn eines Runs 1 temporären Credit. Bei 7 Bad Publicity verliert die Korp.",
      },
    ]);
  });

  it.each([
    [
      "de",
      "Ab 3 Countern darf der Runner zu Beginn jedes seiner Züge die oberste Karte von F&E ansehen.",
      "Mit „Virus-Counter purgen“ entfernt die Korp sofort alle Runner-Virus-Counter. Dafür setzt sie ihre nächsten 3 Aktionen aus.",
    ],
    [
      "en",
      "With 3 or more counters, the Runner may look at the top card of R&D at the start of each of their turns.",
      "“Purge virus counters” removes all Runner virus counters immediately. The Corp skips its next 3 actions.",
    ],
    [
      "fr",
      "À partir de 3 pions, le Runner peut regarder la carte du dessus de la R&D au début de chacun de ses tours.",
      "« Purger les pions Virus » retire immédiatement tous les pions Virus du Runner. La Corpo passe ses 3 prochaines actions.",
    ],
  ])("explains the Thought counter rules in %s", (locale, effect, purge) => {
    const [chip] = identityCounterChipsForDisplays(
      [
        {
          id: "runner_virus_corp_thought",
          amount: 1,
          displayKind: "virus",
          label: "Thought-Counter",
          ariaLabel: "1 Thought-Counter",
          counterType: "thought",
          usageHint: "status_marker",
        },
      ],
      locale,
    );

    expect(chip).toMatchObject({
      label: "Thought",
      amount: 1,
      ariaLabel: "1 Thought-Counter",
    });
    expect(chip?.tooltip).toContain(
      locale === "fr" ? "Pensée profonde" : "Deep Thought",
    );
    expect(chip?.tooltip).toContain(effect);
    expect(chip?.tooltip).toContain(purge);
  });

  it("maps server CounterDisplays to fort-level counter chips", () => {
    expect(
      serverCounterChipsForDisplays([
        {
          id: "runner_virus_server_rd_socket_rd",
          amount: 1,
          displayKind: "virus",
          label: "Socket-Counter R&D",
          ariaLabel: "1 Socket-Counter R&D",
          counterType: "socket_rd",
          usageHint: "status_marker",
        },
        {
          id: "pox",
          amount: 2,
          displayKind: "virus",
          label: "Pox-Counter",
          ariaLabel: "2 Pox-Counter auf diesem Server",
          counterType: "virus",
          usageHint: "status_marker",
        },
        {
          id: "spy",
          amount: 1,
          displayKind: "generic_counter",
          label: "Spy-Counter",
          ariaLabel: "1 Spy-Counter auf diesem Server",
          counterType: "spy",
          usageHint: "status_marker",
        },
        {
          id: "advancement",
          amount: 3,
          displayKind: "advancement",
          label: "Entwicklung",
          ariaLabel: "3 öffentliche Advancement-Counter",
          usageHint: "score_modifier",
        },
        {
          id: "empty_socket",
          amount: 0,
          displayKind: "virus",
          label: "Socket-Counter HQ",
          ariaLabel: "0 Socket-Counter HQ",
          counterType: "socket_hq",
          usageHint: "status_marker",
        },
      ]),
    ).toEqual([
      {
        key: "runner_virus_server_rd_socket_rd",
        amount: 1,
        label: "Socket",
        ariaLabel: "1 Socket-Counter R&D",
        tooltip: expect.stringMatching(
          /^1 × Socket · F&E.*je 1 Socket aus HQ, F&E und Archiv.*kostet keine Aktion.*Virus-Counter purgen/s,
        ),
      },
      {
        key: "pox",
        amount: 2,
        label: "Pox",
        ariaLabel: "2 Pox-Counter auf diesem Server",
        tooltip:
          "Pox: Je 2 Pox-Counter in diesem Fort erhöhen die Korp-Installationskosten in oder auf diesem Fort um 1 Credit. Purgefähig: Die Korp kann alle Runner-Virus-Counter entfernen; danach muss sie ihre nächsten 3 Aktionen aussetzen.",
      },
      {
        key: "spy",
        amount: 1,
        label: "Spy",
        ariaLabel: "1 Spy-Counter auf diesem Server",
        tooltip:
          "I Spy: Solange der Spy-Counter auf diesem Fort liegt, bleiben alle installierten Korp-Karten in oder auf diesem Fort für den Runner sichtbar. Die Korp kann 1 Aktion nehmen und 4 Credits zahlen, um 1 Spy-Counter zu entfernen.",
      },
    ]);
  });

  it("renders low credit-counter amounts as separate icons", () => {
    expect(cardCreditCounterVisual(2)).toMatchObject({
      safeAmount: 2,
      showCount: false,
      iconCount: 2,
    });
  });

  it("keeps variable paid subroutine markers visible as non-credit status chips", () => {
    const variableSubroutines: NonNullable<
      VisibleCard["counterDisplays"]
    >[number] = {
      id: "variable_paid_etr_subroutines",
      amount: 2,
      displayKind: "generic_counter",
      label: "End-the-run-Subroutinen",
      ariaLabel:
        "Gatekeeper: 2 End-the-run-Subroutinen; 4 zusätzliche Credits beim Rezzen, 7 Credits insgesamt",
      usageHint: "status_marker",
    };

    expect(
      counterDisplaysForRendering({ counterDisplays: [variableSubroutines] }),
    ).toEqual([variableSubroutines]);
    expect(counterDisplayTooltipText(variableSubroutines)).toBe(
      variableSubroutines.ariaLabel,
    );
    expect(counterDisplayUsesCreditBadge(variableSubroutines)).toBe(false);
    expect(counterDisplayUsesRefreshingCreditBadge(variableSubroutines)).toBe(
      false,
    );
  });

  it("distinguishes stored and refreshing credit pool badges", () => {
    const brokerCredits: NonNullable<VisibleCard["counterDisplays"]>[number] = {
      id: "stored_credits",
      amount: 3,
      displayKind: "stored_credits",
      label: "Credits",
      ariaLabel: "3 gespeicherte Credits",
      counterType: "bit",
      usageHint: "spendable",
      creditPool: { kind: "stored_credit" },
    };
    const zetatechBits: NonNullable<VisibleCard["counterDisplays"]>[number] = {
      id: "restricted_pool",
      amount: 2,
      displayKind: "restricted_pool",
      label: "Installations-Bits",
      ariaLabel: "2 Installations-Bits",
      counterType: "bit",
      usageHint: "spendable",
      creditPool: {
        kind: "restricted_credit",
        capacity: 2,
        uses: ["install_programs"],
        refresh: {
          timing: "start_of_runner_turn",
          behavior: "refill_to_capacity_if_used",
        },
      },
    };
    const militechCounter: NonNullable<VisibleCard["counterDisplays"]>[number] =
      {
        id: "militech",
        amount: 1,
        displayKind: "generic_counter",
        label: "Militech-Counter",
        ariaLabel: "1 Militech-Counter",
        counterType: "militech",
        usageHint: "status_marker",
      };

    expect(counterDisplayUsesCreditBadge(brokerCredits)).toBe(true);
    expect(counterDisplayUsesRefreshingCreditBadge(brokerCredits)).toBe(false);
    expect(counterDisplayUsesCreditBadge(zetatechBits)).toBe(true);
    expect(counterDisplayUsesRefreshingCreditBadge(zetatechBits)).toBe(true);
    expect(counterDisplayUsesCreditBadge(militechCounter)).toBe(false);
    expect(counterDisplayUsesRefreshingCreditBadge(militechCounter)).toBe(
      false,
    );
  });

  it("keeps contextual card action labels distinct for server-targeted events", () => {
    expect(
      contextualCardActionLabel(
        legalAction(
          "runner",
          "play_event",
          "card_1",
          "Simple Run Event auf R&D",
          { cardId: "card_1", serverId: "rd" },
        ),
      ),
    ).toBe("Run auf F&E");
    expect(
      contextualCardActionLabel(
        legalAction(
          "runner",
          "play_event",
          "card_1",
          "Simple Run Event auf Archives",
          { cardId: "card_1", serverId: "archives" },
        ),
      ),
    ).toBe("Run auf Archiv");
    expect(
      contextualCardActionLabel(
        legalAction("runner", "play_event", "card_1", "All-Nighter auf HQ", {
          cardId: "card_1",
          serverId: "hq",
          runnerEventRun: true,
        }),
      ),
    ).toBe("Run auf HQ");
    expect(
      contextualCardActionLabel(
        legalAction(
          "runner",
          "play_event",
          "card_1",
          "Simple Draw Event spielen",
          { cardId: "card_1" },
        ),
      ),
    ).toBe("Spielen");
    expect(
      contextualCardActionLabel(
        legalAction(
          "runner",
          "play_event",
          "card_1",
          "Do the 'Drine: 1 Core Damage",
          { cardId: "card_1", xValue: 1 },
        ),
      ),
    ).toBe("1 Core Damage");
    expect(
      contextualCardActionLabel(
        legalAction(
          "runner",
          "play_event",
          "card_1",
          "Do the 'Drine: 2 Core Damage",
          { cardId: "card_1", xValue: 2 },
        ),
      ),
    ).toBe("2 Core Damage");
    expect(
      contextualCardActionLabel(
        legalAction(
          "runner",
          "play_event",
          "card_1",
          "Expose Event auf Remote 2",
          { cardId: "card_1", serverId: "r2" },
        ),
      ),
    ).toBe("Spielen auf Remote 2");
    expect(
      contextualCardActionLabel(
        legalAction(
          "corp",
          "score_agenda",
          "agenda_1",
          "Security Net Optimization scoren und R&D wählen",
          { cardId: "agenda_1", selectedServerId: "rd" },
        ),
      ),
    ).toBe("Scoren: F&E wählen");
    expect(
      contextualCardActionLabel(
        legalAction(
          "corp",
          "score_agenda",
          "agenda_1",
          "Security Net Optimization scoren und Remote 2 wählen",
          { cardId: "agenda_1", selectedServerId: "r2" },
        ),
      ),
    ).toBe("Scoren: Remote 2 wählen");
    expect(
      contextualCardActionLabel(
        legalAction("corp", "score_agenda", "agenda_1", "Agenda scoren", {
          cardId: "agenda_1",
        }),
      ),
    ).toBe("Scoren");
  });

  it("drops the card-name prefix for card-context run actions", () => {
    const wilsonRun = legalAction(
      "runner",
      "start_run",
      "wilson_1",
      "Wilson, Weeflerunner Apprentice: Run auf R&D",
      {
        cardId: "wilson_1",
        serverId: "rd",
        runOnlyAction: true,
      },
    );

    expect(actionButtonLabel(wilsonRun)).toBe(
      "Wilson, Weeflerunner Apprentice: Run auf F&E",
    );
    expect(
      actionMatchesContext(wilsonRun, {
        kind: "card",
        id: "wilson_1",
        label: "Wilson, Weeflerunner Apprentice",
      }),
    ).toBe(true);
    expect(contextualCardActionLabel(wilsonRun)).toBe("Run auf F&E");
  });

  it("drops generic card-name prefixes from card-context action labels", () => {
    const genericAbility = legalAction(
      "runner",
      "trigger_ability",
      "resource_1",
      "Helpful Resource: Bezahlte Fähigkeit ausführen",
      { cardId: "resource_1" },
    );
    const genericCredit = legalAction(
      "runner",
      "gain_credit",
      "resource_1",
      "Helpful Resource: 2 Credits nehmen",
      { cardId: "resource_1" },
    );

    expect(contextualCardActionLabel(genericAbility)).toBe(
      "Bezahlte Fähigkeit ausführen",
    );
    expect(contextualCardActionLabel(genericCredit)).toBe("2 Credits nehmen");
  });

  it("names Corp install destinations in card context actions", () => {
    expect(
      contextualCardActionLabel(
        legalAction(
          "corp",
          "install_card",
          "ice_1",
          "ICE vor HQ installieren",
          { cardId: "ice_1", serverId: "hq", placement: "ice" },
        ),
      ),
    ).toBe("Vor HQ");
    expect(
      contextualCardActionLabel(
        legalAction(
          "corp",
          "install_card",
          "ice_1",
          "ICE vor R&D installieren",
          { cardId: "ice_1", serverId: "rd", placement: "ice" },
        ),
      ),
    ).toBe("Vor F&E");
    expect(
      contextualCardActionLabel(
        legalAction(
          "corp",
          "install_card",
          "ice_1",
          "ICE vor Archives installieren",
          { cardId: "ice_1", serverId: "archives", placement: "ice" },
        ),
      ),
    ).toBe("Vor Archiv");
    expect(
      contextualCardActionLabel(
        legalAction(
          "corp",
          "install_card",
          "ice_1",
          "ICE vor neuem Remote installieren",
          { cardId: "ice_1", serverId: "new_remote", placement: "ice" },
        ),
      ),
    ).toBe("Neues Remote erstellen");
    expect(
      contextualCardActionLabel(
        legalAction(
          "corp",
          "install_card",
          "agenda_1",
          "Karte in neuem Remote installieren",
          { cardId: "agenda_1", serverId: "new_remote", placement: "root" },
        ),
      ),
    ).toBe("Neues Remote erstellen");
    expect(
      contextualCardActionLabel(
        legalAction(
          "corp",
          "install_card",
          "agenda_1",
          "Karte in Remote 1 installieren",
          {
            cardId: "agenda_1",
            serverId: "r1",
            placement: "root",
            rootReplacement: "asset_to_agenda",
          },
        ),
      ),
    ).toBe("In Remote 1 (Node ersetzen)");
    expect(
      contextualCardActionLabel(
        legalAction(
          "corp",
          "install_card",
          "upgrade_1",
          "Karte in HQ installieren",
          { cardId: "upgrade_1", serverId: "hq", placement: "root" },
        ),
      ),
    ).toBe("In HQ");
    expect(
      contextualCardActionLabel(
        legalAction(
          "corp",
          "install_card",
          "upgrade_1",
          "Karte in R&D installieren",
          { cardId: "upgrade_1", serverId: "rd", placement: "root" },
        ),
      ),
    ).toBe("In F&E");
    expect(
      contextualCardActionLabel(
        legalAction(
          "runner",
          "install_card",
          "program_1",
          "Programm installieren",
          { cardId: "program_1" },
        ),
      ),
    ).toBe("Normal installieren");
    expect(
      contextualCardActionLabel(
        legalAction(
          "runner",
          "install_card",
          "krash_1",
          "Krash in Eurocorpse (TM) Spin Chip hosten",
          {
            cardId: "krash_1",
            hostOnCardId: "spin_chip_1",
          },
        ),
      ),
    ).toBe("In Eurocorpse (TM) Spin Chip installieren");
    expect(
      contextualCardActionLabel(
        legalAction(
          "runner",
          "install_card",
          "program_1",
          "Programm mit Programmtrash installieren",
          {
            cardId: "program_1",
            runnerProgramTrashBeforeInstall: true,
          },
        ),
      ),
    ).toBe("Mit Programmtrash installieren");
    expect(
      contextualCardActionLabel(
        legalAction(
          "runner",
          "install_card",
          "program_1",
          "Programm installieren",
          {
            cardId: "program_1",
            runnerInstallPaymentLabel: "Mit 2 Zeta-Bits",
          },
        ),
      ),
    ).toBe("Mit 2 Zeta-Bits installieren");
    expect(
      contextualCardActionLabel(
        legalAction(
          "runner",
          "install_card",
          "program_1",
          "Programm mit Programmtrash installieren",
          {
            cardId: "program_1",
            runnerProgramTrashBeforeInstall: true,
            runnerInstallPaymentLabel: "Mit 1 Zeta-Bit",
          },
        ),
      ),
    ).toBe("Mit Programmtrash und 1 Zeta-Bit installieren");
    expect(
      contextualCardActionLabel(
        legalAction(
          "runner",
          "install_card",
          "restrictive_1",
          "Restrictive Net Zoning auf R&D ausrichten",
          { cardId: "restrictive_1", selectedServerId: "rd" },
        ),
      ),
    ).toBe("Auf F&E ausrichten");
    expect(
      contextualCardActionLabel(
        legalAction(
          "runner",
          "install_card",
          "restrictive_1",
          "Restrictive Net Zoning auf Remote 1 ausrichten",
          { cardId: "restrictive_1", selectedServerId: "r1" },
        ),
      ),
    ).toBe("Auf Remote 1 ausrichten");
  });

  it("keeps new-remote installs as the last card-context action", () => {
    const newRemoteIce = legalAction(
      "corp",
      "install_card",
      "ice_1",
      "ICE vor neuem Remote installieren",
      { cardId: "ice_1", serverId: "new_remote", placement: "ice" },
    );
    const hqIce = legalAction(
      "corp",
      "install_card",
      "ice_1",
      "ICE vor HQ installieren",
      { cardId: "ice_1", serverId: "hq", placement: "ice" },
    );
    const rdIce = legalAction(
      "corp",
      "install_card",
      "ice_1",
      "ICE vor R&D installieren",
      { cardId: "ice_1", serverId: "rd", placement: "ice" },
    );
    const newRemoteRoot = legalAction(
      "corp",
      "install_card",
      "agenda_1",
      "Karte in neuem Remote installieren",
      { cardId: "agenda_1", serverId: "new_remote", placement: "root" },
    );
    const remoteRoot = legalAction(
      "corp",
      "install_card",
      "agenda_1",
      "Karte in Remote 1 installieren",
      { cardId: "agenda_1", serverId: "r1", placement: "root" },
    );

    expect(orderedCardContextActions([newRemoteIce, hqIce, rdIce])).toEqual([
      hqIce,
      rdIce,
      newRemoteIce,
    ]);
    expect(orderedCardContextActions([newRemoteRoot, remoteRoot])).toEqual([
      remoteRoot,
      newRemoteRoot,
    ]);
  });

  it("keeps scoring nearest the trigger without reversing the other actions", () => {
    const score = legalAction(
      "corp",
      "score_agenda",
      "agenda_1",
      "Agenda scoren",
      { cardId: "agenda_1" },
    );
    const advance = legalAction(
      "corp",
      "advance_card",
      "agenda_1",
      "Agenda advancen",
      { cardId: "agenda_1" },
    );
    const ability = legalAction(
      "corp",
      "trigger_ability",
      "agenda_1",
      "Agenda-Fähigkeit nutzen",
      { cardId: "agenda_1" },
    );

    const actions = [advance, score, ability];
    expect(orderedCardContextActions(actions, "below")).toEqual([
      score,
      advance,
      ability,
    ]);
    expect(orderedCardContextActions(actions, "above")).toEqual([
      advance,
      ability,
      score,
    ]);
  });

  it("moves rig icebreaker actions to their card context", () => {
    const pump = legalAction(
      "runner",
      "pump_breaker",
      "breaker_1",
      "Simple Decoder pumpen",
      { breakerId: "breaker_1", iceId: "ice_1" },
      "run.encounter_ice",
    );
    const breakAction = legalAction(
      "runner",
      "break_subroutine",
      "breaker_1",
      "Simple Decoder: Subroutine 1 brechen",
      { breakerId: "breaker_1", iceId: "ice_1", subroutineIndex: 0 },
      "run.encounter_ice",
    );
    const paidBreakAction: LegalAction = {
      ...breakAction,
      costs: [{ credits: 2 }],
    };
    const paidPump: LegalAction = { ...pump, costs: [{ credits: 1 }] };
    const multiCostBreakAction: LegalAction = {
      ...breakAction,
      costs: [{ clicks: 1 }, { credits: 2 }],
    };
    const continueRun = legalAction(
      "runner",
      "continue_run",
      "game_rule",
      "Run fortsetzen",
      undefined,
      "run.approach_ice",
    );

    const split = splitLegalActions([pump, breakAction, continueRun]);

    expect(split.primaryActions.map((action) => action.type)).toEqual([
      "continue_run",
    ]);
    expect(split.contextualActions).toEqual([pump, breakAction]);
    expect(
      actionMatchesContext(pump, {
        kind: "card",
        id: "breaker_1",
        label: "Simple Decoder",
      }),
    ).toBe(true);
    expect(actionButtonLabel(pump)).toBe("Stärke +1 (Simple Decoder)");
    expect(contextualCardActionLabel(pump)).toBe("Stärke +1");
    expect(actionButtonLabel(breakAction)).toBe(
      "Subroutine 1 brechen (Simple Decoder)",
    );
    expect(contextualCardActionLabel(breakAction)).toBe("Subroutine 1 brechen");
    expect(actionButtonLabel(paidBreakAction)).toBe(
      "Subroutine 1 brechen (Simple Decoder)",
    );
    expect(contextualCardActionLabel(paidBreakAction)).toBe(
      "Subroutine 1 brechen",
    );
    expect(actionButtonLabel(paidPump)).toBe("Stärke +1 (Simple Decoder)");
    expect(actionButtonLabel(multiCostBreakAction)).toBe(
      "Subroutine 1 brechen (Simple Decoder)",
    );
    expect(actionCostChips(multiCostBreakAction)).toEqual([
      { kind: "action", amount: 1, label: "1 Aktion" },
      { kind: "credit", amount: 2, label: "2 Credits" },
    ]);
  });

  it("keeps Broker abilities on the installed resource overlay", () => {
    const load = legalAction(
      "runner",
      "trigger_ability",
      "broker_1",
      "Broker: 3 Credits auf Broker legen",
      {
        cardId: "broker_1",
        resourceAbility: "broker_load_credits",
        counterType: "power",
        addCounterAmount: 3,
      },
    );
    const take = legalAction(
      "runner",
      "trigger_ability",
      "broker_1",
      "Broker: 6 Credits nehmen",
      {
        cardId: "broker_1",
        resourceAbility: "broker_take_credits",
        counterType: "power",
        gainCreditsAmount: 6,
      },
    );

    const split = splitLegalActions([load, take]);

    expect(split.primaryActions).toEqual([]);
    expect(split.contextualActions).toEqual([load, take]);
    expect(
      actionMatchesContext(load, {
        kind: "card",
        id: "broker_1",
        label: "Broker",
      }),
    ).toBe(true);
    expect(contextualCardActionLabel(load)).toBe("3 Credits laden");
    expect(contextualCardActionLabel(take)).toBe("6 Credits nehmen");
  });

  it("labels Data Raven counter removal on the rezzed ice overlay", () => {
    const remove = legalAction(
      "runner",
      "trigger_ability",
      "data_raven_1",
      "Data-Raven-Counter entfernen",
      {
        cardId: "data_raven_1",
        runnerAbility: "remove_data_raven_counter",
        counterType: "power",
        removeCounterAmount: 1,
      },
    );

    const split = splitLegalActions([remove]);

    expect(split.primaryActions).toEqual([]);
    expect(split.contextualActions).toEqual([remove]);
    expect(
      actionMatchesContext(remove, {
        kind: "card",
        id: "data_raven_1",
        label: "Data Raven",
      }),
    ).toBe(true);
    expect(actionButtonLabel(remove)).toBe("Raven-Counter entfernen");
    expect(contextualCardActionLabel(remove)).toBe("Raven-Counter entfernen");
  });

  it("keeps Fang run-lock payment visible with normal Runner actions", () => {
    const removeLock = legalAction(
      "runner",
      "trigger_ability",
      "game_rule",
      "Run-Sperre für 2 Credits entfernen",
      {
        v1920RunnerRunLockAbility: "fang_2_0_pay_to_run",
        fangRunLockCreditCost: 2,
        runnerRunLockCreditCost: 2,
        gainCreditsAmount: 0,
      },
    );

    const split = splitLegalActions([removeLock]);

    expect(split.primaryActions).toEqual([removeLock]);
    expect(split.contextualActions).toEqual([]);
    expect(actionButtonLabel(removeLock)).toBe(
      "Run-Sperre für 2 Credits entfernen",
    );
  });

  it("keeps Runner status counter removal visible with normal Runner actions", () => {
    const removeDoppelgangerCounter = legalAction(
      "runner",
      "trigger_ability",
      "runner_identity",
      "Doppelganger-Counter entfernen",
      {
        cardId: "runner_identity",
        runnerAbility: "remove_runner_trace_counter",
        counterType: "link_reduction_counter",
        removeCounterAmount: 1,
        counterRemoveCreditCost: 4,
      },
      "runner_action.main",
    );
    const removeCryingCounter = legalAction(
      "runner",
      "gain_credit",
      "runner_identity",
      "Crying-Counter entfernen",
      {
        cardId: "runner_identity",
        runnerAbility: "remove_crying_counter",
        counterType: "crying",
        removeCounterAmount: 1,
        counterRemoveCreditCost: 2,
      },
      "runner_action.main",
    );

    const split = splitLegalActions([
      removeDoppelgangerCounter,
      removeCryingCounter,
    ]);

    expect(split.primaryActions).toEqual([
      removeDoppelgangerCounter,
      removeCryingCounter,
    ]);
    expect(split.contextualActions).toEqual([]);
    expect(actionButtonLabel(removeDoppelgangerCounter)).toBe(
      "Doppelganger-Counter entfernen",
    );
    expect(actionButtonLabel(removeCryingCounter)).toBe(
      "Crying-Counter entfernen",
    );
  });

  it("warns and keeps contextless contextual actions visible", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const brokenContextAction = legalAction(
        "corp",
        "advance_card",
        "game_rule",
        "Kontextlose Aktion",
      );

      const split = splitLegalActions([brokenContextAction]);

      expect(split.primaryActions).toEqual([brokenContextAction]);
      expect(split.contextualActions).toEqual([]);
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining(
          "classified as contextual without a selectable context",
        ),
        expect.objectContaining({
          actionId: brokenContextAction.actionId,
          type: "advance_card",
          source: "game_rule",
          label: "Kontextlose Aktion",
        }),
      );
    } finally {
      warn.mockRestore();
    }
  });

  it("labels The Shell Traders abilities on the installed resource overlay", () => {
    const prepare = legalAction(
      "runner",
      "trigger_ability",
      "shell_traders_1",
      "The Shell Traders: Karte vorbereiten",
      {
        cardId: "shell_traders_1",
        delayedInstallAbility: "set_aside_from_grip",
        targetCardId: "simple_fracter_1",
        targetCardDefinitionId: 597,
        shellCounterAmount: 2,
      },
    );
    const remove = legalAction(
      "runner",
      "trigger_ability",
      "shell_traders_1",
      "The Shell Traders: 1 Shell-Counter entfernen",
      {
        cardId: "shell_traders_1",
        delayedInstallAbility: "remove_shell_counter",
        targetCardId: "simple_fracter_1",
        targetCardDefinitionId: 597,
        counterType: "shell",
        removeCounterAmount: 1,
        remainingCountersBefore: 2,
      },
    );

    const split = splitLegalActions([prepare, remove]);

    expect(split.primaryActions).toEqual([]);
    expect(split.contextualActions).toEqual([prepare, remove]);
    expect(
      actionMatchesContext(prepare, {
        kind: "card",
        id: "shell_traders_1",
        label: "The Shell Traders",
      }),
    ).toBe(true);
    expect(actionButtonLabel(prepare)).toBe("Simple Fracter zur Seite legen");
    expect(actionButtonLabel(remove)).toBe(
      "Shell-Counter von Simple Fracter (2) entfernen",
    );
    expect(contextualCardActionLabel(prepare)).toBe(
      "Simple Fracter zur Seite legen",
    );
    expect(contextualCardActionLabel(remove)).toBe(
      "Shell-Counter von Simple Fracter (2) entfernen",
    );
  });

  it("keeps parallel Shell Traders prepare actions distinguishable by target", () => {
    const fracter = legalAction(
      "runner",
      "trigger_ability",
      "shell_traders_1",
      "The Shell Traders: Simple Fracter vorbereiten",
      {
        cardId: "shell_traders_1",
        delayedInstallAbility: "set_aside_from_grip",
        targetCardId: "simple_fracter_1",
        targetCardDefinitionId: 597,
      },
    );
    const decoder = legalAction(
      "runner",
      "trigger_ability",
      "shell_traders_1",
      "The Shell Traders: Simple Decoder vorbereiten",
      {
        cardId: "shell_traders_1",
        delayedInstallAbility: "set_aside_from_grip",
        targetCardId: "simple_decoder_1",
        targetCardDefinitionId: 591,
      },
    );

    expect([actionButtonLabel(fracter), actionButtonLabel(decoder)]).toEqual([
      "Simple Fracter zur Seite legen",
      "Simple Decoder zur Seite legen",
    ]);
  });

  it("keeps same-title Shell Traders counter actions distinguishable by remaining counters", () => {
    const fracterWithTwoCounters = legalAction(
      "runner",
      "trigger_ability",
      "shell_traders_1",
      "The Shell Traders: Shell-Counter entfernen",
      {
        cardId: "shell_traders_1",
        delayedInstallAbility: "remove_shell_counter",
        targetCardId: "simple_fracter_1",
        targetCardDefinitionId: 597,
        counterType: "shell",
        removeCounterAmount: 1,
        remainingCountersBefore: 2,
      },
    );
    const fracterWithFourCounters = legalAction(
      "runner",
      "trigger_ability",
      "shell_traders_1",
      "The Shell Traders: Shell-Counter entfernen",
      {
        cardId: "shell_traders_1",
        delayedInstallAbility: "remove_shell_counter",
        targetCardId: "simple_fracter_2",
        targetCardDefinitionId: 597,
        counterType: "shell",
        removeCounterAmount: 1,
        remainingCountersBefore: 4,
      },
    );

    expect([
      actionButtonLabel(fracterWithTwoCounters),
      actionButtonLabel(fracterWithFourCounters),
    ]).toEqual([
      "Shell-Counter von Simple Fracter (2) entfernen",
      "Shell-Counter von Simple Fracter (4) entfernen",
    ]);
  });

  it("labels Short-Term Contract take-credit actions on the installed resource overlay", () => {
    const take = legalAction(
      "runner",
      "trigger_ability",
      "short_term_1",
      "Short-Term Contract: 2 Credits nehmen",
      {
        cardId: "short_term_1",
        resourceAbility: "short_term_contract_take_credits",
        counterType: "power",
        removePowerCounterAmount: 2,
        gainCreditsAmount: 2,
      },
    );

    const split = splitLegalActions([take]);

    expect(split.primaryActions).toEqual([]);
    expect(split.contextualActions).toEqual([take]);
    expect(
      actionMatchesContext(take, {
        kind: "card",
        id: "short_term_1",
        label: "Short-Term Contract",
      }),
    ).toBe(true);
    expect(contextualCardActionLabel(take)).toBe("2 Credits nehmen");
  });

  it("labels Junkyard BBS with the concrete heap target", () => {
    const takeTopHeap = legalAction(
      "runner",
      "trigger_ability",
      "junkyard_1",
      "Junkyard BBS: oberste Karte der Ablage auf die Hand nehmen",
      {
        cardId: "junkyard_1",
        resourceAbility: "junkyard_bbs_return_top_heap",
        targetCardId: "fracter_1",
        targetCardDefinitionId: 597,
        sourceZone: "heap",
        destinationZone: "grip",
      },
    );

    const split = splitLegalActions([takeTopHeap]);

    expect(split.primaryActions).toEqual([]);
    expect(split.contextualActions).toEqual([takeTopHeap]);
    expect(
      actionMatchesContext(takeTopHeap, {
        kind: "card",
        id: "junkyard_1",
        label: "Junkyard BBS",
      }),
    ).toBe(true);
    expect(actionButtonLabel(takeTopHeap)).toBe(
      "Simple Fracter aus der Ablage auf die Hand nehmen",
    );
    expect(contextualCardActionLabel(takeTopHeap)).toBe(
      "Simple Fracter aus der Ablage auf die Hand nehmen",
    );
  });

  it("labels Self-Modifying Code activation without credit costs", () => {
    const searchInstall = legalAction(
      "runner",
      "trigger_ability",
      "smc_1",
      "Self-Modifying Code: trashen und Programm aus Stack installieren",
      {
        cardId: "smc_1",
        abilityId: "self_modifying_code_install_program",
        trashOnUse: true,
      },
      "run.encounter_ice",
    );
    const split = splitLegalActions([searchInstall]);

    expect(split.primaryActions).toEqual([]);
    expect(split.contextualActions).toEqual([searchInstall]);
    expect(
      actionMatchesContext(searchInstall, {
        kind: "card",
        id: "smc_1",
        label: "Self-Modifying Code",
      }),
    ).toBe(true);
    expect(actionButtonLabel(searchInstall)).toBe(
      "Trashen: Programm aus Stack installieren",
    );
    expect(contextualCardActionLabel(searchInstall)).toBe("Programm suchen");
    expect(actionCostChips(searchInstall)).toEqual([]);
    expect(
      actionCostChips({ ...searchInstall, costs: [{ credits: 2 }] }),
    ).toEqual([]);
  });

  it("mirrors run-timing actions into the Run window without changing their card context", () => {
    const smc = card("smc_1", "Self-Modifying Code", "program");
    const breaker = card("breaker_1", "Simple Decoder", "program");
    const pileDriver = card("pile_driver_1", "Pile Driver", "program");
    const running = view("runner", {
      own: {
        ...view("runner").own,
        rig: [smc, breaker, pileDriver],
      },
      run: {
        attackedServerId: "rd",
        phase: "encounter_ice",
        position: { kind: "ice", serverId: "rd", iceIndex: 0 },
        encounteredIce: card("ice_1", "Data Wall", "ice"),
        successful: false,
      },
    });
    const searchInstall = legalAction(
      "runner",
      "trigger_ability",
      "smc_1",
      "Self-Modifying Code: trashen und Programm aus Stack installieren",
      {
        cardId: "smc_1",
        abilityId: "self_modifying_code_install_program",
        trashOnUse: true,
      },
      "run.encounter_ice",
    );
    const pump: LegalAction = {
      ...legalAction(
        "runner",
        "pump_breaker",
        "breaker_1",
        "Simple Decoder: Stärke +1",
        { breakerId: "breaker_1", iceId: "ice_1" },
        "run.encounter_ice",
      ),
      costs: [{ credits: 1 }],
    };
    const continueRun = legalAction(
      "runner",
      "continue_run",
      "game_rule",
      "ICE passieren",
      { encounterContinue: true, unbrokenSubroutineCount: 0 },
      "run.encounter_ice",
    );
    const runPaidAbility = legalAction(
      "runner",
      "trigger_ability",
      "broker_1",
      "Broker: 3 Credits auf Broker legen",
      { cardId: "broker_1", resourceAbility: "broker_load_credits" },
      "run.encounter_ice",
    );
    const offRunAbility = legalAction(
      "runner",
      "trigger_ability",
      "broker_1",
      "Broker: 3 Credits auf Broker legen",
      { cardId: "broker_1", resourceAbility: "broker_load_credits" },
    );

    const split = splitLegalActions([
      searchInstall,
      pump,
      continueRun,
      runPaidAbility,
      offRunAbility,
    ]);
    const mirrored = runWindowActions(running, [
      searchInstall,
      pump,
      continueRun,
      runPaidAbility,
      offRunAbility,
    ]);

    expect(split.primaryActions).toEqual([continueRun]);
    expect(split.contextualActions).toEqual([
      searchInstall,
      pump,
      runPaidAbility,
      offRunAbility,
    ]);
    expect(mirrored).toEqual([
      searchInstall,
      pump,
      continueRun,
      runPaidAbility,
    ]);
    expect(runWindowActionButtonLabel(running, searchInstall)).toBe(
      "SMC: Programm suchen",
    );
    expect(runWindowActionButtonLabel(running, pump)).toBe(
      "Simple Decoder +1 Stärke",
    );
    expect(runWindowActionButtonLabel(running, runPaidAbility)).toBe(
      "3 Credits laden",
    );
    const breakAction = legalAction(
      "runner",
      "break_subroutine",
      "breaker_1",
      "Simple Decoder: Subroutine 1 brechen",
      { breakerId: "breaker_1", iceId: "ice_1", subroutineIndex: 0 },
      "run.encounter_ice",
    );
    expect(runWindowActionButtonLabel(running, breakAction)).toBe(
      "Simple Decoder: Subroutine 1 brechen",
    );
    const pileDriverBreakActions = [
      legalAction(
        "runner",
        "break_subroutine",
        "pile_driver_1",
        "Pile Driver: Subroutine 1 brechen",
        {
          breakerId: "pile_driver_1",
          iceId: "ice_1",
          breakSubroutineCount: 1,
          multiBreakSubroutines: true,
        },
        "run.encounter_ice",
        { subroutineIndexes: [0] },
      ),
      legalAction(
        "runner",
        "break_subroutine",
        "pile_driver_1",
        "Pile Driver: 2 Subroutinen brechen",
        {
          breakerId: "pile_driver_1",
          iceId: "ice_1",
          breakSubroutineCount: 2,
          multiBreakSubroutines: true,
        },
        "run.encounter_ice",
        { subroutineIndexes: [0, 1] },
      ),
      legalAction(
        "runner",
        "break_subroutine",
        "pile_driver_1",
        "Pile Driver: Subroutine 2 brechen",
        {
          breakerId: "pile_driver_1",
          iceId: "ice_1",
          breakSubroutineCount: 1,
          multiBreakSubroutines: true,
        },
        "run.encounter_ice",
        { subroutineIndexes: [1] },
      ),
    ];
    expect(
      pileDriverBreakActions.map((action) =>
        runWindowActionButtonLabel(running, action),
      ),
    ).toEqual([
      "Pile Driver: Subroutine 1 brechen",
      "Pile Driver: Subroutinen 1 und 2 brechen",
      "Pile Driver: Subroutine 2 brechen",
    ]);
    expect(actionButtonLabel(pileDriverBreakActions[1]!)).toBe(
      "Subroutinen 1 und 2 brechen (Pile Driver)",
    );
    const resolveSubroutines = legalAction(
      "runner",
      "continue_run",
      "game_rule",
      "Subroutinen auslösen (Run endet)",
      { encounterContinue: true, unbrokenSubroutineCount: 1 },
      "run.encounter_ice",
    );
    expect(runWindowActionButtonLabel(running, resolveSubroutines)).toBe(
      "Subroutinen auslösen (Run endet)",
    );
    expect(
      actionMatchesContext(searchInstall, {
        kind: "card",
        id: "smc_1",
        label: "Self-Modifying Code",
      }),
    ).toBe(true);
    expect(actionCostChips(searchInstall)).toEqual([]);
  });

  it("uses stable rig instance markers for three equal breakers and their Run actions", () => {
    const first = card("rent_1", "Rent-I-Con", "program");
    const temporary = {
      ...card("rent_2", "Rent-I-Con", "program"),
      lifecycleMarkers: [
        {
          kind: "temporary_return_to_grip" as const,
          label: "Sneak Preview",
          detail:
            "Am Runner-Zugende zurück auf die Hand, falls noch installiert",
        },
      ],
    };
    const third = card("rent_3", "Rent-I-Con", "program");
    const single = card("decoder_1", "Simple Decoder", "program");
    const runnerRig = [first, temporary, single, third];
    const running = view("runner", {
      own: { ...view("runner").own, rig: runnerRig },
      run: {
        attackedServerId: "rd",
        phase: "encounter_ice",
        position: { kind: "ice", serverId: "rd", iceIndex: 0 },
        encounteredIce: card("ice_1", "Data Wall", "ice"),
        successful: false,
      },
    });
    const firstPump = legalAction(
      "runner",
      "pump_breaker",
      first.instanceId,
      "Rent-I-Con: Stärke +1",
      { breakerId: first.instanceId, iceId: "ice_1" },
      "run.encounter_ice",
    );
    const temporaryBreak = legalAction(
      "runner",
      "break_subroutine",
      temporary.instanceId,
      "Rent-I-Con: Subroutine 1 brechen",
      {
        breakerId: temporary.instanceId,
        iceId: "ice_1",
        subroutineIndex: 0,
      },
      "run.encounter_ice",
    );
    const thirdPump = legalAction(
      "runner",
      "pump_breaker",
      third.instanceId,
      "Rent-I-Con: Stärke +1",
      { breakerId: third.instanceId, iceId: "ice_1" },
      "run.encounter_ice",
    );
    const singlePump = legalAction(
      "runner",
      "pump_breaker",
      single.instanceId,
      "Simple Decoder: Stärke +1",
      { breakerId: single.instanceId, iceId: "ice_1" },
      "run.encounter_ice",
    );

    expect(
      runnerRig.map((rigCard) =>
        runnerRigCardInstanceMarker(runnerRig, rigCard.instanceId),
      ),
    ).toEqual(["#1", "#2", null, "#3"]);
    expect(
      [firstPump, temporaryBreak, thirdPump, singlePump].map((action) =>
        runWindowActionButtonLabel(running, action),
      ),
    ).toEqual([
      "Rent-I-Con #1 +1 Stärke",
      "Rent-I-Con #2: Subroutine 1 brechen",
      "Rent-I-Con #3 +1 Stärke",
      "Simple Decoder +1 Stärke",
    ]);
    expect(runWindowActionInstanceDetail(running, temporaryBreak)).toBe(
      "Rent-I-Con #2: Diese Aktion verwendet genau diese installierte Karte. Sneak Preview: Am Runner-Zugende zurück auf die Hand, falls noch installiert.",
    );
    expect(runWindowActionInstanceDetail(running, singlePump)).toBeNull();
  });

  it("binds break-action tooltips to the visible effective subroutine texts", () => {
    const encounteredIce: VisibleCard = {
      ...card("ice_1", "Bolter Cluster", "ice"),
      definitionId: 900436,
      rulesText:
        "[Subroutine] Verursache 4 Netzwerkschaden.\n[Subroutine] Der Runner kann keine Subroutinen des nächsten ICE brechen.",
      effectiveRunQuote: {
        iceInstanceId: "ice_1",
        iceDefinitionId: 900436,
        effectiveStrength: 4,
        subroutines: [
          {
            id: "bolter.damage",
            type: "do_damage",
            amount: 4,
            textSource: { definitionId: 900436, printedIndex: 0 },
          },
          {
            id: "bolter.lock",
            type: "set_next_encounter_no_break_subroutines",
            textSource: { definitionId: 900436, printedIndex: 1 },
          },
        ],
      },
    };
    const singleBreak = legalAction(
      "runner",
      "break_subroutine",
      "breaker_1",
      "Killer: Subroutine 2 brechen",
      {
        breakerId: "breaker_1",
        iceId: "ice_1",
        subroutineIndex: 1,
        subroutineId: "bolter.lock",
      },
      "run.encounter_ice",
    );
    const multiBreak = legalAction(
      "runner",
      "break_subroutine",
      "breaker_1",
      "Killer: 2 Subroutinen brechen",
      {
        breakerId: "breaker_1",
        iceId: "ice_1",
      },
      "run.encounter_ice",
      { subroutineIndexes: [0, 1] },
    );

    expect(breakSubroutineActionTooltip(singleBreak, encounteredIce)).toBe(
      "Der Runner kann keine Subroutinen des nächsten ICE brechen.",
    );
    expect(breakSubroutineActionTooltip(multiBreak, encounteredIce)).toBe(
      "Subroutine 1: Verursache 4 Netzwerkschaden. · Subroutine 2: Der Runner kann keine Subroutinen des nächsten ICE brechen.",
    );
    expect(
      breakSubroutineActionTooltip(
        {
          ...singleBreak,
          payload: { ...singleBreak.payload, subroutineId: "bolter.damage" },
        },
        encounteredIce,
      ),
    ).toBeNull();
    expect(
      breakSubroutineActionTooltip(
        {
          ...singleBreak,
          payload: { ...singleBreak.payload, iceId: "other_ice" },
        },
        encounteredIce,
      ),
    ).toBeNull();

    const legacyIce: VisibleCard = {
      ...encounteredIce,
      rulesText: "*Verursache 4 Netzwerkschaden. *Beende den Run.",
    };
    expect(breakSubroutineActionTooltip(multiBreak, legacyIce)).toBe(
      "Subroutine 1: Verursache 4 Netzwerkschaden. · Subroutine 2: Beende den Run.",
    );
    expect(() =>
      breakSubroutineActionTooltip(singleBreak, {
        ...encounteredIce,
        rulesText: "Nur eine sichtbare Textzeile.",
      }),
    ).toThrow("subroutine_tooltip_printed_index_missing");
  });

  it("mirrors pending run choices into the Run window", () => {
    const pendingChoice: NonNullable<PlayerView["pendingChoice"]> = {
      choiceId: "v120_choice_damage",
      side: "runner",
      source: "v120.event_modification.prevent",
      prompt: "Damage Prevention",
      kind: "select_option",
      minSelections: 1,
      maxSelections: 1,
      stateVersion: 1,
      visibility: "hidden_info_barrier",
      options: [
        {
          id: "pass",
          label: "Nicht verhindern",
          publicLabel: "Event Modification",
        },
        {
          id: "prevent_1",
          label: "Shield: 1 Schaden verhindern",
          publicLabel: "Event Modification",
        },
      ],
    };
    const running = view("runner", {
      pendingChoice,
      run: {
        attackedServerId: "rd",
        phase: "encounter_ice",
        position: { kind: "ice", serverId: "rd", iceIndex: 0 },
        encounteredIce: card("ice_1", "Shotgun Wire", "ice"),
        successful: false,
      },
    });
    const choiceAction = legalAction(
      "runner",
      "resolve_choice",
      "game_rule",
      "Damage Prevention",
      {
        choiceId: pendingChoice.choiceId,
        choiceVisibility: "hidden_info_barrier",
        choiceKind: "select_option",
      },
      "run.encounter_ice",
      { subroutineIndexes: [0, 1] },
    );

    expect(runWindowActions(running, [choiceAction])).toEqual([choiceAction]);
  });

  it("places cross-server Asset and Upgrade rez actions at the end of the Run window", () => {
    const running = view("corp", {
      run: {
        attackedServerId: "rd",
        phase: "approach_ice",
        position: { kind: "ice", serverId: "rd", iceIndex: 0 },
        successful: false,
      },
    });
    const otherServerRez = legalAction(
      "corp",
      "rez_ice",
      "remote_asset",
      "Hacker Tracker Central in Remote 2 rezzen",
      {
        cardId: "remote_asset",
        rootRez: true,
        serverId: "r2",
      },
      "run.approach_ice",
    );
    const attackedServerRez = legalAction(
      "corp",
      "rez_ice",
      "rd_upgrade",
      "Red Herrings in R&D rezzen",
      { cardId: "rd_upgrade", rootRez: true, serverId: "rd" },
      "run.approach_ice",
    );
    const approachedIceRez = legalAction(
      "corp",
      "rez_ice",
      "rd_ice",
      "Data Wall rezzen",
      { cardId: "rd_ice", iceId: "rd_ice", serverId: "rd" },
      "run.approach_ice",
    );
    const pass = legalAction(
      "corp",
      "decline_rez",
      "game_rule",
      "Nicht rezzen",
      { serverId: "rd" },
      "run.approach_ice",
    );

    expect(
      splitRunWindowActionsByServer(running, [
        otherServerRez,
        attackedServerRez,
        approachedIceRez,
        pass,
      ]),
    ).toEqual({
      currentServerActions: [attackedServerRez, approachedIceRez, pass],
      otherServerRezActions: [otherServerRez],
    });
  });

  it("keeps long run-window breaker examples compact while leaving costs to chips", () => {
    const krash = card("krash_1", "Krash", "program");
    const running = view("runner", {
      own: {
        ...view("runner").own,
        rig: [krash],
      },
      run: {
        attackedServerId: "rd",
        phase: "encounter_ice",
        position: { kind: "ice", serverId: "rd", iceIndex: 0 },
        encounteredIce: card("ice_1", "Fire Wall", "ice"),
        successful: false,
      },
    });
    const pump: LegalAction = {
      ...legalAction(
        "runner",
        "pump_breaker",
        "krash_1",
        "Krash: Stärke +1",
        { breakerId: "krash_1", iceId: "ice_1" },
        "run.encounter_ice",
      ),
      costs: [{ credits: 2 }],
    };

    const label = runWindowActionButtonLabel(running, pump);

    expect(label).toBe("Krash +1 Stärke");
    expect(label).not.toContain("gegen Fire Wall");
    expect(label).not.toContain("(ICE 1)");
    expect(actionCostChips(pump)).toEqual([
      { kind: "credit", amount: 2, label: "2 Credits" },
    ]);
  });

  it("shows the actual strength increase for Matador pump actions", () => {
    const matador = card("matador_1", "Matador", "program");
    const running = view("runner", {
      own: {
        ...view("runner").own,
        rig: [matador],
      },
      run: {
        attackedServerId: "hq",
        phase: "encounter_ice",
        position: { kind: "ice", serverId: "hq", iceIndex: 0 },
        encounteredIce: card("ice_1", "Vacuum Link", "ice"),
        successful: false,
      },
    });
    const pump: LegalAction = {
      ...legalAction(
        "runner",
        "pump_breaker",
        "matador_1",
        "Matador: Stärke +5",
        { breakerId: "matador_1", iceId: "ice_1" },
        "run.encounter_ice",
      ),
      costs: [{ credits: 3 }],
    };

    expect(actionButtonLabel(pump)).toBe("Stärke +5 (Matador)");
    expect(contextualCardActionLabel(pump)).toBe("Stärke +5");
    expect(runWindowActionButtonLabel(running, pump)).toBe("Matador +5 Stärke");
    expect(runBreakerActionHint(running, [pump])).toBeNull();
    expect(actionCostChips(pump)).toEqual([
      { kind: "credit", amount: 3, label: "3 Credits" },
    ]);
  });

  it("does not show a false missing-breaker hint in the corp encounter view", () => {
    const codecracker: VisibleCard = {
      ...card("codecracker_1", "Codecracker", "program"),
      subtypes: ["icebreaker"],
      rulesText:
        "0 Credits: Break code gate subroutine.\n1 Credit: +1 strength.",
      strength: 0,
    };
    const endlessCorridor: VisibleCard = {
      ...card("ice_1", "Endless Corridor", "ice"),
      subtypes: ["code_gate"],
      rulesText: "End the run.\nEnd the run.",
      strength: 2,
    };
    const corpView = view("corp", {
      activeSide: "runner",
      timingPoint: "run.encounter_ice",
      opponent: {
        ...view("corp").opponent,
        rig: [codecracker],
      },
      run: {
        attackedServerId: "rd",
        phase: "encounter_ice",
        position: { kind: "ice", serverId: "rd", iceIndex: 0 },
        encounteredIce: endlessCorridor,
        successful: false,
      },
    });

    expect(runBreakerActionHint(corpView, [])).toBe(
      "Passender Eisbrecher: Codecracker",
    );
  });

  it("only warns the runner when continuing would fire subroutines without a breaker action", () => {
    const runnerView = view("runner", {
      activeSide: "runner",
      timingPoint: "run.encounter_ice",
      run: {
        attackedServerId: "rd",
        phase: "encounter_ice",
        position: { kind: "ice", serverId: "rd", iceIndex: 0 },
        encounteredIce: {
          ...card("ice_1", "Endless Corridor", "ice"),
          subtypes: ["code_gate"],
        },
        successful: false,
      },
    });

    const proceed = (unbrokenSubroutineCount: number) =>
      legalAction(
        "runner",
        "continue_run",
        "game_rule",
        "Weiter",
        { encounterContinue: true, unbrokenSubroutineCount },
        "run.encounter_ice",
      );
    expect(runBreakerActionHint(runnerView, [])).toBeNull();
    expect(runBreakerActionHint(runnerView, [proceed(0)])).toBeNull();
    expect(runBreakerActionHint(runnerView, [proceed(1)])).toBe(
      "Derzeit keine Eisbrecheraktion möglich.",
    );
  });

  it("keeps approach-ice expose decisions visible in the main and Run panels", () => {
    const smarteye = card("smarteye_1", "Smarteye", "program");
    const running = view("runner", {
      timingPoint: "run.approach_ice",
      activeSide: "runner",
      phase: "run",
      own: {
        ...view("runner").own,
        rig: [smarteye],
      },
      servers: [
        {
          id: "rd",
          label: "R&D",
          ice: [card("ice_1", "Filter", "ice", false)],
          root: [],
        },
      ],
      run: {
        attackedServerId: "rd",
        phase: "approach_ice",
        position: { kind: "ice", serverId: "rd", iceIndex: 0 },
        successful: false,
      },
    });
    const expose = legalAction(
      "runner",
      "trigger_ability",
      "smarteye_1",
      "Smarteye: ICE ansehen",
      {
        cardId: "smarteye_1",
        iceId: "ice_1",
        approachIceExposeDecision: "expose",
      },
      "run.approach_ice",
    );
    const decline = legalAction(
      "runner",
      "trigger_ability",
      "smarteye_1",
      "Smarteye: Ansehen überspringen",
      {
        cardId: "smarteye_1",
        iceId: "ice_1",
        approachIceExposeDecision: "decline",
      },
      "run.approach_ice",
    );
    const finishViewing = legalAction(
      "runner",
      "trigger_ability",
      "smarteye_1",
      "Smarteye: Ansehen beenden",
      {
        cardId: "smarteye_1",
        iceId: "ice_1",
        approachIceExposeViewDecision: "finish",
      },
      "run.approach_ice",
    );

    const split = splitLegalActions([expose, decline]);
    const mirrored = runWindowActions(running, [
      expose,
      decline,
      finishViewing,
    ]);

    expect(split.primaryActions).toEqual([expose, decline]);
    expect(split.contextualActions).toEqual([]);
    expect(mirrored).toEqual([expose, decline, finishViewing]);
    expect(runWindowActionButtonLabel(running, expose)).toBe(
      "Smarteye: ICE ansehen",
    );
    expect(runWindowActionButtonLabel(running, decline)).toBe(
      "Smarteye: Ansehen überspringen",
    );
    expect(runWindowActionButtonLabel(running, finishViewing)).toBe(
      "Smarteye: Ansehen beenden",
    );
  });

  it("mirrors Startup Immolator post-pass trash into the Run window", () => {
    const startup = card("startup_1", "Startup Immolator", "program");
    const running = view("runner", {
      own: {
        ...view("runner").own,
        rig: [startup],
      },
      run: {
        attackedServerId: "rd",
        phase: "movement",
        position: { kind: "server", serverId: "rd" },
        successful: false,
      },
    });
    const startupTrash: LegalAction = {
      ...legalAction(
        "runner",
        "trigger_ability",
        "startup_1",
        "Startup Immolator: ICE trashen",
        {
          cardId: "startup_1",
          targetIceId: "ice_1",
          v1922RunnerProgramAbility: "startup_immolator_trash_ice",
          rezCostPaid: 3,
        },
        "run.jack_out_window",
      ),
      costs: [{ credits: 3 }],
    };
    const continueRun = legalAction(
      "runner",
      "continue_run",
      "game_rule",
      "Run fortsetzen",
      undefined,
      "run.jack_out_window",
    );
    const offRunAbility = legalAction(
      "runner",
      "trigger_ability",
      "broker_1",
      "Broker: 3 Credits auf Broker legen",
      { cardId: "broker_1", resourceAbility: "broker_load_credits" },
    );

    const mirrored = runWindowActions(running, [
      startupTrash,
      continueRun,
      offRunAbility,
    ]);

    expect(mirrored).toEqual([startupTrash, continueRun]);
    expect(runWindowActionButtonLabel(running, startupTrash)).toBe(
      "Startup Immolator: ICE trashen",
    );
    expect(actionCostChips(startupTrash)).toEqual([
      { kind: "credit", amount: 3, label: "3 Credits" },
    ]);
    expect(
      actionMatchesContext(startupTrash, {
        kind: "card",
        id: "startup_1",
        label: "Startup Immolator",
      }),
    ).toBe(true);
  });

  it("keeps the final continue-to-access action in the Run window during checkpoints", () => {
    const running = view("runner", {
      run: {
        attackedServerId: "rd",
        phase: "movement",
        position: { kind: "server", serverId: "rd" },
        successful: true,
      },
    });
    const continueToAccess = legalAction(
      "runner",
      "continue_run",
      "game_rule",
      "Run fortsetzen",
      undefined,
      "game.checkpoint",
    );

    expect(runWindowActions(running, [continueToAccess])).toEqual([
      continueToAccess,
    ]);
    expect(runWindowActionButtonLabel(running, continueToAccess)).toBe(
      "Weiterlaufen: zum Zugriff",
    );
  });

  it("mirrors every access-start card ability into the Run window without admitting unrelated checkpoints", () => {
    const running = view("runner", {
      run: {
        attackedServerId: "rd",
        phase: "movement",
        position: { kind: "server", serverId: "rd" },
        successful: true,
      },
    });
    const firstMole: LegalAction = {
      ...legalAction(
        "runner",
        "activated_card_ability",
        "rd_mole_1",
        "R&D Mole: zwei zusätzliche R&D-Karten accessen",
        {
          cardId: "rd_mole_1",
          cardImplementationAbilityTiming: "access_start",
          cardImplementationTrashSourceCost: true,
        },
        "game.checkpoint",
      ),
      costs: [{ credits: 4 }],
    };
    const secondMole: LegalAction = {
      ...legalAction(
        "runner",
        "activated_card_ability",
        "rd_mole_2",
        "R&D Mole: zwei zusätzliche R&D-Karten accessen",
        {
          cardId: "rd_mole_2",
          cardImplementationAbilityTiming: "access_start",
          cardImplementationTrashSourceCost: true,
        },
        "game.checkpoint",
      ),
      costs: [{ credits: 4 }],
    };
    const continueToAccess = legalAction(
      "runner",
      "continue_run",
      "game_rule",
      "Access beginnen",
      { hiddenRunnerResourceAccessStartContinue: true, serverId: "rd" },
      "game.checkpoint",
    );
    const unrelatedCheckpoint = legalAction(
      "runner",
      "activated_card_ability",
      "broker_1",
      "Broker: Credits nehmen",
      {
        cardId: "broker_1",
        cardImplementationAbilityTiming: "runner_main",
      },
      "game.checkpoint",
    );

    const mirrored = runWindowActions(running, [
      firstMole,
      secondMole,
      continueToAccess,
      unrelatedCheckpoint,
    ]);

    expect(mirrored).toEqual([firstMole, secondMole, continueToAccess]);
    expect(mirrored.map((action) => action.actionId)).toHaveLength(3);
    expect(actionCostChips(firstMole)).toEqual([
      { kind: "credit", amount: 4, label: "4 Credits" },
    ]);
    expect(runWindowActionButtonLabel(running, firstMole)).toBe(
      "R&D Mole: zwei zusätzliche F&E-Karten accessen",
    );
  });

  it("mirrors access and access-resolution actions into the Run window", () => {
    const running = view("runner", {
      run: {
        attackedServerId: "rd",
        phase: "access",
        position: { kind: "server", serverId: "rd" },
        successful: true,
      },
    });
    const access = legalAction(
      "runner",
      "access_card",
      "game_rule",
      "Karte accessen",
      undefined,
      "access.resolve_card",
    );
    const steal = legalAction(
      "runner",
      "steal_agenda",
      "agenda_1",
      "Priority Requisition stehlen",
      { cardId: "agenda_1" },
      "access.resolve_card",
    );
    const trash = legalAction(
      "runner",
      "trash_accessed_card",
      "asset_1",
      "South African Mining Corp trashen",
      { cardId: "asset_1" },
      "access.resolve_card",
    );
    const decline = legalAction(
      "runner",
      "decline_trash",
      "game_rule",
      "Weiter accessen",
      { cardId: "asset_1" },
      "access.resolve_card",
    );
    const showCard = legalAction(
      "runner",
      "trigger_ability",
      "viewer_1",
      "Karte anzeigen",
      { cardId: "viewer_1" },
      "access.resolve_card",
    );
    const draw = legalAction(
      "runner",
      "draw_card",
      "basic_action",
      "Karte ziehen",
    );

    const mirrored = runWindowActions(running, [
      access,
      steal,
      trash,
      decline,
      showCard,
      draw,
    ]);

    expect(actionButtonLabel(access)).toBe("Zugriff auf Karte");
    expect(mirrored).toEqual([access, steal, trash, decline, showCard]);
    expect(runWindowActionButtonLabel(running, access)).toBe(
      "Zugriff auf Karte",
    );
    expect(runWindowActionButtonLabel(running, decline)).toBe(
      "Zugriff abschließen",
    );
    expect(runWindowActionButtonLabel(running, showCard)).toBe(
      "Karte anzeigen",
    );
  });

  it("keeps the draw action neutral and routes City Surveillance through generic choices", () => {
    const draw = legalAction(
      "runner",
      "draw_card",
      "basic_action",
      "Karte ziehen",
    );
    const runnerChoice: NonNullable<PlayerView["pendingChoice"]> = {
      choiceId: "runner_draw_draw_tax_12_0_13",
      side: "runner",
      source: "runner_draw.draw_tax:12:city_1:0",
      prompt: "City Surveillance: 1 Credit zahlen oder 1 Tag nehmen?",
      kind: "select_option",
      options: [
        { id: "pay_credit", label: "1 Credit zahlen" },
        { id: "take_tag", label: "1 Tag nehmen" },
      ],
      minSelections: 1,
      maxSelections: 1,
      stateVersion: 13,
      visibility: "public",
    };
    const corpRezChoice: NonNullable<PlayerView["pendingChoice"]> = {
      ...runnerChoice,
      choiceId: "runner_draw_draw_tax_rez_12_13",
      side: "corp",
      source: "runner_draw.draw_tax_rez:12",
      prompt: "City Surveillance unmittelbar vor dem Ziehen rezzen?",
      options: [
        { id: "rez_city_1", label: "City Surveillance für 1 Credit rezzen" },
        { id: "pass", label: "Passen" },
      ],
      visibility: "hidden_info_barrier",
    };

    expect(actionButtonLabel(draw)).toBe("Karte ziehen");
    expect(shouldUseCardChoicePanel(runnerChoice)).toBe(false);
    expect(shouldUseFieldCardChoice(runnerChoice, view("runner"))).toBe(false);
    expect(shouldUseCardChoicePanel(corpRezChoice)).toBe(false);
    expect(shouldUseFieldCardChoice(corpRezChoice, view("corp"))).toBe(false);
  });

  it("describes accessed Archive assets without redundant trash hints", () => {
    const accessedUpgrade = card(
      "upgrade_1",
      "Dedicated Response Team",
      "upgrade",
    );
    accessedUpgrade.trashCost = 2;
    const continueAccess = legalAction(
      "runner",
      "decline_trash",
      "game_rule",
      "Weiter accessen",
      { cardId: accessedUpgrade.instanceId },
      "access.resolve_card",
    );

    expect(
      accessRevealStatusLabel(
        accessedUpgrade,
        [continueAccess],
        "runner",
        "runner",
        "Archive",
      ),
    ).toContain("im Archiv gesehen");
    expect(
      accessRevealStatusLabel(
        accessedUpgrade,
        [continueAccess],
        "runner",
        "runner",
        "Archive",
      ),
    ).not.toContain("nicht genug Credits");
    expect(
      accessRevealStatusLabel(
        accessedUpgrade,
        [continueAccess],
        "runner",
        "runner",
        "Archive",
      ),
    ).not.toContain("erneut getrasht");
  });

  it("keeps the insufficient-credit access hint for installed assets and upgrades", () => {
    const accessedUpgrade = card(
      "upgrade_1",
      "Dedicated Response Team",
      "upgrade",
    );
    accessedUpgrade.trashCost = 2;
    const decline = legalAction(
      "runner",
      "decline_trash",
      "game_rule",
      "Nicht trashen",
      { cardId: accessedUpgrade.instanceId },
      "access.resolve_card",
    );

    expect(
      accessRevealStatusLabel(
        accessedUpgrade,
        [decline],
        "runner",
        "runner",
        "Remote 1",
      ),
    ).toBe(
      "Remote 1-Zugriff: Du hast aktuell nicht genug Credits, um die Trashkosten zu bezahlen. Du kannst den Zugriff abschließen.",
    );
  });

  it("does not describe missing local access actions as insufficient credits", () => {
    const accessedAsset = card("asset_1", "Doppelganger Antibody", "asset");
    accessedAsset.trashCost = 0;

    expect(
      accessRevealStatusLabel(accessedAsset, [], "runner", "runner", "R&D"),
    ).toBe("F&E-Zugriff: Angezeigte Karte aus F&E.");
  });

  it("explains Proteus free access trash for normally untrashable cards", () => {
    const accessedIce = card("ice_1", "Dog Pile", "ice");
    const trash = legalAction(
      "runner",
      "trash_accessed_card",
      "ice_1",
      "Dog Pile kostenlos trashen",
      {
        cardId: "ice_1",
        freeAccessTrash: true,
        proteusRunnerVirusFreeTrashCounterType: "garbage",
      },
      "access.resolve_card",
    );
    const decline = legalAction(
      "runner",
      "decline_trash",
      "game_rule",
      "Weiter accessen",
      { cardId: "ice_1" },
      "access.resolve_card",
    );

    expect(
      accessRevealStatusLabel(
        accessedIce,
        [trash, decline],
        "runner",
        "runner",
        "R&D",
      ),
    ).toBe(
      "F&E-Zugriff: Garbage In: Du kannst diese Karte kostenlos trashen, auch wenn sie normalerweise keine Trashkosten hat.",
    );
  });

  it("retains the latest visible access reveal after later cleanup events until it is dismissed", () => {
    const hqReveal = publicEvent(100, "action", {
      actionType: "access_card",
      actor: "runner",
      serverLabel: "HQ",
      cardDefinitionId: 596,
      title: "Simple Economy Operation",
    });
    const runCleanup = publicEvent(101, "action", {
      actionType: "continue_run",
      actor: "runner",
    });

    expect(
      retainedAccessRevealEvent([hqReveal, runCleanup], null)?.eventId,
    ).toBe(100);
    expect(retainedAccessRevealEvent([hqReveal, runCleanup], 100)).toBeNull();
    expect(
      latestRetainableAccessRevealEvent([hqReveal, runCleanup])?.eventId,
    ).toBe(100);
  });

  it("retains access reveal after an access ambush payment choice resolves", () => {
    const rdReveal = publicEvent(100, "action", {
      actionType: "access_card",
      actor: "runner",
      serverLabel: "R&D",
      cardDefinitionId: 115,
      title: "Doppelganger Antibody",
    });
    const ambushPayment = publicEvent(102, "action", {
      actionType: "resolve_choice",
      actor: "corp",
      ambushDefinitionId: 115,
      ambushPaidCost: 2,
    });

    expect(
      latestRetainableAccessRevealEvent([rdReveal, ambushPayment])?.eventId,
    ).toBe(100);
  });

  it("retains a visible access reveal across turn end until it is dismissed", () => {
    const rdReveal = publicEvent(100, "action", {
      actionType: "access_card",
      actor: "runner",
      serverLabel: "R&D",
      cardDefinitionId: 596,
      title: "Simple Economy Operation",
    });
    const runnerEndTurn = {
      ...publicEvent(103, "action", {
        actionType: "end_turn",
        actor: "runner",
      }),
      stateVersionAfter: 2,
    };

    expect(
      retainedAccessRevealEvent([rdReveal, runnerEndTurn], null)?.eventId,
    ).toBe(100);
    expect(
      retainedAccessRevealEvent([rdReveal, runnerEndTurn], 100),
    ).toBeNull();
  });

  it("retains a visible access reveal across access resolution and automatic turn end until it is dismissed", () => {
    const remoteReveal = publicEvent(100, "action", {
      actionType: "access_card",
      actor: "runner",
      serverLabel: "Remote 1",
      cardDefinitionId: 606,
      title: "Simple Upgrade",
    });
    const declineTrash = {
      ...publicEvent(104, "action", {
        actionType: "decline_trash",
        actor: "runner",
      }),
      stateVersionAfter: 2,
    };
    const runnerEndTurn = {
      ...publicEvent(103, "action", {
        actionType: "end_turn",
        actor: "runner",
      }),
      stateVersionAfter: 3,
    };

    expect(
      retainedAccessRevealEvent(
        [remoteReveal, declineTrash, runnerEndTurn],
        null,
      )?.eventId,
    ).toBe(100);
    expect(
      retainedAccessRevealEvent(
        [remoteReveal, declineTrash, runnerEndTurn],
        100,
      ),
    ).toBeNull();
  });

  it("does not retain an old access reveal after later turn and Corp action events", () => {
    const access = publicEvent(100, "action", {
      actionType: "access_card",
      actor: "runner",
      serverLabel: "Remote 1",
      cardDefinitionId: 588,
      title: "Simple Agenda",
    });
    const runnerEndTurn = {
      ...publicEvent(103, "action", {
        actionType: "end_turn",
        actor: "runner",
      }),
      stateVersionAfter: 2,
    };
    const corpInstall = {
      ...publicEvent(105, "action", {
        actionType: "install_card",
        actor: "corp",
        serverLabel: "Remote 2",
      }),
      stateVersionAfter: 3,
    };

    expect(
      retainedAccessRevealEvent([access, runnerEndTurn, corpInstall], null),
    ).toBeNull();
  });

  it("does not fall back to an older visible reveal after a newer redacted access", () => {
    const visibleRemoteAccess = publicEvent(106, "action", {
      actionType: "access_card",
      actor: "runner",
      serverLabel: "Remote 1",
      cardDefinitionId: 588,
      title: "Simple Agenda",
    });
    const redactedRdAccess = publicEvent(107, "action", {
      actionType: "access_card",
      actor: "runner",
      serverLabel: "R&D",
      redactedKind: "accessed_card",
    });

    expect(
      retainedAccessRevealEvent([visibleRemoteAccess, redactedRdAccess], null),
    ).toBeNull();
  });

  it("retains access reveal across same-action public follow-up events", () => {
    const access = publicEvent(100, "action", {
      actionType: "access_card",
      actor: "runner",
      serverLabel: "Remote 1",
      cardDefinitionId: 11009,
      title: "Simple Ambush",
    });
    const sameActionEffect = {
      ...publicEvent(108, "effect", {
        actionType: "net_damage",
        actor: "corp",
      }),
      stateVersionAfter: access.stateVersionAfter,
    };

    expect(
      retainedAccessRevealEvent([access, sameActionEffect], null)?.eventId,
    ).toBe(100);
  });

  it("retains expose review events until local dismissal", () => {
    const expose = publicEvent(109, "action", {
      actionType: "resolve_choice",
      actor: "runner",
      publicRevealKind: "expose",
      publicRevealDefinitionIds: "591,597",
      exposedServerLabels: "HQ,R&D",
    });
    const followUp = {
      ...publicEvent(110, "effect", {
        actionType: "gain_credit",
        actor: "runner",
      }),
      stateVersionAfter: 3,
    };
    const smarteye = publicEvent(111, "action", {
      actionType: "trigger_ability",
      actor: "runner",
      publicRevealKind: "expose",
      hiddenZoneAction: "approach_ice_expose",
      publicRevealDefinitionId: 589,
    });
    const smarteyeFinish = publicEvent(112, "action", {
      actionType: "trigger_ability",
      actor: "runner",
      approachIceExposeViewDecision: "finish",
      hiddenZoneAction: "approach_ice_expose_finish",
    });
    const jackOut = publicEvent(113, "action", {
      actionType: "jack_out",
      actor: "runner",
    });

    expect(retainedExposeReviewEvent([expose, followUp], null)?.eventId).toBe(
      109,
    );
    expect(retainedExposeReviewEvent([expose, followUp], 109)).toBeNull();
    expect(retainedExposeReviewEvent([smarteye], null)).toBeNull();
    expect(
      retainedExposeReviewEvent([expose, smarteyeFinish], null),
    ).toBeNull();
    expect(retainedExposeReviewEvent([smarteye, jackOut], null)).toBeNull();
  });

  it("uses only public instance ids from supported installed-card expose events", () => {
    const exposed = publicEvent(114, "resolve_choice", {
      actionType: "resolve_choice",
      actor: "runner",
      hiddenZoneAction: "expose_installed_cards_single_fort",
      publicRevealKind: "expose",
      exposedCardInstanceIds: "ice_1, root_1,ice_1",
    });
    const unrelated = publicEvent(115, "resolve_choice", {
      actionType: "resolve_choice",
      actor: "runner",
      publicRevealKind: "expose",
      exposedCardInstanceIds: "hidden_card",
    });
    const huntClub = publicEvent(116, "resolve_choice", {
      actionType: "resolve_choice",
      actor: "runner",
      hiddenZoneAction: "multi_expose_installed_corp_cards",
      publicRevealKind: "expose",
      exposedCardInstanceIds: "hq_ice,remote_asset,hq_ice",
    });
    const schematicsReview = publicEvent(117, "action", {
      actionType: "access_card",
      actor: "runner",
      hiddenZoneAction:
        "schematics_search_engine_expose_installed_cards_review",
      publicRevealKind: "expose",
      exposedCardInstanceIds: "remote_asset,hq_ice",
    });
    const schematicsWithoutReview = publicEvent(118, "action", {
      actionType: "access_card",
      actor: "runner",
      hiddenZoneAction: "schematics_search_engine_expose_installed_cards",
      publicRevealKind: "expose",
      exposedCardInstanceIds: "remote_asset",
    });

    expect(exposedCardInstanceIdsForEvent(exposed)).toEqual([
      "ice_1",
      "root_1",
    ]);
    expect(exposedCardInstanceIdsForEvent(huntClub)).toEqual([
      "hq_ice",
      "remote_asset",
    ]);
    expect(exposedCardInstanceIdsForEvent(schematicsReview)).toEqual([
      "remote_asset",
      "hq_ice",
    ]);
    expect(exposedCardInstanceIdsForEvent(schematicsWithoutReview)).toEqual([
      "remote_asset",
    ]);
    expect(exposedCardInstanceIdsForEvent(unrelated)).toEqual([]);
  });

  it("detects the active approach-ice viewing target from legal actions", () => {
    const finishViewing = legalAction(
      "runner",
      "trigger_ability",
      "smarteye_1",
      "Smarteye: Ansehen beenden",
      {
        cardId: "smarteye_1",
        iceId: "ice_1",
        approachIceExposeViewDecision: "finish",
      },
      "run.approach_ice",
    );
    const unrelated = legalAction(
      "runner",
      "gain_credit",
      "basic_action",
      "Credit nehmen",
    );

    expect(approachIceExposeViewingIceId([unrelated])).toBeNull();
    expect(approachIceExposeViewingIceId([unrelated, finishViewing])).toBe(
      "ice_1",
    );
  });

  it("does not retain redacted central-access events without the accessed card identity", () => {
    const redactedRdAccess = publicEvent(100, "action", {
      actionType: "access_card",
      actor: "runner",
      serverLabel: "R&D",
      redactedKind: "accessed_card",
    });

    expect(retainedAccessRevealEvent([redactedRdAccess], null)).toBeNull();
  });

  it("explains Red Herrings steal costs when the agenda can be stolen", () => {
    const steal = {
      ...legalAction(
        "runner",
        "steal_agenda",
        "agenda_1",
        "Priority Requisition stehlen",
        {
          cardId: "agenda_1",
          stealAdditionalCost: 5,
          stealCost: 5,
          stealCostSourceTitles: "Red Herrings",
        },
      ),
      costs: [{ credits: 5 }],
    };

    expect(
      accessRevealStatusLabel(
        { type: "agenda" },
        [steal],
        "runner",
        "runner",
        "Remote 1",
      ),
    ).toBe(
      "Remote 1-Zugriff: Red Herrings: 5 Credits zusätzliche Stehlkosten. Diese Agenda kann jetzt gestohlen werden.",
    );
    expect(actionButtonLabel(steal)).toBe(
      "5 Credits wegen Red Herrings bezahlen und Priority Requisition stehlen",
    );
    expect(contextualCardActionLabel(steal)).toBe(
      "5 Credits wegen Red Herrings bezahlen",
    );
  });

  it("explains Red Herrings when the Runner cannot pay the steal cost", () => {
    const decline = legalAction(
      "runner",
      "decline_trash",
      "game_rule",
      "Priority Requisition nicht stehlen",
      {
        cardId: "agenda_1",
        stealAdditionalCost: 5,
        stealCost: 5,
        stealCostSourceTitles: "Red Herrings",
        stealBlockedByCost: true,
      },
    );

    expect(
      accessRevealStatusLabel(
        { type: "agenda" },
        [decline],
        "runner",
        "runner",
        "Remote 1",
      ),
    ).toBe(
      "Remote 1-Zugriff: Red Herrings: 5 Credits zusätzliche Stehlkosten. Du hast nicht genug Credits, um diese Agenda zu stehlen.",
    );
  });
});

describe("opponent runner rig card actions", () => {
  it("binds only the redacted hidden-resource trash action to an unknown rig slot", () => {
    const hiddenSlot: VisibleCard = {
      instanceId: "hidden_runner_resource_slot_1",
      known: false,
    };
    const hiddenTrash = legalAction(
      "corp",
      "trash_resource",
      "basic_action",
      "Verdeckte Runner-Resource trashen",
      {
        cardId: hiddenSlot.instanceId,
        resourceSlotId: hiddenSlot.instanceId,
        hiddenResourceSlotId: hiddenSlot.instanceId,
        hiddenRunnerResource: true,
        redactedKind: "hidden_runner_resource",
      },
    );
    const nonRedactedTrash = legalAction(
      "corp",
      "trash_resource",
      "basic_action",
      "Resource trashen",
      { cardId: hiddenSlot.instanceId, resourceId: hiddenSlot.instanceId },
    );
    const unrelatedAction = legalAction(
      "corp",
      "gain_credit",
      "basic_action",
      "Credit nehmen",
    );

    expect(
      opponentRunnerRigCardActions(hiddenSlot, [
        hiddenTrash,
        nonRedactedTrash,
        unrelatedAction,
      ]),
    ).toEqual([hiddenTrash]);
  });

  it("keeps matching actions on a known runner-rig card unchanged", () => {
    const resource = card("runner_resource_1", "Offene Resource", "resource");
    const trash = legalAction(
      "corp",
      "trash_resource",
      "basic_action",
      "Offene Resource trashen",
      { cardId: resource.instanceId, resourceId: resource.instanceId },
    );

    const otherTrash = legalAction(
      "corp",
      "trash_resource",
      "basic_action",
      "Offene Resource trashen",
      { cardId: "runner_resource_2", resourceId: "runner_resource_2" },
    );
    expect(opponentRunnerRigCardActions(resource, [otherTrash, trash])).toEqual(
      [trash],
    );
  });

  it("keeps a concealed Runner resource selected for its Corp trash action", () => {
    const hiddenSlot: VisibleCard = {
      instanceId: "hidden_runner_resource_slot_1",
      known: false,
      concealed: true,
      hiddenRunnerResource: true,
      type: "resource",
      subtypes: ["hidden_runner_resource"],
    };
    const view = {
      own: { gripOrHq: [], heapOrArchives: [], scoreArea: [], rig: [] },
      opponent: { scoreArea: [], rig: [hiddenSlot] },
      servers: [],
    } as unknown as PlayerView;

    expect(
      actionContextStillVisible(
        {
          kind: "card",
          id: hiddenSlot.instanceId,
          label: "Verdeckte Resource",
        },
        view,
      ),
    ).toBe(true);
  });
});

function legalAction(
  side: Side,
  type: LegalAction["type"],
  source: LegalAction["source"],
  label: string,
  payload?: LegalAction["payload"],
  timingPoint: LegalAction["timingPoint"] = "corp_action.main",
  encounter: Pick<
    LegalAction,
    "subroutineIndexes" | "payOrEndRunSubroutineIndexes"
  > = {},
): LegalAction {
  return {
    actionId: `${side}.${type}.${source}.${payload?.serverId ?? ""}.${payload?.cardId ?? ""}`,
    side,
    type,
    label,
    source,
    timingPoint,
    costs: [],
    targetRequirements: [],
    visibility: "public",
    expiresAtStateVersion: 1,
    ...(payload ? { payload } : {}),
    ...encounter,
  };
}

function card(
  instanceId: string | number,
  title: string,
  type: NonNullable<VisibleCard["type"]>,
  rezzed = true,
): VisibleCard {
  return {
    instanceId: String(instanceId),
    known: true,
    title,
    ...(typeof instanceId === "number" ? { definitionId: instanceId } : {}),
    type,
    rezzed,
  };
}

function publicEvent(
  eventId: number,
  type: string,
  publicPayload: Record<string, unknown>,
): PublicGameEvent {
  return {
    eventId,
    type,
    stateVersionBefore: 0,
    stateVersionAfter: 1,
    publicPayload,
  };
}

function choice(side: Side): NonNullable<PlayerView["pendingChoice"]> {
  return {
    choiceId: "choice_1",
    side,
    source: "test",
    prompt: "Wählen",
    kind: "confirm",
    minSelections: 1,
    maxSelections: 1,
    stateVersion: 1,
    visibility: "public",
    options: [],
  };
}

function view(side: Side, overrides: Partial<PlayerView> = {}): PlayerView {
  return {
    side,
    rulesFormatId: "unlimited",
    rulesFormatRevision: "classic-2026-12-06",
    stateVersion: 1,
    timingPoint: "runner_action.main",
    activeSide: side,
    phase: "runner_action_phase",
    own: {
      credits: 5,
      clicks: 3,
      agendaPoints: 0,
      identity: card(
        `${side}_identity`,
        side === "corp" ? "Korp Identity" : "Runner Identity",
        "identity",
      ),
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
      identity: card(
        `${side === "corp" ? "runner" : "corp"}_identity`,
        side === "corp" ? "Runner Identity" : "Korp Identity",
        "identity",
      ),
      scoreArea: [],
      rig: [],
    },
    servers: [{ id: "hq", label: "HQ", ice: [], root: [] }],
    publicEvents: [],
    legalActions: [],
    winner: null,
    agendaPointsToWin: 7,
    ...overrides,
  };
}
