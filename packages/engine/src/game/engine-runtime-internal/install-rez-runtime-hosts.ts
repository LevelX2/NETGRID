import {
  type CardInstanceId,
  type CorpServer,
  type GameState,
} from "@netgrid/shared";
import {
  canInstallCorpRootCardInServer,
  corpRootAgendaOrNodeCapacityInServer,
} from "../install/corp-root-placement";
import { definitionFor } from "../state/card-server-lookup";
import { rezCard as executeRezCard } from "../rez/rez-card";
import { passCorpRunRootRezWindow } from "../run/run-rez-window";
import { passApproachedIce } from "../run/run-movement";
import { type RezActionExecutionHost } from "../rez/rez-action-execution";
import type { RuntimeDeps } from "./runtime-shared";

export function createInstallRezRuntimeHosts(
  deps: RuntimeDeps,
): import("./install-rez-runtime-port").InstallRezRuntimePort {
  function corpRegionUpgradeIdsInServer(
    state: GameState,
    server: CorpServer,
  ): CardInstanceId[] {
    return server.root
      .filter((cardId) => {
        const definition = definitionFor(state, cardId);
        return (
          definition.type === "upgrade" &&
          deps.cardHasSubtype(definition, "region")
        );
      })
      .sort();
  }

  function rezActionExecutionHost(state: GameState): RezActionExecutionHost {
    return {
      rez: {
        executeRezCard: (cardId, rootRez, legalAction) =>
          executeRezCard(deps.rezCardHost(state), cardId, rootRez, legalAction),
        expireScoredAgendaInstallRezCreditAbilities: () =>
          deps.expireScoredAgendaInstallRezCreditAbilities(state),
      },
      run: {
        passCorpRunRootRezWindow: (legalAction) =>
          passCorpRunRootRezWindow(
            deps.runRezWindowHostForState(state),
            legalAction,
          ),
        passApproachedIce: (legalAction) =>
          passApproachedIce(deps.runMovementHostForState(state), legalAction),
      },
    };
  }

  return {
    canInstallCorpRootCardInServer,
    corpRootAgendaOrNodeCapacityInServer,
    corpRegionUpgradeIdsInServer,
    rezActionExecutionHost,
  };
}
