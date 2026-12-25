import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DEMO_DECKS,
  applyAction,
  createGameAfterSetup,
  CARD_DEFINITIONS_BY_ID,
  getPlayerView,
  hashState,
  isHiddenInfoBarrierEvent,
  replayEvents,
  validateGameState,
} from "../../index";
import {
  apply,
  applyChoice,
  createMechanicFixtureGameAfterSetup,
  keepOnlyCorpHqCard,
  moveRunnerCardToGrip,
  moveCorpCardToHq,
  installRunnerResourceForTest,
  removeEverywhere,
  mustAction,
  sourceDefinition,
  toRunnerTurn,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import type {
  CardInstanceId,
  GameState,
  ResolvedCardDefinition,
} from "@netgrid/shared";

vi.mock("../../card-definitions", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("../../card-definitions")>();
  const definitions = structuredClone(original.CARD_DEFINITIONS);
  return {
    ...original,
    CARD_DEFINITIONS: definitions,
    CARD_DEFINITIONS_BY_ID: Object.fromEntries(
      definitions.map((definition) => [definition.id, definition]),
    ),
  };
});

const TEST_CARD_DEFINITIONS_BY_ID = CARD_DEFINITIONS_BY_ID as Record<
  string,
  ResolvedCardDefinition
>;

describe("HiddenInfo special zone projection", () => {
  it("moves a card to side-private Set Aside atomically without public identity leaks and replays deterministically", () => {
    let state = toRunnerTurn(
      createMechanicFixtureGameAfterSetup({ seed: "v122-set-aside" }),
    );
    const cardId = moveRunnerCardToGrip(state, 595);
    state.specialZoneHarness = {
      actor: "runner",
      cardInstanceId: cardId,
      setAside: {
        visibility: "side_private",
        visibilitySide: "runner",
        reason: "v122_side_private_set_aside",
        allowReturn: true,
      },
    };
    const initial = structuredClone(state);
    const replayStart = state.eventLog.length;

    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "move_to_set_aside" &&
        action.payload?.cardId === cardId,
    );

    expect(validateGameState(state).ok).toBe(true);
    expect(state.runner.grip).not.toContain(cardId);
    expect(state.specialZones?.setAside).toEqual([cardId]);
    expect(state.cardInstances[cardId]?.zone).toMatchObject({
      side: "special",
      zone: "set_aside",
      visibility: "side_private",
      visibilitySide: "runner",
    });
    expect(
      getPlayerView(state, "runner").specialZones?.setAside[0],
    ).toMatchObject({
      instanceId: cardId,
      definitionId: 595,
      owner: "runner",
      controller: "runner",
    });
    expect(
      getPlayerView(state, "corp").specialZones?.setAside[0],
    ).toMatchObject({ known: false });
    expect(JSON.stringify(getPlayerView(state, "corp"))).not.toContain(
      "Simple Economy Event",
    );
    const corpView = getPlayerView(state, "corp");
    expect(JSON.stringify(corpView)).not.toContain(JSON.stringify(cardId));
    expect(JSON.stringify(state.eventLog.at(-1)?.publicPayload)).not.toContain(
      JSON.stringify(cardId),
    );
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "move_to_set_aside",
      specialZone: "set_aside",
      redactedKind: "special_zone",
    });
    expect(JSON.stringify(state.eventLog.at(-1)?.publicPayload)).not.toContain(
      "Simple Economy Event",
    );
    expect(isHiddenInfoBarrierEvent(state.eventLog.at(-1)!)).toBe(true);

    const replay = replayEvents(initial, state.eventLog.slice(replayStart));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  });
});

describe("Proteus Hidden-Resource Foundation Harness", () => {
  const hiddenResourceDefinitionId = 1867481;
  const hiddenResourceTitle = "Hidden Resource Harness";
  const hiddenActivationDefinitionId = 373;
  const hiddenActivationTitle = "Fall Guy";
  const hiddenActivatedAbilityDefinitionId = 370;
  const hiddenActivatedAbilityTitle = "Danshi’s Second ID";
  const hiddenOriginalSubtypesByDefinitionId = new Map<number, string[]>();

  afterEach(() => {
    delete TEST_CARD_DEFINITIONS_BY_ID[hiddenResourceDefinitionId];
    for (const [
      definitionId,
      subtypes,
    ] of hiddenOriginalSubtypesByDefinitionId) {
      const currentDefinition = TEST_CARD_DEFINITIONS_BY_ID[definitionId];
      if (!currentDefinition)
        throw new Error(`Fehlende Test-Kartendefinition: ${definitionId}`);
      TEST_CARD_DEFINITIONS_BY_ID[definitionId] = {
        ...currentDefinition,
        subtypes,
      };
    }
    hiddenOriginalSubtypesByDefinitionId.clear();
  });

  function ensureHiddenResourceHarnessCard(): void {
    TEST_CARD_DEFINITIONS_BY_ID[hiddenResourceDefinitionId] ??= {
      id: hiddenResourceDefinitionId,
      title: hiddenResourceTitle,
      side: "runner",
      type: "resource",
      playCost: null,
      subtypes: ["hidden"],
      implementationStatus: "playable_mvp",
      installCost: 1,
      numeric: {
        cost: null,
        installCost: 1,
        memoryCost: null,
        strength: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      strengthModel: { kind: "not_applicable" },
      rulesText:
        "Harness-only hidden Runner resource for side-safe install and trash tests.",
      mechanics: [
        "install_resource",
        "resource",
        "hidden_runner_resource_foundation",
        "test_fixture",
      ],
    } satisfies ResolvedCardDefinition;
  }

  function hiddenResourceHarnessGame(seed: string): GameState {
    ensureHiddenResourceHarnessCard();
    return createGameAfterSetup({
      seed,
      runnerDeck: {
        id: `hidden_resource_harness_runner_${seed}`,
        name: "Hidden Resource Fixture Runner",
        side: "runner",
        identity: 587,
        cards: [
          { id: 595, quantity: 2 },
          { id: 597, quantity: 1 },
          { id: hiddenResourceDefinitionId, quantity: 2 },
        ],
      },
      corpDeck: DEMO_DECKS.demo_corp_008,
      agendaPointsToWin: 7,
    });
  }

  function makeExistingCardImplementationResourceHiddenForHarness(
    definitionId = hiddenActivationDefinitionId,
  ): void {
    const definition = TEST_CARD_DEFINITIONS_BY_ID[definitionId];
    if (!definition)
      throw new Error("Missing hidden activation fixture definition.");
    if (!hiddenOriginalSubtypesByDefinitionId.has(definitionId)) {
      hiddenOriginalSubtypesByDefinitionId.set(definitionId, [
        ...(definition.subtypes ?? []),
      ]);
    }
    TEST_CARD_DEFINITIONS_BY_ID[definitionId] = {
      ...definition,
      subtypes: [...new Set([...(definition.subtypes ?? []), "hidden"])],
    };
  }

  function installHiddenResource(seed: string): {
    initial: GameState;
    state: GameState;
    hiddenResourceId: CardInstanceId;
  } {
    let state = toRunnerTurn(hiddenResourceHarnessGame(seed));
    state.runner.credits = 6;
    const hiddenResourceId = moveRunnerCardToGrip(
      state,
      hiddenResourceDefinitionId,
    );
    const initial = structuredClone(state);
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "install_card" &&
        sourceDefinition(state, action) === hiddenResourceDefinitionId,
    );
    return { initial, state, hiddenResourceId };
  }

  function firstHiddenResourceSlot(state: GameState) {
    const slot = getPlayerView(state, "corp").opponent.rig?.find(
      (card) => !card.known && card.hiddenRunnerResource,
    );
    if (!slot) throw new Error("Missing concealed resource in Corp view");
    return slot.instanceId;
  }

  // The actual heap order identifies the newly revealed physical card.
  // Its owner retains the native id, but Corp gets only the public position.
  function expectRevealedHeapCard(
    state: GameState,
    cardId: CardInstanceId,
    definitionId: number,
    title?: string,
  ) {
    const position = state.runner.heap.indexOf(cardId);
    expect(position).toBeGreaterThanOrEqual(0);
    const expected = { known: true, definitionId, ...(title ? { title } : {}) };
    const corpView = getPlayerView(state, "corp");
    expect(corpView.opponent.discardCards?.[position]).toMatchObject({
      instanceId: `heap-${position + 1}`,
      ...expected,
    });
    expect(getPlayerView(state, "runner").own.heapOrArchives[position]).toMatchObject({
      instanceId: cardId,
      ...expected,
    });
    expect(JSON.stringify(corpView)).not.toContain(JSON.stringify(cardId));
  }

  it("projects the same resource target for different concealed definitions and resolves each private card", () => {
    ensureHiddenResourceHarnessCard();
    makeExistingCardImplementationResourceHiddenForHarness();
    const base = createGameAfterSetup({
      seed: "equivalent-hidden-resource-slots",
      runnerDeck: {
        id: "equivalent_hidden_resources",
        name: "Equivalent hidden resources",
        side: "runner",
        identity: 587,
        cards: [
          { id: hiddenResourceDefinitionId, quantity: 1 },
          { id: hiddenActivationDefinitionId, quantity: 1 },
          { id: 595, quantity: 3 },
        ],
      },
      corpDeck: DEMO_DECKS.demo_corp_008,
    });
    const scenarios = [
      hiddenResourceDefinitionId,
      hiddenActivationDefinitionId,
    ].map((definitionId) => {
      const state = structuredClone(base);
      const cardId = installRunnerResourceForTest(state, definitionId);
      Object.assign(state.cardInstances[cardId]!, {
        faceup: false,
        rezzed: false,
      });
        const secondId = installRunnerResourceForTest(
          state,
          definitionId === hiddenResourceDefinitionId
            ? hiddenActivationDefinitionId
            : hiddenResourceDefinitionId,
        );
        Object.assign(state.cardInstances[secondId]!, {
          faceup: false,
          rezzed: false,
        });
      state.activeSide = "corp";
      state.phase = "corp_action_phase";
      state.timingPoint = "corp_action.main";
      state.corp.clicks = 3;
      state.corp.credits = 5;
      state.runner.tags = 1;
      expect(validateGameState(state).ok).toBe(true);
      return { state, cardId, definitionId };
    });
    expect(getPlayerView(scenarios[0]!.state, "corp")).toEqual(
      getPlayerView(scenarios[1]!.state, "corp"),
    );
    for (const { state, cardId, definitionId } of scenarios) {
      const corpView = getPlayerView(state, "corp");
      for (const concealed of state.runner.rig.resources)
        expect(JSON.stringify(corpView)).not.toContain(JSON.stringify(concealed));
      expect(
        getPlayerView(state, "runner").own.rig!.find(
          (card) => card.instanceId === cardId,
        ),
      ).toMatchObject({ known: true, definitionId });
      const slotId = firstHiddenResourceSlot(state);
      const result = apply(
        state,
        "corp",
        (action) =>
          action.type === "trash_resource" && action.payload?.cardId === slotId,
      );
      expect(result.runner.heap).toContain(cardId);
      expectRevealedHeapCard(result, cardId, definitionId);
      for (const concealed of result.runner.rig.resources)
        expect(JSON.stringify(getPlayerView(result, "corp"))).not.toContain(
          JSON.stringify(concealed),
        );
      expect(result.eventLog.at(-1)?.publicPayload).toMatchObject({
        hiddenResourceSlotId: slotId,
        publicRevealDefinitionId: definitionId,
      });
      const replay = replayEvents(
        state,
        result.eventLog.slice(state.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(result));
    }
  });

  function toCorpTrashWindow(installed: GameState, credits: number): GameState {
    const draw = apply(
      installed,
      "runner",
      (action) => action.type === "end_turn",
    );
    const state = apply(
      draw,
      "corp",
      (action) => action.type === "mandatory_draw",
    );
    state.corp.credits = credits;
    state.runner.tags = 1;
    return state;
  }

  it("rejects an old slot action after removal shifts the next resource into that position", () => {
    const { state: installed, hiddenResourceId } =
      installHiddenResource("hidden-slot-reuse");
    let state = structuredClone(installed);
    const nextId = Object.keys(state.cardInstances).find(
      (id) =>
        id !== hiddenResourceId &&
        state.cardInstances[id]!.definitionId === hiddenResourceDefinitionId,
    );
    if (!nextId) throw new Error("Missing second concealed resource");
    removeEverywhere(state, nextId);
    state.runner.rig.resources.push(nextId);
    Object.assign(state.cardInstances[nextId]!, {
      zone: { side: "runner", zone: "rig" },
      faceup: false,
      rezzed: false,
    });
    state = toCorpTrashWindow(state, 6);
    const slotId = firstHiddenResourceSlot(state);
    const oldAction = mustAction(
      state,
      "corp",
      (action) =>
        action.type === "trash_resource" && action.payload?.cardId === slotId,
    );
    const firstTrash = apply(
      state,
      "corp",
      (action) => action.actionId === oldAction.actionId,
    );
    expect(firstTrash.runner.heap).toContain(hiddenResourceId);
    expect(firstTrash.runner.rig.resources).toEqual([nextId]);
    expect(getPlayerView(firstTrash, "corp").opponent.rig).toContainEqual(
      expect.objectContaining({ instanceId: slotId, known: false }),
    );
    expect(
      applyAction(firstTrash, {
        matchId: state.matchId,
        side: "corp",
        actionId: oldAction.actionId,
        clientKnownStateVersion: state.stateVersion,
      }),
    ).toMatchObject({ ok: false, error: { code: "ERR_STALE_STATE" } });
    const secondTrash = apply(
      firstTrash,
      "corp",
      (action) =>
        action.type === "trash_resource" && action.payload?.cardId === slotId,
    );
    expect(secondTrash.runner.rig.resources).toEqual([]);
    expect(secondTrash.runner.heap).toEqual(
      expect.arrayContaining([hiddenResourceId, nextId]),
    );
    const replay = replayEvents(
      state,
      secondTrash.eventLog.slice(state.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(secondTrash));
  });

  it("installs hidden Runner Resources without leaking identity to Corp view or PublicEvents", () => {
    const { initial, state, hiddenResourceId } = installHiddenResource(
      "hidden-resource-install",
    );
    const hiddenSlotId = getPlayerView(state, "corp").opponent.rig?.find(
      (card) => card.known === false,
    )?.instanceId;

    expect(state.cardInstances[hiddenResourceId]).toMatchObject({
      faceup: false,
      rezzed: false,
      zone: { side: "runner", zone: "rig" },
    });
    expect(getPlayerView(state, "runner").own.rig).toContainEqual(
      expect.objectContaining({
        instanceId: hiddenResourceId,
        known: true,
        definitionId: hiddenResourceDefinitionId,
        title: hiddenResourceTitle,
        type: "resource",
        subtypes: ["hidden"],
        concealed: true,
        hiddenRunnerResource: true,
      }),
    );
    expect(getPlayerView(state, "corp").opponent.rig).toContainEqual(
      expect.objectContaining({
        instanceId: hiddenSlotId,
        known: false,
        concealed: true,
        hiddenRunnerResource: true,
        type: "resource",
        subtypes: ["hidden_runner_resource"],
        owner: "runner",
        controller: "runner",
      }),
    );
    expect(hiddenSlotId).toBeDefined();
    expect(hiddenSlotId).not.toBe(hiddenResourceId);

    const corpViewJson = JSON.stringify(getPlayerView(state, "corp"));
    expect(corpViewJson).not.toContain(hiddenResourceDefinitionId);
    expect(corpViewJson).not.toContain(hiddenResourceTitle);
    expect(corpViewJson).not.toContain(hiddenResourceId);

    const installPayload = state.eventLog.at(-1)?.publicPayload ?? {};
    expect(installPayload).toMatchObject({
      actionType: "install_card",
      label: "Runner installiert eine verdeckte Resource.",
      redactedKind: "hidden_runner_resource",
      hiddenRunnerResourceInstall: true,
      hiddenResourceSlotId: hiddenSlotId,
      zoneLabel: "Resource",
    });
    expect(JSON.stringify(installPayload)).not.toContain(
      hiddenResourceDefinitionId,
    );
    expect(JSON.stringify(installPayload)).not.toContain(hiddenResourceTitle);
    expect(JSON.stringify(installPayload)).not.toContain(hiddenResourceId);

    const replay = replayEvents(
      initial,
      state.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
  });

  it("lets Corp tag-trash redacted hidden-resource slots and reveals only in the heap", () => {
    const { state: installed, hiddenResourceId } = installHiddenResource(
      "hidden-resource-trash",
    );
    let state = toCorpTrashWindow(installed, 5);
    const hiddenSlotId = firstHiddenResourceSlot(state);
    const trashAction = mustAction(
      state,
      "corp",
      (action) =>
        action.type === "trash_resource" &&
        action.payload?.hiddenResourceSlotId === hiddenSlotId,
    );

    expect(trashAction.label).toBe("Verdeckte Runner-Resource trashen");
    expect(trashAction.payload).toMatchObject({
      cardId: hiddenSlotId,
      resourceSlotId: hiddenSlotId,
      hiddenResourceSlotId: hiddenSlotId,
      redactedKind: "hidden_runner_resource",
    });
    expect(JSON.stringify(trashAction)).not.toContain(
      hiddenResourceDefinitionId,
    );
    expect(JSON.stringify(trashAction)).not.toContain(hiddenResourceTitle);
    expect(JSON.stringify(trashAction)).not.toContain(hiddenResourceId);

    const trashInitial = structuredClone(state);
    state = apply(
      state,
      "corp",
      (action) => action.actionId === trashAction.actionId,
    );

    expect(state.runner.rig.resources).not.toContain(hiddenResourceId);
    expect(state.runner.heap).toContain(hiddenResourceId);
    expect(state.cardInstances[hiddenResourceId]).toMatchObject({
      faceup: true,
      rezzed: true,
      zone: { side: "runner", zone: "heap" },
    });
    expectRevealedHeapCard(
      state,
      hiddenResourceId,
      hiddenResourceDefinitionId,
      hiddenResourceTitle,
    );
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "trash_resource",
      cardDefinitionId: hiddenResourceDefinitionId,
      title: hiddenResourceTitle,
      hiddenResourceSlotId: hiddenSlotId,
      hiddenRunnerResourceRevealed: true,
      redactedKind: "hidden_runner_resource",
      zoneLabel: "Resource",
    });

    const replay = replayEvents(
      trashInitial,
      state.eventLog.slice(trashInitial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
    expect(hashState(replay.state)).toBe(hashState(state));
  });

  it("reveals and trashes hidden Runner Resources atomically when CardImplementation event modifications pay trash-source costs", () => {
    makeExistingCardImplementationResourceHiddenForHarness();
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: "hidden-resource-activation",
        runnerDeck: {
          id: "hidden_resource_activation_runner",
          name: "Hidden Resource Activation Runner",
          side: "runner",
          identity: 587,
          cards: [
            { id: 595, quantity: 2 },
            { id: hiddenActivationDefinitionId, quantity: 1 },
          ],
        },
        corpDeck: {
          ...DEMO_DECKS.demo_corp_008,
          id: "hidden_resource_activation_corp",
          cards: [{ id: 518, quantity: 1 }, ...DEMO_DECKS.demo_corp_008.cards],
        },
        agendaPointsToWin: 7,
      }),
    );
    state.runner.credits = 6;
    state.runner.clicks = 4;
    const hiddenResourceId = moveRunnerCardToGrip(
      state,
      hiddenActivationDefinitionId,
    );
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "install_card" &&
        sourceDefinition(state, action) === hiddenActivationDefinitionId,
    );
    const hiddenSlotId = getPlayerView(state, "corp").opponent.rig?.find(
      (card) => card.known === false,
    )?.instanceId;
    expect(hiddenSlotId).toBeDefined();
    expect(hiddenSlotId).not.toBe(hiddenResourceId);

    state.runnerTurnFlags = {
      ...(state.runnerTurnFlags ?? {}),
      stoleAgendaThisTurn: state.runnerTurnFlags?.stoleAgendaThisTurn ?? false,
      stoleAgendaLastTurn: true,
    };
    state = apply(state, "runner", (action) => action.type === "end_turn");
    state = apply(state, "corp", (action) => action.type === "mandatory_draw");
    state.runnerTurnFlags = {
      ...(state.runnerTurnFlags ?? {}),
      stoleAgendaThisTurn: state.runnerTurnFlags?.stoleAgendaThisTurn ?? false,
      stoleAgendaLastTurn: true,
    };
    const trojanId = moveCorpCardToHq(state, 518);
    keepOnlyCorpHqCard(state, trojanId);
    state.corp.credits = 8;
    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "play_operation" &&
        sourceDefinition(state, action) === 518,
    );

    const openedPayload = state.eventLog.at(-1)?.publicPayload ?? {};
    expect(openedPayload).toMatchObject({
      actionType: "play_operation",
      eventModificationWindowOpened: true,
      redactedKind: "event_modification",
    });
    expect(JSON.stringify(openedPayload)).not.toContain(
      hiddenActivationDefinitionId,
    );
    expect(JSON.stringify(openedPayload)).not.toContain(hiddenActivationTitle);
    expect(JSON.stringify(openedPayload)).not.toContain(hiddenResourceId);
    expect(JSON.stringify(getPlayerView(state, "corp"))).not.toContain(
      hiddenActivationDefinitionId,
    );
    expect(JSON.stringify(getPlayerView(state, "corp"))).not.toContain(
      hiddenActivationTitle,
    );
    expect(JSON.stringify(getPlayerView(state, "corp"))).not.toContain(
      hiddenResourceId,
    );

    const optionId = state.pendingChoice?.options.find((option) =>
      option.id.includes("avoid_tag"),
    )?.id;
    expect(optionId).toBeDefined();
    if (!optionId)
      throw new Error("Missing hidden resource activation option.");
    const resolveAction = mustAction(
      state,
      "runner",
      (action) => action.type === "resolve_choice",
    );
    const staleResult = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: resolveAction.actionId,
      clientKnownStateVersion: state.stateVersion - 1,
      selectedChoices: {
        choiceId: state.pendingChoice?.choiceId,
        selectedOptionIds: [optionId],
      },
    });
    expect(staleResult.ok).toBe(false);
    const wrongSideResult = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: resolveAction.actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: {
        choiceId: state.pendingChoice?.choiceId,
        selectedOptionIds: [optionId],
      },
    });
    expect(wrongSideResult.ok).toBe(false);

    const choiceInitial = structuredClone(state);
    const replayStart = state.eventLog.length;
    state = applyChoice(state, "runner", optionId);

    expect(state.runner.tags).toBe(0);
    expect(state.runner.rig.resources).not.toContain(hiddenResourceId);
    expect(state.runner.heap).toContain(hiddenResourceId);
    expect(state.cardInstances[hiddenResourceId]).toMatchObject({
      faceup: true,
      rezzed: true,
      zone: { side: "runner", zone: "heap" },
    });
    expectRevealedHeapCard(
      state,
      hiddenResourceId,
      hiddenActivationDefinitionId,
      hiddenActivationTitle,
    );
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "resolve_choice",
      eventModificationDecision: "apply",
      eventModificationOutcome: "avoided",
      sourceDefinitionId: hiddenActivationDefinitionId,
      cardDefinitionId: hiddenActivationDefinitionId,
      title: hiddenActivationTitle,
      sourceTrashed: true,
      hiddenResourceSlotId: hiddenSlotId,
      hiddenRunnerResourceRevealed: true,
      publicRevealDefinitionId: hiddenActivationDefinitionId,
    });

    const replay = replayEvents(
      choiceInitial,
      state.eventLog.slice(replayStart),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
  });

  it("applies hidden reveal-and-trash metadata for activated CardImplementation trash-source costs", () => {
    makeExistingCardImplementationResourceHiddenForHarness(
      hiddenActivatedAbilityDefinitionId,
    );
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: "hidden-resource-activated-trash-source",
        runnerDeck: {
          id: "hidden_resource_activated_runner",
          name: "Hidden Resource Activated Runner",
          side: "runner",
          identity: 587,
          cards: [
            { id: 595, quantity: 2 },
            { id: hiddenActivatedAbilityDefinitionId, quantity: 1 },
          ],
        },
        corpDeck: DEMO_DECKS.demo_corp_008,
        agendaPointsToWin: 7,
      }),
    );
    state.runner.credits = 6;
    state.runner.clicks = 4;
    state.runner.tags = 2;
    const sourceCardId = moveRunnerCardToGrip(
      state,
      hiddenActivatedAbilityDefinitionId,
    );
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "install_card" &&
        sourceDefinition(state, action) === hiddenActivatedAbilityDefinitionId,
    );
    const hiddenSlotId = getPlayerView(state, "corp").opponent.rig?.find(
      (card) => card.known === false,
    )?.instanceId;
    expect(hiddenSlotId).toBeDefined();
    expect(JSON.stringify(getPlayerView(state, "corp"))).not.toContain(
      hiddenActivatedAbilityDefinitionId,
    );
    expect(JSON.stringify(getPlayerView(state, "corp"))).not.toContain(
      hiddenActivatedAbilityTitle,
    );
    const concealedCorpView = getPlayerView(state, "corp");
    expect(JSON.stringify(concealedCorpView)).not.toContain(
      JSON.stringify(sourceCardId),
    );
    expect(JSON.stringify(state.eventLog.at(-1)?.publicPayload)).not.toContain(
      JSON.stringify(sourceCardId),
    );
    expect(
      getPlayerView(state, "runner").own.rig!.find(
        (card) => card.instanceId === sourceCardId,
      ),
    ).toMatchObject({ known: true, definitionId: hiddenActivatedAbilityDefinitionId });

    const initial = structuredClone(state);
    const replayStart = state.eventLog.length;
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "activated_card_ability" &&
        sourceDefinition(state, action) === hiddenActivatedAbilityDefinitionId,
    );

    expect(state.runner.tags).toBe(0);
    expect(state.runner.rig.resources).not.toContain(sourceCardId);
    expect(state.runner.heap).toContain(sourceCardId);
    expectRevealedHeapCard(
      state,
      sourceCardId,
      hiddenActivatedAbilityDefinitionId,
      hiddenActivatedAbilityTitle,
    );
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "activated_card_ability",
      cardDefinitionId: hiddenActivatedAbilityDefinitionId,
      title: hiddenActivatedAbilityTitle,
      sourceTrashed: true,
      hiddenResourceSlotId: hiddenSlotId,
      hiddenRunnerResourceRevealed: true,
      publicRevealDefinitionId: hiddenActivatedAbilityDefinitionId,
    });

    const replay = replayEvents(initial, state.eventLog.slice(replayStart));
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
  });

  it("keeps hidden-resource fixture support out of Proteus card promotion", () => {
    ensureHiddenResourceHarnessCard();
    expect(
      TEST_CARD_DEFINITIONS_BY_ID[hiddenResourceDefinitionId],
    ).toMatchObject({
      type: "resource",
      subtypes: ["hidden"],
      mechanics: expect.arrayContaining([
        "hidden_runner_resource_foundation",
        "test_fixture",
      ]),
    });
    expect(
      Object.values(TEST_CARD_DEFINITIONS_BY_ID).filter(
        (card) =>
          card.id !== hiddenResourceDefinitionId &&
          card.mechanics.includes("hidden_runner_resource_foundation"),
      ),
    ).toHaveLength(0);
  });
});
