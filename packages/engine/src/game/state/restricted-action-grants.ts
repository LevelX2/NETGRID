import { actionClickCost } from "../../mechanics/action-cost";
import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import type {
  GameState,
  LegalAction,
  RestrictedActionGrantState,
  Side,
} from "@netgrid/shared";

type TurnFlags =
  | NonNullable<GameState["runnerTurnFlags"]>
  | NonNullable<GameState["corpTurnFlags"]>;

export const RESTRICTED_ACTION_GRANT_KEYS = {
  runnerHardwareInstall: "runner_hardware_install",
  valuPakProgramInstall: "valu_pak_program_install",
  edgerunnerTempsInstall: "edgerunner_temps_install",
} as const;

export type RestrictedActionGrantKey =
  (typeof RESTRICTED_ACTION_GRANT_KEYS)[keyof typeof RESTRICTED_ACTION_GRANT_KEYS];

export function setRestrictedActionGrant(
  flags: TurnFlags,
  key: RestrictedActionGrantKey,
  grant: RestrictedActionGrantState,
): void {
  validateGrant(key, grant);
  flags.restrictedActionGrants = {
    ...(flags.restrictedActionGrants ?? {}),
    [key]: {
      ...grant,
      ...(grant.paidInstallWindow && { paidInstallWindow: { ...grant.paidInstallWindow } }),
      ...(grant.temporaryCredits && {
        temporaryCredits: { ...grant.temporaryCredits },
      }),
      ...(grant.conversions && {
        conversions: grant.conversions.map((conversion) => ({ ...conversion })),
      }),
    },
  };
}

export function restrictedActionGrant(
  flags: TurnFlags | undefined,
  key: RestrictedActionGrantKey,
): RestrictedActionGrantState | undefined {
  const grant = flags?.restrictedActionGrants?.[key];
  if (!grant) return undefined;
  validateGrant(key, grant);
  return grant;
}

export function restrictedActionGrantRemaining(
  flags: TurnFlags | undefined,
  key: RestrictedActionGrantKey,
): number {
  return restrictedActionGrant(flags, key)?.remainingActions ?? 0;
}

export function restrictedActionGrantTemporaryCredits(
  flags: TurnFlags | undefined,
  key: RestrictedActionGrantKey,
): number {
  return restrictedActionGrant(flags, key)?.temporaryCredits?.amount ?? 0;
}

export function spendRestrictedActionGrantTemporaryCredits(
  flags: TurnFlags,
  key: RestrictedActionGrantKey,
  amount: number,
): number {
  const grant = restrictedActionGrant(flags, key);
  assertValidGrantAmount(amount, "temporary credit spend");
  if (!grant || !grant.temporaryCredits || amount === 0) return 0;
  const spent = Math.min(grant.temporaryCredits.amount, amount);
  grant.temporaryCredits.amount -= spent;
  return spent;
}

export function consumeRestrictedActionGrant(
  flags: TurnFlags,
  key: RestrictedActionGrantKey,
): number {
  const grant = restrictedActionGrant(flags, key);
  if (!grant) return 0;
  if (grant.remainingActions <= 0)
    throw Error("restricted_action_grant_exhausted");
  const remaining = grant.remainingActions - 1;
  grant.remainingActions = remaining;
  if (key === RESTRICTED_ACTION_GRANT_KEYS.edgerunnerTempsInstall && remaining > 0)
    grant.paidInstallWindow = { priority: "corp", opponentPassed: false };
  if (remaining === 0 && grant.binding === "consecutive") {
    if (grant.temporaryCredits) grant.temporaryCredits.amount = 0;
    clearRestrictedActionGrant(flags, key);
  }
  return remaining;
}

export function clearRestrictedActionGrant(
  flags: TurnFlags,
  key: RestrictedActionGrantKey,
): void {
  if (!flags.restrictedActionGrants?.[key]) return;
  const next = { ...flags.restrictedActionGrants };
  delete next[key];
  if (Object.keys(next).length === 0) delete flags.restrictedActionGrants;
  else flags.restrictedActionGrants = next;
}

/** Supported CardSpec combinations, shared by issuance and validation. */
export function programInstallGrantCostProfile(
  actionCount: number,
  temporaryCredit: number,
) {
  if (actionCount === 5 && temporaryCredit === 1)
    return "temporary_credit_bundle" as const;
  if (actionCount === 3 && temporaryCredit === 0)
    return "normal_click" as const;
  return undefined;
}

function validateGrant(
  key: RestrictedActionGrantKey,
  grant: RestrictedActionGrantState,
): void {
  assertValidGrantAmount(grant.remainingActions, "remaining actions");
  if (grant.temporaryCredits)
    assertValidGrantAmount(grant.temporaryCredits.amount, "temporary credits");
  if (
    typeof grant.sourceCardInstanceId !== "string" ||
    !grant.sourceCardInstanceId ||
    !Number.isSafeInteger(grant.sourceDefinitionId) ||
    grant.actionType !== "install_card" ||
    grant.cleanupTiming !== "side_turn_end" ||
    !Number.isSafeInteger(grant.grantedActions) ||
    grant.grantedActions <= 0 ||
    grant.remainingActions > grant.grantedActions ||
    (grant.binding === "consecutive" && grant.remainingActions === 0) ||
    grant.spendingCap ||
    (grant.paidInstallWindow !== undefined &&
      (key !== RESTRICTED_ACTION_GRANT_KEYS.edgerunnerTempsInstall ||
       grant.remainingActions >= grant.grantedActions ||
       !["corp","runner"].includes(grant.paidInstallWindow.priority) ||
       typeof grant.paidInstallWindow.opponentPassed !== "boolean")) ||
    !matchesGrantSource(key, grant)
  )
    throw Error("restricted_action_grant_profile_invalid");
}

function matchesGrantSource(
  key: RestrictedActionGrantKey,
  grant: RestrictedActionGrantState,
): boolean {
  const card = engineCardByDefinitionId(grant.sourceDefinitionId);
  if (!card || card.side !== grant.side) return false;
  if (key === RESTRICTED_ACTION_GRANT_KEYS.edgerunnerTempsInstall) {
    const utility = card.engine.corpUtility;
    return (
      grant.side === "corp" &&
      grant.allowedCardType === "corp_installable" &&
      grant.binding === "consecutive" &&
      grant.costProfile === "extra_click" &&
      !grant.temporaryCredits &&
      utility?.kind === "gain_restricted_install_actions" &&
      grant.grantedActions === utility.amount &&
      grant.conversions?.length === 1 &&
      grant.conversions[0]?.actionType === "purge_virus_counters" &&
      grant.conversions[0].requiredActions === grant.grantedActions
    );
  }
  if (grant.side !== "runner" || grant.conversions) return false;
  for (const ability of card.engine.abilities ?? []) {
    if (ability.kind !== "on_play" && ability.kind !== "activated") continue;
    for (const effect of ability.effects) {
      if (
        key === RESTRICTED_ACTION_GRANT_KEYS.runnerHardwareInstall &&
        effect.kind === "grant_runner_hardware_install_action"
      )
        return (
          grant.allowedCardType === "hardware" &&
          grant.binding === "optional" &&
          grant.costProfile === "no_click" &&
          grant.grantedActions === 1 &&
          !grant.temporaryCredits
        );
      if (
        key !== RESTRICTED_ACTION_GRANT_KEYS.valuPakProgramInstall ||
        effect.kind !== "start_runner_program_install_action_bundle"
      )
        continue;
      const profile = programInstallGrantCostProfile(
        effect.actionCount,
        effect.temporaryCredit,
      );
      return (
        grant.allowedCardType === "program" &&
        grant.binding === "consecutive" &&
        profile !== undefined &&
        grant.costProfile === profile &&
        grant.grantedActions === effect.actionCount &&
        (effect.temporaryCredit > 0
          ? grant.temporaryCredits?.usableFor === "runner_program_install" &&
            grant.temporaryCredits.amount <= effect.temporaryCredit
          : !grant.temporaryCredits)
      );
    }
  }
  return false;
}

/** Validate only the relevant active grant/physical source; no whole-state scan. */
export function currentRestrictedActionGrant(
  state: GameState,
  side: Side,
  key: RestrictedActionGrantKey,
) {
  const grant = restrictedActionGrant(
    side === "runner" ? state.runnerTurnFlags : state.corpTurnFlags,
    key,
  );
  if (
    grant &&
    (grant.side !== side ||
      state.cardInstances[grant.sourceCardInstanceId]?.definitionId !==
        grant.sourceDefinitionId ||
      (grant.binding === "consecutive" &&
        state[side].clicks < grant.remainingActions))
  )
    throw Error("restricted_action_grant_source_or_reserve_invalid");
  return grant;
}

export type RestrictedInstallBinding = Pick<
  RestrictedActionGrantState,
  | "sourceCardInstanceId"
  | "sourceDefinitionId"
  | "costProfile"
  | "remainingActions"
>;
export function runnerProgramInstallTemporaryCredit(
  state: GameState,
  payload: LegalAction["payload"],
): number {
  if (payload?.v1922ValuPakInstallAction !== true) return 0;
  const grant = restrictedActionGrant(
    state.runnerTurnFlags,
    RESTRICTED_ACTION_GRANT_KEYS.valuPakProgramInstall,
  );
  if (!grant || !restrictedInstallMatches(grant, payload))
    throw Error("restricted_action_grant_install_offer_changed");
  return grant.temporaryCredits?.amount ?? 0;
}
/** Same mechanical predicate for producing and executing an install offer.
 * The pending replacement path already bound the original paid install. */
export function restrictedGrantAllowsInstall(
  grant: RestrictedActionGrantState,
  action: LegalAction,
  cardType: string,
): boolean {
  const validCard =
    grant.allowedCardType === "corp_installable"
      ? ["agenda", "asset", "upgrade", "ice"].includes(cardType)
      : cardType === grant.allowedCardType;
  const clickCost = grant.costProfile === "no_click" ? 0 : 1;
  return (
    grant.remainingActions > 0 &&
    action.side === grant.side &&
    validCard &&
    ((action.type === grant.actionType &&
      actionClickCost(action) ===
        clickCost) ||
      (action.type === "resolve_choice" &&
        grant.allowedCardType === "program" &&
        action.payload?.runnerProgramTrashBeforeInstallResolved === true))
  );
}
export function assertRestrictedInstallOffer(
  state: GameState,
  action: LegalAction,
  cardType: string,
): void {
  const key =
    action.payload?.v1922ValuPakInstallAction === true
      ? RESTRICTED_ACTION_GRANT_KEYS.valuPakProgramInstall
      : action.payload?.v1922EdgerunnerTempsInstallAction === true
        ? RESTRICTED_ACTION_GRANT_KEYS.edgerunnerTempsInstall
        : undefined;
  if (!key) return;
  const grant = currentRestrictedActionGrant(state, action.side, key);
  if (
    !grant ||
    !restrictedInstallMatches(grant, action.payload) ||
    !restrictedGrantAllowsInstall(grant, action, cardType)
  )
    throw Error("restricted_action_grant_install_offer_changed");
}

export function restrictedInstallBinding(
  grant: RestrictedActionGrantState,
): RestrictedInstallBinding {
  return {
    sourceCardInstanceId: grant.sourceCardInstanceId,
    sourceDefinitionId: grant.sourceDefinitionId,
    costProfile: grant.costProfile,
    remainingActions: grant.remainingActions,
  };
}
export function restrictedInstallPayload(
  grant: RestrictedInstallBinding,
): LegalAction["payload"] {
  return {
    restrictedActionGrantSourceInstanceId: grant.sourceCardInstanceId,
    restrictedActionGrantSourceDefinitionId: grant.sourceDefinitionId,
    restrictedActionGrantCostProfile: grant.costProfile,
    restrictedActionGrantRemainingActions: grant.remainingActions,
    restrictedActionGrantActionType: "install_card",
    ...(grant.costProfile === "normal_click"
      ? {
          runnerConsecutiveProgramInstallGrantSourceDefinitionId:
            grant.sourceDefinitionId,
        }
      : {}),
  };
}
export function restrictedInstallMatches(
  grant: RestrictedInstallBinding,
  payload: LegalAction["payload"],
): boolean {
  return (
    payload?.restrictedActionGrantSourceInstanceId ===
      grant.sourceCardInstanceId &&
    payload.restrictedActionGrantSourceDefinitionId ===
      grant.sourceDefinitionId &&
    payload.restrictedActionGrantCostProfile === grant.costProfile &&
    payload.restrictedActionGrantRemainingActions === grant.remainingActions &&
    payload.restrictedActionGrantActionType === "install_card"
  );
}

/** Stop forfeits only actual reserved actions, not free clicks. */
export function relinquishRestrictedActionGrant(
  state: GameState,
  side: Side,
  key: RestrictedActionGrantKey,
) {
  const flags = side === "runner" ? state.runnerTurnFlags : state.corpTurnFlags;
  const grant = currentRestrictedActionGrant(state, side, key);
  if (
    !flags ||
    !grant ||
    grant.binding !== "consecutive" ||
    grant.remainingActions <= 0
  )
    throw Error("restricted_action_grant_not_active");
  state[side].clicks -= grant.remainingActions;
  clearRestrictedActionGrant(flags, key);
  return grant;
}

function assertValidGrantAmount(value: number, label: string): void {
  if (!Number.isSafeInteger(value) || value < 0)
    throw new Error(`runtime_invalid_restricted_action_grant_amount:${label}`);
}
