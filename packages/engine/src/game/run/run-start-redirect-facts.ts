import type { CardDefinitionId, PlayerView, ServerId } from "@netgrid/shared";
import { corpUtilityImplementationForDefinition } from "../play/corp-operation-resolution";

export function runStartRedirectCostForDefinition(
  definitionId: CardDefinitionId,
): number | undefined {
  const utility = corpUtilityImplementationForDefinition(definitionId);
  return utility?.kind === "start_run_redirect_to_source_fort" &&
    utility.timing === "run_start" &&
    utility.redirectTarget === "source_fort"
    ? utility.cost.credits
    : undefined;
}

export type VisibleRunStartRedirect = {
  sourceCardInstanceId: string;
  sourceDefinitionId: CardDefinitionId;
  targetServerId: Exclude<ServerId, "new_remote">;
  costCredits: number;
};

/** Public possibilities before the start action. Total Corp credits are an
 * upper bound; the live window binds the payable pool and rechecks eligibility
 * after the start action. Hidden or later reactions are not projected here. */
export function visibleRunStartRedirects(
  view: PlayerView,
  originalServerId: string,
): VisibleRunStartRedirect[] {
  if (view.side !== "runner") return [];
  return view.servers.flatMap((server) => {
    if (
      // PlayerView exposes the Archives discard piles as this server's root.
      server.id === "archives" ||
      server.id === originalServerId ||
      server.statuses?.some(
        (status) =>
          status.kind === "run_prohibited" &&
          status.reason ===
            "required_corp_activity_during_latest_corp_turn_missing",
      )
    )
      return [];

    return server.root.flatMap((card) => {
      if (!card.known || !card.rezzed || card.definitionId === undefined)
        return [];
      const costCredits = runStartRedirectCostForDefinition(card.definitionId);
      return costCredits !== undefined && costCredits <= view.opponent.credits
        ? [
            {
              sourceCardInstanceId: card.instanceId,
              sourceDefinitionId: card.definitionId,
              targetServerId: server.id,
              costCredits,
            },
          ]
        : [];
    });
  });
}
