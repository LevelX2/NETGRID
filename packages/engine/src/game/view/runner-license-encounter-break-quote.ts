import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import type { CardInstanceId, GameState, LegalAction } from "@netgrid/shared";
import { agendaPoints, visibleCorpCard } from "./card-view";
import { witnessKnownAgendaVictory } from "./protected-run-installation-quote";
import {
  installationQuotePrivateBoundaryCrossed,
  projectLegalActionForQuote,
} from "../action-quote-projection";

export function visibleRunnerLicenseEncounterBreakQuote(
  state: GameState,
  action: LegalAction,
  actions: (state: GameState) => LegalAction[],
): LegalAction["runnerLicenseEncounterBreakQuote"] {
  if (
    action.side !== "runner" ||
    state.pendingChoice ||
    state.eventModificationWindow ||
    state.winner
  )
    return;
  const mode =
    action.type === "install_card"
      ? "install"
      : action.type === "start_run"
        ? "start"
        : action.type === "trigger_ability" &&
            action.payload?.runnerAbility === "license_break_encounter"
          ? "break"
          : undefined;
  if (
    !mode ||
    (mode === "break"
      ? state.timingPoint !== "run.encounter_ice"
      : state.timingPoint !== "runner_action.main" || state.run)
  )
    return;
  const sources =
    mode === "start" ? state.runner.rig.resources : [action.source];
  const source = sources.find(
    (id) =>
      engineCardByDefinitionId(state.cardInstances[id]?.definitionId ?? 0)
        ?.engine.runnerLicenseEncounterBreak,
  );
  if (!source) return;
  const sourceDefinitionId = state.cardInstances[source]!.definitionId;
  if (
    mode === "install" &&
    (state.runner.clicks < 2 || !state.runner.grip.includes(source))
  )
    return;
  const target =
    mode === "start"
      ? action.payload?.serverId
      : mode === "break"
        ? state.run?.attackedServerId
        : undefined;
  const have = agendaPoints(state, "runner");
  const forts = state.corp.servers
    .flatMap((server) => {
      if (
        server.kind !== "remote" ||
        (target !== undefined && target !== server.id) ||
        server.root.length !== 1 ||
        !server.ice.length ||
        server.ice.some(
          (id) =>
            !state.cardInstances[id]?.rezzed ||
            !visibleCorpCard(state, id, "runner", "ice").known,
        )
      )
        return [];
      const agenda = visibleCorpCard(state, server.root[0]!, "runner", "root");
      const points = agenda.agendaPoints ?? 0;
      const terminal = have + points >= state.agendaPointsToWin;
      return agenda.known &&
        agenda.type === "agenda" &&
        agenda.definitionId !== undefined &&
        (terminal || (mode === "break" && points >= 2))
        ? [{ server, agenda, terminal }]
        : [];
    })
    .slice(0, 3);
  if (!forts.length) return;
  const stepped = projectLegalActionForQuote(state, action);
  for (const { server, agenda, terminal } of forts) {
    let entry: GameState;
    let origin: GameState;
    if (mode === "install") {
      if (
        stepped.pendingChoice ||
        stepped.run ||
        stepped.winner ||
        stepped.activeSide !== "runner" ||
        installationQuotePrivateBoundaryCrossed(state, stepped, source)
      )
        return;
      const run = actions(stepped).find(
        (a) => a.type === "start_run" && a.payload?.serverId === server.id,
      );
      if (!run) continue;
      origin = stepped;
      entry = projectLegalActionForQuote(stepped, run);
    } else {
      origin = state;
      entry = stepped;
    }
    const verify = (current: GameState, license?: CardInstanceId) =>
      witnessKnownAgendaVictory(
        origin,
        current,
        source,
        server.id,
        agenda.instanceId,
        actions,
        { remaining: 24 },
        0,
        true,
        license,
        !terminal,
      );
    if (verify(mode === "break" ? state : entry) !== undefined) continue;
    const credits = verify(entry, mode === "break" ? undefined : source);
    if (credits === undefined) continue;
    return {
      stateVersion: state.stateVersion,
      actionId: action.actionId,
      mode,
      sourceInstanceId: source,
      sourceDefinitionId,
      targetServerId: server.id,
      agendaDefinitionId: agenda.definitionId!,
      creditsAfterSteal: credits,
      terminal,
    };
  }
}
