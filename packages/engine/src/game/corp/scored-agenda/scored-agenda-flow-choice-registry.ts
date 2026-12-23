import { resolveScoredAgendaHostOperations } from "./score-host-operations";
import type { ScoredAgendaFlowHost } from "./scored-agenda-flow-host";
import { resolveScoredAgendaScoreDrawChoice } from "./scored-agenda-score-draw-sequence";
import { resolveScoredAgendaStartDrawChoice } from "./scored-agenda-start-draw-choice-sequence";
import { resolveScoredRezzedIceMarkModifierChoice } from "./scored-rezzed-ice-mark-modifier-sequence";
import { resolveScoredSubtypeRevealChoice } from "./subtype-reveal-economy-sequence";
import {
  choiceResolverFor,
  type ChoiceResolverTable,
} from "../../choices/choice-resolver-table";

export type ScoredAgendaFlowChoiceResolver = {
  id: string;
  resolve: (host: ScoredAgendaFlowHost) => void;
};

const REZZED_ICE_MARK_MODIFIER: ScoredAgendaFlowChoiceResolver = {
  id: "scored_rezzed_ice_mark_modifier_flow_choice",
  resolve: resolveScoredRezzedIceMarkModifierChoice,
};

/** Owners by choice kind; also the entries of the central choice registry. */
export const SCORED_AGENDA_FLOW_CHOICES = {
  "scored_agenda.host_operations": {
    id: "scored_agenda_host_operations",
    resolve: resolveScoredAgendaHostOperations,
  },
  "scored_agenda.draw_or_install": {
    id: "draw_or_install_on_score_choice",
    resolve: (host) => {
      if (!host.choices.resolveScoreDrawOrInstall)
        throw Error("score_draw_or_install_owner_missing");
      host.choices.resolveScoreDrawOrInstall();
    },
  },
  "scored_agenda.score_draw": {
    id: "optional_draw_on_score_choice",
    resolve: resolveScoredAgendaScoreDrawChoice,
  },
  "scored_agenda.subtype_reveal": {
    id: "subtype_reveal_flow_choice",
    resolve: resolveScoredSubtypeRevealChoice,
  },
  "card_implementation_primitive.select_rezzed_ice_mark_modifier":
    REZZED_ICE_MARK_MODIFIER,
  "scored_agenda.rezzed_ice_mark_modifier": REZZED_ICE_MARK_MODIFIER,
  "scored_agenda.start_draw_choice": {
    id: "scored_agenda_start_draw_flow_choice",
    resolve: resolveScoredAgendaStartDrawChoice,
  },
} satisfies ChoiceResolverTable<ScoredAgendaFlowChoiceResolver>;

export function findScoredAgendaFlowChoiceResolver(
  source: string | undefined,
): ScoredAgendaFlowChoiceResolver | undefined {
  return choiceResolverFor<ScoredAgendaFlowChoiceResolver>(
    SCORED_AGENDA_FLOW_CHOICES,
    source,
  );
}

export function resolveScoredAgendaFlowChoice(
  host: ScoredAgendaFlowHost,
): boolean {
  const resolver = findScoredAgendaFlowChoiceResolver(
    host.state.pendingChoice?.source,
  );
  if (!resolver) return false;
  resolver.resolve(host);
  return true;
}
