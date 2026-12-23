import { resolveDistinctFortIceInstall } from "./distinct-fort-ice-install-sequence";
import {
  resolveHqToNewRemoteInstallRezChoice,
  resolveHqToNewRemoteInstallRezRezChoice,
} from "./hq-to-new-remote-install-rez-sequence";
import { resolveScoredAgendaFreeRezChoice } from "./scored-agenda-free-rez-sequence";
import {
  resolveAgendaPurgeInstallTargetChoice,
  resolveAgendaPurgeRunnerReviewChoice,
} from "./agenda-purge-install-target-sequence";
import type {
  CorpInstallRezSequenceHandlerHost,
  CorpInstallRezSequenceHandlerResult,
} from "./scored-agenda-sequence-host";
import {
  choiceResolverFor,
  type ChoiceResolverTable,
} from "../../choices/choice-resolver-table";

export type ScoredAgendaChoiceResolver = {
  id: string;
  resolve: (
    host: CorpInstallRezSequenceHandlerHost,
  ) => CorpInstallRezSequenceHandlerResult;
};

const HQ_TO_NEW_REMOTE_INSTALL: ScoredAgendaChoiceResolver = {
  id: "hq_to_new_remote_install_rez_install_choice",
  resolve: resolveHqToNewRemoteInstallRezChoice,
};
const HQ_TO_NEW_REMOTE_REZ: ScoredAgendaChoiceResolver = {
  id: "hq_to_new_remote_rez_choice",
  resolve: resolveHqToNewRemoteInstallRezRezChoice,
};

/** Owners by choice kind; also the entries of the central choice registry. */
export const SCORED_AGENDA_SEQUENCE_CHOICES = {
  "card_implementation.score_install_hq_ice_on_distinct_forts": {
    id: "distinct_fort_hq_ice_install_choice",
    resolve: resolveDistinctFortIceInstall,
  },
  "card_implementation.scored_agenda_free_rez": {
    id: "scored_agenda_free_rez_choice",
    resolve: resolveScoredAgendaFreeRezChoice,
  },
  "card_implementation_primitive.score_install_hq_cards_into_new_remote_then_rez.rez":
    HQ_TO_NEW_REMOTE_REZ,
  "card_implementation.hq_to_new_remote_rez": HQ_TO_NEW_REMOTE_REZ,
  "card_implementation_primitive.score_install_hq_cards_into_new_remote_then_rez":
    HQ_TO_NEW_REMOTE_INSTALL,
  "card_implementation.hq_to_new_remote_install_rez": HQ_TO_NEW_REMOTE_INSTALL,
  "card_implementation.agenda_purge_runner_review": {
    id: "agenda_purge_runner_review_choice",
    resolve: resolveAgendaPurgeRunnerReviewChoice,
  },
  "card_implementation.agenda_purge_install_targets": {
    id: "agenda_purge_target_choice",
    resolve: resolveAgendaPurgeInstallTargetChoice,
  },
} satisfies ChoiceResolverTable<ScoredAgendaChoiceResolver>;

export function findScoredAgendaSequenceChoiceResolver(
  source: string | undefined,
): ScoredAgendaChoiceResolver | undefined {
  return choiceResolverFor<ScoredAgendaChoiceResolver>(
    SCORED_AGENDA_SEQUENCE_CHOICES,
    source,
  );
}

export function resolveScoredAgendaSequenceChoice(
  host: CorpInstallRezSequenceHandlerHost,
): CorpInstallRezSequenceHandlerResult {
  return (
    findScoredAgendaSequenceChoiceResolver(
      host.state.pendingChoice?.source,
    )?.resolve(host) ?? { handled: false }
  );
}
