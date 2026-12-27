import { describe, expect, it } from "vitest";
import {
  InMemoryMatchStorage,
  MultiplayerService,
  type MatchCardPool,
} from "./multiplayer";
import { assertInviteLobbyPayloadRedacted } from "./invite-lobby-redaction.test-helper";

async function invitation(cardPool: MatchCardPool, isPublic = false) {
  const storage = new InMemoryMatchStorage();
  const service = new MultiplayerService(storage, {
    tokenSalt: "join-card-pool-test",
    allowTestCards: true,
  });
  const created = await service.createMatch({
    hostSide: "runner",
    mode: "human_vs_human",
    isPublic,
    settings: { cardPool },
    participantADecks: {
      runnerDeckSnapshotId: "standard_standard_runner_bit_denial_lock_1.1.0",
      corpDeckSnapshotId: "standard_standard_corp_cheap_bag_tricks_1.1.0",
    },
  });
  const token = new URL(created.joinUrl!).searchParams.get("joinToken")!;
  return { storage, service, created, token };
}

describe("join-info deck-pool provenance", () => {
  it("rejects an unknown selected set at match creation", async () => {
    await expect(invitation("originalset_unknown")).rejects.toThrow(
      "match_card_pool_invalid",
    );
  });

  it("does not project an invalid stored pool as a valid invitation", async () => {
    const { storage, service, created, token } =
      await invitation("originalset");
    const record = (await storage.load(created.matchId))!;
    record.match.settings.cardPool = "originalset_unknown";
    await storage.save(record);
    const info = await service.getJoinInfo(created.matchId, token);
    expect(info).toMatchObject({
      code: "server_operation_failed",
      diagnosticCode: "join_info_card_pool_invalid",
    });
    expect(info).not.toHaveProperty("cardPool");
  });
  it.each([
    "originalset",
    "originalset_classic",
    "originalset_proteus",
    "originalset_classic_proteus",
    "originalset_maintenance-window",
    "originalset_classic_maintenance-window",
    "originalset_maintenance-window_proteus",
    "originalset_classic_maintenance-window_proteus",
  ] as const)(
    "projects only the validated invitation's pool %s",
    async (cardPool) => {
      const { service, created, token } = await invitation(cardPool);
      const info = await service.getJoinInfo(created.matchId, token);
      expect(info).toEqual({
        preselectedDecks: false,
        hostReplaySharing: "private",
        matchId: created.matchId,
        status: "pending",
        availableSide: "corp",
        cardPool,
        rulesFormatId: "unlimited",
        rulesFormatRevision: "classic-2026-12-06",
      });
      assertInviteLobbyPayloadRedacted(info, "authorized join pool");
      expect(await service.getJoinInfo(created.matchId)).not.toHaveProperty(
        "cardPool",
      );
      expect(
        await service.getJoinInfo(created.matchId, "wrong-token"),
      ).toMatchObject({ code: "invalid_token" });
    },
  );

  it("keeps the offered Corp seat empty when the joiner selects a wrong-side deck", async () => {
    const { storage, service, created, token } = await invitation(
      "originalset_classic_proteus",
    );
    const matchId = created.matchId;
    const before = await storage.load(matchId);
    expect(before).toBeDefined();
    const pair = {
      token,
      runnerDeckSnapshotId: "standard_standard_runner_bit_denial_lock_1.1.0",
      corpDeckSnapshotId: "standard_standard_corp_cheap_bag_tricks_1.1.0",
    };
    const denied = await service.joinMatch(matchId, {
      ...pair,
      corpDeckSnapshotId: pair.runnerDeckSnapshotId,
    });
    expect(denied).toMatchObject({ error: { code: "join_deck_invalid" } });
    expect(await storage.load(matchId)).toEqual(before);

    const accepted = await service.joinMatch(matchId, pair);
    expect(accepted).toMatchObject({ matchId, side: "corp" });
    const joined = await storage.load(matchId);
    expect(joined?.match.settings.cardPool).toBe("originalset_classic_proteus");
    expect(joined?.match.deckSetup.assignment).toMatchObject({
      runnerPlayer: "player_a",
      corpPlayer: "player_b",
    });
    expect(joined?.match.deckSetup.corpSnapshotId).toBe(pair.corpDeckSnapshotId);
    expect(joined?.match.deckSetup.runnerSnapshotId).toBe(
      pair.runnerDeckSnapshotId,
    );
  });

  it("uses the same open-LAN authorization as joining without a token", async () => {
    const { service, created } = await invitation(
      "originalset_classic_proteus",
      true,
    );
    expect(await service.getJoinInfo(created.matchId)).toMatchObject({
      matchId: created.matchId,
      availableSide: "corp",
      cardPool: "originalset_classic_proteus",
    });
  });

  it("fails closed when an authorized match has lost its canonical pool", async () => {
    const { storage, service, created, token } = await invitation(
      "originalset_proteus",
    );
    const record = (await storage.load(created.matchId))!;
    delete record.match.settings.cardPool;
    await storage.save(record);
    const info = await service.getJoinInfo(created.matchId, token);
    expect(info).toMatchObject({
      code: "server_operation_failed",
      diagnosticCode: "join_info_card_pool_missing",
    });
    expect(info).not.toHaveProperty("cardPool");
    assertInviteLobbyPayloadRedacted(info, "missing canonical pool");
  });
});
