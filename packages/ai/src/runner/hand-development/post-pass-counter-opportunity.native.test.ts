import { createGameAfterSetup } from "@netgrid/engine";
import { DEMO_DECKS } from "@netgrid/shared";
import { expect, it } from "vitest";
import { addRezzedCorpIceForTest } from "../../../../engine/src/test-fixtures/index-test-helpers";
import {
  installRunnerProgramForTest,
  moveRunnerCardCopyToGrip,
  toRunnerTurn,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { settlePublicInstallations } from "../../../../engine/src/game/state/public-installation";
import { nativeInput } from "../../../../../tests/maintenance-window/final-support/fixture";
import { currentPostPassCounterPreparation } from "../../actions/post-pass-counter-preparation";
import { postPassCounterOpportunity } from "./post-pass-counter-opportunity";

it("keeps all native conditional-strength receivers bound while pricing one breaker", () => {
  const deck = DEMO_DECKS.demo_runner_001,
    ids = [710, 712, 713, 714];
  const state = toRunnerTurn(
    createGameAfterSetup({
      seed: "post-pass-counter-full-rig",
      runnerDeck: {
        ...deck,
        cards: [
          ...deck.cards.filter((c) => !ids.includes(c.id)),
          ...ids.map((id) => ({ id, quantity: 1 })),
        ],
      },
    }),
  );
  const crowbar = installRunnerProgramForTest(state, 710);
  const bodyguard = installRunnerProgramForTest(state, 712);
  installRunnerProgramForTest(state, 713);
  const cavitation = moveRunnerCardCopyToGrip(state, 714);
  const ice = addRezzedCorpIceForTest(
    state,
    73,
    "rd",
    "post-pass-counter-full-rig",
  );
  settlePublicInstallations(state);
  state.runner.credits = 12;
  const input = nativeInput(state, "runner");
  const card = input.playerView.own.gripOrHq.find(
    (c) => c.instanceId === cavitation,
  );
  const rig = input.playerView.own.rig ?? [];
  const candidate = rig.find((c) => c.instanceId === crowbar);
  const correct = rig.find((c) => c.instanceId === bodyguard);
  if (!card || !candidate || !correct)
    throw Error("Incomplete native test fixture.");
  const targetRef = state.cardInstances[ice]!.publicInstallation;
  expect(targetRef).toBeDefined();
  expect(targetRef).not.toBe(ice);
  const projected = currentPostPassCounterPreparation(
    input,
    cavitation,
  )?.targets.find((t) => t.targetIceId === targetRef);
  const quote =
    projected?.after.effectiveRunQuote?.conditionalIcebreakerStrength;
  expect(quote?.contributions.map((c) => c.targetCardInstanceId)).toEqual(
    expect.arrayContaining([crowbar, bodyguard]),
  );
  expect(
    postPassCounterOpportunity(input, card, [candidate], 0, 0),
  ).toBeUndefined();
  const result = postPassCounterOpportunity(input, card, [correct], 0, 0);
  expect(result).toMatchObject({ consumerId: bodyguard, targetIceId: targetRef });
  expect(result?.conditionalSaving).toBeGreaterThan(0);
});
