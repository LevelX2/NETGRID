import { syntheticCardDefinitionId } from "@netgrid/engine/test-fixtures/synthetic-card-definition-id";
import { describe, expect, it } from "vitest";
import { remoteAccessFingerprint } from "./remote-access-fingerprint";

describe("remote access fingerprint", () => {
  it("includes side-safe identity, definition, position, counters and root count", () => {
    const definitionId = syntheticCardDefinitionId("asset-a");
    const card = {
      instanceId: "asset-1",
      definitionId,
      known: true,
      rezzed: true,
      advancementCounters: 0,
      counters: { bit: 3, credit: 2 },
    };
    const other = { ...card, instanceId: "asset-2" };
    const root = [card, other];
    const fingerprint = remoteAccessFingerprint({ serverId: "r1", root });
    expect(fingerprint.length).toBeGreaterThan(0);
    expect(remoteAccessFingerprint({ serverId: "r10", root })).not.toBe(fingerprint);
    for (const changed of [
      { ...card, definitionId: syntheticCardDefinitionId("asset-b") },
      { ...card, known: false },
      { ...card, rezzed: false },
      { ...card, advancementCounters: 1 },
    ]) {
      expect(remoteAccessFingerprint({ serverId: "r1", root: [changed, other] })).not.toBe(fingerprint);
    }
    expect(remoteAccessFingerprint({ serverId: "r1", root: [other, card] })).not.toBe(fingerprint);
    const harmless = { ...card, title: "Another display name", counters: { credit: 2, bit: 3 } };
    expect(remoteAccessFingerprint({ serverId: "r1", root: [harmless, other] })).toBe(fingerprint);
  });

  it("changes when the same definition is replaced by another instance", () => {
    const previous = remoteAccessFingerprint({
      serverId: "r1",
      root: [{ instanceId: "a", definitionId: syntheticCardDefinitionId("same"), known: true }],
    });
    const current = remoteAccessFingerprint({
      serverId: "r1",
      root: [{ instanceId: "b", definitionId: syntheticCardDefinitionId("same"), known: true }],
    });

    expect(previous).not.toBe(current);
  });

  it("changes when visible counters or root count changes", () => {
    const card = {
      instanceId: "a",
      definitionId: syntheticCardDefinitionId("asset"),
      known: true,
      counters: { bit: 1 },
    };
    const previous = remoteAccessFingerprint({ serverId: "r1", root: [card] });
    const changedCounters = remoteAccessFingerprint({
      serverId: "r1",
      root: [{ ...card, counters: { bit: 2 } }],
    });
    const changedRootCount = remoteAccessFingerprint({
      serverId: "r1",
      root: [card, { instanceId: "b", definitionId: syntheticCardDefinitionId("upgrade"), known: true }],
    });
    expect(changedCounters).not.toBe(previous);
    expect(changedRootCount).not.toBe(previous);
  });
});
