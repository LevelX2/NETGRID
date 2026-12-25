import { expect, it } from "vitest";
import { getPlayerView, hashState, replayEvents } from "../../index";
import { beagleTrace } from "../../../../../tests/cards/rip-trace/fixture";

it.each([
  [0, 0, 0, false],
  [1, 0, 1, true],
  [2, 1, 3, true],
  [2, 1, 0, false],
] as const)(
  "Beagle binds a classic Trace to %i + %i marks, bid %i, success %s",
  (first, second, bid, success) => {
    const f = beagleTrace(first, second, bid);
    expect(f.encounter.corp.credits).toBe(f.before.corp.credits);
    const installation = f.encounter.cardInstances[f.ice]!.publicInstallation;
    expect(installation).toMatch(/^installed-position-v2:\d+$/);
    for (const side of ["corp", "runner"] as const) {
      const ref = side === "corp" ? f.ice : installation;
      const view = getPlayerView(f.encounter, side);
      const ice = view.servers
        .find((s) => s.id === "rd")!
        .ice.find((c) => c.instanceId === ref);
      expect(ice).toMatchObject({
        known: true,
        definitionId: 1115,
        effectiveRunQuote: { iceInstanceId: ref },
      });
      expect(view.run?.encounteredIce?.instanceId).toBe(ref);
      if (side === "runner")
        expect(JSON.stringify(view)).not.toContain(JSON.stringify(f.ice));
      const quote = ice?.effectiveRunQuote;
      expect(quote?.subroutines[0]).toMatchObject({
        type: "initiate_trace",
        traceLimit: first + second,
        traceSuccessEffect: { type: "add_tag", amount: 1 },
      });
    }
    expect(f.encounter.run?.attackedServerId).toBe("rd");
    expect(f.encounter.run?.encounteredIceId).toBe(f.ice);
    expect(f.opened.trace).toMatchObject({
      sourceRunId: f.encounter.run!.runId,
      sourceCardInstanceId: f.ice,
      subroutineIndex: 0,
      traceLimit: first + second,
      corpBidMax: first + second,
    });
    expect(getPlayerView(f.opened, "runner").pendingChoice).toBeUndefined();
    expect(f.result.corp.credits).toBe(f.encounter.corp.credits - bid);
    expect(f.result.trace).toBeUndefined();
    expect(f.result.runner.tags).toBe(f.before.runner.tags + (success ? 1 : 0));
    expect(f.result.eventLog.at(-1)?.publicPayload.traceSuccessful).toBe(
      success,
    );
    expect(
      replayEvents(f.before, f.result.eventLog.slice(f.before.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(f.result));
  },
);
