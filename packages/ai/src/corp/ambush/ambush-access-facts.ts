import type { AiDecisionInput, VisibleCard } from "@netgrid/shared";
import { isRemoteServerId } from "@netgrid/shared";
import { decisionDerivedValue } from "../../decision-derived-cache";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
import { runnerEffectsDamagePreventionTypes } from "../../runner-canonical-hint-semantics";
import {
  accessEffectsInZone,
  activeAccessEffects,
} from "../../runtime/corp-access-effects";
import {
  projectKnownCorpCardAccessEffect,
  type KnownCorpCardAccessEffectProjection,
} from "../../runtime/known-corp-card-access-effect-projection";

export function accessInstallPreparation(
  input: AiDecisionInput,
  source: VisibleCard,
  action: AiDecisionInput["legalActions"][number],
  serverId: string,
  effects: ReturnType<typeof accessEffectsInZone>,
  installCredits: number,
  reservedScoreCredits: number,
) {
  if (
    !actionMatchesCurrentDecision(input, action) ||
    action.source !== source.instanceId ||
    action.payload?.cardId !== source.instanceId ||
    action.payload.serverId !== serverId ||
    action.payload.placement !== "root" ||
    !Number.isSafeInteger(reservedScoreCredits) ||
    reservedScoreCredits < 0
  )
    return undefined;

  const { payload } = action;
  const finalCredits = payload.postInstallRezQuoteFinalCredits;
  const projectedServerId = payload.postInstallRezQuoteProjectedServerId;
  const rezQuoteMatches =
    payload.postInstallRezQuoteComplete === true &&
    payload.postInstallRezQuoteCardId === source.instanceId &&
    payload.postInstallRezQuoteTargetServerId === serverId &&
    (serverId === "new_remote"
      ? typeof projectedServerId === "string" &&
        isRemoteServerId(projectedServerId)
      : projectedServerId === serverId) &&
    payload.postInstallRezQuoteExpiresAtStateVersion ===
      input.playerView.stateVersion &&
    payload.postInstallRezQuoteCostKind === "fixed" &&
    payload.postInstallRezQuoteMandatoryAgendaPointCost === 0;
  const quotedRezCredits =
    rezQuoteMatches &&
    typeof finalCredits === "number" &&
    Number.isSafeInteger(finalCredits) &&
    finalCredits >= 0
      ? finalCredits
      : undefined;

  const prices = [false, true].flatMap((rezzed) => {
    const activeEffects = activeAccessEffects(
      effects,
      source.type === "agenda",
      rezzed,
    );
    if (activeEffects.length !== 1) return [];
    const effect = activeEffects[0]!;
    const paymentCredits =
      effect.cost?.kind === "corp_may_pay_credits" ? effect.cost.amount : 0;
    if (!Number.isSafeInteger(paymentCredits) || paymentCredits < 0) return [];
    const rezCredits = rezzed ? quotedRezCredits : 0;
    return rezCredits === undefined
      ? []
      : [
          {
            rezzed,
            rezCredits,
            paymentCredits,
            reservedScoreCredits:
              installCredits + rezCredits + paymentCredits > 0
                ? reservedScoreCredits
                : 0,
          },
        ];
  });
  return prices.sort(
    (left, right) =>
      left.rezCredits +
      left.paymentCredits -
      right.rezCredits -
      right.paymentCredits,
  )[0];
}

// Temporary install/rez credits are consumed first during setup. Only
// unrestricted credits can pay a later access, including an access in HQ.
export function accessBudget(
  input: AiDecisionInput,
  setup = 0,
): AiDecisionInput {
  const { own } = input.playerView;
  if (!setup && !own.installRezOnlyCredits) return input;
  return {
    ...input,
    playerView: {
      ...input.playerView,
      own: {
        ...own,
        credits: own.credits - Math.max(setup, own.installRezOnlyCredits ?? 0),
        installRezOnlyCredits: 0,
      },
    },
  };
}

export function projectedAccessAfterRez(
  input: AiDecisionInput,
  source: VisibleCard,
  spent: number,
  rezzed: boolean,
) {
  return projectKnownCorpCardAccessEffect({
    input: accessBudget(input, spent),
    sourceDefinitionId: source.definitionId!,
    sourceCard: { ...source, rezzed },
  });
}

// Both the ambush owner and ICE defense need the effect as it stands now.
// A prior plan or a projected post-install quote cannot certify it.
export function currentInstalledAccess(
  input: AiDecisionInput,
  card: VisibleCard,
) {
  if (!card.known || !card.definitionId) return undefined;
  const effects = decisionDerivedValue(
    input,
    currentInstalledAccess,
    () => new Map<string, KnownCorpCardAccessEffectProjection>(),
  );
  let effect = effects.get(card.instanceId);
  if (!effect) {
    effect = projectKnownCorpCardAccessEffect({
      input: accessBudget(input),
      sourceCard: card,
      sourceDefinitionId: card.definitionId,
    });
    effects.set(card.instanceId, effect);
  }
  return effect;
}

// A conditional exposure, not a payment or a prediction of the Runner's target.
// Keep the private source/target identifiers out of the strategy features.
export function accessExposure(
  input: AiDecisionInput,
  effect: KnownCorpCardAccessEffectProjection,
) {
  const damage = effect.damage;
  const mitigation =
    !!damage &&
    (input.playerView.opponent.rig ?? []).some(
      (card) =>
        !card.known ||
        !card.definitionId ||
        runnerEffectsDamagePreventionTypes(
          AI_HINTS_BY_CARD.get(card.definitionId)?.effects,
        ).includes(damage.type),
    );
  return {
    status: effect.status,
    payment: effect.activationCreditCost ?? null,
    damage: damage
      ? {
          type: damage.type,
          amount: damage.amount,
          mitigation,
          exceedsGrip: damage.runnerSurvivable === false,
        }
      : null,
    tags: effect.tags ?? null,
    programs: effect.installedProgramTrash ?? null,
    hardware: effect.installedHardwareTrash ?? null,
    visibleTargets: effect.relevantVisibleTargetCount ?? null,
    threat:
      effect.status === "complete" && !mitigation ? effect.threatValue : null,
  };
}

// Resolve the displaced HQ effect once per card. For the same source and
// liquidity, the access effect is independent of the ICE at the destination.
export function ambushInstallExposure(
  input: AiDecisionInput,
  source: VisibleCard,
) {
  const forgoneInHq = accessExposure(
    input,
    projectKnownCorpCardAccessEffect({
      input: accessBudget(input),
      sourceDefinitionId: source.definitionId!,
      sourceCard: source,
      zone: "hq",
    }),
  );
  const byPrice = new Map<string, ReturnType<typeof accessExposure>>();
  return (
    cost: number,
    preparation: NonNullable<ReturnType<typeof accessInstallPreparation>>,
  ) => {
    const { rezzed, rezCredits, paymentCredits } = preparation;
    const spent = cost + rezCredits;
    const key = `${rezzed}:${spent}`;
    let installed = byPrice.get(key);
    if (!installed) {
      installed = accessExposure(
        input,
        projectedAccessAfterRez(input, source, spent, rezzed),
      );
      byPrice.set(key, installed);
    }
    return { rezzed, rezCredits, paymentCredits, installed, forgoneInHq };
  };
}

export type AmbushInstallExposure = ReturnType<
  ReturnType<typeof ambushInstallExposure>
>;
