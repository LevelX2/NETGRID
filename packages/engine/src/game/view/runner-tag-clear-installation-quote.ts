import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import type { GameState, LegalAction } from "@netgrid/shared";
import { definitionFor } from "../state/card-server-lookup";
import {
  installationQuotePrivateBoundaryCrossed,
  projectLegalActionForQuote,
} from "../action-quote-projection";

/** Only certify an installation and a real current activation that remove all
 * observed tags this turn. Do not cross an unresolved choice or private draw. */
export function visibleRunnerTagClearInstallationQuote(
  state: GameState,
  install: LegalAction,
  actions: (state: GameState) => LegalAction[],
): LegalAction["runnerTagClearInstallationQuote"] {
  if (
    install.type !== "install_card" ||
    install.side !== "runner" ||
    state.timingPoint !== "runner_action.main" ||
    state.pendingChoice ||
    state.run ||
    state.runner.clicks < 2 ||
    state.runner.tags <= 0 ||
    !state.runner.grip.includes(install.source)
  )
    return;
  const inst = state.cardInstances[install.source];
  const model = inst && engineCardByDefinitionId(inst.definitionId);
  if (
    !model?.engine.abilities?.some(
      (a) =>
        a.kind === "activated" &&
        a.effects.length === 1 &&
        a.effects[0]?.kind === "remove_tags" &&
        (a.effects[0].mode === "all" ||
          (a.effects[0].mode === "amount" &&
            (a.effects[0].amount ?? 0) >= state.runner.tags)),
    ) ||
    !definitionFor(state, install.source).subtypes.includes("license")
  )
    return;

  const paid = projectLegalActionForQuote(state, install);
  if (
    !paid.runner.rig.resources.includes(install.source) ||
    paid.pendingChoice ||
    paid.winner ||
    paid.run ||
    paid.activeSide !== "runner" ||
    paid.timingPoint !== "runner_action.main" ||
    paid.runner.tags !== state.runner.tags ||
    installationQuotePrivateBoundaryCrossed(state, paid, install.source)
  )
    return;
  const choices = actions(paid).filter(
    (a) =>
      a.type === "activated_card_ability" &&
      a.source === install.source &&
      a.abilityRef &&
      a.payload?.cardImplementationEffectKind === "remove_tags" &&
      (a.payload?.cardImplementationTagMode === "all" ||
        a.payload?.cardImplementationTagAmount === state.runner.tags),
  );
  return choices
    .flatMap((a) => {
      const done = projectLegalActionForQuote(paid, a);
      if (
        done.pendingChoice ||
        done.run ||
        done.winner ||
        done.runner.tags !== 0 ||
        installationQuotePrivateBoundaryCrossed(paid, done, install.source)
      )
        return [];
      return [
        {
          stateVersion: state.stateVersion,
          installActionId: install.actionId,
          sourceDefinitionId: model.cardDefinitionId,
          activationAbilityId: a.abilityRef!.sourceAbilityId,
          removableTags: state.runner.tags,
          totalClickCost: state.runner.clicks - done.runner.clicks,
          totalCreditCost: state.runner.credits - done.runner.credits,
        },
      ];
    })
    .sort(
      (a, b) =>
        a.totalCreditCost - b.totalCreditCost ||
        a.totalClickCost - b.totalClickCost ||
        a.activationAbilityId - b.activationAbilityId,
    )[0];
}
