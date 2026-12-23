import * as ai from "@netgrid/ai";
import { getLegalActions } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { afterEach, expect, it, vi } from "vitest";
import { currentSideOffers } from "./current-side-offers";
import {
  InMemoryMatchStorage,
  MultiplayerService,
  type StoredMatch,
} from "./multiplayer";

/** Keeps the live state objects that the service goes on using after saving. */
class LiveStateStorage extends InMemoryMatchStorage {
  readonly liveStates: GameState[] = [];

  override async save(record: StoredMatch): Promise<void> {
    if (record.gameState) this.liveStates.push(record.gameState);
    await super.save(record);
  }
}

afterEach(() => {
  vi.restoreAllMocks();
});

it("derives both sides' offers once per state and keeps them native", async () => {
  const storage = new LiveStateStorage();
  const service = new MultiplayerService(storage, {
    tokenSalt: "current-side-offers",
    now: () => "2026-12-23T12:00:00.000Z",
  });
  try {
    const match = await service.createMatch({
      hostSide: "runner",
      mode: "ai_vs_ai",
      aiPacingMode: "manual",
      aiTraceMode: "detailed",
      seed: "current-side-offers",
    });
    const derive = vi.spyOn(ai, "selectAiDecisionSideForState");
    for (let step = 0; step < 16; step += 1) {
      derive.mockClear();
      storage.liveStates.length = 0;
      const result = await service.advanceAi({
        matchId: match.matchId,
        side: "runner",
        sessionToken: match.hostSessionToken,
        mode: "single_step",
      });
      if (!result.ok) throw new Error(result.error.code);
      // Once for the loaded state and once for the state after the action.
      expect(derive).toHaveBeenCalledTimes(2);

      // The clock, the AI step and both payloads have read the offers by now.
      const state = storage.liveStates.at(-1)!;
      const offers = currentSideOffers(state);
      expect(derive).toHaveBeenCalledTimes(2);
      expect(offers.bySide).toEqual({
        runner: getLegalActions(state, "runner"),
        corp: getLegalActions(state, "corp"),
      });
      const native = ai.selectAiDecisionSideForState(state);
      expect(offers.aiDecisionSide).toBe(native.side);
      expect(offers.aiDecisionActions).toEqual(native.legalActions);
    }
  } finally {
    service.closeStorage();
  }
}, 60_000);
