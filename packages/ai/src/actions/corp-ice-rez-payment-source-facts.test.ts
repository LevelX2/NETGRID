import { expect, it } from "vitest";
import { validateCorpIceRezPaymentFacts } from "./corp-ice-rez-payment-facts";
import { sanitizePrintedModeFollowupQuote } from "./printed-mode-followup-facts";

const source = {
  sourceCardInstanceId: "reserve",
  sourceDefinitionId: 656,
  available: 2,
  availability: "corp_scored",
  onEmpty: "retain",
};
function readers(value: Record<string, unknown>) {
  const payment = validateCorpIceRezPaymentFacts({
    schemaVersion: "corp-ice-rez-payment-v1",
    actionId: "rez",
    originActionId: "rez",
    stateVersion: 3,
    targetCardInstanceId: "ice",
    targetDefinitionId: 658,
    serverId: "hq",
    creditCost: 1,
    regularCreditsAvailable: 0,
    sources: [value],
  });
  const followup = sanitizePrintedModeFollowupQuote({
    schemaVersion: 1,
    stateVersion: 3,
    choiceId: "choice",
    optionId: "normal",
    runId: 1,
    sourceCardInstanceId: "ice",
    sourceDefinitionId: 658,
    serverId: "hq",
    iceOrder: [],
    status: "known",
    scope: "conditional_fixed_rez_and_paystop_modes",
    routes: [
      {
        routeId: "route",
        condition: { runnerContinues: true, unbrokenSubroutines: true },
        encounters: [],
        regularCreditsAfterRoute: 0,
        remainingRestrictedSources: [value],
        reserveClaims: [],
        sourcesBefore: [],
        sourcesAfter: [],
        maintenanceSources: [],
      },
    ],
  });
  return {
    payment: payment?.sources[0],
    followup:
      followup?.status === "known"
        ? followup.routes[0]!.remainingRestrictedSources[0]
        : undefined,
  };
}

const independentCases = ["corp_scored", "corp_rezzed_root"].flatMap(
  (availability) =>
    ["retain", "trash_source"].flatMap((onEmpty) =>
      [undefined, 0, 2].map((automaticAmount) => ({
        availability,
        onEmpty,
        automaticAmount,
      })),
    ),
);
it.each(independentCases)(
  "both readers retain independent $availability/$onEmpty with automatic amount $automaticAmount",
  ({ availability, onEmpty, automaticAmount }) => {
    // These are shape facts, not permission to spend. The current-view binder
    // separately proves CardSpec policy, current zone and the finite ledger.
    const value = {
      ...source,
      availability,
      onEmpty,
      ...(automaticAmount !== undefined ? { automaticAmount } : {}),
    };
    const before = structuredClone(value);
    expect(readers(value)).toEqual({ payment: value, followup: value });
    expect(value).toEqual(before);
  },
);

const invalid: Array<[string, Record<string, unknown>]> = [
  [
    "missing availability",
    Object.fromEntries(
      Object.entries(source).filter(([k]) => k !== "availability"),
    ),
  ],
  ["undefined availability", { ...source, availability: undefined }],
  ["unknown availability", { ...source, availability: "runner_installed" }],
  ["unknown empty policy", { ...source, onEmpty: "ignore" }],
  ["empty source ID", { ...source, sourceCardInstanceId: "" }],
  ["invalid definition", { ...source, sourceDefinitionId: -1 }],
  ["empty source", { ...source, available: 0 }],
  ["negative balance", { ...source, available: -1 }],
  ["fractional balance", { ...source, available: 1.5 }],
  ["unsafe balance", { ...source, available: Number.MAX_SAFE_INTEGER + 1 }],
  ["negative automatic amount", { ...source, automaticAmount: -1 }],
  ["fractional automatic amount", { ...source, automaticAmount: 0.5 }],
  ["overdrawn automatic amount", { ...source, automaticAmount: 3 }],
  ["unexpected field", { ...source, anotherAvailability: "corp_scored" }],
];
it.each(invalid)(
  "both readers reject %s without dropping fields or inventing defaults",
  (_label, value) => {
    expect(readers(value)).toEqual({ payment: undefined, followup: undefined });
  },
);
