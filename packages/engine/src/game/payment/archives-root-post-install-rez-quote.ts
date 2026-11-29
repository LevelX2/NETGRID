import type {
  CardInstanceId,
  CorpArchivesRootInstallQuote,
  GameState,
  ServerId,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { nextCanonicalRemoteServerId } from "../state/remote-server-id";
import { quoteCorpRootRezCost } from "./corp-rez-cost";
import { installedRootRezCreditOutcomeFacts } from "./root-rez-credit-outcome";

/** Cost projection for an already legal, ordinary Archives root placement.
 * This is no future action and no predicted install outcome. Lifecycle/RNG and
 * mandatory-rez installations stay incomplete; live rez uses the actual board. */
export function projectArchivesRootPostInstallRezCost(
  state: GameState,
  cardId: CardInstanceId,
  targetServerId: ServerId,
  mandatoryRezOnInstall: boolean,
): Pick<
  CorpArchivesRootInstallQuote,
  "normalRezCostQuote" | "normalRezCreditOutcome"
> {
  const binding = {
    context: "post_install" as const,
    cardId,
    targetServerId,
    expiresAtStateVersion: state.stateVersion,
  };
  const incomplete = {
    normalRezCostQuote: { ...binding, complete: false as const },
  };
  const instance = state.cardInstances[cardId];
  const definition = instance && CARD_DEFINITIONS_BY_ID[instance.definitionId];
  const implementation =
    definition && cardImplementationForDefinitionId(definition.id);
  const existing = state.corp.servers.find(
    (server) => server.id === targetServerId,
  );
  const serverId =
    targetServerId === "new_remote"
      ? nextCanonicalRemoteServerId(state.corp.servers)
      : existing?.id;
  if (
    !instance ||
    instance.owner !== "corp" ||
    instance.controller !== "corp" ||
    !instance.faceup ||
    instance.zone.side !== "corp" ||
    instance.zone.zone !== "archives" ||
    !state.corp.archives.includes(cardId) ||
    !definition ||
    (definition.type !== "asset" && definition.type !== "upgrade") ||
    !Number.isSafeInteger(definition.rezCost) ||
    definition.rezCost! < 0 ||
    !serverId ||
    mandatoryRezOnInstall ||
    (implementation?.lifecycle?.on_install?.length ?? 0) > 0 ||
    (state.purgeableRunnerVirusCounters?.corp?.doom ?? 0) > 0
  )
    return incomplete;
  const projected: GameState = {
    ...state,
    corp: {
      ...state.corp,
      archives: state.corp.archives.filter((id) => id !== cardId),
      servers:
        targetServerId === "new_remote"
          ? [
              ...state.corp.servers,
              {
                id: serverId,
                kind: "remote",
                label: `Remote ${serverId.slice(1)}`,
                ice: [],
                root: [cardId],
              },
            ]
          : state.corp.servers.map((server) =>
              server.id === serverId
                ? { ...server, root: [...server.root, cardId] }
                : server,
            ),
    },
    cardInstances: {
      ...state.cardInstances,
      [cardId]: {
        ...instance,
        rezzed: false,
        faceup: false,
        zone: { side: "corp", zone: "serverRoot", serverId },
      },
    },
  };
  const quote = quoteCorpRootRezCost(projected, cardId);
  const agendaPoints =
    quote.publicPayload.agendaPointCost === undefined
      ? 0
      : quote.publicPayload.agendaPointCost;
  if (
    typeof agendaPoints !== "number" ||
    !Number.isSafeInteger(agendaPoints) ||
    agendaPoints < 0 ||
    !Number.isSafeInteger(quote.finalCredits) ||
    quote.finalCredits < 0
  )
    return incomplete;
  const outcome = installedRootRezCreditOutcomeFacts(
    projected,
    cardId,
    quote.finalCredits,
  );
  return {
    normalRezCostQuote: {
      ...binding,
      complete: true,
      projectedServerId: serverId,
      costKind: "fixed",
      baseCredits: quote.baseCredits,
      finalCredits: quote.finalCredits,
      mandatoryAdditionalCosts: { agendaPoints },
    },
    ...(outcome ? { normalRezCreditOutcome: outcome } : {}),
  };
}
