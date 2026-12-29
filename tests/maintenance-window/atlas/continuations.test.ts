import { expect, it } from "vitest";
import { getLegalActions } from "../../../packages/engine/src/index";
import {
  putCorpRootInRemote,
  scoreCorpAgendaForTest,
  putCorpIceOnServer,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import {
  main,
  start,
  overload,
  strength,
  apply,
  choose,
  offer,
  assertReplay,
} from "./fixture";

it("applies the paid bonus when a concealed recipient is later rezzed during this same run", () => {
  const f = start(main({ targets: 1, hidden: true }));
  const target = f.targets[0]!;
  const base = strength(f.state, target)!;
  let state = overload(f.state);
  for (
    let i = 0;
    i < 10 &&
    !getLegalActions(state, "corp").some(
      (a) => a.type === "rez_ice" && a.source === target,
    );
    i++
  )
    state = apply(
      state,
      offer(state, state.activeSide, (a) => a.type === "continue_run"),
    );
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "rez_ice" && a.source === target),
  );
  expect(strength(state, target)).toBe(base + 3);
  expect(state.cardInstances[f.sources[0]!]!.maintenance).toBe(true);
  assertReplay(f.initial, state);
});

it("extends the paid fort bonus to a later Switchyard arrival in a real shared run-start window", () => {
  const f = main({ targets: 1 });
  const switchyard = putCorpRootInRemote(f.state, 652);
  removeFromAllZones(f.state, switchyard);
  f.state.corp.servers.find((s) => s.id === f.fort)!.root.push(switchyard);
  Object.assign(f.state.cardInstances[switchyard]!, {
    zone: { side: "corp", zone: "serverRoot", serverId: f.fort },
    rezzed: true,
    faceup: true,
  });
  const arrival = putCorpIceOnServer(f.state, "hq", 622);
  f.state.cardInstances[arrival]!.rezzed = true;
  f.state.cardInstances[arrival]!.faceup = true;
  const begun = start(f);
  const base = strength(begun.state, arrival);
  const targetBase = strength(begun.state, f.targets[0]!)!;
  let state = overload(begun.state);
  const move = state.pendingChoice!.options.find(
    (o) =>
      o.id.startsWith("ice_move_") &&
      o.metadata?.targetCardInstanceId === arrival,
  )!;
  state = choose(state, move.id);
  expect(strength(state, arrival)).toBe(base! + 3);
  expect(strength(state, f.targets[0]!)).toBe(targetBase + 3);
  assertReplay(begun.initial, state);
});

it("restores the next exact overload choice after Investment Firm without paying or boosting twice", () => {
  const f = main({ copies: 2, targets: 1 });
  scoreCorpAgendaForTest(f.state, 638);
  const firm = putCorpRootInRemote(f.state, 541);
  f.state.cardInstances[firm]!.rezzed = true;
  f.state.cardInstances[firm]!.faceup = true;
  const begun = start(f);
  const targetBase = strength(begun.state, f.targets[0]!)!;
  let state = overload(begun.state, f.sources[0]);
  expect(state.pendingChoice?.source).toContain("investment_firm.credit_gain:");
  expect(
    state.pendingMaintenanceEntryCreditRewards?.suspendedChoice?.source,
  ).toContain("corp.start_of_run_redirect:");
  expect(state.run!.runIceStrengthBonuses).toMatchObject([
    { targetFortId: f.fort, sourceCardInstanceId: f.sources[0] },
  ]);
  state = choose(state, "redirect_0");
  expect(state.pendingChoice?.stateVersion).toBe(state.stateVersion);
  expect(state.pendingChoice?.source).toContain("corp.start_of_run_redirect:");
  state = overload(state, f.sources[1]);
  expect(state.pendingMaintenanceEntryCreditRewards).toBeUndefined();
  expect(state.corp.credits).toBe(begun.state.corp.credits + 2);
  expect(strength(state, f.targets[0]!)).toBe(targetBase + 6);
  expect(state.run!.runIceStrengthBonuses).toMatchObject(
    f.sources.map((sourceCardInstanceId) => ({
      targetFortId: f.fort,
      sourceCardInstanceId,
    })),
  );
  assertReplay(begun.initial, state);
});
