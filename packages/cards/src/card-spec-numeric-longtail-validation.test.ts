import { expect, it } from "vitest";
import {
  assertCardSpecContract,
  finalizeCardSpec,
} from "./card-spec-validation";
import type { CardSpec } from "./contracts";
import { cardSpec as debt } from "./specs/originalset-v1/onr_v1_308_acme-savings-and-loan.card-spec";
import { cardSpec as firm } from "./specs/originalset-v1/onr_v1_329_investment-firm.card-spec";
import { cardSpec as city } from "./specs/originalset-v1/onr_v1_313_city-surveillance.card-spec";
import { cardSpec as tracker } from "./specs/originalset-v1/onr_v1_325_hacker-tracker-central.card-spec";
import { cardSpec as crying } from "./specs/originalset-v1/onr_v1_354_crybaby.card-spec";
import { cardSpec as spin } from "./specs/proteus/onr_proteus_126_test-spin.card-spec";
import { cardSpec as critical } from "./specs/chrysalid-matrix/cm_c002_critical-path-maintenance.card-spec";

type Family =
  | "remainingReplacementLongtail"
  | "runnerEventLongtail"
  | "scoredAgenda";

const families: Array<{ source: CardSpec; family: Family; fields: string[] }> =
  [
    {
      source: debt,
      family: "remainingReplacementLongtail",
      fields: [
        "agendaPointRezCost",
        "gainCreditsOnRez",
        "endTurnCreditDebt",
        "removeDebtCost",
        "agendaPointsOnRemove",
      ],
    },
    {
      source: firm,
      family: "remainingReplacementLongtail",
      fields: ["hostedCreditsPerDivertedCredit", "startTurnTakeCredits"],
    },
    {
      source: city,
      family: "remainingReplacementLongtail",
      fields: ["avoidTagCost"],
    },
    {
      source: tracker,
      family: "remainingReplacementLongtail",
      fields: ["addAfterTrace"],
    },
    {
      source: crying,
      family: "remainingReplacementLongtail",
      fields: ["linkReductionPerCounter"],
    },
    { source: spin, family: "runnerEventLongtail", fields: ["penaltyBase"] },
    {
      source: critical,
      family: "scoredAgenda",
      fields: ["randomHqDiscardCount"],
    },
  ];
it.each(families.flatMap((f) => f.fields.map((field) => ({ ...f, field }))))(
  "validates the numeric domain of $family.$field",
  ({ source, family, field }) => {
    const draft = (value: number): CardSpec => ({
      ...source,
      engine: {
        ...source.engine,
        [family]: { ...source.engine[family], [field]: value },
      },
    });
    const minimum = field === "agendaPointRezCost" ? 1 : 0;
    for (const value of [minimum, 3])
      expect(() => finalizeCardSpec(draft(value))).not.toThrow();
    for (const value of [minimum - 1, 0.5, Number.MAX_SAFE_INTEGER + 1])
      expect(() => assertCardSpecContract(draft(value))).toThrow(
        `$cardSpec.engine.${family}.${field}`,
      );
    for (const value of [NaN, Infinity])
      expect(() => assertCardSpecContract(draft(value))).toThrow();
  },
);
