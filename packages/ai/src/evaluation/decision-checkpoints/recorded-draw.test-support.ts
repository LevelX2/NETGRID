import { hashGameState } from "@netgrid/engine";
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
  const installed = recorded.corp.servers.flatMap((server) => [
    ...server.ice,
    ...server.root,
  ]);
  recorded.publicInstallationCount = installed.length;
  installed.forEach((id, index) => {
    recorded.cardInstances[id]!.publicInstallation =
      `installed-position-v2:${index + 1}`;
  });
  expect(hashGameState(state)).toBe(hashGameState(recorded));
}
