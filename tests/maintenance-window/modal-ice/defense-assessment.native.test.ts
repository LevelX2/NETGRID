import { expect, it } from "vitest";
import { getPlayerView, hashState } from "../../../packages/engine/src/index";
import { assessCorpScoreProtection } from "../../../packages/ai/src/runtime/corp-score-protection-assessment";
import { visibleCorpIceDefenseProfile } from "../../../packages/ai/src/runtime/semantic-runtime-corp-effective-defense";
import { corpEffectiveDefenseActivationCredits } from "../../../packages/ai/src/runtime/corp-exact-ice-rez-route";
import { encounter } from "./fixture";

it.each([658, 659] as const)(
  "Defense recognizes the actual quoted modes of %s",
  (id) => {
    const { state, source } = encounter(id, 5);
    const before = hashState(state);
    const view = getPlayerView(state, "corp");
    const ice = view.servers
      .flatMap((server) => server.ice)
      .find((card) => card.instanceId === source)!;
    expect(
      visibleCorpIceDefenseProfile(ice, ice.effectiveRunQuote!.subroutines),
    ).toMatchObject({
      isVisibleIce: true,
      hasMeaningfulTaxOrDamage: true,
      hasDirectEncounterCostOrDamage: true,
    });
    expect(corpEffectiveDefenseActivationCredits(ice.effectiveRunQuote!)).toBe(
      0,
    );
    expect(hashState(state)).toBe(before);
  },
);

it.each([0, 1, 2, 5])(
  "Argus supplies a bounded repeatable tax at %s credits, never a guaranteed trace stop",
  (credits) => {
    const { state } = encounter(658, credits);
    const view = getPlayerView(state, "corp");
    expect(
      assessCorpScoreProtection({
        serverIce: view.servers.find((server) => server.id === "rd")!.ice,
        runnerRig: view.opponent.rig!,
        runnerCredits: credits,
        maximumRunnerAccessSuccessProbability: { numerator: 1, denominator: 2 },
      }),
    ).toMatchObject({
      knowledge: "known",
      protectsScore: false,
      runnerAccessSuccessProbability: { numerator: 1, denominator: 1 },
      runnerCreditsRemainingOnBestAccessPath: Math.max(0, credits - 1),
    });
  },
);

it.each([0, 1, 3, 4, 5])(
  "Iris compares paying one exclusive fee with breaking at %s credits",
  (credits) => {
    const { state } = encounter(659, credits);
    const view = getPlayerView(state, "corp");
    expect(
      assessCorpScoreProtection({
        serverIce: view.servers.find((server) => server.id === "rd")!.ice,
        runnerRig: view.opponent.rig!,
        runnerCredits: credits,
        maximumRunnerAccessSuccessProbability: { numerator: 1, denominator: 2 },
      }),
    ).toMatchObject({
      knowledge: "known",
      protectsScore: credits < 4,
      runnerAccessSuccessProbability: {
        numerator: credits < 4 ? 0 : 1,
        denominator: 1,
      },
      ...(credits >= 4
        ? { runnerCreditsRemainingOnBestAccessPath: credits - 1 }
        : {}),
    });
  },
);

it("breaking Argus addresses its original single subroutine", () => {
  const { state } = encounter(658, 5, { breaker: 230 });
  const view = getPlayerView(state, "corp");
  expect(
    assessCorpScoreProtection({
      serverIce: view.servers.find((server) => server.id === "rd")!.ice,
      runnerRig: view.opponent.rig!,
      runnerCredits: 5,
      maximumRunnerAccessSuccessProbability: { numerator: 1, denominator: 2 },
    }),
  ).toMatchObject({
    knowledge: "known",
    runnerCreditsRemainingOnBestAccessPath: 4,
  });
});
