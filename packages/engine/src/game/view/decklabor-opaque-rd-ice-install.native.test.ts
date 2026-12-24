import { describe, expect, it } from "vitest";
import { DEMO_DECKS, type GameState, type LegalAction } from "@netgrid/shared";
import {
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
} from "../../index";
import {
  apply,
  encounterIce,
  installRunnerHardwareForTest,
  installRunnerResourceForTest,
  moveCorpCardToHq,
  putCorpIceOnServer,
  toRunnerTurnFromCorpMain,
} from "../../test-fixtures/mechanic-smoke-fixtures";

const DATA_WALL = 449;
const FILTER = 456;
const MILITECH_MRAM_CHIP = 345;
const INSIDE_INFORMATION = 1314;
const OPAQUE_RESOURCE = 50;

function withCards(
  deck: (typeof DEMO_DECKS)[keyof typeof DEMO_DECKS],
  ids: number[],
) {
  return {
    ...deck,
    cards: [
      ...deck.cards.filter(({ id }) => !ids.includes(id)),
      ...ids.map((id) => ({ id, quantity: 1 })),
    ],
  };
}

function fixture(existingLayer: boolean, credits = 5) {
  let state = createGameAfterSetup({
    seed: "native-rd-defense-quote-visibility-boundary",
    corpDeck: withCards(DEMO_DECKS.demo_corp_001, [DATA_WALL, FILTER]),
    runnerDeck: withCards(DEMO_DECKS.demo_runner_001, [
      MILITECH_MRAM_CHIP,
      INSIDE_INFORMATION,
      OPAQUE_RESOURCE,
    ]),
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  state.corp.credits = credits;
  if (existingLayer) {
    const id = putCorpIceOnServer(state, "rd", FILTER);
    Object.assign(state.cardInstances[id]!, { rezzed: true, faceup: true });
  }
  return { state, source: moveCorpCardToHq(state, DATA_WALL) };
}

function rdOffer(state: GameState, source: string): LegalAction {
  const action = getLegalActions(state, "corp").find(
    (a) =>
      a.type === "install_card" &&
      a.source === source &&
      a.payload?.serverId === "rd",
  );
  expect(action).toBeDefined();
  return action!;
}

function fort(action: LegalAction) {
  return JSON.parse(action.payload!.postInstallFortRunQuoteJson as string);
}

describe("R&D ICE installation under public versus opaque background", () => {
  it.each([false, true])(
    "separates exact cost and native placement from opaque run effects: existing layer=%s",
    (existingLayer) => {
      const { state, source } = fixture(existingLayer);
      const emptyBackground = rdOffer(state, source);
      expect(fort(emptyBackground).complete).toBe(true);
      installRunnerHardwareForTest(state, MILITECH_MRAM_CHIP);
      const publicBackground = rdOffer(state, source);
      expect(publicBackground.payload?.postInstallEffectiveRunQuoteJson).toBe(
        emptyBackground.payload?.postInstallEffectiveRunQuoteJson,
      );
      expect(fort(publicBackground).complete).toBe(true);
      expect(fort(publicBackground).ice).toEqual(fort(emptyBackground).ice);

      const hidden = installRunnerResourceForTest(state, OPAQUE_RESOURCE);
      state.cardInstances[hidden]!.faceup = false;
      const opaque = rdOffer(state, source);
      const corpVisibility = getPlayerView(state, "corp").opponent.rig;
      const originalCorpView = getPlayerView(state, "corp");
      expect(JSON.stringify(originalCorpView)).not.toContain(JSON.stringify(hidden));
      expect(JSON.stringify(originalCorpView)).not.toContain("Executive File Clerk");
      expect(
        getPlayerView(state, "runner").own.rig!.find(
          (card) => card.instanceId === hidden,
        ),
      ).toMatchObject({ known: true, definitionId: OPAQUE_RESOURCE });
      state.cardInstances[hidden]!.definitionId = INSIDE_INFORMATION;
      const alternative = rdOffer(state, source);
      expect(alternative).toEqual(opaque);
      expect(getPlayerView(state, "corp").opponent.rig).toEqual(corpVisibility);
      const swappedCorpView = getPlayerView(state, "corp");
      expect(swappedCorpView).toEqual(originalCorpView);
      expect(JSON.stringify(swappedCorpView)).not.toContain(JSON.stringify(hidden));
      expect(JSON.stringify(swappedCorpView)).not.toContain("Inside Information");
      expect(
        getPlayerView(state, "runner").own.rig!.find(
          (card) => card.instanceId === hidden,
        ),
      ).toMatchObject({ known: true, definitionId: INSIDE_INFORMATION });
      expect(fort(opaque)).toMatchObject({
        complete: false,
        reason: "hidden_background_source",
      });
      expect(opaque.payload?.postInstallEffectiveRunQuoteJson).toBeUndefined();
      expect(opaque.costs).toEqual(emptyBackground.costs);
      expect(opaque.payload).toMatchObject({
        postInstallRezQuoteComplete: true,
        postInstallRezQuoteFinalCredits: 1,
      });
      const once = () =>
        apply(state, "corp", (a) => a.actionId === opaque.actionId);
      const after = once();
      expect(after.corp.credits).toBe(
        state.corp.credits - Number(existingLayer),
      );
      expect(after.corp.servers.find(({ id }) => id === "rd")?.ice.at(-1)).toBe(
        source,
      );
      expect(after.cardInstances[source]!.rezzed).toBe(false);
      expect(after.corp.hq).not.toContain(source);
      expect(JSON.stringify(getPlayerView(after, "corp"))).not.toContain(
        JSON.stringify(hidden),
      );
      expect(JSON.stringify(getPlayerView(after, "runner"))).not.toContain(
        JSON.stringify(source),
      );
      expect(hashState(once())).toBe(hashState(after));
    },
  );

  it("observes legal prevention of the sole printed stop after actual install and Rez", () => {
    const { state, source } = fixture(false);
    const hidden = installRunnerResourceForTest(state, INSIDE_INFORMATION);
    state.cardInstances[hidden]!.faceup = false;
    const before = rdOffer(state, source);
    const installed = apply(
      state,
      "corp",
      (a) => a.actionId === before.actionId,
    );
    const encountered = encounterIce(
      toRunnerTurnFromCorpMain(installed),
      "rd",
      DATA_WALL,
    );
    expect(encountered.corp.credits).toBe(installed.corp.credits - 1);
    expect(encountered.cardInstances[source]!.rezzed).toBe(true);
    const prevented = apply(
      encountered,
      "runner",
      (a) =>
        a.payload?.runnerAbility === "hidden_prevent_encountered_subroutine",
    );
    expect(prevented.runner.rig.resources).not.toContain(hidden);
    expect(prevented.runner.heap).toContain(hidden);
    expect(prevented.runner.credits).toBe(encountered.runner.credits - 2);
    expect(prevented.run?.ignoredSubroutineIndexes).toContain(0);
  });

  it("does not mistake the availability of an installation for funds to Rez the first layer", () => {
    const { state, source } = fixture(false, 0);
    const install = rdOffer(state, source);
    expect(install.costs).toEqual([{ clicks: 1 }]);
    expect(install.payload?.postInstallRezQuoteFinalCredits).toBe(1);
    expect(
      getLegalActions(state, "corp").some((a) => a.type === "gain_credit"),
    ).toBe(true);
    const installed = apply(
      state,
      "corp",
      (a) => a.actionId === install.actionId,
    );
    const runner = toRunnerTurnFromCorpMain(installed);
    const approach = apply(
      runner,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "rd",
    );
    expect(
      getLegalActions(approach, "corp").some(
        (a) => a.type === "rez_ice" && a.source === source,
      ),
    ).toBe(false);
  });
});
