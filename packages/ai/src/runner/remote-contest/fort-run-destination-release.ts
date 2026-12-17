import { isRemoteServerId, type AiDecisionInput } from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import type { RunnerRunTargetEvaluation } from "../../runner-run-target-evaluation";

export const EMPTY_FORT_RELEASE_EVIDENCE =
  "runner_open_empty_fort_releases_persistent_destination_lock";

/** Native, public path to restore normal access: an empty, unprotected fort
 * cannot re-place the counter on access. Never infer a covered ICE line or
 * a profitable follow-up from the hidden contents of another server. */
export function emptyFortRunDestinationRelease(
  input: AiDecisionInput,
  targets: readonly RunnerRunTargetEvaluation[],
) {
  const view = input.playerView;
  if (input.side !== "runner" || view.own.clicks < 2) return;
  const restricted = view.servers.flatMap(
    (server) =>
      server.statuses?.flatMap((status) =>
        status.kind === "run_prohibited" &&
        status.reason === "different_fort_has_persistent_run_lock" &&
        status.permittedServerId !== undefined
          ? [{ server, status }]
          : [],
      ) ?? [],
  );
  const permitted = new Set(
    restricted.map(({ status }) => status.permittedServerId),
  );
  if (permitted.size !== 1) return;
  const id = [...permitted][0];
  const fort = view.servers.find((server) => server.id === id);
  if (
    !fort ||
    !isRemoteServerId(fort.id) ||
    fort.root.length !== 0 ||
    !fort.counterDisplays?.some(
      (counter) => counter.counterType === "jar" && counter.amount === 1,
    )
  )
    return;
  const opensAccessibleCentral = restricted.some(
    ({ server }) =>
      (server.id === "hq"
        ? view.opponent.handCount > 0
        : server.id === "rd" && view.opponent.deckCount > 0) &&
      server.ice.length === 0 &&
      !server.statuses?.some(
        (status) =>
          status.kind === "run_prohibited" &&
          status.reason !== "different_fort_has_persistent_run_lock",
      ),
  );
  if (!opensAccessibleCentral) return;

  const action = input.legalActions.find(
    (a) =>
      a.type === "start_run" &&
      a.source === "basic_action" &&
      a.payload?.serverId === fort.id &&
      a.costs.length === 1 &&
      a.costs[0]?.clicks === 1 &&
      (a.costs[0].credits ?? 0) === 0 &&
      actionMatchesCurrentDecision(input, a),
  );
  const route = targets.find((t) => t.actionId === action?.actionId);
  if (
    !action ||
    !route ||
    route.routeQuote?.reachability !== "guaranteed_access" ||
    route.routeQuote.fundingGap !== 0 ||
    route.routeQuote.effects.length !== 0 ||
    route.routeQuote.conditionalReasons.length !== 0 ||
    (route.routeQuote.conditionalRiskReasons?.length ?? 0) !== 0 ||
    route.pathCost > 0 ||
    route.runStartRedirects?.length ||
    route.prerunReserveQuote?.status === "blocked"
  )
    return;
  return {
    contestId: `remote:${fort.id}`,
    serverId: fort.id,
    purpose: "access" as const,
    knownAgendaThreat: false,
    reachable: true,
    marginalValue: 860,
    evidenceCode: EMPTY_FORT_RELEASE_EVIDENCE,
    preferredRunActionIds: [action.actionId],
  };
}
