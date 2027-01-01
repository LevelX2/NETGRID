import { describe, expect, it } from "vitest";
import type { DeckPublicMetadata, Side } from "@netgrid/shared";
import { buildMatchInformation } from "./match-information-model";

function metadata(side: Side, deckName: string): DeckPublicMetadata {
  return { side, deckName, identityCardId: 1, cardPoolSnapshotId: "pool",
    formatProfileId: "format", deckHash: "private-hash" };
}
describe("current side-safe match details", () => {
  it.each(["corp", "runner"] as const)("never displays the human opponent's name or hash from a supplied deck field (%s)", (side) => {
    const other = side === "corp" ? "runner" : "corp";
    const own = metadata(side, "My deck");
    // Controlled opponent-name contamination. Actual Engine PlayerView excludes it.
    const opponent = metadata(other, "Opposing secret deck");
    const info = buildMatchInformation({
      matchId: "M", matchStatus: "active", matchVersion: 48, mode: "human_vs_human",
      ownName: "My player", opponentName: "Other player", connected: true, interrupted: false,
      view: { side, stateVersion: 42, rulesFormatId: "unlimited", deckMetadata: { own, opponent } }, locale: "de",
    });
    expect(info.players.find(p => p.side === side)).toMatchObject({ name: "My player", deck: "My deck" });
    expect(info.players.find(p => p.side === other)?.deck).toBeUndefined();
    expect(info.players.find(p => p.side === other)?.name).toBe("Other player");
    expect(JSON.stringify(info)).not.toContain("private-hash");
    expect(info.format).toBe("Unlimited");
  });
  it("uses only the currently supplied AI deck name and does not invent a hidden deck", () => {
    const own = metadata("runner", "Runner");
    const ai = metadata("corp", "Maestro deck");
    const input = {
      matchId: "M", matchStatus: "active" as const, matchVersion: 48,
      mode: "human_runner_vs_corp_ai" as const, ownName: "My player", opponentName: "Maestro",
      connected: false, interrupted: false,
      view: { side: "runner" as const, stateVersion: 42, rulesFormatId: "unlimited" as const, deckMetadata: { own, opponent: ai } },
      locale: "en" as const,
    };
    expect(buildMatchInformation(input)).toMatchObject({ status: "disconnected", players: [{ side: "corp", deck: "Maestro deck" }, { side: "runner", deck: "Runner" }] });
    const { deckName, deckHash, ...hidden } = ai;
    expect(buildMatchInformation({ ...input, view: { ...input.view, deckMetadata: { own, opponent: hidden } } }).players[0]?.deck).toBeUndefined();
  });
});
