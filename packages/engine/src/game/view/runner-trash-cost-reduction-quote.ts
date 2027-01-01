import { actionClickCost, actionCreditCost } from "../../mechanics/action-cost";
import {
  engineCardByDefinitionId,
  runnerTrashCostReduction,
} from "@netgrid/cards/engine";
import type {
  GameState,
  LegalAction,
  RunnerTrashCostReductionQuote,
} from "@netgrid/shared";
import { quoteTrashCostWithResolvedContributions } from "../../ability-engine/trash-cost-modifiers";
import { definitionFor } from "../state/card-server-lookup";
import { visibleCorpCard } from "./card-view";
import {
  installationQuotePrivateBoundaryCrossed,
  projectLegalActionForQuote,
} from "../action-quote-projection";

/** The normal install transition owns payment, installed state and any responses. */
export function visibleRunnerTrashCostReductionQuote(
  state: GameState,
  action: LegalAction,
): RunnerTrashCostReductionQuote | undefined {
  if (
    action.side !== "runner" ||
    action.type !== "install_card" ||
    state.run ||
    state.pendingChoice ||
    state.timingPoint !== "runner_action.main"
  )
    return;
  const source = state.cardInstances[action.source];
  if (
    !source ||
    source.zone.zone !== "grip" ||
    !state.runner.grip.includes(action.source) ||
    !engineCardByDefinitionId(source.definitionId)?.engine.modifiers?.some(
      (rule) => runnerTrashCostReduction(rule),
    )
  )
    return;
  const binding = {
    schemaVersion: 1 as const,
    actionId: action.actionId,
    stateVersion: state.stateVersion,
    sourceCardInstanceId: source.instanceId,
    sourceDefinitionId: source.definitionId,
    assumption: "native_source_install_then_public_installed_targets" as const,
  };
  const unknown = (): RunnerTrashCostReductionQuote => ({
    ...binding,
    complete: false,
    reason: "installation_response_required",
  });
  if (
    action.choiceRequirements?.length ||
    action.payload?.runnerProgramTrashBeforeInstall ||
    action.costs.some((cost) =>
      Object.keys(cost).some((key) => key !== "credits" && key !== "clicks"),
    )
  )
    return unknown();
  const prepared = projectLegalActionForQuote(state, action);
  if (
    prepared.pendingChoice ||
    prepared.eventModificationWindow ||
    prepared.winner ||
    !Object.values(prepared.runner.rig).flat().includes(source.instanceId) ||
    Object.values(state.runner.rig)
      .flat()
      .some((id) => !Object.values(prepared.runner.rig).flat().includes(id)) ||
    installationQuotePrivateBoundaryCrossed(state, prepared, action.source)
  )
    return unknown();
  const receivers = state.corp.servers.flatMap((server) =>
    server.root.flatMap((id) => {
      const visible = visibleCorpCard(state, id, "runner", "root");
      const definition = definitionFor(state, id);
      if (
        !visible.known ||
        !["asset", "upgrade"].includes(definition.type) ||
        typeof definition.trashCost !== "number" ||
        !prepared.corp.servers
          .find((candidate) => candidate.id === server.id)
          ?.root.includes(id)
      )
        return [];
      const before = quoteTrashCostWithResolvedContributions(
        state,
        id,
        definition,
        definition.trashCost,
        [],
      );
      const after = quoteTrashCostWithResolvedContributions(
        prepared,
        id,
        definition,
        definition.trashCost,
        [],
      );
      return after.totalCost < before.totalCost
        ? [
            {
              cardId: visible.instanceId,
              definitionId: definition.id,
              serverId: server.id,
              beforeCredits: before.totalCost,
              afterCredits: after.totalCost,
            },
          ]
        : [];
    }),
  );
  return {
    ...binding,
    complete: true,
    sourceCost: {
      clicks: actionClickCost(action),
      credits: actionCreditCost(action),
    },
    creditsAfterInstall: prepared.runner.credits,
    clicksAfterInstall: prepared.runner.clicks,
    receivers,
  };
}
