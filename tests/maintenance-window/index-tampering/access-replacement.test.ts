import { expect, it } from "vitest";
import {
  fixture,
  addRunnerCard,
  play,
  toAccess,
  chooseCards,
  apply,
  offer,
  assertReplay,
} from "./fixture";

it("keeps an installed access replacement available after the private ordering without forcing an access", () => {
  const f = fixture();
  addRunnerCard(f.state, 136, "index_armageddon");
  let state = apply(
    f.state,
    offer(
      f.state,
      "runner",
      (a) => a.type === "install_card" && a.source === "index_armageddon",
    ),
  );
  const before = structuredClone(state),
    rd = before.corp.rd.slice();
  state = toAccess(play(before));
  expect(state.pendingChoice?.source).toContain(
    "pre_access.top_rd_reorder_prefix:",
  );
  const order = [rd[2]!, rd[1]!, rd[0]!];
  state = chooseCards(state, order);
  state = apply(
    state,
    offer(
      state,
      "runner",
      (a) => a.source === "index_armageddon" && a.type === "trigger_ability",
    ),
  );
  expect(state.run).toBeUndefined();
  expect(state.corp.rd).toEqual([...order, ...rd.slice(3)]);
  expect(state.runner.scoreArea).toEqual(before.runner.scoreArea);
  expect(state.purgeableRunnerVirusCounters?.corp?.doom).toBe(
    (before.purgeableRunnerVirusCounters?.corp?.doom ?? 0) + 1,
  );
  expect(state.randomCounter).toBe(before.randomCounter);
  assertReplay(before, state);
});
