import { addRezzedCorpRootForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { chuckFixture, chuckRunnerDeck } from "../chuck-lie/fixture";
import { blackball } from "../blackball/fixture";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
export const clyton = 1263;
export const clytonRunnerDeck = [
  ...chuckRunnerDeck,
  { cardId: clyton, quantity: 1 },
  { cardId: blackball, quantity: 1 },
];
export function clytonFixture({ runnerTurn = true, activeDebit = false } = {}) {
  const base = chuckFixture({ copies: 0 });
  const corp = base.state;
  const upgrade = addRezzedCorpRootForTest(
    corp,
    1173,
    "r4",
    "clyton-exposed-upgrade",
  );
  corp.cardInstances[upgrade]!.rezzed = false;
  const hidden = addRezzedCorpRootForTest(
    corp,
    1160,
    "r5",
    "clyton-hidden-node",
  );
  Object.assign(corp.cardInstances[hidden]!, { faceup: false, rezzed: false });
  if (activeDebit)
    Object.assign(corp.cardInstances[base.debit]!, {
      faceup: true,
      rezzed: true,
      advancementCounters: 3,
    });
  if (runnerTurn) corp.corp.clicks = 0;
  const state = runnerTurn
    ? apply(corp, "corp", (a) => a.type === "end_turn")
    : corp;
  const source = "clyton-source";
  const make = (id: string, definitionId: number, zone: "rig" | "grip") => {
    state.cardInstances[id] = {
      instanceId: id,
      definitionId,
      owner: "runner",
      controller: "runner",
      zone: { side: "runner", zone },
      faceup: zone === "rig",
      rezzed: zone === "rig",
      advancementCounters: 0,
      strengthModifier: 0,
    };
    (zone === "rig" ? state.runner.rig.resources : state.runner.grip).push(id);
    return id;
  };
  make(source, clyton, "rig");
  const equal = make("clyton-equal", 213, "grip");
  const above = make("clyton-above", blackball, "grip");
  const cheap = make("clyton-cheap", 1262, "grip");
  return { ...base, state, source, upgrade, hidden, equal, above, cheap };
}
