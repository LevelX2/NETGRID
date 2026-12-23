import { choiceSource, type ChoiceSource } from "./choice-source";
import type {
  CardInstanceId,
  RunId,
  CardDefinitionId,
  CanonicalCapabilityId,
} from "./identifiers";
import { type ServerId, isRemoteServerId } from "./server-ids";

export const CORP_FORT_RUN_REZ_SUPPORT_QUOTE_SCHEMA_VERSION =
  "corp-fort-run-rez-support-quote-v1" as const;
export const CORP_FORT_RUN_REZ_SUPPORT_KIND =
  "install_hq_ice_innermost_after_successful_run" as const;
export const CORP_FORT_RUN_TEMPORARY_ENCOUNTER_REZ_SUPPORT_KIND =
  "temporary_hq_ice_encounter_after_successful_run" as const;

export const CORP_FORT_RUN_ICE_RESERVE_KIND =
  "install_reserved_ice_innermost_after_successful_run" as const;

export type CorpSuccessfulRunInterventionKind =
  | typeof CORP_FORT_RUN_ICE_RESERVE_KIND
  | typeof CORP_FORT_RUN_REZ_SUPPORT_KIND
  | typeof CORP_FORT_RUN_TEMPORARY_ENCOUNTER_REZ_SUPPORT_KIND;

const CORP_SUCCESSFUL_RUN_INTERVENTION_SOURCE = "p3_54.delayed_success";

type CorpSuccessfulRunInterventionSource = {
  sourceCardInstanceId: CardInstanceId;
  kind: CorpSuccessfulRunInterventionKind;
  serverId: Exclude<ServerId, "new_remote">;
  stateVersion: number;
};

export function corpSuccessfulRunInterventionSource(
  binding: CorpSuccessfulRunInterventionSource,
): ChoiceSource {
  return choiceSource(
    CORP_SUCCESSFUL_RUN_INTERVENTION_SOURCE,
    binding.sourceCardInstanceId,
    binding.kind,
    binding.serverId,
    binding.stateVersion,
  );
}

export function readCorpSuccessfulRunInterventionSource(
  source: string,
): CorpSuccessfulRunInterventionSource | undefined {
  const [family, sourceCardInstanceId, kind, serverId, version, ...extra] =
    source.split(":");
  if (
    family !== CORP_SUCCESSFUL_RUN_INTERVENTION_SOURCE ||
    !sourceCardInstanceId ||
    (kind !== CORP_FORT_RUN_REZ_SUPPORT_KIND &&
      kind !== CORP_FORT_RUN_TEMPORARY_ENCOUNTER_REZ_SUPPORT_KIND &&
      kind !== CORP_FORT_RUN_ICE_RESERVE_KIND) ||
    (serverId !== "hq" &&
      serverId !== "rd" &&
      serverId !== "archives" &&
      !isRemoteServerId(serverId)) ||
    version === undefined ||
    extra.length > 0
  )
    return undefined;
  const stateVersion = Number(version);
  if (
    !Number.isSafeInteger(stateVersion) ||
    stateVersion < 0 ||
    String(stateVersion) !== version
  )
    return undefined;
  return { sourceCardInstanceId, kind, serverId, stateVersion };
}

/**
 * Engine-certified, actor-private support quote for rezzing a source with the
 * matching CardImplementation fort-run mechanic in the exact final run window
 * where its successful-run ICE install can matter. Hidden HQ card identities
 * are intentionally not part of this contract.
 */
export type CorpFortRunRezSupportQuote = {
  schemaVersion: typeof CORP_FORT_RUN_REZ_SUPPORT_QUOTE_SCHEMA_VERSION;
  fortRunKind: CorpSuccessfulRunInterventionKind;
  complete: true;
  sourceCardInstanceId: CardInstanceId;
  targetServerId: Exclude<ServerId, "new_remote">;
  stateVersion: number;
  actionId: string;
  rezCredits: number;
  /** Minimum actor-private HQ follow-up payment among the currently eligible ICE. */
  followupCredits: number;
  /** Existing-ICE install payment; zero for a temporary encounter. */
  installCredits: number;
  totalCredits: number;
  totalCreditsPayable: boolean;
  hasOwnHqIce: boolean;
};

export const CORP_SCORE_CREDIT_OUTCOME_QUOTE_SCHEMA_VERSION =
  "corp-score-credit-outcome-quote-v1" as const;

/** Exact current credit outcome for a deterministic direct or threshold score effect. */
export type CorpScoreCreditOutcomeQuote = {
  schemaVersion: typeof CORP_SCORE_CREDIT_OUTCOME_QUOTE_SCHEMA_VERSION;
  sourceCardInstanceId: CardInstanceId;
  stateVersion: number;
  creditsBefore: number;
  creditsAfter: number;
  netCreditDelta: number;
};

/** Actor-private cost projection, conditional on a free modifier-only root rez.
 * Source location and every affected installation destination are bound separately.
 * The subsequent installation must be rediscovered and revalidated after rez.
 */
export type CorpRootRezIceInstallCostQuote = {
  schemaVersion: "corp-root-rez-ice-install-cost-quote-v2";
  actionId: string;
  sourceCardInstanceId: CardInstanceId;
  sourceServerId: Exclude<ServerId, "new_remote">;
  stateVersion: number;
  installs: Array<{
    cardInstanceId: CardInstanceId;
    targetServerId: Exclude<ServerId, "new_remote">;
    beforeCredits: number;
    afterCredits: number;
  }>;
};

/** Actor-private current approach funding, conditional on a free pure root rez.
 * The discounted ICE action is rediscovered after the actual root transition.
 */
export type CorpRootRezDiscountedIceQuote = {
  schemaVersion: "corp-root-rez-discounted-ice-v1";
  actionId: string;
  sourceCardInstanceId: CardInstanceId;
  targetServerId: Exclude<ServerId, "new_remote">;
  targetIceInstanceId: CardInstanceId;
  runId: RunId;
  stateVersion: number;
  ordinaryCredits: number;
  discountedCredits: number;
  temporaryDerezAfterRun: true;
};

/** Actor-private, same-turn income from a pure load/all-cashout bank.
 * Only the head is a current LegalAction; later capabilities are requoted.
 */
export type CorpHostedCreditBankCycleQuote = {
  schemaVersion: "corp-hosted-credit-bank-cycle-quote-v1";
  actionId: string;
  sourceCardInstanceId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  sourceServerId: Exclude<ServerId, "new_remote">;
  stateVersion: number;
  headKind: "rez" | "load";
  loadAbilityId: CanonicalCapabilityId;
  cashoutAbilityId: CanonicalCapabilityId;
  currentCredits: number;
  currentClicks: number;
  currentHostedCredits: number;
  setupCreditCost: number;
  loadCredits: number;
  loadExecutions: number;
  totalClickCost: number;
  cashoutCredits: number;
  netLiquidCreditGain: number;
  baselineLiquidCreditGain: number;
  extraLiquidCredits: number;
};
