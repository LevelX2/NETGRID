import type { EventFacts, EventDraft } from "./event-facts";
import { describeCardChoice } from "./choice-card";
import { describeSetupAndBidChoice } from "./choice-setup-and-bid";
import { describeProgramAndAccessChoice } from "./choice-program-and-access";
import { describeTraceChoice } from "./choice-trace";
import { describePreventionAndRezChoice } from "./choice-prevention-and-rez";
import { describeSearchChoice } from "./choice-search";
import { describeRevealAndRunChoice } from "./choice-reveal-and-run";
import { describeRemainingChoice } from "./choice-remaining";
import {
  describeTimeExpired,
  describeGameCreated,
  describeMandatoryDraw,
  describeTrashResource,
  describeDeclineTrash,
  describeRemoveTag,
  describePurgeVirusCounters,
  describePurgeRunnerVirusCounters,
  describeForgoAction,
  describeMoveToSetAside,
  describeMoveToRemovedFromGame,
  describeReturnFromSetAside,
  describeChangeCardControl,
  describeEndTurn,
  describeSystemAction,
} from "./action-turn";
import {
  describeActivatedCardAbility,
  describeTriggerAbility,
} from "./action-abilities";
import { describeGainCredit, describeDrawCard } from "./action-economy";
import {
  describeInstallCard,
  describePlayOperation,
  describeRepairCard,
  describeAdvanceCard,
  describeScoreAgenda,
} from "./action-cards";
import {
  describeStartRun,
  describeRezCard,
  describeDeclineRez,
  describeContinueRun,
  describeJackOut,
} from "./action-run";
import {
  describePumpBreaker,
  describeBreakSubroutine,
} from "./action-encounter";
import {
  describeAccessCard,
  describeStealAgenda,
  describeTrashAccessedCard,
} from "./action-access";

// Choice conditions can overlap. Apply only the first matching description.
export function describeChoice(facts: EventFacts, item: EventDraft): boolean {
  if (describeCardChoice(facts, item)) return true;
  if (describeSetupAndBidChoice(facts, item)) return true;
  if (describeProgramAndAccessChoice(facts, item)) return true;
  if (describeTraceChoice(facts, item)) return true;
  if (describePreventionAndRezChoice(facts, item)) return true;
  if (describeSearchChoice(facts, item)) return true;
  if (describeRevealAndRunChoice(facts, item)) return true;
  return describeRemainingChoice(facts, item);
}

export function describeAction(facts: EventFacts, item: EventDraft): boolean | void {
  switch (facts.actionType) {
    case "time_expired":
      describeTimeExpired(facts, item);
      break;
    case "game_created":
      describeGameCreated(item);
      break;
    case "resolve_choice":
      return describeChoice(facts, item);
    case "mandatory_draw":
      describeMandatoryDraw(facts, item);
      break;
    case "activated_card_ability":
      describeActivatedCardAbility(facts, item);
      break;
    case "gain_credit":
      describeGainCredit(facts, item);
      break;
    case "draw_card":
      describeDrawCard(facts, item);
      break;
    case "install_card":
      describeInstallCard(facts, item);
      break;
    case "play_event":
    case "play_operation":
      describePlayOperation(facts, item);
      break;
    case "repair_card":
      describeRepairCard(facts, item);
      break;
    case "advance_card":
      describeAdvanceCard(facts, item);
      break;
    case "score_agenda":
      describeScoreAgenda(facts, item);
      break;
    case "start_run":
      describeStartRun(facts, item);
      break;
    case "rez_ice":
    case "rez_card":
      describeRezCard(facts, item);
      break;
    case "decline_rez":
      describeDeclineRez(facts, item);
      break;
    case "pump_breaker":
      describePumpBreaker(facts, item);
      break;
    case "break_subroutine":
      describeBreakSubroutine(facts, item);
      break;
    case "continue_run":
      describeContinueRun(facts, item);
      break;
    case "jack_out":
      describeJackOut(facts, item);
      break;
    case "access_card":
      describeAccessCard(facts, item);
      break;
    case "steal_agenda":
      describeStealAgenda(facts, item);
      break;
    case "trash_accessed_card":
      describeTrashAccessedCard(facts, item);
      break;
    case "trash_resource":
      describeTrashResource(facts, item);
      break;
    case "decline_trash":
      describeDeclineTrash(facts, item);
      break;
    case "remove_tag":
      describeRemoveTag(facts, item);
      break;
    case "purge_virus_counters":
      describePurgeVirusCounters(facts, item);
      break;
    case "purge_runner_virus_counters":
      describePurgeRunnerVirusCounters(facts, item);
      break;
    case "forgo_action":
      describeForgoAction(facts, item);
      break;
    case "move_to_set_aside":
      describeMoveToSetAside(facts, item);
      break;
    case "move_to_removed_from_game":
      describeMoveToRemovedFromGame(facts, item);
      break;
    case "return_from_set_aside":
      describeReturnFromSetAside(facts, item);
      break;
    case "change_card_control":
      describeChangeCardControl(facts, item);
      break;
    case "trigger_ability":
      describeTriggerAbility(facts, item);
      break;
    case "end_turn":
      describeEndTurn(facts, item);
      break;
    default:
      describeSystemAction(facts, item);
      break;
  }
}
