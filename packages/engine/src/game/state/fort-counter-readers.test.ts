import { expect, it } from "vitest";
import { createGameAfterSetup, getPlayerView, hashState } from "../../index";
import { createZoneRuntimeServices } from "../engine-runtime-internal/zone-runtime-services";
import { spyCountersForServer } from "../run/successful-run-followups";
import { poxCounterDisplaysForServer, spyCounterDisplaysForServer } from "../view/card-view";

it("keeps Pox and I Spy counts separate per fort and preserves the existing public counter displays", () => {
  const state = createGameAfterSetup({ seed: "public-fort-counter-reader" });
  const readers = createZoneRuntimeServices();
  expect(readers.poxCountersForServer(state, "hq")).toBe(0);
  expect(readers.spyCountersForServer(state, "hq")).toBe(0);
  // Controlled numeric fixture, not a new game rule or a played action.
  state.poxCountersByServer = { hq: 3.8, rd: 1.9 };
  state.spyCountersByServer = { hq: 5.2, rd: 2.8 };
  for (const [server, pox, spy] of [["hq", 3, 5], ["rd", 1, 2], ["archives", 0, 0]] as const) {
    expect(readers.poxCountersForServer(state, server)).toBe(pox);
    expect(readers.spyCountersForServer(state, server)).toBe(spy);
    expect(spyCountersForServer(state, server)).toBe(spy);
    expect(poxCounterDisplaysForServer(state, server)?.[0]?.amount ?? 0).toBe(pox);
    expect(spyCounterDisplaysForServer(state, server)?.[0]?.amount ?? 0).toBe(spy);
  }
  state.poxCountersByServer.archives = -1;
  state.spyCountersByServer.archives = -2;
  expect(readers.poxCountersForServer(state, "archives")).toBe(0);
  expect(readers.spyCountersForServer(state, "archives")).toBe(0);
  expect(spyCountersForServer(state, "archives")).toBe(0);

  state.poxCountersByServer = { hq: 3, rd: 1 };
  state.spyCountersByServer = { hq: 5, rd: 2 };
  const before = hashState(state);
  for (const side of ["runner", "corp"] as const) {
    for (const [server, pox, spy] of [["hq", 3, 5], ["rd", 1, 2]] as const) {
      const shown = getPlayerView(state, side).servers.find(s => s.id === server)?.counterDisplays;
      expect(shown?.find(c => c.id === "pox")?.amount).toBe(pox);
      expect(shown?.find(c => c.id === "spy")?.amount).toBe(spy);
    }
  }
  expect(hashState(state)).toBe(before);
});
