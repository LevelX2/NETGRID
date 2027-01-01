import type {
  RunnerPreventionOptionQuote,
  VisibleCard,
  VisibleChoiceRequest,
} from "@netgrid/shared";
import { sanitizeRunnerTraceSupportQuote } from "./runner-trace-support-quote";

/** One positive validator for the DTO and the current Run owner. */
export function sanitizeRunnerPreventionOptionQuote(
  value: unknown,
  binding: {
    side: string;
    stateVersion: number;
    choice: VisibleChoiceRequest;
    optionId: string;
  },
  sanitizeCard: (card: VisibleCard) => VisibleCard,
): RunnerPreventionOptionQuote | undefined {
  if (value === undefined) return;
  const q = value as RunnerPreventionOptionQuote;
  const fail = (): never => {
    throw Error("invalid_runner_prevention_option_quote");
  };
  const integer = (n: unknown): n is number =>
    typeof n === "number" && Number.isSafeInteger(n) && n >= 0;
  if (
    !q ||
    typeof q !== "object" ||
    Array.isArray(q) ||
    binding.side !== "runner" ||
    binding.choice.side !== "runner" ||
    ![
      "v120.event_modification.prevent",
      "v120.event_modification.avoid",
    ].includes(binding.choice.source) ||
    q.schemaVersion !== 1 ||
    q.context !== "after_source_payment_before_packet_or_responses" ||
    q.assumption !== "current_board_sources_only" ||
    q.choiceId !== binding.choice.choiceId ||
    q.choiceSource !== binding.choice.source ||
    q.optionId !== binding.optionId ||
    q.stateVersion !== binding.stateVersion ||
    binding.choice.stateVersion !== binding.stateVersion ||
    !["damage", "add_tag"].includes(q.eventType) ||
    !integer(q.packetAmount) ||
    q.packetAmount < 1 ||
    !integer(q.preventedAmount) ||
    q.preventedAmount > q.packetAmount ||
    (q.sourceCardInstanceId !== null &&
      (typeof q.sourceCardInstanceId !== "string" ||
        !q.sourceCardInstanceId)) ||
    (q.sourceDefinitionId !== null &&
      (!integer(q.sourceDefinitionId) || q.sourceDefinitionId <= 0)) ||
    (q.sourceIndex !== null && !integer(q.sourceIndex)) ||
    (q.sourceCardInstanceId === null) !== (q.sourceDefinitionId === null) ||
    (q.sourceCardInstanceId === null
      ? q.sourceBeforePayment !== null
      : !q.sourceBeforePayment ||
        !q.sourceBeforePayment.known ||
        q.sourceBeforePayment.instanceId !== q.sourceCardInstanceId ||
        q.sourceBeforePayment.definitionId !== q.sourceDefinitionId) ||
    (binding.optionId === "pass" &&
      (q.preventedAmount !== 0 ||
        q.sourceCardInstanceId !== null ||
        q.sourceIndex !== null)) ||
    (binding.optionId !== "pass" && q.preventedAmount < 1) ||
    (q.eventType === "damage"
      ? !["net", "meat", "core"].includes(q.damageType!)
      : q.damageType !== undefined)
  )
    return fail();
  const baseKeys = [
    "schemaVersion",
    "context",
    "assumption",
    "choiceId",
    "choiceSource",
    "optionId",
    "stateVersion",
    "eventType",
    "damageType",
    "packetAmount",
    "preventedAmount",
    "sourceCardInstanceId",
    "sourceDefinitionId",
    "sourceIndex",
    "sourceBeforePayment",
    "complete",
  ];
  const resultKeys = [
    "creditCost",
    "poolCreditCost",
    "creditsAfterSourcePayment",
    "handCountAfterSourcePayment",
    "maximumHandSizeAfterSourcePayment",
    "endsRunOnUse",
    "baseDrawCount",
    "grossDrawCount",
    "netDrawHandDelta",
    "visibleDrawTaxSourceCount",
    "runnerRig",
    "runnerTraceSupportQuote",
    "servers",
    "currentEncounterIce",
  ];
  if (
    Object.keys(q).some(
      (k) =>
        ![
          ...baseKeys,
          ...(q.complete === false ? ["reason"] : resultKeys),
        ].includes(k),
    )
  )
    return fail();
  const base = {
    schemaVersion: 1 as const,
    context: q.context,
    assumption: q.assumption,
    choiceId: q.choiceId,
    choiceSource: q.choiceSource,
    optionId: q.optionId,
    stateVersion: q.stateVersion,
    eventType: q.eventType,
    ...(q.damageType ? { damageType: q.damageType } : {}),
    packetAmount: q.packetAmount,
    preventedAmount: q.preventedAmount,
    sourceCardInstanceId: q.sourceCardInstanceId,
    sourceDefinitionId: q.sourceDefinitionId,
    sourceIndex: q.sourceIndex,
    sourceBeforePayment:
      q.sourceBeforePayment === null
        ? null
        : sanitizeCard(q.sourceBeforePayment),
  };
  if (q.complete === false) {
    if (q.reason !== "source_payment_response_required") return fail();
    return { ...base, complete: false, reason: q.reason };
  }
  if (
    q.complete !== true ||
    ![
      q.creditCost,
      q.poolCreditCost,
      q.creditsAfterSourcePayment,
      q.handCountAfterSourcePayment,
      q.maximumHandSizeAfterSourcePayment,
      q.baseDrawCount,
      q.grossDrawCount,
      q.netDrawHandDelta,
      q.visibleDrawTaxSourceCount,
    ].every(integer) ||
    q.poolCreditCost > q.creditCost ||
    (q.endsRunOnUse !== undefined &&
      (q.endsRunOnUse !== true ||
        q.eventType !== "add_tag" ||
        q.preventedAmount !== 1 ||
        q.sourceCardInstanceId === null ||
        q.baseDrawCount !== 0 ||
        binding.optionId === "pass")) ||
    q.netDrawHandDelta > q.grossDrawCount ||
    (binding.optionId === "pass" &&
      (q.creditCost !== 0 ||
        q.baseDrawCount !== 0 ||
        q.grossDrawCount !== 0)) ||
    !Array.isArray(q.runnerRig) ||
    !Array.isArray(q.servers)
  )
    return fail();
  const card = (c: VisibleCard) => {
    if (!c || typeof c !== "object" || typeof c.instanceId !== "string")
      return fail();
    return sanitizeCard(c);
  };
  if (
    new Set(q.runnerRig.map((c) => c.instanceId)).size !== q.runnerRig.length ||
    q.runnerRig.some((c) => !c.known || c.controller !== "runner") ||
    new Set(q.servers.map((s) => s.id)).size !== q.servers.length
  )
    return fail();
  return {
    ...base,
    complete: true,
    creditCost: q.creditCost,
    poolCreditCost: q.poolCreditCost,
    creditsAfterSourcePayment: q.creditsAfterSourcePayment,
    handCountAfterSourcePayment: q.handCountAfterSourcePayment,
    maximumHandSizeAfterSourcePayment: q.maximumHandSizeAfterSourcePayment,
    ...(q.endsRunOnUse ? { endsRunOnUse: true as const } : {}),
    baseDrawCount: q.baseDrawCount,
    grossDrawCount: q.grossDrawCount,
    netDrawHandDelta: q.netDrawHandDelta,
    visibleDrawTaxSourceCount: q.visibleDrawTaxSourceCount,
    runnerRig: q.runnerRig.map(card),
    runnerTraceSupportQuote: sanitizeRunnerTraceSupportQuote(
      q.runnerTraceSupportQuote,
    ),
    servers: q.servers.map((s) => {
      if (
        !s ||
        typeof s.id !== "string" ||
        typeof s.label !== "string" ||
        Object.keys(s).some(
          (k) =>
            !["id", "label", "root", "ice", "archivesInstalledRoot"].includes(
              k,
            ),
        ) ||
        !Array.isArray(s.root) ||
        !Array.isArray(s.ice) ||
        (s.archivesInstalledRoot !== undefined &&
          (s.id !== "archives" || !Array.isArray(s.archivesInstalledRoot)))
      )
        return fail();
      return {
        id: s.id,
        label: s.label,
        root: s.root.map(card),
        ...(s.archivesInstalledRoot !== undefined
          ? { archivesInstalledRoot: s.archivesInstalledRoot.map(card) }
          : {}),
        ice: s.ice.map(card),
      };
    }),
    ...(q.currentEncounterIce
      ? { currentEncounterIce: card(q.currentEncounterIce) }
      : {}),
  };
}
