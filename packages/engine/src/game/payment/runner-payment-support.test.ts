import type { CardInstanceId, GameState } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import type { CardCapabilityAuthoritySources } from "../../ability-engine/card-capability-binding";
import { runnerCostPenaltySupportCreditCapacity } from "./runner-payment-support";
import { DEMO_DECKS } from "@netgrid/shared";
import {
  CARD_DEFINITIONS_BY_ID,
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
  toPublicEventForSide,
} from "../../index";
import { toPublicEvent } from "../view/public-event-view";
import {
  apply,
  applyChoice,
  installRunnerResourceForTest,
  moveRunnerCardToGrip,
  removeEverywhere,
  toRunnerTurn,
} from "../../test-fixtures/mechanic-smoke-fixtures";

import { runnerDrawTaxQuote } from "../view/runner-draw-tax-quote";
import { addRezzedCorpRootForTest } from "../../test-fixtures/index-test-helpers";

describe("runner payment support", () => {
  it.each([
    [210, 191],
    [191, 210],
  ])(
    "funds a seven-credit installation using banks %i and %i once",
    (first, second) => {
      const initial = toRunnerTurn(
        createGameAfterSetup({
          seed: "two-bank-support",
          runnerDeck: {
            ...DEMO_DECKS.demo_runner_001,
            cards: [
              ...DEMO_DECKS.demo_runner_001.cards,
              ...[first, second, 227].map((id) => ({ id, quantity: 1 })),
            ],
          },
        }),
      );
      const ids = [first, second]
        .map((id) => installRunnerResourceForTest(initial, id))
        .sort();
      const [chiba, swiss] = first === 191 ? ids : [...ids].reverse();
      for (const [id, definitionId] of [
        [chiba!, 191],
        [swiss!, 210],
      ] as const) {
        Object.assign(initial.cardInstances[id]!, {
          definitionId,
          faceup: false,
          rezzed: false,
        });
      }
      const card = moveRunnerCardToGrip(initial, 227);
      initial.runner.credits = 1;
      expect(runnerCostPenaltySupportCreditCapacity(initial)).toBe(6);
      const install = getLegalActions(initial, "runner").find(
        (a) => a.type === "install_card" && a.payload?.cardId === card,
      )!;
      const opened = apply(
        initial,
        "runner",
        (a) => a.actionId === install.actionId,
      );
      const funded = apply(opened, "runner", (a) => a.source === chiba);
      expect(runnerCostPenaltySupportCreditCapacity(funded)).toBe(3);
      const paid = apply(
        funded,
        "runner",
        (a) =>
          a.source === swiss &&
          a.costs?.some((cost) => cost.credits === 3) === true,
      );
      expect(runnerCostPenaltySupportCreditCapacity(paid)).toBe(0);
      const done = apply(
        paid,
        "runner",
        (a) => a.actionId === install.actionId,
      );
      expect(done.runner.credits).toBe(0);
      expect(done.runner.rig.programs).toContain(card);
      expect(
        replayEvents(initial, done.eventLog.slice(initial.eventLog.length)),
      ).toMatchObject({
        ok: true,
        actualFinalStateHash: hashState(done),
      });
    },
  );

  it("uses Chiba's real credit gain before paying the bound program install", () => {
    const chiba = 191;
    const program = 222;
    const initial = toRunnerTurn(
      createGameAfterSetup({
        seed: "native-runner-support-payment",
        runnerDeck: {
          ...DEMO_DECKS.demo_runner_001,
          cards: [
            ...DEMO_DECKS.demo_runner_001.cards,
            { id: chiba, quantity: 1 },
            { id: program, quantity: 1 },
          ],
        },
      }),
    );
    const bank = installRunnerResourceForTest(initial, chiba);
    initial.cardInstances[bank]!.faceup = false;
    initial.cardInstances[bank]!.rezzed = false;
    const target = moveRunnerCardToGrip(initial, program);
    const price = CARD_DEFINITIONS_BY_ID[program]!.installCost!;
    const startCredits = 1;
    const bankGain = 3;
    initial.runner.credits = startCredits;
    const clicks = initial.runner.clicks;

    const install = getLegalActions(initial, "runner").find(
      (action) =>
        action.type === "install_card" && action.payload?.cardId === target,
    )!;
    const pending = apply(
      initial,
      "runner",
      (action) => action.actionId === install.actionId,
    );
    expect(pending.runnerCostPenaltySupportWindow).toMatchObject({
      originalActionId: install.actionId,
      amountDue: price,
    });
    const opening = pending.eventLog.at(-1)!;
    expect(opening.privatePayload?.runner?.paymentOriginActionId).toBe(
      install.actionId,
    );
    expect(opening.privatePayload?.corp?.paymentOriginActionId).toBeUndefined();
    expect(
      toPublicEventForSide(opening, "runner").publicPayload
        .runnerCostPenaltySupportOriginalActionId,
    ).toBe(install.actionId);
    expect(
      toPublicEventForSide(opening, "corp").publicPayload,
    ).not.toHaveProperty("runnerCostPenaltySupportOriginalActionId");
    expect(toPublicEvent(opening).publicPayload).not.toHaveProperty(
      "runnerCostPenaltySupportOriginalActionId",
    );
    expect(pending.runner.credits).toBe(startCredits);
    expect(pending.runner.clicks).toBe(clicks);
    const funded = apply(
      pending,
      "runner",
      (action) => action.payload?.cardId === bank,
    );
    expect(funded.runner.credits).toBe(startCredits + bankGain);
    expect(funded.runner.heap).toContain(bank);
    expect(funded.runner.rig.resources).not.toContain(bank);

    const installed = apply(
      funded,
      "runner",
      (action) => action.actionId === install.actionId,
    );
    expect(installed.runner.credits).toBe(startCredits + bankGain - price);
    expect(installed.runner.clicks).toBe(clicks - 1);
    expect(installed.runner.rig.programs).toContain(target);
    expect(installed.runnerCostPenaltySupportWindow).toBeUndefined();
  });

  it.each([0, 3] as const)(
    "quotes the exact resumed printed draw event with %s visible tax sources",
    (taxes) => {
      const eventId = 46,
        bankId = 191,
        city = 525;
      const initial = toRunnerTurn(
        createGameAfterSetup({
          seed: `native-resumed-ordered-draw-${taxes}`,
          runnerDeck: {
            ...DEMO_DECKS.demo_runner_001,
            cards: [
              ...DEMO_DECKS.demo_runner_001.cards,
              { id: eventId, quantity: 2 },
              { id: bankId, quantity: 1 },
            ],
          },
        }),
      );
      const bank = installRunnerResourceForTest(initial, bankId);
      const event = moveRunnerCardToGrip(initial, eventId);
      const other = Object.values(initial.cardInstances).find(
        (card) => card.definitionId === eventId && card.instanceId !== event,
      )!.instanceId;
      removeEverywhere(initial, other);
      initial.runner.grip.push(other);
      initial.cardInstances[other] = {
        ...initial.cardInstances[other]!,
        zone: { side: "runner", zone: "grip" },
        faceup: true,
        rezzed: true,
      };
      expect(other).not.toBe(event);
      for (let n = 0; n < taxes; n++)
        addRezzedCorpRootForTest(
          initial,
          city,
          `r${n + 1}`,
          `resumed-tax-${n}`,
        );
      initial.runner.credits = taxes ? 1 : 8;
      const before = hashState(initial);
      const draw = getLegalActions(initial, "runner").find(
        (a) => a.type === "play_event" && a.source === event,
      )!;
      expect(draw.costs).toEqual([{ clicks: 2, credits: 1 }]);
      const opened = apply(
        initial,
        "runner",
        (a) => a.actionId === draw.actionId,
      );
      expect(hashState(initial)).toBe(before);
      expect(opened.runner.credits).toBe(initial.runner.credits);
      expect(opened.runner.clicks).toBe(initial.runner.clicks);
      const window = opened.runnerCostPenaltySupportWindow!;
      expect(window).toMatchObject({
        originalActionId: draw.actionId,
        amountDue: 1,
        kind: "cost",
        paymentContext: "runner_pool",
      });
      const openingHash = hashState(opened);
      const resumed = getLegalActions(opened, "runner").find(
        (a) => a.actionId === draw.actionId,
      )!;
      expect(resumed.payload).toMatchObject({
        runnerCostPenaltySupportContinuation: true,
        runnerCostPenaltySupportWindowId: window.windowId,
      });
      const trade = resumed.runnerDrawTaxQuote;
      expect(trade).toMatchObject({
        complete: true,
        stateVersion: opened.stateVersion,
        actionId: resumed.actionId,
        sourceCardInstanceId: event,
        sourceDefinitionId: eventId,
        drawCount: 2,
        sourceCount: taxes,
        projectedCreditsPaid: taxes ? 4 : 0,
        projectedTagsAdded: taxes ? 2 : 0,
        creditsAfterResourceEffectsAndTaxes: taxes ? 0 : 11,
      });
      expect(hashState(opened)).toBe(openingHash);
      expect(opened.runnerCostPenaltySupportWindow).toEqual(window);
      for (const invalid of [
        { ...resumed, actionId: `${resumed.actionId}-wrong` },
        { ...resumed, payload: { ...resumed.payload, cardId: bank } },
        {
          ...resumed,
          source: other,
          payload: { ...resumed.payload, cardId: other },
          abilityRef: { ...resumed.abilityRef!, sourceCardInstanceId: other },
        },
        { ...resumed, costs: [{ clicks: 1, credits: 1 }] },
        {
          ...resumed,
          payload: {
            ...resumed.payload,
            runnerCostPenaltySupportWindowId: window.windowId + 1,
          },
        },
        {
          ...resumed,
          payload: {
            ...resumed.payload,
            runnerCostPenaltySupportContinuation: false,
          },
        },
      ])
        expect(runnerDrawTaxQuote(opened, invalid)).toMatchObject({
          complete: false,
        });
      // Synthetic damaged quote inputs remain non-authoritative; they are
      // not offered native actions and are never applied.
      for (const damaged of [
        {
          ...opened,
          runnerCostPenaltySupportWindow: {
            ...window,
            paymentContext: "runner_install" as const,
          },
        },
        {
          ...opened,
          runnerCostPenaltySupportWindow: { ...window, amountDue: 2 },
        },
        { ...opened, runner: { ...opened.runner, clicks: 1 } },
      ])
        expect(runnerDrawTaxQuote(damaged, resumed)).toMatchObject({
          complete: false,
        });
      expect(
        resumed.payload?.runnerCostPenaltySupportWindowClosed,
      ).toBeUndefined();
      const unavailable = structuredClone(opened);
      unavailable.runner.credits = 0;
      expect(
        getLegalActions(unavailable, "runner").some(
          (a) => a.actionId === resumed.actionId,
        ),
      ).toBe(false);
      expect(runnerDrawTaxQuote(unavailable, resumed)).toMatchObject({
        complete: false,
      });
      expect(() =>
        runnerDrawTaxQuote(opened, {
          ...resumed,
          expiresAtStateVersion: opened.stateVersion - 1,
        }),
      ).toThrow("runner_draw_tax_quote_action_unbound");
      let completed = apply(
        opened,
        "runner",
        (a) => a.actionId === resumed.actionId,
      );
      for (let n = 0; n < taxes * 2; n++) {
        const option = completed.runner.credits > 0 ? "pay_credit" : "take_tag";
        expect(
          completed.pendingChoice?.options.some((o) => o.id === option),
        ).toBe(true);
        completed = applyChoice(completed, "runner", option);
      }
      expect(completed.runnerCostPenaltySupportWindow).toBeUndefined();
      expect(completed.pendingChoice).toBeUndefined();
      expect(completed.runner.credits).toBe(taxes ? 0 : 11);
      expect(completed.runner.tags).toBe(taxes ? 2 : 0);
      expect(completed.runner.clicks).toBe(initial.runner.clicks - 2);
      expect(completed.runner.grip.length).toBe(initial.runner.grip.length + 1);
      expect(completed.runner.heap).toContain(event);
      expect(completed.runner.rig.resources).toContain(bank);
      const replay = replayEvents(
        initial,
        completed.eventLog.slice(initial.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(hashState(replay.state)).toBe(hashState(completed));
    },
  );

  it.each([
    [0, 5],
    [1, 10],
    [3, 10],
  ])("funds only reachable banks from %i credits", (credits, expected) => {
    const ids = [201, 210, 191];
    const state = toRunnerTurn(
      createGameAfterSetup({
        seed: "progressively-funded-banks",
        runnerDeck: {
          ...DEMO_DECKS.demo_runner_001,
          cards: [
            ...DEMO_DECKS.demo_runner_001.cards,
            ...ids.map((id) => ({ id, quantity: 1 })),
          ],
        },
      }),
    );
    for (const id of ids) installRunnerResourceForTest(state, id);
    state.runner.credits = credits;
    const snapshot = hashState(state);
    expect(runnerCostPenaltySupportCreditCapacity(state)).toBe(expected);
    expect(hashState(state)).toBe(snapshot);
  });

  it("counts only Runner-controlled installed support sources", () => {
    const sourceId = "swiss" as CardInstanceId;
    const state = {
      runner: {
        credits: 0,
        rig: { programs: [], hardware: [], resources: [sourceId] },
      },
      cardInstances: {
        [sourceId]: {
          id: sourceId,
          definitionId: 210,
          owner: "runner",
          controller: "corp",
          tapped: false,
        },
      },
    } as unknown as GameState;

    expect(runnerCostPenaltySupportCreditCapacity(state)).toBe(0);
    state.cardInstances[sourceId]!.controller = "runner";
    expect(runnerCostPenaltySupportCreditCapacity(state)).toBe(2);
  });

  it("uses the exact CardSpec authority without a legacy fallback", () => {
    const sourceId = "swiss" as CardInstanceId;
    const definitionId = 210;
    const state = {
      runner: {
        credits: 0,
        rig: { programs: [], hardware: [], resources: [sourceId] },
      },
      cardInstances: {
        [sourceId]: {
          id: sourceId,
          definitionId,
          owner: "runner",
          controller: "runner",
          tapped: false,
        },
      },
    } as unknown as GameState;
    const canonicalSources = {
      engineCardForDefinitionId: () =>
        ({
          engine: {
            abilities: [
              {
                kind: "activated",
                capabilityKey: "trash_source_gain_two_credits",
                addressability: ["action"],
                timing: "runner_cost_penalty_support",
                costs: [],
                effects: [
                  { kind: "gain_credits", recipient: "runner", amount: 2 },
                ],
              },
            ],
          },
        }) as never,
    } satisfies CardCapabilityAuthoritySources;
    expect(
      runnerCostPenaltySupportCreditCapacity(state, canonicalSources),
    ).toBe(2);

    expect(
      runnerCostPenaltySupportCreditCapacity(state, {
        engineCardForDefinitionId: () => undefined,
      }),
    ).toBe(0);
  });
});
