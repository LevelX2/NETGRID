import { expect, it, vi } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../index";
import { apply } from "../test-fixtures/mechanic-smoke-fixtures";
import {
  cyberpunkBreachFixture,
  hitOnRdId,
} from "../../../../tests/cards/cyberpunk-breach/fixture";

// No Tech Cyberpunk is published on this checkout yet. The replacement below is
// confined to this test module. It is not a new card or a change to live Chuck.
vi.mock("../card-definitions", async (factory) => {
  const actual = await factory<typeof import("../card-definitions")>();
  return {
    ...actual,
    CARD_DEFINITIONS_BY_ID: {
      ...actual.CARD_DEFINITIONS_BY_ID,
      1262: {
        ...actual.CARD_DEFINITIONS_BY_ID[1262]!,
        subtypes: ["cyberpunk", "tech"],
      },
    },
  };
});

it("takes two Tech-bonus accesses in actual R&D order and does not regrant the Solo after one spend", () => {
  const f = cyberpunkBreachFixture({
    target: "rd",
    cardId: hitOnRdId,
    cops: 2,
    solos: 1,
    seed: "tech-fixture-breach",
  });
  f.before.runner.credits = 0;
  let s = apply(f.before, "runner", (a) => a.source === f.source);
  for (let i = 0; i < 12 && !s.run?.breach; ++i)
    s = apply(s, s.activeSide, (a) => a.type === "continue_run");
  expect(s.run!.breach!.queue.map((a) => a.cardInstanceId)).toEqual(
    f.targetIds.slice(0, 3),
  );
  expect(s.run!.cyberpunkBreach?.freeTrashesRemaining).toBe(1);
  const privatePayload = getPlayerView(s, "runner").publicEvents.find(
    (e) => e.publicPayload.cyberpunkBreachSource === hitOnRdId,
  );
  for (const id of f.targetIds)
    expect(JSON.stringify(privatePayload)).not.toContain(id);
  for (let i = 0; i < 3; i++) {
    expect(
      s.run?.breach?.queue[s.run.breach.currentIndex]?.cardInstanceId,
    ).toBe(f.targetIds[i]);
    s = apply(s, "runner", (a) => a.type === "access_card");
    const choice = getLegalActions(s, "runner").find(
      (a) => a.payload?.cyberpunkBreachTrashSource === hitOnRdId,
    );
    if (i === 0) {
      expect(choice).toBeDefined();
      s = apply(s, "runner", (a) => a.actionId === choice!.actionId);
      expect(s.corp.archives).toContain(f.targetIds[0]);
      expect(s.cardInstances[f.targetIds[0]!]!.zone).toEqual({ side: "corp", zone: "archives" });
      expect(s.corp.rd).not.toContain(f.targetIds[0]);
    } else expect(choice).toBeUndefined();
  }
  expect(s.run).toBeUndefined();
  expect(s.corp.rd).toEqual(f.targetIds.slice(1));
  expect(
    replayEvents(f.before, s.eventLog.slice(f.before.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(s));
});
