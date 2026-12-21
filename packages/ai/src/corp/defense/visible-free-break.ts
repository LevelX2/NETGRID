import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import type { AiDecisionInput } from "@netgrid/shared";
import { decisionDerivedValue } from "../../decision-derived-cache";
import { visibleBreakerStrengthPayment } from "../../run-analysis/visible-breaker-strength-payment";
import {
  visibleFortPassProtection,
  icebreakerStrengthMeetsRequirement,
  visibleBreakerEncounterQuote,
} from "@netgrid/engine";
import type { VisibleCard, VisibleEffectiveIceRunQuote } from "@netgrid/shared";

import { currentCorpPlaybook } from "../../corp-deck-playbook";
/** Reviewed fast advance can search without a stopper after the rig
 * demonstrably neutralizes the installed defense. No prospective draw is valued. */
export function corpFastAdvanceRace(input: AiDecisionInput) {
  return (
    currentCorpPlaybook(input)?.raceAfterFreePass === true &&
    installedDefenseFreelyPassable(input)
  );
}

/** Only change posture when every current layer has a public answer.
 * A second layer can change the first one, so require a separate proof there. */
export function installedDefenseFreelyPassable(
  input: AiDecisionInput,
): boolean {
  return decisionDerivedValue(input, installedDefenseFreelyPassable, () => {
    const { servers, opponent, stateVersion } = input.playerView;
    const rig = opponent.rig;
    if (
      !rig ||
      rig.some((c) => !c.known) ||
      !servers.some((s) => s.ice.some((c) => c.rezzed))
    )
      return false;
    return servers.every((server) => {
      if (!server.ice.length) return true;
      if (server.ice.length !== 1 || !noIndependentPassDefense(server))
        return false;
      const ice = server.ice[0]!;
      if (ice.maintenance) return false;
      if (ice.rezzed)
        return (
          !!ice.effectiveRunQuote &&
          hasFreePublicBreak(ice, ice.effectiveRunQuote, rig)
        );
      const post = ice.effectivePostRezRunQuote;
      return (
        post?.complete === true &&
        post.context === "installed_post_rez" &&
        post.cardId === ice.instanceId &&
        post.iceDefinitionId === ice.definitionId &&
        post.expiresAtStateVersion === stateVersion &&
        post.targetServerId === server.id &&
        post.projectedServerId === server.id &&
        !post.paidEncounterDefense &&
        !post.creditGainOnRez &&
        hasFreePublicBreak(ice, post.effectiveRunQuote, rig)
      );
    });
  });
}

export function noIndependentPassDefense(
  server: AiDecisionInput["playerView"]["servers"][number],
) {
  return visibleInstalledRoot(server).every((c) => {
    if (!c.rezzed) return true;
    const pass = visibleFortPassProtection(c);
    return pass.complete && pass.kind !== "end_run_on_pass";
  });
}

/** Sufficient proof for a single encounter. The same public breaker has
 * a costless, state-preserving answer for every subroutine on every roll. */
export function hasFreePublicBreak(
  ice: Pick<VisibleCard, "instanceId" | "definitionId" | "subtypes" | "known">,
  quote: VisibleEffectiveIceRunQuote,
  rig: readonly VisibleCard[],
) {
  const strength = quote.encounterStrength ?? quote.effectiveStrength;
  if (
    !ice.known ||
    !ice.definitionId ||
    quote.iceInstanceId !== ice.instanceId ||
    quote.iceDefinitionId !== ice.definitionId ||
    !Number.isSafeInteger(strength) ||
    !quote.subroutines.length ||
    quote.conditionalEncounterEffects?.length ||
    quote.conditionalIcebreakerStrength ||
    quote.preparedIceEncounter ||
    quote.breakSubroutineAdditionalCostPerSubroutine ||
    quote.subroutines.some((subroutine) => subroutine.additionalBreakCost) ||
    quote.installedCardEncounter
  )
    return false;
  return rig.some((b) => {
    if (
      !b.known ||
      !b.definitionId ||
      !b.rezzed ||
      b.maintenance ||
      b.controller !== "runner" ||
      b.type !== "program" ||
      !b.subtypes?.includes("icebreaker") ||
      b.strength === undefined
    )
      return false;
    const encounter = visibleBreakerEncounterQuote({
      breakerDefinitionId: b.definitionId,
      breakerInstanceId: b.instanceId,
      breakerStrength: b.strength,
      ...(b.selectedTargetCardId
        ? { selectedTargetCardId: b.selectedTargetCardId }
        : {}),
      ...(b.selectedSubtype ? { selectedSubtype: b.selectedSubtype } : {}),
      ...(b.randomRunStrengthState
        ? { randomRunStrengthState: b.randomRunStrengthState }
        : {}),
      iceDefinitionId: ice.definitionId!,
      iceInstanceId: ice.instanceId,
      ...(ice.subtypes ? { iceSubtypes: ice.subtypes } : {}),
      iceGeometry: quote.iceGeometry,
      subroutines: quote.subroutines,
    });
    if (
      !encounter ||
      !Number.isSafeInteger(encounter.effectiveStrength) ||
      encounter.stateChangesAfterUse.length ||
      encounter.coverageStatus !== "full"
    )
      return false;
    const roll = encounter.randomRunStrength;
    const minimum = visibleBreakerStrengthPayment(
      encounter,
      strength,
      "minimum_roll",
    ).effectiveStrength;
    return quote.subroutines.every((_, index) =>
      encounter.breakOptions.some(
        (option) =>
          option.creditCost === 0 &&
          option.maximumSubroutinesPerUse > 0 &&
          !option.consequences.length &&
          option.breakableSubroutineIndexes.includes(index) &&
          !(
            option.strengthRequirement === "equal" &&
            roll?.status === "unresolved"
          ) &&
          icebreakerStrengthMeetsRequirement(
            minimum,
            strength,
            option.strengthRequirement,
          ),
      ),
    );
  });
}
