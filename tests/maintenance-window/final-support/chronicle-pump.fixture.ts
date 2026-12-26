import {
  apply,
  encounterIce,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  fixtureInstalled,
  umbrellaPolicy,
} from "../../cards/interface-upgrade/fixture";
import { bufferReservationFixture } from "./buffer-reservation.fixture";

// The encounter uses installed cards. Vary only the available balances and
// (for the redaction probe) one concealed resource carrying a recurring credit.
export function paidPump(kind: "bank" | "mixed" | "run" | "hidden" | "pool") {
  const { state, core, breaker } = bufferReservationFixture();
  const before = encounterIce(state, "hq", 98);
  if (kind === "mixed") before.cardInstances[core]!.counters = { bit: 1 };
  if (kind === "hidden" || kind === "pool")
    before.cardInstances[core]!.counters = {};
  if (kind === "hidden") {
    const id = fixtureInstalled(
      before,
      "concealed-reserve",
      umbrellaPolicy,
      "resource",
    );
    const resource = before.cardInstances[id]!;
    resource.faceup = false;
    resource.rezzed = false;
    resource.counters = { recurring_credit: 1 };
    const other = fixtureInstalled(before, "concealed-twin", 54, "resource");
    before.cardInstances[other]!.faceup = false;
    before.cardInstances[other]!.rezzed = false;
  }
  if (kind === "run") {
    before.run!.badPublicityCredits = 1;
    before.run!.runnerRunTemporaryCredits = {
      remaining: 1,
      returnUnusedAtRunEnd: true,
      sourceDefinitionId: 932235382,
    };
  }
  const after = apply(
    before,
    "runner",
    (a) => a.type === "pump_breaker" && a.source === breaker,
  );
  return { before, after, core, breaker };
}
