import { projectVisibleConditionalStrengthForRig } from "@netgrid/engine";
import type { AiDecisionInput, LegalAction, VisibleCard } from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { validateInitialPoolInstallQuote } from "../../actions/initial-pool-install-quote";
import { inputWithRunContinuationBoard } from "../../actions/runner-run-continuation-board";

/** Conditional encounter facts must describe the same prospective rig as the
 * path comparison. Actual install/MU/payment authority stays with Coverage. */
export function projectRunnerRigForKnownPath(
  input: AiDecisionInput,
  prospectiveRig: readonly VisibleCard[],
):
  | { status: "complete"; input: AiDecisionInput }
  | { status: "unknown"; reason: string } {
  const original = input.playerView.own.rig ?? [];
  const originalIds = new Set(original.map((c) => c.instanceId));
  const prospectiveIds = new Set(prospectiveRig.map((c) => c.instanceId));
  const departed = new Set([...originalIds].filter((id) => !prospectiveIds.has(id)));
  const surviving = (action: LegalAction) =>
    !departed.has(action.source) &&
    (!action.abilityRef || !departed.has(action.abilityRef.sourceCardInstanceId));
  // These are traceable current offers for comparison, not future authority.
  // Never project an installed-source offer through that source's departure.
  const projectedOffers = departed.size > 0
    ? {
        ...input,
        legalActions: input.legalActions.filter(surviving),
        playerView: {
          ...input.playerView,
          legalActions: input.playerView.legalActions.filter(surviving),
        },
      }
    : input;
  const added = prospectiveRig.filter((c) => !originalIds.has(c.instanceId));
  const installationStrength = [...original, ...prospectiveRig].some(
    (c) =>
      c.definitionId !== undefined &&
      planningCardByDefinitionId(c.definitionId)?.engine.modifiers?.some(
        (m) =>
          m.kind === "icebreaker_strength" &&
          m.condition.kind === "installed_card_this_turn",
      ),
  );
  const addedPools = added.filter(
    (c) =>
      c.definitionId !== undefined &&
      planningCardByDefinitionId(c.definitionId)?.engine
        .restrictedHostedCreditSource,
  );
  if (addedPools.length > 0 || (added.length > 0 && installationStrength)) {
    const reason =
      addedPools.length > 0
        ? "unbound_initial_pool_installation"
        : "unbound_native_rig_installation";
    if (added.length !== 1) return { status: "unknown", reason };
    const target = added[0]!;
    const expectedIds = prospectiveRig
      .map((c) => c.instanceId)
      .sort()
      .join();
    const matches = input.legalActions.flatMap((action) => {
      if (
        action.type !== "install_card" ||
        action.source !== target.instanceId ||
        action.expiresAtStateVersion !== input.playerView.stateVersion ||
        (action.payload?.selectedSubtype ?? undefined) !==
          target.selectedSubtype ||
        (action.payload?.targetCardId ?? undefined) !==
          target.selectedTargetCardId ||
        (action.payload?.hostOnCardId ?? undefined) !== target.hostedOn
      )
        return [];
      const q = validateInitialPoolInstallQuote(action);
      return q?.complete &&
        q.after.own.rig
          ?.map((c) => c.instanceId)
          .sort()
          .join() === expectedIds
        ? [q]
        : [];
    });
    if (matches.length !== 1) return { status: "unknown", reason };
    const projected = inputWithRunContinuationBoard(projectedOffers, matches[0]!.after);
    // Coverage's callers debit the bound install cost themselves. All board
    // facts, including the initial pool and relative recipients, are post-install.
    return {
      status: "complete",
      input: {
        ...projected,
        playerView: {
          ...projected.playerView,
          own: {
            ...projected.playerView.own,
            credits: input.playerView.own.credits,
          },
        },
      },
    };
  }
  const projection = projectVisibleConditionalStrengthForRig(
    original,
    prospectiveRig.map((c) =>
      originalIds.has(c.instanceId) ? c : { ...c, rezzed: true },
    ),
    input.playerView.servers.flatMap((s) => s.ice),
    input.playerView.stateVersion,
  );
  if (projection.status === "unknown") return projection;
  const ice = new Map(projection.ice.map((c) => [c.instanceId, c]));
  return {
    status: "complete",
    input: {
      ...projectedOffers,
      playerView: {
        ...projectedOffers.playerView,
        own: { ...projectedOffers.playerView.own, rig: projection.rig },
        servers: input.playerView.servers.map((s) => ({
          ...s,
          ice: s.ice.map((c) => ice.get(c.instanceId)!),
        })),
      },
    },
  };
}
