import { bindCardEffectEventSource } from "../damage/card-effect-event-source";
import type {
  DamageType,
  DamageRandomSource,
  ImminentEvent,
} from "@netgrid/shared";
import type { CardEffectDamageResult } from "../../ability-engine/effect-execution-types";
import type { CardImplementationRuntimeDependencies } from "../../ability-engine/card-implementation-runtime";
import {
  createDamageImminentEvent,
  damageResolutionId,
  doDamage,
  openDamageResolutionWindow,
  openEventModificationWindow,
  openReplacementWindow,
  resolveDamageImminentEvent,
} from "../damage/damage-core";

type PublicEffectPayload = Record<string, string | number | boolean>;

type DamageSummaryForCardImplementation = {
  ignoredRunDamage?: number;
  damageType: DamageType;
  amount: number;
  cardsTrashed: number;
  flatline: boolean;
  runnerGripBefore?: number;
  runnerGripAfter?: number;
  coreDamageAfter?: number;
  runnerMaxHandSizeAfter?: number;
};

type DamageRequestForCardImplementation = {
  damageId: string;
  damageType: DamageType;
  amount: number;
  source: string;
  randomSource: DamageRandomSource;
};

export type DamageRuntimeDepsKey =
  | "runnerWasDamagedDuringLastThreeActions"
  | "damageRunner"
  | "unpreventableDamageRunner";

export type DamageCardImplementationRuntimeDeps = Pick<
  CardImplementationRuntimeDependencies,
  DamageRuntimeDepsKey
>;

type RuntimeState = Parameters<
  DamageCardImplementationRuntimeDeps["damageRunner"]
>[0];
type RuntimeLegalAction = Parameters<
  DamageCardImplementationRuntimeDeps["damageRunner"]
>[1];

export type DamageRuntimeDepsHost = {
  damage: {
    createDamageImminentEvent: (
      state: RuntimeState,
      request: DamageRequestForCardImplementation,
    ) => ImminentEvent;
    openReplacementWindow: (
      state: RuntimeState,
      event: ImminentEvent,
      legalAction: RuntimeLegalAction,
    ) => boolean;
    openEventModificationWindow: (
      state: RuntimeState,
      event: ImminentEvent,
      legalAction: RuntimeLegalAction,
    ) => boolean;
    openDamageResolutionWindow: (
      state: RuntimeState,
      event: ImminentEvent,
      legalAction: RuntimeLegalAction,
    ) => boolean;
    resolveDamageImminentEvent: (
      state: RuntimeState,
      event: ImminentEvent,
    ) => DamageSummaryForCardImplementation;
    resolveUnpreventableDamage: (
      state: RuntimeState,
      request: DamageRequestForCardImplementation,
    ) => DamageSummaryForCardImplementation;
  };
};

const defaultDamageRuntimeDepsHost: DamageRuntimeDepsHost = {
  damage: {
    createDamageImminentEvent,
    openReplacementWindow,
    openEventModificationWindow,
    openDamageResolutionWindow,
    resolveDamageImminentEvent,
    resolveUnpreventableDamage: (state, request) => doDamage(state, request),
  },
};

export function createDamageCardImplementationRuntimeDeps(
  host: DamageRuntimeDepsHost = defaultDamageRuntimeDepsHost,
): DamageCardImplementationRuntimeDeps {
  host = {
    damage: {
      ...defaultDamageRuntimeDepsHost.damage,
      ...(host.damage ?? {}),
    },
  };

  function damageRunner(
    state: RuntimeState,
    legalAction: RuntimeLegalAction,
    sourceDefinitionId: Parameters<
      DamageCardImplementationRuntimeDeps["damageRunner"]
    >[2],
    damageType: Extract<DamageType, "meat" | "net" | "core">,
    amount: number,
    sourceController: Parameters<
      DamageCardImplementationRuntimeDeps["damageRunner"]
    >[5],
    sourceCardId?: Parameters<
      DamageCardImplementationRuntimeDeps["damageRunner"]
    >[6],
  ): CardEffectDamageResult {
    const request: DamageRequestForCardImplementation = {
      damageId: damageResolutionId(state, sourceDefinitionId),
      damageType,
      amount,
      source: `${sourceController}_card:${sourceDefinitionId}`,
      randomSource: ["c", sourceDefinitionId],
    };
    const event = host.damage.createDamageImminentEvent(state, request);
    event.source = { kind: "card", definitionId: sourceDefinitionId };
    event.controller = sourceController;
    bindCardEffectEventSource(
      state,
      legalAction,
      sourceDefinitionId,
      event,
      sourceCardId,
    );
    if (host.damage.openDamageResolutionWindow(state, event, legalAction)) {
      return {
        resolved: false,
        damageType,
        amount: 0,
        cardsTrashed: 0,
        flatline: false,
        publicPayload: legalAction.payload ?? {},
      };
    }

    const summary = host.damage.resolveDamageImminentEvent(state, event);
    const publicPayload = damageSummaryPublicPayload(summary);
    if (typeof event.payload.baseDamageAmount === "number")
      publicPayload.baseDamageAmount = event.payload.baseDamageAmount;
    if (typeof event.payload.damageAmountModifier === "number")
      publicPayload.damageAmountModifier = event.payload.damageAmountModifier;
    return {
      resolved: true,
      damageType: summary.damageType,
      amount: summary.amount,
      cardsTrashed: summary.cardsTrashed,
      flatline: summary.flatline,
      publicPayload,
    };
  }

  function unpreventableDamageRunner(
    state: RuntimeState,
    _legalAction: RuntimeLegalAction,
    sourceDefinitionId: Parameters<
      DamageCardImplementationRuntimeDeps["unpreventableDamageRunner"]
    >[2],
    damageType: Extract<DamageType, "meat" | "net" | "core">,
    amount: number,
  ): CardEffectDamageResult {
    const summary = host.damage.resolveUnpreventableDamage(state, {
      damageId: damageResolutionId(state, sourceDefinitionId, "unpreventable"),
      damageType,
      amount,
      source: `unpreventable:${sourceDefinitionId}`,
      randomSource: ["c", sourceDefinitionId],
    });
    return {
      resolved: true,
      damageType: summary.damageType,
      amount: summary.amount,
      cardsTrashed: summary.cardsTrashed,
      flatline: summary.flatline,
      publicPayload: {
        ...damageSummaryPublicPayload(summary),
        preventableDamage: false,
        unpreventableDamage: true,
      },
    };
  }

  return {
    runnerWasDamagedDuringLastThreeActions,
    damageRunner,
    unpreventableDamageRunner,
  };
}

function runnerWasDamagedDuringLastThreeActions(state: RuntimeState): boolean {
  const flags = state.runnerTurnFlags;
  const lastDamageOrdinal = Math.floor(
    flags?.lastDamageRunnerActionOrdinal ?? 0,
  );
  if (lastDamageOrdinal <= 0) return false;
  const currentActionOrdinal = Math.floor(flags?.runnerActionOrdinal ?? 0);
  return currentActionOrdinal - lastDamageOrdinal < 3;
}

function damageSummaryPublicPayload(
  summary: DamageSummaryForCardImplementation,
): PublicEffectPayload {
  return {
    damageResolved: true,
    damageType: summary.damageType,
    damageAmount: summary.amount,
    ...(summary.ignoredRunDamage !== undefined
      ? { ignoredRunDamage: summary.ignoredRunDamage }
      : {}),
    cardsTrashed: summary.cardsTrashed,
    flatline: summary.flatline,
    ...(summary.runnerGripBefore !== undefined
      ? { runnerGripBefore: summary.runnerGripBefore }
      : {}),
    ...(summary.runnerGripAfter !== undefined
      ? { runnerGripAfter: summary.runnerGripAfter }
      : {}),
    ...(summary.coreDamageAfter !== undefined
      ? { coreDamageAfter: summary.coreDamageAfter }
      : {}),
    ...(summary.runnerMaxHandSizeAfter !== undefined
      ? { runnerMaxHandSizeAfter: summary.runnerMaxHandSizeAfter }
      : {}),
  };
}
