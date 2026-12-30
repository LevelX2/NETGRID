import { describe, it, expect } from "vitest";
import { aggregateDamageSummaries as aggregateGeneralDamage } from "../damage/damage-event-resolution";
import {
  aggregateDamageSummaries,
  type DamageSummary,
} from "./encounter-damage-summary";

const net: DamageSummary = {
  damageType: "net",
  amount: 2,
  cardsTrashed: 2,
  flatline: false,
  runnerGripBefore: 5,
  runnerGripAfter: 3,
};
const core: DamageSummary = {
  damageType: "core",
  amount: 1,
  cardsTrashed: 1,
  flatline: false,
  runnerGripBefore: 3,
  runnerGripAfter: 2,
  coreDamageAfter: 1,
  runnerMaxHandSizeAfter: 4,
};
const final: DamageSummary = {
  damageType: "meat",
  amount: 3,
  cardsTrashed: 2,
  flatline: true,
  runnerGripAfter: 0,
};

describe("aggregation of completed encounter damage summaries", () => {
  it("keeps the existing empty identity and zero summary", () => {
    const zero: DamageSummary = {
      damageType: "net",
      amount: 0,
      cardsTrashed: 0,
      flatline: false,
    };
    expect(aggregateDamageSummaries([])).toEqual(zero);
    expect(aggregateDamageSummaries([zero])).toEqual(zero);
  });
  it("preserves a completed single package", () => {
    expect(aggregateDamageSummaries([core])).toEqual(core);
  });
  it("sums completed same-type packages once and keeps the first/last hand values", () => {
    expect(
      aggregateDamageSummaries([
        net,
        { ...net, runnerGripBefore: 3, runnerGripAfter: 1 },
      ]),
    ).toEqual({
      damageType: "net",
      amount: 4,
      cardsTrashed: 4,
      flatline: false,
      runnerGripBefore: 5,
      runnerGripAfter: 1,
    });
  });
  it("uses the last completed type and last package's core fields", () => {
    expect(aggregateDamageSummaries([net, core])).toEqual({
      damageType: "core",
      amount: 3,
      cardsTrashed: 3,
      flatline: false,
      runnerGripBefore: 5,
      runnerGripAfter: 2,
      coreDamageAfter: 1,
      runnerMaxHandSizeAfter: 4,
    });
  });
  it("keeps the distinct generic completed damage aggregation contract", () => {
    const packets = [net, core, final];
    const totals = {
      amount: 6,
      cardsTrashed: 5,
      flatline: true,
      runnerGripBefore: 5,
      runnerGripAfter: 0,
    };
    expect(aggregateDamageSummaries(packets)).toEqual({
      ...totals,
      damageType: "meat",
    });
    expect(aggregateGeneralDamage(packets)).toEqual({
      ...totals,
      damageType: "net",
      coreDamageAfter: 1,
      runnerMaxHandSizeAfter: 4,
    });
    expect(() => aggregateGeneralDamage([])).toThrow("Damage-Zusammenfassung fehlt.");
  });
  it("retains the first available and last available grip observations", () => {
    const noGrip: DamageSummary = {
      damageType: "net",
      amount: 1,
      cardsTrashed: 1,
      flatline: false,
    };
    expect(aggregateDamageSummaries([noGrip, core, noGrip])).toEqual({
      damageType: "net",
      amount: 3,
      cardsTrashed: 3,
      flatline: false,
      runnerGripBefore: 3,
      runnerGripAfter: 2,
    });
  });
  it("preserves ordering semantics and terminal receipt without inventing damage", () => {
    expect(aggregateDamageSummaries([final, net])).toEqual({
      damageType: "net",
      amount: 5,
      cardsTrashed: 4,
      flatline: true,
      runnerGripBefore: 5,
      runnerGripAfter: 3,
    });
  });
});
