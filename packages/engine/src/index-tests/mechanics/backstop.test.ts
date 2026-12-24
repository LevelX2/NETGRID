import { expect, it } from "vitest";
import { applyAction, getLegalActions, getPlayerView } from "../../index";
import {
  BACKSTOP,
  main,
  ice,
  root,
  moveCorpCardToHq,
  install,
  rez,
  start,
  step,
  choose,
  visible,
  assertReplay,
  offer,
  apply,
} from "../../../../../tests/maintenance-window/backstop/fixture";
import { installRunnerProgramForTest } from "../../test-fixtures/mechanic-smoke-fixtures";
import { uninstallCorpInstalledCardToHq } from "../../game/state/zone-mutation";
import { addInstalledIceCounters } from "../../ability-engine/installed-ice-counters";
import {
  fixture as exchangeFixture,
  operation,
  choose as exchangeChoose,
} from "../../../../../tests/maintenance-window/replacement-by-parts-list/fixture";

it("installs normally, stacks only on the current innermost ICE and removes each inactive contribution", () => {
  let s = main();
  const inner = ice(s, 491, "hq", "inner");
  const outer = ice(s, 590, "hq", "outer");
  const other = ice(s, 491, "rd", "other");
  const id = moveCorpCardToHq(s, BACKSTOP);
  const initial = structuredClone(s);
  s = install(s, id);
  expect(s.cardInstances[id]!.rezzed).toBe(false);
  expect(visible(s, inner).strength).toBe(2);
  const before = s.corp.credits;
  s = rez(s, id);
  expect(s.corp.credits).toBe(before - 2);
  expect(visible(s, inner).strength).toBe(4);
  expect(visible(s, outer).strength).toBe(2);
  expect(visible(s, other).strength).toBe(2);
  assertReplay(initial, s);
  const second = root(s, BACKSTOP, "hq", "second");
  expect(visible(s, inner).strength).toBe(6);
  s.cardInstances[id]!.rezzed = false;
  expect(visible(s, inner).strength).toBe(4);
  s.cardInstances[id]!.rezzed = true;
  s.cardInstances[id]!.maintenance = true;
  expect(visible(s, inner).strength).toBe(4);
  uninstallCorpInstalledCardToHq(s, second);
  expect(visible(s, inner).strength).toBe(2);
  delete s.cardInstances[id]!.maintenance;
  expect(visible(s, inner).strength).toBe(4);
  uninstallCorpInstalledCardToHq(s, inner);
  expect(visible(s, outer).strength).toBe(4);
  uninstallCorpInstalledCardToHq(s, outer);
  expect(
    getPlayerView(s, "runner").servers.find((x) => x.id === "hq")!.ice,
  ).toEqual([]);
});

it("follows a real inner installation without revealing or skipping the unrezzed receiver; quotes the whole changed fort", () => {
  let s = main("backstop-inner-install");
  const inner = ice(s, 491, "hq", "old-inner");
  root(s, BACKSTOP, "hq", "source");
  const id = moveCorpCardToHq(s, 1223);
  const initial = structuredClone(s);
  const action = offer(
    s,
    "corp",
    (a) =>
      a.type === "install_card" &&
      a.source === id &&
      a.payload?.serverId === "hq" &&
      a.payload?.iceInstallIndex === 0,
  );
  const quote = JSON.parse(String(action.payload?.postInstallFortRunQuoteJson));
  expect(quote.complete).toBe(true);
  expect(
    quote.ice.find((x: { instanceId: string }) => x.instanceId === inner)
      .effectiveRunQuote.effectiveStrength,
  ).toBe(2);
  s = apply(s, action);
  expect(visible(s, inner).strength).toBe(2);
  const unknown = getPlayerView(s, "runner").servers.find((x) => x.id === "hq")!
    .ice[0]!;
  expect(unknown.known).toBe(false);
  expect(unknown.definitionId).toBeUndefined();
  expect(unknown.strength).toBeUndefined();
  expect(unknown.effectiveRunQuote).toBeUndefined();
  assertReplay(initial, s);
});

it("moves the bonus through a native reorder and revalidates the actual pump and break threshold", () => {
  let s = main("backstop-reorder");
  const inner = ice(s, 491, "hq", "old");
  const outer = ice(s, 491, "hq", "new");
  root(s, BACKSTOP, "hq", "support");
  const herman = root(s, 118, "hq", "herman");
  const breaker = installRunnerProgramForTest(s, 248);
  const initial = structuredClone(s);
  s = start(s);
  s = choose(s, [`herman_${herman}`]);
  s = choose(s, [`card_${outer}`, `card_${inner}`]);
  expect(s.corp.servers.find((x) => x.id === "hq")!.ice).toEqual([
    outer,
    inner,
  ]);
  expect(visible(s, outer).strength).toBe(4);
  expect(visible(s, inner).strength).toBe(2);
  // The new outer ICE is encountered first and no longer has the bonus.
  expect(s.run?.attackedServerId).toBe("hq");
  expect(s.run?.encounteredIceId).toBe(inner);
  expect(s.timingPoint).toBe("run.encounter_ice");
  const pump = () => {
    s = step(
      s,
      "runner",
      (a) => a.type === "pump_breaker" && a.payload?.breakerId === breaker,
    );
  };
  pump();
  pump();
  const broken = offer(
    s,
    "runner",
    (a) => a.type === "break_subroutine" && a.payload?.breakerId === breaker,
  );
  s = apply(s, broken);
  expect(
    applyAction(s, {
      matchId: s.matchId,
      side: "runner",
      actionId: broken.actionId,
      clientKnownStateVersion: broken.expiresAtStateVersion,
    }).ok,
  ).toBe(false);
  s = step(s, "runner", (a) => a.type === "continue_run");
  s = step(s, "runner", (a) => a.type === "continue_run");
  expect(s.timingPoint).toBe("run.encounter_ice");
  expect(s.run?.encounteredIceId).toBe(outer);
  pump();
  pump();
  expect(
    getLegalActions(s, "runner").some(
      (a) => a.type === "break_subroutine" && a.payload?.breakerId === breaker,
    ),
  ).toBe(false);
  pump();
  pump();
  s = step(
    s,
    "runner",
    (a) => a.type === "break_subroutine" && a.payload?.breakerId === breaker,
  );
  assertReplay(initial, s);
});

it("adds all signed contributions before the wear minimum and retains Minotaur's independent routines", () => {
  const s = main("backstop-strength-sum");
  const target = ice(s, 89, "hq", "minotaur");
  ice(s, 590, "hq", "code");
  const routines = visible(s, target, "corp").effectiveRunQuote!.subroutines;
  expect(visible(s, target).strength).toBe(4);
  root(s, BACKSTOP, "hq", "source");
  expect(visible(s, target).strength).toBe(6);
  expect(visible(s, target, "corp").effectiveRunQuote!.subroutines).toEqual(
    routines,
  );
  const worn = ice(s, 622, "rd", "worn");
  ice(s, 491, "rd", "outer");
  addInstalledIceCounters(s, worn, "strain", 4);
  root(s, BACKSTOP, "rd", "first");
  expect(visible(s, worn).strength).toBe(0);
  root(s, BACKSTOP, "rd", "second");
  expect(visible(s, worn).strength).toBe(1);
});

it("uses the paid upgrade-exchange continuation without automatic rez", () => {
  const f = exchangeFixture(624, [BACKSTOP]);
  const target = ice(f.state, 491, f.server, "exchange-target");
  const initial = structuredClone(f.state);
  let s = apply(f.state, operation(f.state, f.source, f.predecessor));
  s = exchangeChoose(s, f.targets[0]);
  expect(s.cardInstances[f.targets[0]!]!.rezzed).toBe(false);
  expect(visible(s, target).strength).toBe(2);
  s = rez(s, f.targets[0]!);
  expect(visible(s, target).strength).toBe(4);
  assertReplay(initial, s);
});
