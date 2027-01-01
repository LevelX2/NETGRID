import { actionClickCost, actionCreditCost } from "../../mechanics/action-cost";
import type { GameState, LegalAction } from "@netgrid/shared";
import type { RunnerInstallationRewardOption } from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { maxHandSize } from "../../ability-engine/effective-values";
import { runnerDirectDrawProjectionPayload } from "../../ability-engine/runner-draw-projection";
import { captureRunnerInstallationOrigin } from "../install/runner-installation-origin";
import {
  projectLegalActionForQuote,
  installationQuotePrivateBoundaryCrossed,
} from "../action-quote-projection";
import { isInstalledRunnerCard } from "../../mechanics/maintenance-state";

export function visibleRunnerInstallationRewardQuote(
  state: GameState,
  action: LegalAction,
  offers: (state: GameState) => LegalAction[],
): LegalAction["runnerInstallationRewardQuote"] {
  if (
    action.side !== "runner" ||
    action.type !== "install_card" ||
    state.pendingChoice ||
    state.run ||
    state.timingPoint !== "runner_action.main"
  )
    return;
  const source = state.cardInstances[action.source];
  if (!source) return;
  const setup = !!cardImplementationForDefinitionId(source.definitionId)
    ?.runnerInstallationReward;
  const qualifying = (s: GameState, a: LegalAction) => {
    const card = s.cardInstances[a.source];
    const definition = card && CARD_DEFINITIONS_BY_ID[card.definitionId];
    return (
      a.type === "install_card" &&
      a.side === "runner" &&
      definition &&
      ["program", "hardware"].includes(definition.type) &&
      captureRunnerInstallationOrigin(s, a.source).origin !== "other"
    );
  };
  if (
    !setup &&
    (!qualifying(state, action) ||
      !Object.values(state.cardInstances).some(
        (card) =>
          card.controller === "runner" &&
          card.faceup &&
          card.rezzed &&
          !card.maintenance &&
          isInstalledRunnerCard(state, card.instanceId) &&
          cardImplementationForDefinitionId(card.definitionId)
            ?.runnerInstallationReward,
      ))
  )
    return;
  const binding = {
    schemaVersion: 1 as const,
    actionId: action.actionId,
    stateVersion: state.stateVersion,
    sourceCardInstanceId: action.source,
    mode: setup
      ? ("install_reward_source" as const)
      : ("qualifying_install" as const),
    assumption: "other_optional_rewards_declined" as const,
  };
  if (state.firstRunnerReinstallationThisTurn?.turnSerial === state.turnSerial)
    return { ...binding, complete: true, options: [] };
  const unknown = () => ({
    ...binding,
    complete: false as const,
    reason: "installation_response_required" as const,
  });
  const prepared = setup ? projectLegalActionForQuote(state, action) : state;
  if (
    prepared.pendingChoice ||
    prepared.eventModificationWindow ||
    prepared.winner ||
    (setup &&
      installationQuotePrivateBoundaryCrossed(state, prepared, action.source))
  )
    return unknown();
  const candidates = setup
    ? offers(prepared).filter((a) => qualifying(prepared, a))
    : [action];
  if (candidates.length > 32)
    return {
      ...binding,
      complete: false,
      reason: "preparation_budget_exhausted",
    };
  const options: RunnerInstallationRewardOption[] = [];
  let interrupted = false;
  for (const candidate of candidates) {
    const paid = projectLegalActionForQuote(prepared, candidate);
    const pending = paid.pendingRunnerInstallationRewards;
    if (
      paid.winner ||
      paid.eventModificationWindow ||
      (paid.pendingChoice &&
        paid.pendingChoice.source !==
          "installation.first_reinstallation_draw") ||
      installationQuotePrivateBoundaryCrossed(
        prepared,
        paid,
        candidate.source,
      ) ||
      !pending
    ) {
      interrupted = true;
      continue;
    }
    const receipt = paid.firstRunnerReinstallationThisTurn!;
    for (const reward of pending.remaining) {
      if (setup && reward.sourceCardId !== action.source) continue;
      const { runnerDrawProjectionSchemaVersion, ...draw } =
        runnerDirectDrawProjectionPayload(paid, [reward.amount]);
      options.push({
        targetCardId: candidate.source,
        rewardSourceCardId: reward.sourceCardId,
        rewardSourceDefinitionId: reward.sourceDefinitionId,
        origin: receipt.origin,
        amount: reward.amount,
        installCost: {
          clicks: actionClickCost(candidate),
          credits: actionCreditCost(candidate),
        },
        creditsAfterInstall: paid.runner.credits,
        clicksAfterInstall: paid.runner.clicks,
        handCountAfterInstall: paid.runner.grip.length,
        handLimitAfterInstall: maxHandSize(paid, "runner"),
        draw: { schemaVersion: runnerDrawProjectionSchemaVersion, ...draw },
      });
    }
  }
  return interrupted && !options.length
    ? unknown()
    : { ...binding, complete: true, options };
}
