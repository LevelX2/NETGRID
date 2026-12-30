import type { GameState } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { corpGeneralCreditAvailability } from "./corp-general-credit-availability";
import {
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
} from "../../index";
import { addRezzedCorpIceForTest } from "../../test-fixtures/index-test-helpers";
import {
  apply,
  putCorpRootInRemote,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { ORIGINALSET_DEFAULT_DECKS } from "@netgrid/shared";

function state(total: number, reserved?: number): GameState {
  return {
    corp: { credits: total },
    ...(reserved === undefined
      ? {}
      : {
          corpTemporaryInstallRezCredits: {
            sourceCardInstanceId: "source",
            sourceDefinitionId: 2130352946,
            remaining: reserved,
            usableFor: "corp_install_or_rez",
            returnUnusedAtTurnEnd: true,
          },
        }),
  } as GameState;
}

function governmentContractFixture() {
  const governmentContract = 117;
  const initial = apply(
    createGameAfterSetup({
      seed: "native-corp-general-credit-reserve",
      corpDeck: {
        ...ORIGINALSET_DEFAULT_DECKS.corp,
        cards: [
          ...ORIGINALSET_DEFAULT_DECKS.corp.cards,
          { id: governmentContract, quantity: 1 },
        ],
      },
    }),
    "corp",
    (action) => action.type === "mandatory_draw",
  );
  const contract = putCorpRootInRemote(initial, governmentContract);
  const card = initial.cardInstances[contract]!;
  card.rezzed = true;
  card.faceup = true;
  card.advancementCounters = 1;
  initial.corp.credits = 0;
  return { initial, contract };
}

describe("Corp general credit availability", () => {
  it("subtracts the included reserve exactly without mutating either pool", () => {
    const current = state(4, 3);
    expect(corpGeneralCreditAvailability(current)).toBe(1);
    expect(current.corp.credits).toBe(4);
    expect(current.corpTemporaryInstallRezCredits?.remaining).toBe(3);
    expect(corpGeneralCreditAvailability(state(3, 3))).toBe(0);
    expect(corpGeneralCreditAvailability(state(4))).toBe(4);
  });

  it("keeps native Government Contract funding out of advancement", () => {
    const { initial, contract } = governmentContractFixture();
    const funded = apply(
      initial,
      "corp",
      (action) =>
        action.type === "activated_card_ability" && action.source === contract,
    );
    expect(funded.corp.credits).toBe(3);
    expect(funded.corpTemporaryInstallRezCredits?.remaining).toBe(3);
    expect(
      getLegalActions(funded, "corp").some(
        (action) =>
          action.type === "advance_card" && action.source === contract,
      ),
    ).toBe(false);

    const generalCredit = apply(
      funded,
      "corp",
      (action) => action.type === "gain_credit",
    );
    expect(generalCredit.corp.credits).toBe(4);
    const advanced = apply(
      generalCredit,
      "corp",
      (action) => action.type === "advance_card" && action.source === contract,
    );
    expect(advanced.corp.credits).toBe(3);
    expect(advanced.corpTemporaryInstallRezCredits?.remaining).toBe(3);
    expect(advanced.cardInstances[contract]?.advancementCounters).toBe(
      generalCredit.cardInstances[contract]!.advancementCounters + 1,
    );
  });

  it("keeps Government Contract credits out of Iris repairs", () => {
    const { initial, contract } = governmentContractFixture();
    const iris = addRezzedCorpIceForTest(initial, 659, "rd", "iris");
    initial.cardInstances[iris]!.maintenance = true;
    const funded = apply(
      initial,
      "corp",
      (a) => a.type === "activated_card_ability" && a.source === contract,
    );
    const repair = (current: GameState) =>
      getLegalActions(current, "corp").find(
        (a) => a.type === "repair_card" && a.source === iris,
      );
    expect(repair(funded)).toBeUndefined();
    const one = apply(funded, "corp", (a) => a.type === "gain_credit");
    expect(repair(one)).toBeUndefined();
    const two = apply(one, "corp", (a) => a.type === "gain_credit");
    const repaired = apply(
      two,
      "corp",
      (a) => a.type === "repair_card" && a.source === iris,
    );
    expect(repaired.corp.clicks).toBe(two.corp.clicks - 1);
    expect(repaired.corp.credits).toBe(3);
    expect(repaired.corpTemporaryInstallRezCredits?.remaining).toBe(3);
    expect(repaired.cardInstances[iris]?.maintenance).toBeFalsy();
    expect(
      replayEvents(initial, repaired.eventLog.slice(initial.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(repaired));
  });

  it.each([
    [-1, 0],
    [2, 3],
    [3, -1],
    [3, 0.5],
    [3, Number.NaN],
    [Number.NaN, 0],
  ])(
    "fails closed for malformed total/reserved amounts %s/%s",
    (total, reserved) => {
      expect(() =>
        corpGeneralCreditAvailability(state(total!, reserved!)),
      ).toThrow("Creditpool ist ungültig");
    },
  );
});
