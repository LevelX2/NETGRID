import { RandomPurposeCode, type RandomPurpose } from "@netgrid/shared";
import { syntheticCardDefinitionId } from "../../test-fixtures/synthetic-card-definition-id";
import type {
  ChoiceSource,
  CardDefinition,
  CardDefinitionId,
  CardInstance,
  CardInstanceId,
  ChoiceRequest,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import {
  handleCorpZoneChoice,
  resolveHqArchivesShuffleDraw,
  resolveReschedulerHqShuffleDraw,
  startScoredAgendaHqShuffleCreditsChoice,
  startShowHqAgendasForCreditsChoice,
  startCorpHqAgendaRevealChoice,
  type CorpZoneChoiceHandlerHost,
} from "./corp-zone-choice-handlers";

const cncDefinitionId = 1738948723 as CardDefinitionId;
const downsizingDefinitionId = 2996006827 as CardDefinitionId;
const aiCfoDefinitionId = 3460737206 as CardDefinitionId;

function definition(
  id: number,
  type: CardDefinition["type"],
  title = String(id),
  agendaPoints?: number,
): CardDefinition {
  return {
    id: id as CardDefinitionId,
    type,
    title: String(title),
    ...(agendaPoints === undefined ? {} : { agendaPoints }),
  } as CardDefinition;
}

function instance(
  cardId: CardInstanceId,
  definitionId: CardDefinitionId = cardId as unknown as CardDefinitionId,
): CardInstance {
  return {
    id: cardId,
    definitionId,
    owner: "corp",
    controller: "corp",
    faceup: false,
    rezzed: false,
    zone: { side: "corp", zone: "hq" },
  } as unknown as CardInstance;
}

function playerAction(optionIds: string[]): PlayerAction {
  return {
    selectedChoices: { selectedOptionIds: optionIds },
  } as unknown as PlayerAction;
}

function selectCardsChoice(
  source: ChoiceSource,
  ids: CardInstanceId[],
): ChoiceRequest {
  return {
    choiceId: "choice_1",
    side: "corp",
    source,
    prompt: "Choice",
    kind: "select_cards",
    options: ids.map((cardId) => ({
      id: `card_${cardId}`,
      label: cardId,
      value: cardId,
      publicLabel: "HQ-Agenda",
    })),
    minSelections: 0,
    maxSelections: ids.length,
    stateVersion: 8,
    visibility: "hidden_info_barrier",
  };
}

function makeHost(
  input: {
    hq?: CardInstanceId[];
    rd?: CardInstanceId[];
    archives?: CardInstanceId[];
    scoreArea?: CardInstanceId[];
    rezzedRoot?: CardInstanceId[];
    pendingChoice?: ChoiceRequest;
    playerAction?: PlayerAction;
    definitions?: Record<string, CardDefinition>;
    scoredKinds?: Record<string, string>;
    scoredDrawCounts?: Record<string, number>;
    hasImplementation?: Set<CardDefinitionId>;
    shuffleInputs?: Array<{ ids: CardInstanceId[]; purpose: RandomPurpose }>;
    drawCalls?: number[];
  } = {},
): CorpZoneChoiceHandlerHost {
  const definitions: Record<string, CardDefinition> = {
    cnc_source: definition(
      cncDefinitionId,
      "asset",
      "Corporate Negotiating Center",
    ),
    downsizing_source: definition(
      downsizingDefinitionId,
      "agenda",
      "Corporate Downsizing",
      2,
    ),
    ai_cfo_source: definition(
      aiCfoDefinitionId,
      "agenda",
      "HQ/Archives-Shuffle-Draw",
      2,
    ),
    hq_agenda_1: definition(3481987414, "agenda", "Agenda Alpha", 2),
    hq_agenda_2: definition(2106644172, "agenda", "Agenda Beta", 3),
    hq_operation: definition(3209985469, "operation", "Operation Alpha"),
    rd_1: definition(422337080, "operation", "R&D Alpha"),
    archives_1: definition(3135447945, "operation", "Archives Alpha"),
    ...input.definitions,
  };
  const allIds = [
    ...(input.hq ?? []),
    ...(input.rd ?? []),
    ...(input.archives ?? []),
    ...(input.scoreArea ?? []),
    ...(input.rezzedRoot ?? []),
  ];
  const cardInstances: Record<string, CardInstance> = Object.fromEntries(
    allIds.map((cardId) => [
      cardId,
      instance(
        cardId,
        definitions[cardId]?.id ?? syntheticCardDefinitionId(cardId),
      ),
    ]),
  );
  const legalAction = { side: "corp", payload: {} } as LegalAction;
  const state = {
    stateVersion: 7,
    randomCounter: 2,
    pendingChoice: input.pendingChoice,
    cardInstances,
    corp: {
      credits: 4,
      hq: input.hq ?? [],
      rd: input.rd ?? [],
      archives: input.archives ?? [],
      scoreArea: input.scoreArea ?? [],
    },
  } as unknown as CorpZoneChoiceHandlerHost["state"];
  const shuffleInputs = input.shuffleInputs ?? [];
  const drawCalls = input.drawCalls ?? [];
  return {
    state,
    legalAction,
    ...(input.playerAction ? { playerAction: input.playerAction } : {}),
    cards: {
      definitionFor: (cardId) =>
        definitions[cardId] ??
        definition(syntheticCardDefinitionId(cardId), "operation"),
      hasLifecycleEffect: (cardId, effectKind) =>
        effectKind === "show_hq_agendas_for_credits" &&
        definitions[cardId]?.id === cncDefinitionId &&
        !(input.hasImplementation?.has(cncDefinitionId) ?? false),
      mustInstance: (cardId) => {
        const found = cardInstances[cardId];
        if (!found) throw new Error(`missing instance ${cardId}`);
        return found;
      },
      scoredAgendaKind: (cardId) => input.scoredKinds?.[cardId],
      scoredAgendaCreditPerAgendaPoint: (cardId) =>
        input.scoredKinds?.[cardId] ===
        "shuffle_selected_hq_agendas_into_rd_gain_credits"
          ? 2
          : undefined,
      lifecycleCreditPerRevealedAgenda: (cardId) =>
        definitions[cardId]?.id === cncDefinitionId ? 1 : undefined,
      scoredAgendaDrawCount: (cardId) => input.scoredDrawCounts?.[cardId] ?? 5,
    },
    zones: {
      rezzedCorpRootCardIds: () => input.rezzedRoot ?? [],
      shuffleCorpRnd: (ids, purpose) => {
        shuffleInputs.push({ ids: ids.slice(), purpose });
        state.randomCounter += 1;
        return ids.slice();
      },
    },
    credits: {
      gainCorpCredits: (amount) => {
        state.corp.credits += amount;
      },
    },
    draw: {
      drawCorpCards: (amount) => {
        drawCalls.push(amount);
        const drawn = state.corp.rd.splice(0, amount);
        state.corp.hq.push(...drawn);
      },
    },
  };
}

describe("corp zone choice handlers", () => {
  it("starts Corporate Negotiating Center with hidden HQ agenda options", () => {
    const host = makeHost({
      hq: ["hq_agenda_2", "hq_operation", "hq_agenda_1"] as CardInstanceId[],
      rezzedRoot: ["cnc_source"] as CardInstanceId[],
    });

    startCorpHqAgendaRevealChoice(host);

    expect(host.state.pendingChoice?.source).toBe(
      "v1917.corp_hq_agenda_reveal:cnc_source:8",
    );
    expect(
      host.state.pendingChoice?.options.map((option) => option.value),
    ).toEqual(["hq_agenda_1", "hq_agenda_2"]);
    expect(host.state.pendingChoice?.options[0]?.publicLabel).toBe("HQ-Agenda");
  });

  it("resolves Corporate Negotiating Center without leaking unselected HQ cards", () => {
    const host = makeHost({
      hq: ["hq_agenda_1", "hq_agenda_2", "hq_operation"] as CardInstanceId[],
      rezzedRoot: ["cnc_source"] as CardInstanceId[],
      playerAction: playerAction(["card_hq_agenda_1"]),
    });
    startShowHqAgendasForCreditsChoice(host, {
      sourceCardId: "cnc_source" as CardInstanceId,
      sourceDefinitionId: cncDefinitionId,
      creditPerAgenda: 1,
    });

    const pending = structuredClone(host.state);
    host.playerAction = playerAction(["card_hq_operation"]);
    expect(() => handleCorpZoneChoice(host)).toThrow();
    expect(host.state).toEqual(pending);
    const selected = host.state.pendingChoice!.options.find(option => option.value === "hq_agenda_1");
    if (!selected) throw new Error("Missing offered agenda");
    host.playerAction = playerAction([selected.id]);
    const result = handleCorpZoneChoice(host);

    expect(result.handled).toBe(true);
    expect(host.state.corp.credits).toBe(5);
    expect(host.state.corp.hq).toEqual(pending.corp.hq);
    expect(JSON.stringify(host.legalAction.payload)).not.toContain("hq_operation");
    expect(host.state.pendingChoice).toBeUndefined();
    expect(host.legalAction.payload).toMatchObject({
      hiddenZoneAction: "corp_hq_agenda_reveal",
      revealedCount: 1,
      gainedCredits: 1,
      publicRevealDefinitionIds: String(3481987414),
    });
    expect(JSON.stringify(host.legalAction.payload)).not.toContain(
      "hq_agenda_2",
    );
  });

  it("rejects Corporate Negotiating Center non-agenda selections", () => {
    const host = makeHost({
      hq: ["hq_agenda_1", "hq_operation"] as CardInstanceId[],
      rezzedRoot: ["cnc_source"] as CardInstanceId[],
      playerAction: playerAction(["card_hq_operation"]),
    });
    startShowHqAgendasForCreditsChoice(host, {
      sourceCardId: "cnc_source" as CardInstanceId,
      sourceDefinitionId: cncDefinitionId,
      creditPerAgenda: 1,
    });
    host.state.pendingChoice!.options = [
      {
        id: "card_hq_operation",
        label: "Operation Alpha",
        value: "hq_operation",
      },
    ];

    expect(() => handleCorpZoneChoice(host)).toThrow(
      "Die HQ-Agenda-Reveal-Choice darf nur HQ-Agenden zeigen.",
    );
  });

  it("rejects a forged Corporate Negotiating Center credit rate without mutation", () => {
    const host = makeHost({
      hq: ["hq_agenda_1"] as CardInstanceId[],
      rezzedRoot: ["cnc_source"] as CardInstanceId[],
      playerAction: playerAction(["card_hq_agenda_1"]),
    });
    startShowHqAgendasForCreditsChoice(host, {
      sourceCardId: "cnc_source" as CardInstanceId,
      sourceDefinitionId: cncDefinitionId,
      creditPerAgenda: 1,
    });
    host.state.pendingChoice!.source =
      "p3_36.show_hq_agendas_for_credits:cnc_source:corp_negotiating_center:99:8";
    const before = structuredClone(host.state);

    expect(() => handleCorpZoneChoice(host)).toThrow(
      "Die HQ-Agenda-Reveal-Quelle ist nicht mehr aktiv.",
    );
    expect(host.state).toEqual(before);
  });

  it("starts and resolves Corporate Downsizing agenda reveal and R&D shuffle", () => {
    const shuffleInputs: Array<{ ids: CardInstanceId[]; purpose: RandomPurpose }> = [];
    const host = makeHost({
      hq: ["hq_agenda_1", "hq_agenda_2"] as CardInstanceId[],
      rd: ["rd_1"] as CardInstanceId[],
      scoreArea: ["downsizing_source"] as CardInstanceId[],
      scoredKinds: {
        downsizing_source: "shuffle_selected_hq_agendas_into_rd_gain_credits",
      },
      shuffleInputs,
    });

    startScoredAgendaHqShuffleCreditsChoice(host, {
      sourceCardId: "downsizing_source" as CardInstanceId,
      creditPerAgendaPoint: 2,
    });
    expect(host.state.pendingChoice?.source).toBe(
      "scored_agenda.hq_agenda_shuffle_credits:downsizing_source:2:8",
    );
    expect(host.state.pendingChoice?.presentationKey).toBe(
      "scored_agenda_hq_shuffle_credits",
    );
    expect(host.legalAction.payload?.hiddenZoneAction).toBe(
      "scored_agenda_hq_agenda_shuffle_credits_choice",
    );
    for (const key of [
      "shownCount",
      "shuffledIntoRndCount",
      "combinedAgendaPoints",
      "gainedCredits",
      "publicRevealDefinitionIds",
      "publicRevealTitles",
    ])
      expect(host.legalAction.payload).not.toHaveProperty(key);
    expect(host.state.corp.credits).toBe(4);
    expect(host.state.corp.hq).toEqual(["hq_agenda_1", "hq_agenda_2"]);
    expect(shuffleInputs).toEqual([]);

    host.playerAction = playerAction(["card_hq_agenda_1", "card_hq_agenda_2"]);
    const result = handleCorpZoneChoice(host);

    expect(result.handled).toBe(true);
    expect(result.combinedAgendaPoints).toBe(5);
    expect(result.gainedCredits).toBe(10);
    expect(host.state.corp.credits).toBe(14);
    expect(host.state.corp.hq).toEqual([]);
    expect(shuffleInputs).toEqual([
      {
        ids: ["rd_1", "hq_agenda_1", "hq_agenda_2"],
        purpose: [RandomPurposeCode.AgendaHqShuffle, "downsizing_source", 8],
      },
    ]);
    expect(host.legalAction.payload).toMatchObject({
      hiddenZoneAction: "scored_agenda_hq_agenda_shuffle_credits",
      hiddenZoneMutationKind: "shuffle",
      hiddenZoneAffectedCardCount: 2,
      hiddenZoneContentsChanged: true,
      hiddenZoneOrderChanged: true,
      hiddenZoneChangesHq: true,
      hiddenZoneChangesRd: true,
      shownCardDefinitionIds: [3481987414, 2106644172].join(","),
      shownCount: 2,
      shuffledIntoRndCount: 2,
      combinedAgendaPoints: 5,
      gainedCredits: 10,
      randomCounterAfter: 3,
    });
  });

  it("publishes a complete zero result when Corporate Downsizing has no HQ agendas to choose", () => {
    const host = makeHost({
      hq: ["hq_operation"] as CardInstanceId[],
      scoreArea: ["downsizing_source"] as CardInstanceId[],
      scoredKinds: {
        downsizing_source: "shuffle_selected_hq_agendas_into_rd_gain_credits",
      },
    });
    startScoredAgendaHqShuffleCreditsChoice(host, {
      sourceCardId: "downsizing_source" as CardInstanceId,
      creditPerAgendaPoint: 2,
    });
    expect(host.state.pendingChoice).toBeUndefined();
    expect(host.legalAction.payload).toMatchObject({
      hiddenZoneAction: "scored_agenda_hq_agenda_shuffle_credits",
      shownCount: 0,
      combinedAgendaPoints: 0,
      shuffledIntoRndCount: 0,
      gainedCredits: 0,
    });
  });

  it("rejects Corporate Downsizing selections outside HQ agendas", () => {
    const host = makeHost({
      hq: ["hq_agenda_1", "hq_operation"] as CardInstanceId[],
      scoreArea: ["downsizing_source"] as CardInstanceId[],
      scoredKinds: {
        downsizing_source: "shuffle_selected_hq_agendas_into_rd_gain_credits",
      },
      playerAction: playerAction(["card_hq_operation"]),
    });
    startScoredAgendaHqShuffleCreditsChoice(host, {
      sourceCardId: "downsizing_source" as CardInstanceId,
      creditPerAgendaPoint: 2,
    });
    host.state.pendingChoice!.options = [
      {
        id: "card_hq_operation",
        label: "Operation Alpha",
        value: "hq_operation",
      },
    ];

    expect(() => handleCorpZoneChoice(host)).toThrow(
      "Diese Scored Agenda darf nur HQ-Agenden zeigen.",
    );
  });

  it("rejects a forged Corporate Downsizing rate before credit or RNG mutation", () => {
    const shuffleInputs: Array<{ ids: CardInstanceId[]; purpose: RandomPurpose }> = [];
    const host = makeHost({
      hq: ["hq_agenda_1"] as CardInstanceId[],
      rd: ["rd_1"] as CardInstanceId[],
      scoreArea: ["downsizing_source"] as CardInstanceId[],
      scoredKinds: {
        downsizing_source: "shuffle_selected_hq_agendas_into_rd_gain_credits",
      },
      playerAction: playerAction(["card_hq_agenda_1"]),
      shuffleInputs,
    });
    startScoredAgendaHqShuffleCreditsChoice(host, {
      sourceCardId: "downsizing_source" as CardInstanceId,
      creditPerAgendaPoint: 2,
    });
    host.state.pendingChoice!.source =
      "scored_agenda.hq_agenda_shuffle_credits:downsizing_source:99:8";
    const before = structuredClone(host.state);

    expect(() => handleCorpZoneChoice(host)).toThrow(
      "Die Scored-Agenda-HQ-Choice ist nicht mehr aktiv.",
    );
    expect(host.state).toEqual(before);
    expect(shuffleInputs).toEqual([]);
  });

  it("resolves Rescheduler with HQ count, shuffle callback, and draw callback", () => {
    const shuffleInputs: Array<{ ids: CardInstanceId[]; purpose: RandomPurpose }> = [];
    const drawCalls: number[] = [];
    const host = makeHost({
      hq: ["hq_agenda_1", "hq_operation"] as CardInstanceId[],
      rd: ["rd_1"] as CardInstanceId[],
      shuffleInputs,
      drawCalls,
    });

    const result = resolveReschedulerHqShuffleDraw(
      host,
      "rescheduler_source" as CardInstanceId,
    );

    expect(result.handled).toBe(true);
    expect(drawCalls).toEqual([2]);
    expect(shuffleInputs[0]).toEqual({
      ids: ["rd_1", "hq_agenda_1", "hq_operation"],
      purpose: [RandomPurposeCode.ReschedulerShuffle, "rescheduler_source", 8],
    });
    expect(host.legalAction.payload).toMatchObject({
      hiddenZoneAction: "v1917_rescheduler_hq_shuffle_draw",
      hqCardCount: 2,
      drawnCount: 2,
      randomCounterAfter: 3,
    });
    expect(JSON.stringify(host.legalAction.payload)).not.toContain(
      "hq_agenda_1",
    );
  });

  it("resolves HQ/Archives-Shuffle-Draw with HQ/Archives counts and draw five", () => {
    const shuffleInputs: Array<{ ids: CardInstanceId[]; purpose: RandomPurpose }> = [];
    const drawCalls: number[] = [];
    const host = makeHost({
      hq: ["hq_agenda_1"] as CardInstanceId[],
      rd: ["rd_1"] as CardInstanceId[],
      archives: ["archives_1"] as CardInstanceId[],
      scoredKinds: {
        ai_cfo_source: "shuffle_hq_archives_into_rd_then_draw",
      },
      scoredDrawCounts: { ai_cfo_source: 5 },
      shuffleInputs,
      drawCalls,
    });

    const result = resolveHqArchivesShuffleDraw(
      host,
      "ai_cfo_source" as CardInstanceId,
    );

    expect(result.handled).toBe(true);
    expect(result.sourceZoneCounts).toEqual({ hq: 1, archives: 1 });
    expect(drawCalls).toEqual([5]);
    expect(shuffleInputs[0]).toEqual({
      ids: ["rd_1", "hq_agenda_1", "archives_1"],
      purpose: [RandomPurposeCode.AgendaFullRecycle, 8],
    });
    expect(host.state.corp.archives).toEqual([]);
    expect(host.legalAction.payload).toMatchObject({
      hiddenZoneAction: "hq_archives_shuffle_into_rd",
      shuffledCardsCount: 2,
      drawnCardsCount: 3,
    });
    expect(JSON.stringify(host.legalAction.payload)).not.toContain(
      "archives_1",
    );
  });
});
