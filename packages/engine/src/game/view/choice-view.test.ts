import {
  manhuntTraceChoice,
  chooseTraceAmount,
} from "../../../../../tests/fixtures/trace-choice";
import { describe, expect, it } from "vitest";
import {
  applyAction,
  buildMatchPlayerOffer,
  createGame,
  createGameAfterSetup,
  CARD_DEFINITIONS_BY_ID,
  getLegalActions,
  getPlayerView,
  replayEvents,
} from "../../index";
import {
  apply,
  choiceRequest,
  keepOnlyCorpHqCards,
  moveCorpCardToHq,
  putCorpIceOnServer,
  putCorpRootInRemote,
  toRunnerTurn,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  DEMO_DECKS,
  ORIGINALSET_DEFAULT_DECKS,
  type CardInstanceId,
} from "@netgrid/shared";
import {
  buildLookTopStackShowToCorpThenInstallMatchingChoice,
  buildRevealedStackProgramInstallChoice,
} from "../hidden-zone/search-choice-builders";

describe("ChoiceView projection", () => {
  it.each(["modern_open", "classic_blind", "classic_blind_corp_ties"] as const)(
    "binds the trace's actual source for both bidders under %s",
    (profile) => {
      let state = manhuntTraceChoice(profile);
      for (const side of ["corp", "runner"] as const) {
        const native = getPlayerView(state, side);
        expect(native.pendingChoice?.sourceCardDefinitionId).toBe(108);
        expect(native.pendingChoice?.sourceCardInstanceId).toBe(
          side === "corp" ? state.trace!.sourceCardInstanceId : "archives-1",
        );
        expect(
          buildMatchPlayerOffer(native).pendingChoice?.sourceCardDefinitionId,
        ).toBe(108);
        expect(
          getPlayerView(state, side === "corp" ? "runner" : "corp")
            .pendingChoice,
        ).toBeUndefined();
        if (side === "corp") state = chooseTraceAmount(state, 2);
      }
    },
  );

  it.each([false, true])(
    "publishes Corporate Downsizing results only after confirming its private choice (select agendas: %s)",
    (selectAgendas) => {
      const state = apply(
        createGameAfterSetup({
          seed: "downsizing-choice-events",
          corpDeck: {
            ...ORIGINALSET_DEFAULT_DECKS.corp,
            cards: [
              ...ORIGINALSET_DEFAULT_DECKS.corp.cards,
              { id: 406, quantity: 1 },
              { id: 408, quantity: 1 },
            ],
          },
        }),
        "corp",
        (action) => action.type === "mandatory_draw",
      );
      const agendaId = putCorpRootInRemote(state, 406);
      state.cardInstances[agendaId]!.advancementCounters = 3;
      const hqAgendas = [
        moveCorpCardToHq(state, 408),
        moveCorpCardToHq(state, 415),
      ];
      keepOnlyCorpHqCards(state, hqAgendas);
      const creditsBefore = state.corp.credits;
      const randomCounterBefore = state.randomCounter;
      const scoreAction = getLegalActions(state, "corp").find(
        (action) => action.type === "score_agenda",
      );
      expect(scoreAction).toBeDefined();
      const scored = applyAction(state, {
        matchId: state.matchId,
        side: "corp",
        actionId: scoreAction!.actionId,
        clientKnownStateVersion: state.stateVersion,
      });
      expect(scored.ok).toBe(true);
      if (!scored.ok) throw new Error(scored.error.message);
      expect(scored.event.publicPayload).toMatchObject({
        actionType: "score_agenda",
        hiddenZoneAction: "scored_agenda_hq_agenda_shuffle_credits_choice",
      });
      for (const field of [
        "shownCount",
        "gainedCredits",
        "shuffledIntoRndCount",
        "combinedAgendaPoints",
        "publicRevealDefinitionIds",
        "publicRevealTitles",
      ])
        expect(scored.event.publicPayload).not.toHaveProperty(field);
      expect(scored.state.corp.credits).toBe(creditsBefore);
      expect(scored.state.randomCounter).toBe(randomCounterBefore);

      const offered = buildMatchPlayerOffer(
        getPlayerView(scored.state, "corp"),
      );
      expect(offered.pendingChoice).toMatchObject({
        presentationKey: "scored_agenda_hq_shuffle_credits",
        hqAgendaShuffleCreditsPresentation: { creditPerAgendaPoint: 2 },
      });
      expect(offered.pendingChoice).not.toHaveProperty("continuation");
      const runnerView = getPlayerView(scored.state, "runner");
      expect(runnerView.pendingChoice).toBeUndefined();
      for (const title of ["Corporate War", "Hostile Takeover"])
        expect(JSON.stringify(runnerView)).not.toContain(title);

      const choice = scored.state.pendingChoice!;
      const resolveAction = getLegalActions(scored.state, "corp").find(
        (action) => action.type === "resolve_choice",
      );
      expect(resolveAction).toBeDefined();
      const resolved = applyAction(scored.state, {
        matchId: state.matchId,
        side: "corp",
        actionId: resolveAction!.actionId,
        clientKnownStateVersion: scored.state.stateVersion,
        selectedChoices: {
          choiceId: choice.choiceId,
          selectedOptionIds: selectAgendas
            ? choice.options.map((option) => option.id)
            : [],
        },
      });
      expect(resolved.ok).toBe(true);
      if (!resolved.ok) throw new Error(resolved.error.message);
      expect(resolved.state.pendingChoice).toBeUndefined();
      expect(resolved.event.publicPayload).toMatchObject({
        hiddenZoneAction: "scored_agenda_hq_agenda_shuffle_credits",
        shownCount: selectAgendas ? 2 : 0,
        combinedAgendaPoints: selectAgendas ? 4 : 0,
        gainedCredits: selectAgendas ? 8 : 0,
        shuffledIntoRndCount: selectAgendas ? 2 : 0,
      });
      expect(resolved.state.corp.credits).toBe(
        creditsBefore + (selectAgendas ? 8 : 0),
      );
      expect(resolved.state.corp.hq).toEqual(selectAgendas ? [] : state.corp.hq);
      for (const id of hqAgendas) {
        expect(resolved.state.cardInstances[id]!.zone.zone).toBe(
          selectAgendas ? "rd" : "hq",
        );
        if (selectAgendas) expect(resolved.state.corp.rd).toContain(id);
      }
      expect(replayEvents(state, [scored.event, resolved.event]).ok).toBe(true);
    },
  );

  it.each(["classic_blind", "classic_blind_corp_ties"] as const)(
    "explains a %s zero-only Runner bid without a selected Base Link",
    (traceRulesProfile) => {
      const state = toRunnerTurn(
        createGameAfterSetup({ seed: "classic-zero-bid" }),
      );
      state.runner.credits = 5;
      state.trace = {
        traceId: 1,
        traceRulesProfile,
        sourceCardInstanceId: state.corp.identity,
        sourceDefinitionId:
          state.cardInstances[state.corp.identity]!.definitionId,
        traceLimit: 5,
        status: "runner_bid",
        successEffect: { type: "add_tag", amount: 1 },
      };
      state.pendingChoice = {
        ...choiceRequest(state, "runner"),
        source: `trace:${state.trace.traceId}`,
        kind: "bid_amount",
        presentationKey: "generic_bid_amount",
        visibility: "hidden_info_barrier",
        options: [{ id: "bid_0", label: "0 Credits bieten", value: 0 }],
      };
      const before = structuredClone(state);
      const projected = getPlayerView(state, "runner").pendingChoice;
      expect(projected?.presentationKey).toBe(
        "classic_runner_bid_without_base_link",
      );
      expect(projected?.options).toEqual(state.pendingChoice.options);
      expect(getPlayerView(state, "corp").pendingChoice).toBeUndefined();
      expect(state).toEqual(before);

      state.trace.baseLinkSourceId = state.runner.identity;
      expect(
        getPlayerView(state, "runner").pendingChoice?.presentationKey,
      ).toBe("generic_bid_amount");
      delete state.trace.baseLinkSourceId;
      state.trace.traceRulesProfile = "modern_open";
      expect(
        getPlayerView(state, "runner").pendingChoice?.presentationKey,
      ).toBe("generic_bid_amount");
      state.trace.traceRulesProfile = traceRulesProfile;
      state.pendingChoice.source = "printed_subroutine.payment";
      expect(
        getPlayerView(state, "runner").pendingChoice?.presentationKey,
      ).toBe("generic_bid_amount");
      state.pendingChoice.source = `trace:${state.trace.traceId}`;
      state.pendingChoice.options.push({
        id: "bid_1",
        label: "1 Credit bieten",
        value: 1,
      });
      expect(
        getPlayerView(state, "runner").pendingChoice?.presentationKey,
      ).toBe("generic_bid_amount");
      state.pendingChoice.options.pop();
      state.pendingChoice.side = "corp";
      expect(getPlayerView(state, "corp").pendingChoice?.presentationKey).toBe(
        "generic_bid_amount",
      );
    },
  );

  it("preserves the specific program-trash prompt key in the player view", () => {
    const state = createGameAfterSetup({ seed: "program-trash-prompt" });
    state.pendingChoice = {
      ...choiceRequest(state, "corp"),
      kind: "select_cards",
      presentationKey: "trash_installed_program",
      options: [],
    };
    expect(getPlayerView(state, "corp").pendingChoice?.presentationKey).toBe(
      "trash_installed_program",
    );
    expect(getPlayerView(state, "runner").pendingChoice).toBeUndefined();
  });

  it("exposes pendingChoice only to the owning side and resolves it through LegalActions", () => {
    const state = createGame({ seed: "v093-choice" });
    const choice = state.pendingChoice;
    if (!choice) throw new Error("Missing setup choice.");
    choice.prompt = "Private setup prompt";
    choice.options = choice.options.map((option) =>
      option.id === "keep" ? { ...option, label: "Keep private option" } : option,
    );

    const runnerView = getPlayerView(state, "runner");
    const corpView = getPlayerView(state, "corp");
    const runnerActions = getLegalActions(state, "runner");

    expect(runnerView.pendingChoice?.choiceId).toBe(choice.choiceId);
    expect(runnerView.pendingChoice?.presentationKey).toBe(
      "setup_mulligan",
    );
    expect(runnerView.pendingChoice?.options[0]?.label).toBe(
      "Keep private option",
    );
    expect(corpView.pendingChoice).toBeUndefined();
    expect(JSON.stringify(corpView)).not.toContain("Keep private option");
    expect(runnerActions.map((action) => action.type)).toEqual([
      "resolve_choice",
    ]);
    expect(getLegalActions(state, "corp")).toEqual([]);
    expect(
      runnerActions.some((action) => action.type === "trigger_ability"),
    ).toBe(false);

    const invalid = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: runnerActions[0]!.actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: {
        choiceId: choice.choiceId,
        selectedOptionIds: ["illegal"],
      },
    });
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) expect(invalid.error.code).toBe("ERR_INVALID_CHOICE");

    const result = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: runnerActions[0]!.actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: {
        choiceId: choice.choiceId,
        selectedOptionIds: ["keep"],
      },
    });
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.error.message);
    expect(result.state.pendingChoice?.side).toBe("corp");
    expect(result.event.visibilityClass).toBe("hidden_info_barrier");
    expect(JSON.stringify(result.event.publicPayload)).not.toContain(
      "Keep private option",
    );
    expect(JSON.stringify(result.event.publicPayload)).not.toContain(
      "Private setup prompt",
    );
    expect(replayEvents(state, [result.event]).ok).toBe(true);
  });

  it("projects a structured score continuation only to its owning side", () => {
    const state = toRunnerTurn(createGameAfterSetup({ seed: "score-choice" }));
    state.pendingChoice = {
      ...choiceRequest(state, "corp"),
      continuation: {
        family: "corp_advancement_counter",
        mode: "place",
        originActionId: "origin-score-action",
        createdAtStateVersion: state.stateVersion,
      },
    };

    const corpView = getPlayerView(state, "corp");
    const runnerView = getPlayerView(state, "runner");

    expect(corpView.pendingChoice?.continuation).toEqual(
      state.pendingChoice.continuation,
    );
    expect(runnerView.pendingChoice).toBeUndefined();
    expect(JSON.stringify(runnerView)).not.toContain("origin-score-action");
  });

  it("projects private top-zone arrange choices with card details only to the acting side", () => {
    const runnerState = toRunnerTurn(
      createGameAfterSetup({ seed: "choice-view-runner-stack-top5" }),
    );
    const runnerTopCards = runnerState.runner.stack.slice(0, 5);
    expect(runnerTopCards).toHaveLength(5);
    runnerState.pendingChoice = {
      choiceId: "p3_37_runner_stack_top5_1",
      side: "runner",
      source: "p3_37.runner_stack_top5_choose_one_arrange_rest:source:1",
      prompt: "Stack-Spitze waehlen und anordnen",
      kind: "select_cards",
      options: runnerTopCards.map((cardId, index) => ({
        id: `card_${cardId}`,
        label: `Stack ${index + 1}`,
        value: cardId,
      })),
      minSelections: runnerTopCards.length,
      maxSelections: runnerTopCards.length,
      stateVersion: runnerState.stateVersion + 1,
      visibility: "hidden_info_barrier",
    };

    const runnerView = getPlayerView(runnerState, "runner");
    const runnerOpponentView = getPlayerView(runnerState, "corp");
    const runnerChoiceCard = runnerView.pendingChoice?.options[0]?.card;
    const runnerChoiceTitle = runnerChoiceCard?.title ?? "";

    expect(runnerChoiceCard?.known).toBe(true);
    expect(runnerView.pendingChoice?.presentationKey).toBe(
      "generic_select_cards",
    );
    expect(runnerChoiceTitle).toBeTruthy();
    expect(runnerChoiceCard?.rulesText).toBeTruthy();
    expect(runnerOpponentView.pendingChoice).toBeUndefined();
    expect(JSON.stringify(runnerOpponentView)).not.toContain(runnerChoiceTitle);

    const corpState = toRunnerTurn(
      createGameAfterSetup({ seed: "choice-view-corp-rd-top5" }),
    );
    const corpTopCards = corpState.corp.rd.slice(0, 5);
    expect(corpTopCards).toHaveLength(5);
    corpState.pendingChoice = {
      choiceId: "v1922_corp_rd_arrange_top5_1",
      side: "corp",
      source: "v1922.corp_rd_arrange_top5:source:1",
      prompt: "R&D-Spitze anordnen",
      kind: "select_cards",
      options: corpTopCards.map((cardId, index) => ({
        id: `card_${cardId}`,
        label: `R&D ${index + 1}`,
        value: cardId,
      })),
      minSelections: corpTopCards.length,
      maxSelections: corpTopCards.length,
      stateVersion: corpState.stateVersion + 1,
      visibility: "hidden_info_barrier",
    };

    const corpView = getPlayerView(corpState, "corp");
    const runnerOpponentCorpView = getPlayerView(corpState, "runner");
    const corpChoiceCard = corpView.pendingChoice?.options[0]?.card;
    const corpChoiceTitle = corpChoiceCard?.title ?? "";

    expect(corpChoiceCard?.known).toBe(true);
    expect(corpChoiceTitle).toBeTruthy();
    expect(corpChoiceCard?.rulesText).toBeTruthy();
    expect(runnerOpponentCorpView.pendingChoice).toBeUndefined();
    expect(JSON.stringify(runnerOpponentCorpView)).not.toContain(
      corpChoiceTitle,
    );
  });

  it("projects only the public program options from both revealed-stack install builders", () => {
    const state = toRunnerTurn(
      createGameAfterSetup({ seed: "choice-view-revealed-stack-programs" }),
    );
    const programIds = state.runner.stack.filter((cardId) => {
      const definitionId = state.cardInstances[cardId]?.definitionId;
      return definitionId
        ? CARD_DEFINITIONS_BY_ID[definitionId]?.type === "program"
        : false;
    });
    expect(programIds.length).toBeGreaterThanOrEqual(2);
    const selectedPrograms = programIds.slice(0, 2);
    const hiddenStackCardId = state.runner.stack.find(
      (cardId) => !selectedPrograms.includes(cardId),
    );
    expect(hiddenStackCardId).toBeDefined();
    const sourceCardId = state.runner.identity;
    const sourceDefinitionId = state.cardInstances[sourceCardId]!.definitionId;
    const options = selectedPrograms.map((cardId) => ({
      id: `card_${cardId}`,
      label:
        CARD_DEFINITIONS_BY_ID[state.cardInstances[cardId]!.definitionId]!
          .title,
      value: cardId,
    }));
    const choices = [
      buildRevealedStackProgramInstallChoice({
        stateVersion: state.stateVersion,
        sourceCardId,
        sourceDefinitionId,
        topCards: [...selectedPrograms, hiddenStackCardId!],
        options,
      }),
      buildLookTopStackShowToCorpThenInstallMatchingChoice({
        stateVersion: state.stateVersion,
        sourceCardId,
        sourceDefinitionId,
        topCards: [...selectedPrograms, hiddenStackCardId!],
        options,
      }),
    ];

    for (const choice of choices) {
      state.pendingChoice = choice;
      const pendingChoice = getPlayerView(state, "runner").pendingChoice;
      expect(pendingChoice).toMatchObject({
        sourceCardInstanceId: sourceCardId,
        sourceCardDefinitionId: sourceDefinitionId,
        cardSearchPresentation: {
          sourceZone: "stack",
          selectableFilter: "program",
          reveal: "public",
          destination: "install_program",
          shuffleAfter: true,
          showNonMatchingCards: false,
        },
      });
      expect(
        pendingChoice?.options.map((option) => option.card?.instanceId),
      ).toEqual(selectedPrograms);
      expect(pendingChoice?.options.every((option) => option.card?.known)).toBe(
        true,
      );
    }
  });

  it("keeps Data Fort Reclamation HQ options private to the Corp view", () => {
    const state = toRunnerTurn(
      createGameAfterSetup({ seed: "choice-view-data-fort-hq" }),
    );
    const optionCardIds = state.corp.hq.slice(0, 2) as CardInstanceId[];
    expect(optionCardIds).toHaveLength(2);
    const options = optionCardIds.map((cardId) => {
      const definitionId = state.cardInstances[cardId]?.definitionId;
      const definition = definitionId
        ? CARD_DEFINITIONS_BY_ID[definitionId]
        : undefined;
      if (!definition) throw new Error(`Missing definition for ${cardId}`);
      return {
        id: `card_${cardId}`,
        label: definition.title,
        value: cardId,
      };
    });
    state.pendingChoice = {
      choiceId: "choice_card_implementation_hq_to_new_remote_install_rez_1",
      side: "corp",
      source:
        "card_implementation_primitive.score_install_hq_cards_into_new_remote_then_rez:data_fort_agenda:1",
      prompt: "Data Fort Reclamation: HQ-Karten fuer neues Data Fort waehlen.",
      kind: "select_cards",
      options,
      minSelections: 0,
      maxSelections: 2,
      selectionOrdering: "ordered",
      stateVersion: state.stateVersion + 1,
      visibility: "hidden_info_barrier",
    };

    const corpView = getPlayerView(state, "corp");
    const runnerView = getPlayerView(state, "runner");
    const runnerViewJson = JSON.stringify(runnerView);

    expect(
      corpView.pendingChoice?.options.map((option) => option.value),
    ).toEqual(optionCardIds);
    expect(
      corpView.pendingChoice?.options.map((option) => option.label),
    ).toEqual(options.map((option) => option.label));
    expect(corpView.pendingChoice?.selectionOrdering).toBe("ordered");
    expect(runnerView.pendingChoice).toBeUndefined();
    for (const fieldName of [
      "cardImplementationAbilityId",
      "cardImplementationAbilityKey",
      "cardImplementationPrimitiveKind",
      "cardImplementationEffectKind",
    ]) {
      expect(runnerViewJson).not.toContain(fieldName);
    }
    for (const option of options) {
      expect(runnerViewJson).not.toContain(String(option.value));
      expect(runnerViewJson).not.toContain(option.label);
      const definitionId = state.cardInstances[option.value]?.definitionId;
      if (definitionId) expect(runnerViewJson).not.toContain(definitionId);
    }
  });

  it("projects public rezzed ICE choices without hiding already-public targets", () => {
    const state = toRunnerTurn(
      createGameAfterSetup({
        seed: "choice-view-public-rezzed-ice",
        runnerDeck: DEMO_DECKS.demo_runner_001,
        corpDeck: DEMO_DECKS.demo_corp_001,
      }),
    );
    const iceId = putCorpIceOnServer(state, "rd", 589);
    state.cardInstances[iceId] = {
      ...state.cardInstances[iceId]!,
      faceup: true,
      rezzed: true,
    };
    state.pendingChoice = {
      choiceId: "choice_card_implementation_select_rezzed_ice_mark_modifier_1",
      side: "corp",
      source:
        "card_implementation_primitive.select_rezzed_ice_mark_modifier:ice_transmutation:1",
      prompt: "Scored Agenda: Rezzed ICE wählen.",
      kind: "select_cards",
      options: [
        {
          id: `card_${iceId}`,
          label: "Simple Barrier ICE",
          publicLabel: "Simple Barrier ICE",
          value: iceId,
        },
      ],
      minSelections: 1,
      maxSelections: 1,
      stateVersion: state.stateVersion + 1,
      visibility: "public",
    };

    const corpChoice = getPlayerView(state, "corp").pendingChoice;
    const runnerView = getPlayerView(state, "runner");
    const runnerRdIce = runnerView.servers.find((server) => server.id === "rd")
      ?.ice[0];

    expect(corpChoice).toMatchObject({
      visibility: "public",
      options: [
        {
          id: `card_${iceId}`,
          label: "Simple Barrier ICE",
          publicLabel: "Simple Barrier ICE",
          value: iceId,
        },
      ],
    });
    expect(runnerView.pendingChoice).toBeUndefined();
    expect(runnerRdIce).toMatchObject({
      known: true,
      title: "Simple Barrier ICE",
      definitionId: 589,
      rezzed: true,
    });
    expect(JSON.stringify(runnerView)).toContain("Simple Barrier ICE");
  });

  it("keeps multiple Schematics-exposed installed Corp cards visible until review ends", () => {
    const state = toRunnerTurn(
      createGameAfterSetup({
        seed: "choice-view-schematics-multi-expose",
        runnerDeck: DEMO_DECKS.demo_runner_001,
        corpDeck: DEMO_DECKS.demo_corp_001,
      }),
    );
    const rootId = putCorpRootInRemote(state, 594);
    const iceId = putCorpIceOnServer(state, "rd", 589);
    state.pendingChoice = {
      choiceId: "p3_36_schematics_expose_installed_cards_review_1",
      side: "runner",
      source: `p3_36.expose_installed_cards_review:${rootId}|${iceId}:schematics:onr_classic_032_schematics-search-engine:1`,
      prompt: "Installierte Korp-Karten ansehen",
      kind: "select_option",
      options: [{ id: "done", label: "Ansehen beenden", value: "done" }],
      minSelections: 1,
      maxSelections: 1,
      stateVersion: state.stateVersion + 1,
      visibility: "hidden_info_barrier",
    };

    const runnerView = getPlayerView(state, "runner");
    expect(
      runnerView.servers
        .flatMap((server) => [...server.root, ...server.ice])
        .filter((card) => card.known)
        .map((card) => card.definitionId)
        .sort(),
    ).toEqual([589, 594]);

    delete state.pendingChoice;
    expect(JSON.stringify(getPlayerView(state, "runner"))).not.toMatch(
      /simple_barrier_ice|simple_economy_asset|Simple Barrier ICE|Simple Economy Asset/,
    );
  });
});
