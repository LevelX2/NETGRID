import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import type { AiPublicEvent, PublicGameEvent } from "@netgrid/shared";
import { buildAiDecisionInputDto } from "../input-dto";
import { reconstructBeliefState } from "../belief-state";
import type { AiDecisionInputWithDeckCapabilities } from "./ai-decision-input";
const saved = JSON.parse(
  readFileSync(
    new URL(
      "../../../../data/scenarios/ai-decision-checkpoints/cp-deep692-gypsy-public-hq-storage.json",
      import.meta.url,
    ),
    "utf8",
  ),
) as {
  checkpoint: { input: AiDecisionInputWithDeckCapabilities };
  enginePublicEvent: PublicGameEvent;
};
function project(change?: "not_stored" | "no_identity" | "private_sentinels") {
  const input = structuredClone(saved.checkpoint.input),
    event = structuredClone(saved.enginePublicEvent);
  if (change === "not_stored") event.publicPayload.agendaStoredInHq = false;
  if (change === "no_identity")
    delete event.publicPayload.storedAgendaDefinitionId;
  if (change === "private_sentinels") {
    event.publicPayload.privateHqOrder = ["private_sentinel_card"];
    event.publicPayload.privateHumanHand = "private_sentinel_hand";
  }
  const replace = (e: AiPublicEvent): AiPublicEvent =>
    e.eventId === event.eventId ? event : e;
  const params = {
    ...input,
    playerView: {
      ...input.playerView,
      publicEvents: input.playerView.publicEvents.map(replace),
    },
    eventTail: input.eventTail.map(replace),
  };
  return { ...input, ...buildAiDecisionInputDto(params) };
}
it("retains the two published HQ-storage facts through the real native DTO boundary", () => {
  const input = project(),
    event = input.playerView.publicEvents.find((e) => e.eventId === saved.enginePublicEvent.eventId);
  expect(event?.publicPayload).toMatchObject({
    agendaStoredInHq: true,
    storedAgendaDefinitionId: 424,
  });
  expect(
    input.eventTail.find((e) => e.eventId === saved.enginePublicEvent.eventId)?.publicPayload,
  ).toMatchObject({
    agendaStoredInHq: true,
    storedAgendaDefinitionId: 424,
  });
});
it("lets the existing belief owner learn the agenda that the Engine publicly moved to HQ", () => {
  const memory =
    reconstructBeliefState(project()).runnerOpponentModel?.hqHandMemory;
  expect(memory?.knownDefinitions).toContain(424);
  expect(memory?.ledger.safeDefinitions).toContainEqual(
    expect.objectContaining({
      definitionId: 424,
      sourceEventIds: expect.arrayContaining([saved.enginePublicEvent.eventId]),
    }),
  );
});
it.each(["not_stored", "no_identity"] as const)(
  "does not invent a stored HQ agenda from incomplete public evidence: %s",
  (boundary) => {
    expect(
      reconstructBeliefState(project(boundary)).runnerOpponentModel
        ?.hqHandMemory?.knownDefinitions,
    ).not.toContain(424);
  },
);
it("retains public knowledge while rejecting unrelated private hand and deck identities", () => {
  const input = project("private_sentinels"),
    serialized = JSON.stringify(input);
  expect(serialized.includes("private_sentinel")).toBe(false);
  expect(
    reconstructBeliefState(input).runnerOpponentModel?.hqHandMemory
      ?.knownDefinitions,
  ).toContain(424);
});
