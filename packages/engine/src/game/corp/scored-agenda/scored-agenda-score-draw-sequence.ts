import {
  isChoiceSourceOf,
  bindChoiceSource,
  readChoiceBindings,
} from "@netgrid/shared";
import type { CardInstanceId } from "@netgrid/shared";
import { selectedChoiceIds } from "../../choices/choice-validation";
import type { ScoredAgendaFlowHost } from "./scored-agenda-flow-host";

export const SCORE_DRAW_CHOICE_PREFIX = "scored_agenda.score_draw";

/** The player chooses the printed amount before any cards are revealed. */
export function startScoredAgendaScoreDrawChoice(
  host: ScoredAgendaFlowHost,
  source: CardInstanceId,
  maximum: number,
): void {
  if (!Number.isSafeInteger(maximum) || maximum < 0 || host.state.pendingChoice)
    throw new Error("SCORE_DRAW_CHOICE_CONTRACT_INVALID");
  const version = host.state.stateVersion + 1;
  host.state.pendingChoice = {
    choiceId: `score_draw_${source}_${version}`,
    side: "corp",
    source: bindChoiceSource(SCORE_DRAW_CHOICE_PREFIX, {
      sourceCardId: source,
      stateVersion: version,
    }),
    sourceCardInstanceId: source,
    sourceCardDefinitionId: host.cards.definitionFor(source).id,
    prompt: "Wie viele Karten möchtest du nach der Wertung ziehen?",
    presentationKey: "extra_draw",
    kind: "select_option",
    options: Array.from({ length: maximum + 1 }, (_, amount) => ({
      id: `draw_${amount}`,
      label: `${amount} ${amount === 1 ? "Karte" : "Karten"} ziehen`,
      publicLabel: `${amount} ${amount === 1 ? "Karte" : "Karten"} ziehen`,
      value: amount,
      metadata: { amount },
    })),
    minSelections: 1,
    maxSelections: 1,
    stateVersion: version,
    visibility: "public",
  };
}

export function resolveScoredAgendaScoreDrawChoice(
  host: ScoredAgendaFlowHost,
): void {
  const choice = host.state.pendingChoice,
    action = host.legalAction,
    player = host.playerAction;
  if (
    !choice ||
    !action ||
    !player ||
    !isChoiceSourceOf(choice.source, SCORE_DRAW_CHOICE_PREFIX) ||
    action.side !== "corp" ||
    choice.side !== "corp" ||
    choice.stateVersion !== host.state.stateVersion
  )
    throw new Error("SCORE_DRAW_CHOICE_BINDING_INVALID");
  const { sourceCardId: id, stateVersion } =
    readChoiceBindings(choice.source, SCORE_DRAW_CHOICE_PREFIX) ?? {};
  if (
    !id ||
    stateVersion !== host.state.stateVersion ||
    !host.state.corp.scoreArea.includes(id)
  )
    throw new Error("SCORE_DRAW_CHOICE_SOURCE_INVALID");
  const definition = host.cards.definitionFor(id),
    profile = host.cards.scoredAgendaForDefinition(definition);
  const selected = selectedChoiceIds(player.selectedChoices);
  const option = choice.options.find((o) => o.id === selected[0]);
  const amount = option?.value;
  if (
    profile?.kind !== "optional_draw_on_score" ||
    selected.length !== 1 ||
    typeof amount !== "number" ||
    !Number.isSafeInteger(amount) ||
    amount < 0 ||
    amount > profile.maximum ||
    option?.id !== `draw_${amount}`
  )
    throw new Error("SCORE_DRAW_CHOICE_AMOUNT_INVALID");
  delete host.state.pendingChoice;
  action.payload = {
    ...(action.payload ?? {}),
    selectedScoreDrawCount: amount,
    sourceDefinitionId: definition.id,
    cardDefinitionId: definition.id,
    hiddenZoneBarrier: amount > 0,
  };
  // Deliberately do not clamp to R&D: legal chosen draws use the normal owner's
  // replacement/deckout behavior, including an explicit zero.
  host.draw.drawCorpCards(amount, {
    sourceCardId: id,
    sourceDefinitionId: definition.id,
  });
}
