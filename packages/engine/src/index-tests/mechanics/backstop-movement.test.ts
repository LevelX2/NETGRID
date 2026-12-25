import { expect, it } from "vitest";
import { getPlayerView } from "../../index";
import { addCorpCardToHqForTest } from "../../test-fixtures/index-test-helpers";
import { keepOnlyCorpHqCards } from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  BACKSTOP,
  main,
  root,
  start,
  choose,
  step,
  assertReplay,
  visible,
} from "../../../../../tests/maintenance-window/backstop/fixture";
import {
  main as swapMain,
  start as swapStart,
  swap,
  choose as swapChoose,
} from "../../../../../tests/maintenance-window/cross-coupling/fixture";

it("rederives recipients in both forts after the native paid ICE swap", () => {
  const f = swapMain({ local: [491, 622], other: [491, 622] });
  const targetServer = f.state.corp.servers.find((s) => s.id === f.targetId)!;
  const originServer = f.state.corp.servers.find((s) => s.id === f.originId)!;
  root(f.state, BACKSTOP, targetServer.id, "local-support");
  root(f.state, BACKSTOP, originServer.id, "other-support");
  root(f.state, BACKSTOP, originServer.id, "other-support-two");
  const outgoing = f.localIds[0]!,
    incoming = f.otherIds[1]!;
  expect(visible(f.state, outgoing).strength).toBe(4);
  expect(visible(f.state, incoming).strength).toBe(4);
  const started = swapStart(f);
  const option = swap(started.state, f.sourceIds[0], incoming, outgoing);
  const s = swapChoose(started.state, option.id);
  expect(s.corp.credits).toBe(started.state.corp.credits - 1);
  expect(s.corp.clicks).toBe(started.state.corp.clicks);
  expect(s.corp.servers.find((fort) => fort.id === f.targetId)?.ice).toEqual([incoming, f.localIds[1]]);
  expect(s.corp.servers.find((fort) => fort.id === f.originId)?.ice).toEqual([f.otherIds[0], outgoing]);
  expect(s.cardInstances[incoming]?.zone).toEqual({ side: "corp", zone: "serverIce", serverId: f.targetId });
  expect(s.cardInstances[outgoing]?.zone).toEqual({ side: "corp", zone: "serverIce", serverId: f.originId });
  expect(visible(s, incoming).strength).toBe(3); // inner Boreas: printed 1 + local 2
  expect(visible(s, outgoing).strength).toBe(2); // outer Wall loses the local bonus
  expect(visible(s, f.otherIds[0]!).strength).toBe(6);
  expect(visible(s, f.localIds[1]!).strength).toBe(4);
  assertReplay(started.initial, s);
});

it("never treats a temporary HQ encounter as installed innermost ICE", () => {
  let s = main("backstop-dreff");
  root(s, 570, "r1", "dreff");
  root(s, BACKSTOP, "r1", "source");
  const temporary = addCorpCardToHqForTest(s, 491, "temporary");
  keepOnlyCorpHqCards(s, [temporary]);
  const initial = structuredClone(s);
  s = start(s, "r1");
  const option = s.pendingChoice!.options.find((o) => o.value === temporary)!;
  s = choose(s, [option.id]);
  if (s.activeSide === "corp" && !s.pendingChoice)
    s = step(s, "corp", (a) => a.type === "continue_run");
  expect(s.run?.encounteredIceId).toBe(temporary);
  const slot = s.specialZones!.setAside.indexOf(temporary);
  expect(slot).toBeGreaterThanOrEqual(0);
  const reference = `hs${slot.toString(36)}`;
  expect(reference).not.toBe(temporary);
  for (const side of ["corp", "runner"] as const) {
    const target = getPlayerView(s, side).run!.encounteredIce!;
    expect(target.instanceId).toBe(side === "corp" ? temporary : reference);
    expect(target.effectiveRunQuote).toMatchObject({
      iceGeometry: { kind: "temporary" },
      effectiveStrength: 2,
    });
  }
  assertReplay(initial, s);
});
