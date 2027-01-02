import {
  CORP_AGENDA_INSTALL_RISK_VERSION,
  type CorpAgendaInstallRiskProjection,
  type CorpAgendaInstallReview,
  type GameState,
  type LegalAction,
} from "@netgrid/shared";
import { projectCorpActionRisk, projectAgendaInstallReview } from "./corp-action-risk-projection";
import { agendaInstallIce, type AgendaInstallIce } from "./agenda-install-ice";
import { cardsKnownToCorp, type KnownCards } from "./corp-projection-support";
import { definitionFor } from "../state/card-server-lookup";

/** Called outside action enumeration. Reuses validation, payment, installation,
 * replacement and lifecycle owners; never exports a GameState or unseen draw. */
export function quoteCorpAgendaInstallRisk(
  state: GameState,
  action: LegalAction,
): CorpAgendaInstallRiskProjection | undefined {
  return projectInstall(state, action);
}

/** Evaluate the current offers together without exposing an engine state
 * or a reusable cache to the caller. Each action keeps its own binding. */
export function quoteCorpAgendaInstallRisks(
  state: GameState,
  actions: readonly LegalAction[],
): ReadonlyMap<LegalAction, CorpAgendaInstallRiskProjection> {
  return collectInstalls(state, actions, (s, a, known, ice) => projectInstall(s, a, known, ice));
}

/** For private position reviews only. A live or stored decision always
 * uses quoteCorpAgendaInstallRisks, with both complete boards. */
export function quoteCorpAgendaInstallReviews(
  state: GameState,
  actions: readonly LegalAction[],
): ReadonlyMap<LegalAction, CorpAgendaInstallReview> {
  return collectInstalls(state, actions, (state, action, known, ice) =>
    projectInstall(state, action, known, ice, true),
  );
}

function collectInstalls<T>(
  state: GameState,
  actions: readonly LegalAction[],
  project: (state: GameState, action: LegalAction, known: KnownCards, ice?: AgendaInstallIce) => T | undefined,
): ReadonlyMap<LegalAction, T> {
  const results = new Map<LegalAction, T>();
  if (!actions.length) return results;
  const known = cardsKnownToCorp(state);
  const rows = new Map<string, AgendaInstallIce>();
  for (const action of actions) {
    let ice = rows.get(action.source);
    if (!ice && actions.length > 1) {
      ice = agendaInstallIce(state, action.source);
      rows.set(action.source, ice);
    }
    const projection = project(state, action, known, ice);
    if (projection) results.set(action, projection);
  }
  return results;
}

function projectInstall(
  state: GameState,
  action: LegalAction,
  known?: KnownCards,
  agendaIce?: AgendaInstallIce,
): CorpAgendaInstallRiskProjection | undefined;
function projectInstall(
  state: GameState,
  action: LegalAction,
  known: KnownCards,
  agendaIce: AgendaInstallIce | undefined,
  review: true,
): CorpAgendaInstallReview | undefined;
function projectInstall(
  state: GameState,
  action: LegalAction,
  known?: KnownCards,
  agendaIce?: AgendaInstallIce,
  review = false,
): CorpAgendaInstallReview | undefined {
  if (
    action.side !== "corp" ||
    action.type !== "install_card" ||
    action.payload?.placement !== "root" ||
    !state.corp.hq.includes(action.source) ||
    definitionFor(state, action.source).type !== "agenda"
  )
    return undefined;
  const nativeProjection = review && known
    ? projectAgendaInstallReview(state, action, known, agendaIce)
    : projectCorpActionRisk(state, action, "risk", known, agendaIce ? { agendaIce } : {});
  const binding = {
    schemaVersion: CORP_AGENDA_INSTALL_RISK_VERSION,
    stateVersion: state.stateVersion,
    actionId: action.actionId,
    agendaCardId: action.source,
    targetServerId: String(action.payload.serverId),
  };
  if (!nativeProjection || action.expiresAtStateVersion !== state.stateVersion ||
      nativeProjection.stateVersion !== state.stateVersion || nativeProjection.actionId !== action.actionId)
    return { ...binding, complete: false, reason: "invalid_action_binding" };
  if (!nativeProjection.complete)
    return {
      ...binding,
      complete: false,
      reason: nativeProjection.reason === "native_action_rejected"
        ? "native_installation_rejected" : nativeProjection.reason,
    };
  const serverId = "installation" in nativeProjection
    ? nativeProjection.projectedServerId
    : nativeProjection.projectedView.servers.find(
        (item) => item.root.some((card) => card.instanceId === action.source),
      )?.id;
  if (
    !serverId ||
    (binding.targetServerId !== "new_remote" &&
      serverId !== binding.targetServerId)
  )
    return {
      ...binding,
      complete: false,
      reason: "installation_did_not_remain_at_target",
    };
  const window = nativeProjection.runnerWindow;
  const views = window.complete
    ? [window.projectedView]
    : window.publicReserveTrade?.alternatives.map((branch) => branch.projectedView) ?? [];
  if (views.some((view) =>
      !view.servers.some((item) => item.id === serverId &&
        item.root.some((card) => card.instanceId === action.source))))
    return { ...binding, complete: false, reason: "installation_did_not_remain_at_target" };
  if ("installation" in nativeProjection) return nativeProjection;
  return {
    ...binding,
    complete: true,
    projectedServerId: serverId,
    projectedView: nativeProjection.projectedView,
    runnerWindow: nativeProjection.runnerWindow,
  };
}
