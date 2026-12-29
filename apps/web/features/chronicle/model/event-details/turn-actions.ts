import type { EventDetailContext } from "../event-detail-context";
import { type ChronicleDetail } from "../detail-types";

export function restrictedActionBundleDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { action, ability, n, b, known, say } = facts;
  const accepted = b("extraActionAccepted");
  if (accepted !== undefined) {
    const family = facts.s("restrictedActionFamily");
    if (!family || !facts.sourceId)
      throw Error("chronicle_restricted_answer_missing");
    return say(
      accepted ? "restrictedAccepted" : "restrictedDeclined",
      { action: facts.t(`details.forced_${family}`) },
      undefined,
      "turn",
    );
  }
  if (
    action === "stop_restricted_action_sequence" &&
    b("valuPakSequenceStopped")
  ) {
    const actions = n("valuPakRestrictedActionsForgone");
    const credits = n("valuPakTemporaryCreditsReturned");
    if (actions === undefined || credits === undefined)
      throw Error("chronicle_program_install_stop_missing");
    return say(
      "programInstallStopped",
      { actions, credits },
      undefined,
      "turn",
    );
  }
  if (
    (action === "play_event" && ability === "program_install_action_bundle") ||
    ability === "install_action_bundle"
  )
    return say(
      ability === "install_action_bundle"
        ? "installActionsOnly"
        : "installActions",
      {
        actions: known(n("gainedActions")),
        credits: known(n("temporaryProgramInstallCredits")),
        remaining: known(
          n(
            "valuPakProgramInstallActionsRemaining",
            "edgerunnerTempsInstallActionsRemaining",
          ),
        ),
      },
      undefined,
      "turn",
    );
}

export function actionDebtDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { action, n, known, say } = facts;
  if (action === "forgo_action")
    return say(
      "forgoDebt",
      { remaining: known(n("corpActionDebtTotalAfter")) },
      undefined,
      "turn",
    );
}
