import { hashGameState } from "@netgrid/engine";
import { withPublicInstallations } from "../../../../engine/src/game/state/public-installation";
import type { GameState } from "@netgrid/shared";
import { expect } from "vitest";

// These draws predate public installation numbers. The draw changes no
// placements, so the existing board determines their exact order.
export function expectRecordedDraw(
  state: GameState,
  recorded: GameState,
  recordedHash: string,
) {
  expect(hashGameState(recorded)).toBe(recordedHash);
  // The archived state predates numbering entirely. Derive the new board
  // names from the single Engine authority, including both sides' placements.
  // Never borrow current state references or relax the full-state hash.
  expect(recorded.publicInstallationCount).toBeUndefined();
  expect(Object.values(recorded.cardInstances).every(
    card => card.publicInstallation === undefined,
  )).toBe(true);
  const named = withPublicInstallations(recorded);
  const spent = recorded.eventLog.at(-1)?.publicPayload.turnActionOrdinalEnd;
  const expected = typeof spent === "number" ? { ...named, turnActionsSpent: spent } : named;
  expect(hashGameState(state)).toBe(hashGameState(expected));
  expect(hashGameState(recorded)).toBe(recordedHash);
}
