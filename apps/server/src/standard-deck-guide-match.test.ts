import {
  PRODUCT_DEFAULT_CORP_SNAPSHOT_ID,
  PRODUCT_DEFAULT_RUNNER_SNAPSHOT_ID,
} from "@netgrid/runtime-data/product-default-decks";
import { describe, expect, it } from "vitest";

import { InMemoryMatchStorage, MultiplayerService } from "./multiplayer";

describe("standard deck guide match projection", () => {
  it("keeps each standard guide reference own-only across join and reconnect", async () => {
    const service = new MultiplayerService(new InMemoryMatchStorage(), {
      tokenSalt: "standard-guide-match-projection",
    });
    const created = await service.createMatch({
      hostSide: "runner",
      participantADecks: {
        runnerDeckSnapshotId:
          "standard_standard_runner_rent_i_con_shellspiel_2026_07_17_1.0.0",
        corpDeckSnapshotId: PRODUCT_DEFAULT_CORP_SNAPSHOT_ID,
      },
      participantBDecks: {
        runnerDeckSnapshotId: PRODUCT_DEFAULT_RUNNER_SNAPSHOT_ID,
        corpDeckSnapshotId: "standard_standard_corp_chrome_rush_bureau_1.1.0",
      },
      settings: { cardPool: "originalset_classic_proteus" },
    });

    expect(created.playerView).toBeUndefined();

    const joinToken = new URL(created.joinUrl ?? "").searchParams.get(
      "joinToken",
    );
    if (!joinToken) throw new Error("Missing join token");
    const joined = await service.joinMatch(created.matchId, {
      token: joinToken,
      displayName: "Corp",
    });
    if ("error" in joined) throw new Error(joined.error.message);
    if (!joined.playerView) throw new Error("Missing active player view");
    expect(joined.playerView.ownDeckGuideRef).toEqual({
      standardDeckId: "standard_corp_chrome_rush_bureau",
    });
    expect(joined.playerView).not.toHaveProperty("opponentDeckGuideRef");
    expect(joined.playerView).not.toHaveProperty("aiOpponentStandardDeckId");
    expect(joined.playerView.deckMetadata?.opponent).not.toHaveProperty(
      "standardDeckId",
    );

    const reconnected = await service.reconnectMatch(created.matchId, {
      side: "runner",
      sessionToken: created.hostSessionToken,
      reconnectToken: created.hostReconnectToken,
    });
    if ("error" in reconnected) throw new Error(reconnected.error.message);
    if (!reconnected.playerView) throw new Error("Missing active player view");
    expect(reconnected.playerView.ownDeckGuideRef).toEqual({
      standardDeckId: "standard_runner_rent_i_con_shellspiel_2026_07_17",
    });
    expect(reconnected.playerView).not.toHaveProperty("opponentDeckGuideRef");
    expect(reconnected.playerView).not.toHaveProperty(
      "aiOpponentStandardDeckId",
    );
    expect(reconnected.playerView.deckMetadata?.opponent).not.toHaveProperty(
      "standardDeckId",
    );
    expect(JSON.stringify(reconnected.playerView)).not.toContain(
      "contentByLocale",
    );
  });
  it("binds only the played standard decks for AI display and completed results", async () => {
    const service = new MultiplayerService(new InMemoryMatchStorage(), {
      tokenSalt: "standard-name-projection",
    });
    const created = await service.createMatch({
      hostSide: "runner",
      mode: "human_runner_vs_corp_ai",
      aiDeckPolicy: "selected",
      seed: "standard-deck-names",
      isPublic: true,
      participantADecks: {
        runnerDeckSnapshotId: PRODUCT_DEFAULT_RUNNER_SNAPSHOT_ID,
        corpDeckSnapshotId: PRODUCT_DEFAULT_CORP_SNAPSHOT_ID,
      },
      participantBDecks: {
        runnerDeckSnapshotId: PRODUCT_DEFAULT_RUNNER_SNAPSHOT_ID,
        corpDeckSnapshotId: "standard_standard_corp_chrome_rush_bureau_1.1.0",
      },
      settings: { cardPool: "originalset_classic_proteus" },
    });
    expect(created.playerView?.aiOpponentStandardDeckId).toBe(
      "standard_corp_chrome_rush_bureau",
    );
    expect(created.playerView?.ownDeckGuideRef?.standardDeckId).toBe(
      "standard_runner_bit_denial_lock",
    );
    expect(created.playerView?.deckMetadata?.opponent.deckName).toBe(
      "Chrome Rush Bureau",
    );
    const result = await service.forfeitMatch({
      matchId: created.matchId,
      side: "runner",
      sessionToken: created.hostSessionToken,
    });
    expect(result.ok).toBe(true);
    const entries = await service.listRecentGameResults(20);
    expect(entries[0]).toMatchObject({
      runner: {
        standardDeckId: "standard_runner_bit_denial_lock",
        deckName: "Bit-Denial Lock",
      },
      corp: {
        standardDeckId: "standard_corp_chrome_rush_bureau",
        deckName: "Chrome Rush Bureau",
      },
    });
  });
});
