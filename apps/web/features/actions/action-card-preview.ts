import {
  isCardDefinitionId,
  type CardDefinitionId,
  type PublicGameEvent,
} from "@netgrid/shared";
import { eventActionType } from "./local-action-sounds";

// Only these actions identify the acting card in cardDefinitionId.
// Access, trash and choice events can use the same field for a target.
export function actionCardSource(
  event: PublicGameEvent,
): CardDefinitionId | undefined {
  const p = event.publicPayload;
  if (
    p.sourceVisibility === "redacted" ||
    p.hiddenRunnerResourceInstall === true
  )
    return;
  const action = eventActionType(event);
  const redaction = p.redactedKind ?? p.visibility?.redactedKind;
  // Face-up root installs retain the generic Corp install redaction.
  if (action === "install_card" && p.actor === "corp")
    return p.corpRootExposedOnInstall && isCardDefinitionId(p.cardDefinitionId)
      ? p.cardDefinitionId
      : undefined;
  if (redaction && redaction !== "hidden_zone") return;
  if (p.abilityId === "decline_optional_bonus_run") return;
  const source = p.sourceDefinitionId;
  switch (action) {
    case "play_event":
    case "play_operation":
    case "install_card":
    case "rez_card":
    case "rez_ice":
    case "score_agenda":
    case "activated_card_ability":
    case "trigger_ability":
    case "gain_credit":
    case "remove_tag":
    case "pump_breaker":
    case "break_subroutine": {
      const id = source ?? p.cardDefinitionId;
      return isCardDefinitionId(id) ? id : undefined;
    }
    case "start_run":
    case "continue_run":
      return isCardDefinitionId(source) &&
        (p.abilityId || p.subroutineIndex !== undefined)
        ? source
        : undefined;
  }
}

export function latestActionCard(events: readonly PublicGameEvent[]) {
  for (let i = events.length - 1; i >= 0; i--) {
    const source = actionCardSource(events[i]!);
    if (source !== undefined) return source;
  }
}
