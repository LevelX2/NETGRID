import { SCORED_AGENDA_HOST_OPERATIONS, resolveScoredAgendaHostOperations } from "./score-host-operations";
import type { ScoredAgendaFlowHost } from "./scored-agenda-flow-host";
import {
  SCORE_DRAW_CHOICE_PREFIX,
  resolveScoredAgendaScoreDrawChoice,
} from "./scored-agenda-score-draw-sequence";
import {
  isScoredAgendaStartDrawChoiceSource,
  resolveScoredAgendaStartDrawChoice,
} from "./scored-agenda-start-draw-choice-sequence";
import {
  isScoredIceMarkModifierChoiceSource,
  resolveScoredRezzedIceMarkModifierChoice,
} from "./scored-rezzed-ice-mark-modifier-sequence";
import {
  isScoredSubtypeRevealChoiceSource,
  resolveScoredSubtypeRevealChoice,
} from "./subtype-reveal-economy-sequence";

export type ScoredAgendaFlowChoiceResolver = {
  id: string;
  matches: (source: string) => boolean;
  resolve: (host: ScoredAgendaFlowHost) => void;
};

export const SCORED_AGENDA_FLOW_CHOICE_RESOLVERS: readonly ScoredAgendaFlowChoiceResolver[] =
  [
    {
      id: "scored_agenda_host_operations",
      matches: source=>source===SCORED_AGENDA_HOST_OPERATIONS,
      resolve: resolveScoredAgendaHostOperations,
    },
    {
      id: "draw_or_install_on_score_choice",
      matches: (source) => source.startsWith("scored_agenda.draw_or_install:"),
      resolve: (host) => {
        if (!host.choices.resolveScoreDrawOrInstall)
          throw Error("score_draw_or_install_owner_missing");
        host.choices.resolveScoreDrawOrInstall();
      },
    },
    {
      id: "optional_draw_on_score_choice",
      matches: (source) => source.startsWith(SCORE_DRAW_CHOICE_PREFIX),
      resolve: resolveScoredAgendaScoreDrawChoice,
    },
    {
      id: "subtype_reveal_flow_choice",
      matches: isScoredSubtypeRevealChoiceSource,
      resolve: resolveScoredSubtypeRevealChoice,
    },
    {
      id: "scored_rezzed_ice_mark_modifier_flow_choice",
      matches: isScoredIceMarkModifierChoiceSource,
      resolve: resolveScoredRezzedIceMarkModifierChoice,
    },
    {
      id: "scored_agenda_start_draw_flow_choice",
      matches: isScoredAgendaStartDrawChoiceSource,
      resolve: resolveScoredAgendaStartDrawChoice,
    },
  ];

export function findScoredAgendaFlowChoiceResolver(
  source: string,
): ScoredAgendaFlowChoiceResolver | undefined {
  return SCORED_AGENDA_FLOW_CHOICE_RESOLVERS.find((resolver) =>
    resolver.matches(source),
  );
}

export function resolveScoredAgendaFlowChoice(
  host: ScoredAgendaFlowHost,
): boolean {
  const source = host.state.pendingChoice?.source ?? "";
  const resolver = findScoredAgendaFlowChoiceResolver(source);
  if (!resolver) return false;
  resolver.resolve(host);
  return true;
}
