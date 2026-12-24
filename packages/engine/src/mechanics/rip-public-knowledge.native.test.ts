import { expect, it } from "vitest";
import {
  applyAction,
  buildMatchPlayerOffer,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../index";
import {
  bindExchangeTargets,
  chooseExchangeValue,
  payoffFixture,
  playPayoff,
  publicKnowledge,
} from "../../../../tests/cards/negotiated-exchange/fixture";

it.each([0, 1, 5])(
  "binds and exposes exactly %i cards and gains two credits per exposure",
  (count) => {
    const f = payoffFixture(publicKnowledge);
    const started = playPayoff(f);
    expect(started.corp.clicks).toBe(f.start.corp.clicks);
    expect(started.pendingChoice).toMatchObject({
      minSelections: 0,
      maxSelections: 5,
    });
    expect(
      started.pendingChoice?.options.some((o) => o.value === f.hardware),
    ).toBe(false);
    const offer = bindExchangeTargets(started, f.installed.slice(0, count));
    expect(offer.corp.credits).toBe(6);
    for (const view of [
      getPlayerView(offer, "runner"),
      buildMatchPlayerOffer(getPlayerView(offer, "runner")),
    ]) {
      expect(view.pendingChoice?.negotiatedExposureOffer).toMatchObject({
        creditsPerExposure: 2,
        positions: f.installed
          .slice(0, count)
          .map((id) =>
            expect.objectContaining({
              known: false,
              area:
                f.start.cardInstances[id]?.zone.zone === "serverIce"
                  ? "ice"
                  : "root",
              index: 0,
            }),
          ),
      });
      const data = JSON.stringify(view.pendingChoice);
      for (const id of f.installed) expect(data).not.toContain(id);
      expect(data).not.toContain("1162");
      expect(data).not.toContain("635");
      expect(data).not.toContain("588");
    }
    expect(
      getPlayerView(offer, "runner").publicEvents.at(-1)?.publicPayload
        .publicRevealDefinitionIds,
    ).toBeUndefined();
    const declined = chooseExchangeValue(offer, "decline");
    expect(declined.corp.clicks).toBe(f.start.corp.clicks);
    expect(declined.corp.credits).toBe(6);
    expect(
      getPlayerView(declined, "runner").publicEvents.at(-1)?.publicPayload
        .publicRevealDefinitionIds,
    ).toBeUndefined();
    const accepted = chooseExchangeValue(offer, "accept");
    expect(accepted.corp.credits).toBe(6 + count * 2);
    expect(accepted.runner.credits).toBe(2);
    expect(validateGameState(accepted).ok).toBe(true);
    expect(accepted.corp.servers).toEqual(offer.corp.servers);
    const runner = getPlayerView(accepted, "runner");
    for (const [index, id] of f.installed.entries()) {
      const card = accepted.cardInstances[id]!;
      if (card.zone.side !== "corp" || (card.zone.zone !== "serverRoot" && card.zone.zone !== "serverIce")) throw Error("fixture installation");
      const serverId = card.zone.serverId;
      const fort = accepted.corp.servers.find((s) => s.id === serverId)!;
      const seenFort = runner.servers.find((s) => s.id === fort.id)!;
      const area = card.zone.zone === "serverIce" ? "ice" : "root";
      const seen = seenFort[area][fort[area].indexOf(id)]!;
      expect(seen.known).toBe(index < count);
      if (index < count) expect(seen.definitionId).toBe(card.definitionId);
      else expect(seen.definitionId).toBeUndefined();
    }
    const receipt = runner.publicEvents.at(-1)?.publicPayload;
    expect(receipt?.revealedCount).toBe(count);
    expect(receipt?.resolvedEffects).toContainEqual(
      expect.objectContaining({
        kind: "negotiated_exchange",
        negotiationUnit: "exposure",
        negotiationTargetCount: count,
        negotiationBaseCredits: count * 2,
        negotiationCreditsGained: count * 2,
        negotiationExposedDefinitionIds: [1162, 1162, 588, 588, 635].slice(
          0,
          count,
        ),
      }),
    );
    expect(
      runner.servers
        .flatMap((server) => [...server.root, ...server.ice])
        .filter(
          (card) =>
            card.known && [588, 635, 1162].includes(card.definitionId ?? -1),
        ),
    ).toHaveLength(count);
    expect(
      replayEvents(f.start, accepted.eventLog.slice(f.start.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(accepted));
  },
);

it("never substitutes a target and does not pay for a bound installation which is already face up", () => {
  const f = payoffFixture(publicKnowledge);
  const offer = bindExchangeTargets(playPayoff(f), f.installed.slice(0, 2));
  const pending = offer.pendingChoice!;
  const action = getLegalActions(offer, "runner").find(
    (a) => a.type === "resolve_choice",
  )!;
  const stale = structuredClone(offer);
  const target = stale.cardInstances[f.ownUnrezzed]!;
  if (target.zone.side !== "corp" || target.zone.zone !== "serverRoot")
    throw Error("fixture");
  const serverId = target.zone.serverId;
  const server = stale.corp.servers.find((s) => s.id === serverId)!;
  server.root = server.root.filter((id) => id !== f.ownUnrezzed);
  expect(
    applyAction(stale, {
      matchId: offer.matchId,
      side: "runner",
      actionId: action.actionId,
      clientKnownStateVersion: offer.stateVersion,
      selectedChoices: {
        choiceId: pending.choiceId,
        selectedOptionIds: ["accept"],
      },
    }).ok,
  ).toBe(false);
  offer.cardInstances[f.ownUnrezzed]!.rezzed = true;
  offer.cardInstances[f.ownUnrezzed]!.faceup = true;
  const accepted = chooseExchangeValue(offer, "accept");
  expect(accepted.corp.credits).toBe(8);
  expect(accepted.eventLog.at(-1)?.publicPayload).toMatchObject({
    revealedCount: 1,
    publicRevealDefinitionIds: "1162",
  });
});
