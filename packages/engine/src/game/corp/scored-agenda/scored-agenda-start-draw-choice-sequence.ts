import {
  isChoiceSourceOf,
  bindChoiceSource,
  readChoiceBindings,
} from "@netgrid/shared";
import type {
  CardInstanceId,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import type {
  ScoredAgendaFlowHost,
  ScoredAgendaFlowResult,
} from "./scored-agenda-flow-host";
import { applySequencePayloadPatch } from "./scored-agenda-sequence-types";

export function isScoredAgendaStartDrawChoiceSource(source: string): boolean {
  return isChoiceSourceOf(source, "scored_agenda.start_draw_choice");
}

export function startScoredAgendaStartDrawChoice(
  host: ScoredAgendaFlowHost,
  onlySourceCardId?: CardInstanceId,
): ScoredAgendaFlowResult {
  if (host.state.pendingChoice) return { handled: false };
  const sourceCardId = scoredAgendaStartDrawSourceIds(host).find(
    (cardId) => !onlySourceCardId || cardId === onlySourceCardId,
  );
  if (!sourceCardId) return { handled: false };
  const definition = host.cards.definitionFor(sourceCardId);
  const skipBase =
    host.cards.scoredAgendaForDefinition(definition)?.kind ===
    "corp_start_turn_spend_counter_to_skip_base_draw";
  host.state.pendingChoice = {
    choiceId: `scored_agenda_start_draw_choice_${sourceCardId}_${host.state.stateVersion + 1}`,
    side: "corp",
    source: bindChoiceSource("scored_agenda.start_draw_choice", {
      sourceCardId,
      stateVersion: host.state.stateVersion + 1,
    }),
    prompt: skipBase
      ? "Franchisemarker einsetzen, um das Pflichtziehen auszulassen?"
      : "Scored Agenda: zusätzliche Karte ziehen?",
    presentationKey: skipBase ? "franchise_mandatory_draw" : "extra_draw",
    ...(skipBase
      ? {
          sourceCardInstanceId: sourceCardId,
          sourceCardDefinitionId: definition.id,
        }
      : {}),
    kind: "select_option",
    options: [
      {
        id: "draw",
        label: skipBase ? "Normal ziehen" : "Zusätzliche Karte ziehen",
        publicLabel: skipBase
          ? "Pflichtziehen beibehalten"
          : "Zusätzliche Karte gezogen",
        value: "draw",
      },
      {
        id: "skip",
        label: skipBase
          ? "1 Franchisemarker: Pflichtziehen auslassen"
          : "Überspringen",
        publicLabel: skipBase ? "Pflichtziehen ausgelassen" : "Übersprungen",
        value: "skip",
      },
    ],
    minSelections: 1,
    maxSelections: 1,
    stateVersion: host.state.stateVersion + 1,
    visibility: "public",
  };
  return {
    handled: true,
    stateChanged: true,
    pendingChoice: host.state.pendingChoice,
  };
}

export function resolveScoredAgendaStartDrawChoice(
  host: ScoredAgendaFlowHost,
): void {
  const legalAction = requireLegalAction(host);
  const playerAction = requirePlayerAction(host);
  const choice = host.state.pendingChoice;
  if (!choice || !isScoredAgendaStartDrawChoiceSource(choice.source))
    throw new Error("Es ist keine scored Agenda-Start-Draw-Choice offen.");
  if (legalAction.side !== "corp")
    throw new Error(
      "Nur die Korp darf die scored Agenda-Start-Draw-Choice nutzen.",
    );
  if (
    host.state.phase !== "corp_draw_phase" ||
    host.state.timingPoint !== "corp_draw.mandatory_draw"
  )
    throw new Error(
      "Die scored Agenda-Start-Draw-Choice ist nur am Start des Korp-Zugs nutzbar.",
    );
  const sourceCardId = readChoiceBindings(
    choice.source,
    "scored_agenda.start_draw_choice",
  )?.sourceCardId;
  const sourceDefinition = sourceCardId
    ? host.cards.definitionFor(sourceCardId as CardInstanceId)
    : undefined;
  const scoredAgenda = sourceDefinition
    ? host.cards.scoredAgendaForDefinition(sourceDefinition)
    : undefined;
  if (
    !sourceCardId ||
    !sourceDefinition ||
    !host.state.corp.scoreArea.includes(sourceCardId as CardInstanceId) ||
    (scoredAgenda?.kind !== "corp_start_turn_optional_draw" &&
      scoredAgenda?.kind !== "corp_start_turn_spend_counter_to_skip_base_draw")
  )
    throw new Error(
      "Die Start-Draw-Agenda ist nicht mehr in der Korp-ScoreArea.",
    );

  const selected = selectedChoiceIds(playerAction.selectedChoices)[0];
  const useDraw = selected === "draw";
  if (selected !== "draw" && selected !== "skip")
    throw Error("score_start_draw_option_invalid");
  if (scoredAgenda.kind === "corp_start_turn_spend_counter_to_skip_base_draw") {
    const id = sourceCardId as CardInstanceId;
    const before = host.counters.cardCounter(id, scoredAgenda.counterType);
    if (
      before < 1 ||
      host.flags.mandatoryBaseDrawSkipped() ||
      choice.corpStartDrawQuote?.franchiseCounters !== before
    )
      throw Error("score_base_draw_skip_quote_changed");
    const remaining = useDraw ? before : before - 1;
    if (!useDraw) {
      host.counters.setCardCounter(id, scoredAgenda.counterType, remaining);
      host.flags.skipMandatoryBaseDraw();
    }
    host.flags.markScoredAgendaStartDrawChoiceResolved(id);
    delete host.state.pendingChoice;
    applySequencePayloadPatch(legalAction, {
      choiceVisibility: "public",
      sourceDefinitionId: sourceDefinition.id,
      cardDefinitionId: sourceDefinition.id,
      mandatoryDrawSkipChosen: !useDraw,
    });
    legalAction.resolvedEffects = [
      ...(legalAction.resolvedEffects ?? []),
      {
        effectId: `corp.start.base_draw_skip.${sourceDefinition.id}.${host.state.stateVersion}`,
        kind: "counter_change",
        visibility: "public",
        side: "corp",
        amount: useDraw ? 0 : 1,
        counterType: scoredAgenda.counterType,
        removedCounterAmount: useDraw ? 0 : 1,
        remainingCounters: remaining,
        sourceDefinitionId: sourceDefinition.id,
        sourceTitle: sourceDefinition.title,
        reason: useDraw
          ? "mandatory_draw_skip_declined"
          : "mandatory_draw_skipped",
      },
    ];
    return;
  }
  host.flags.markScoredAgendaStartDrawChoiceResolved(
    sourceCardId as CardInstanceId,
  );
  if (useDraw)
    host.flags.markScoredAgendaStartDrawChoiceSelected(
      sourceCardId as CardInstanceId,
    );
  delete host.state.pendingChoice;

  applySequencePayloadPatch(legalAction, {
    choiceVisibility: "public",
    sourceDefinitionId: sourceDefinition.id,
    cardDefinitionId: sourceDefinition.id,
    scoredAgendaStartDrawDecision: useDraw ? "draw" : "skip",
    selectedAdditionalDrawCount: useDraw ? scoredAgenda.drawCount : 0,
  });
}

function scoredAgendaStartDrawSourceIds(
  host: ScoredAgendaFlowHost,
): CardInstanceId[] {
  const resolved = new Set(
    host.flags.scoredAgendaStartDrawChoiceResolvedSourceIds(),
  );
  return host.state.corp.scoreArea
    .filter((cardId) => {
      const definition = host.cards.definitionFor(cardId);
      const agenda = host.cards.scoredAgendaForDefinition(definition);
      return (
        !resolved.has(cardId) &&
        (agenda?.kind === "corp_start_turn_optional_draw" ||
          (agenda?.kind === "corp_start_turn_spend_counter_to_skip_base_draw" &&
            !host.flags.mandatoryBaseDrawSkipped() &&
            host.counters.cardCounter(cardId, agenda.counterType) > 0))
      );
    })
    .sort();
}

function requireLegalAction(host: ScoredAgendaFlowHost): LegalAction {
  if (!host.legalAction) throw new Error("Scored-Agenda LegalAction fehlt.");
  return host.legalAction;
}

function requirePlayerAction(host: ScoredAgendaFlowHost): PlayerAction {
  if (!host.playerAction) throw new Error("Scored-Agenda PlayerAction fehlt.");
  return host.playerAction;
}

function selectedChoiceIds(
  selectedChoices: PlayerAction["selectedChoices"],
): string[] {
  const raw =
    selectedChoices?.selectedOptionIds ??
    selectedChoices?.optionIds ??
    selectedChoices?.options ??
    selectedChoices?.selectedOptions;
  if (!Array.isArray(raw)) return [];
  return raw.filter((value): value is string => typeof value === "string");
}
