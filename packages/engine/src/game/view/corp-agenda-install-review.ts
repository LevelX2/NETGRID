import {
  isRemoteServerId,
  type GameState,
  type LegalAction,
} from "@netgrid/shared";
import { maxHandSize } from "../../ability-engine/effective-values";
import { isConcealedRunnerResource } from "../../mechanics/concealed-runner-resource-state";
import { runnerInstalledCardIds } from "../../mechanics/runner-installed-cards";
import { corpCreditGainDebtRemaining } from "../economy/credit-gain";
import { visibleSpecialZones } from "./card-view";
import { concealedReferenceProjection } from "./concealed-references";
import type { KnownCards } from "./corp-projection-support";
import { visibleInstalledRootCard } from "./player-view-projection";

/** Select the contract before projecting any cards. The transition has
 * already run natively. Exchanges, nonstandard payments, discards and
 * response windows need the full board. */
export function ordinaryAgendaTarget(
  before: GameState,
  action: LegalAction,
  after: GameState,
) {
  const cost = action.costs[0];
  if (
    action.type !== "install_card" ||
    action.payload?.placement !== "root" ||
    action.payload.rootReplacement ||
    action.payload.rootDepartureDrawCount ||
    action.choiceRequirements?.length ||
    action.costs.length !== 1 ||
    cost?.clicks !== 1 ||
    Object.keys(cost).length !== 1 ||
    before.corpTemporaryInstallRezCredits ||
    after.corpTemporaryInstallRezCredits ||
    after.activeObligationDebtCount ||
    corpCreditGainDebtRemaining(after) ||
    after.run ||
    after.activeSide !== "corp" ||
    after.timingPoint !== "corp_action.main" ||
    after.corp.clicks !== before.corp.clicks - 1 ||
    after.corp.credits !== before.corp.credits ||
    after.corp.archives.length !== before.corp.archives.length ||
    after.corp.hq.length !== before.corp.hq.length - 1 ||
    after.corp.hq.includes(action.source) ||
    after.corp.hq.length > maxHandSize(after, "corp")
  )
    return;
  const card = after.cardInstances[action.source];
  if (
    !card ||
    card.rezzed ||
    card.faceup ||
    card.zone.side !== "corp" ||
    card.zone.zone !== "serverRoot"
  )
    return;
  const target = card.zone.serverId;
  if (
    isRemoteServerId(target) &&
    (action.payload.serverId === "new_remote"
      ? !before.corp.servers.some((s) => s.id === target)
      : action.payload.serverId === target) &&
    after.corp.servers.some(
      (s) => s.id === target && s.root.includes(action.source),
    )
  )
    return target;
}

/** Identity projection for the Corp main phase. Keep the same visible
 * roster as visibleCards, including public slots and stolen agendas.
 * Archives.root displays the pile, not archivesInstalledRoot. */
export function installationKnowledge(
  state: GameState,
  project: ReturnType<typeof concealedReferenceProjection>,
): KnownCards {
  const { corp, runner } = state;
  const ids = [
    corp.identity,
    runner.identity,
    ...corp.hq,
    ...corp.archives,
    ...corp.scoreArea,
    ...runner.scoreArea,
    ...runnerInstalledCardIds(state).filter(
      (id) => !isConcealedRunnerResource(state, id),
    ),
    ...runner.heap,
  ];
  for (const server of corp.servers) {
    ids.push(...server.ice);
    if (server.id !== "archives") ids.push(...server.root);
  }
  const names = project(ids);
  const known = new Map(
    ids.map(
      (id, i) => [names[i]!, state.cardInstances[id]!.definitionId] as const,
    ),
  );
  const zones = visibleSpecialZones(state, "corp");
  for (const card of project([...zones.setAside, ...zones.removedFromGame]))
    if (card.known) known.set(card.instanceId, card.definitionId!);
  return known;
}

export function projectOrdinaryInstallation(
  after: GameState,
  action: LegalAction,
  target: NonNullable<ReturnType<typeof ordinaryAgendaTarget>>,
  actions: readonly LegalAction[],
  before: KnownCards,
) {
  const project = concealedReferenceProjection(after, "corp");
  const known = installationKnowledge(after, project);
  for (const [id, definition] of known)
    if (before.get(id) !== definition) return;
  const agenda = visibleInstalledRootCard(
    after,
    action.source,
    target,
    "corp",
    actions,
  );
  return {
    known,
    installation: {
      stateVersion: after.stateVersion,
      agenda: project(agenda),
      hqIds: [...after.corp.hq],
      own: { credits: after.corp.credits, clicks: after.corp.clicks },
    },
  };
}
