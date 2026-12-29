import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { CardView } from "../features/cards/CardView";
import { markupAttributes, markupElementTexts } from "../test-utils/markup";
import en from "../messages/en.json";
import type {
  LegalAction,
  PlayerView,
  VisibleCard,
  VisibleRunnerPaymentSupportAbility,
} from "@netgrid/shared";
import {
  createHiddenResourcePaymentPreselection,
  hiddenResourcePaymentPreselectionIsAvailable,
  resolvePaymentForView,
  paymentSupportSubmitKey,
  pendingPaymentSupportContinuation,
  resolveHiddenResourcePaymentPreselection,
  resolvePaymentSupportContinuation,
  shouldSubmitPaymentSupportAction,
} from "./hidden-resource-payment-preselection";

const ability: VisibleRunnerPaymentSupportAbility = {
  sourceAbilityId: 440,
  capabilityKey: "withdraw-1",
  timing: "runner_cost_penalty_support",
  label: "Swiss Bank Account: 6 Credits nehmen",
  creditCost: 3,
  gainCredits: 6,
  trashesSource: true,
};

describe("hidden resource payment preselection", () => {
  it("selects a concrete card instance and Swiss ability", () => {
    const swiss = card("swiss-a", [ability]);
    const selection = createHiddenResourcePaymentPreselection({
      matchId: "match-1",
      view: view([swiss]),
      card: swiss,
      ability,
    });

    expect(selection).toMatchObject({
      matchId: "match-1",
      side: "runner",
      sourceCardId: "swiss-a",
      sourceAbilityId: 440,
      capabilityKey: "withdraw-1",
      selectedTurnSerial: 7,
      selectedRunId: 1,
    });
    expect(
      hiddenResourcePaymentPreselectionIsAvailable(
        selection!,
        "match-1",
        view([swiss]),
      ),
    ).toBe(true);
    expect(
      hiddenResourcePaymentPreselectionIsAvailable(
        selection!,
        "match-1",
        view([card("swiss-b", [ability])]),
      ),
    ).toBe(false);
  });

  it("matches only the exact current ability and window", () => {
    const selection = createHiddenResourcePaymentPreselection({
      matchId: "match-1",
      view: view([card("swiss-a", [ability])]),
      card: card("swiss-a", [ability]),
      ability,
    })!;
    const lowerAbility = supportAction("support-0", "swiss-a", "withdraw-0", 1);
    const exactAbility = supportAction("support-1", "swiss-a", "withdraw-1", 1);

    expect(
      resolveHiddenResourcePaymentPreselection(selection, [
        lowerAbility,
        exactAbility,
        continuation("continue", 1),
      ]),
    ).toEqual({ kind: "match", windowId: 1, action: exactAbility });
    expect(paymentSupportSubmitKey("match-1", 1, exactAbility)).toBe(
      "match-1:1:support-1",
    );
    expect(
      shouldSubmitPaymentSupportAction(
        "match-1:1:support-1",
        "match-1:1:support-1",
      ),
    ).toBe(false);
    expect(
      shouldSubmitPaymentSupportAction(
        "match-1:1:support-1",
        "match-1:2:support-1",
      ),
    ).toBe(true);
  });

  it("matches canonical payment support by exact capability identity", () => {
    const canonical: VisibleRunnerPaymentSupportAbility = {
      sourceAbilityId: 441,
      capabilityKey: "withdraw",
      timing: "runner_cost_penalty_support",
      label: "Withdraw",
      creditCost: 0,
      gainCredits: 3,
      trashesSource: false,
    };
    const source = card("canonical-a", [canonical]);
    const selection = createHiddenResourcePaymentPreselection({
      matchId: "match-1",
      view: view([source]),
      card: source,
      ability: canonical,
    })!;
    const exact = action(
      "canonical-support",
      "activated_card_ability",
      "canonical-a",
      {
        cardId: "canonical-a",
        cardImplementationCapabilityBindingKind: "card_spec_capability_key",
        cardImplementationAbilityId: 441,
        cardImplementationAbilityKey: "withdraw",
        cardImplementationAbilityTiming: "runner_cost_penalty_support",
        costPenaltySupportWindowId: 1,
      },
      12,
    );
    exact.abilityRef = {
      sourceCardInstanceId: "canonical-a",
      sourceAbilityId: 441,
    };
    const current = { ...view([source]), legalActions: [exact] };
    expect(
      resolvePaymentForView(selection, "match-1", {
        ...current,
        turnSerial: selection.selectedTurnSerial + 1,
      }),
    ).toEqual({ kind: "unavailable" });
    expect(resolvePaymentForView(selection, "match-2", current)).toEqual({
      kind: "unavailable",
    });
    expect(resolvePaymentForView(selection, "match-1", current)).toEqual({
      kind: "match",
      windowId: 1,
      action: exact,
    });
  });

  it("waits outside a support window and falls back for stale or ambiguous actions", () => {
    const selection = createHiddenResourcePaymentPreselection({
      matchId: "match-1",
      view: view([card("swiss-a", [ability])]),
      card: card("swiss-a", [ability]),
      ability,
    })!;
    expect(resolveHiddenResourcePaymentPreselection(selection, [])).toEqual({
      kind: "waiting",
    });
    expect(
      resolveHiddenResourcePaymentPreselection(selection, [
        supportAction("wrong-source", "swiss-b", "withdraw-1", 1),
        continuation("continue", 1),
      ]),
    ).toEqual({ kind: "invalid", windowId: 1 });
    expect(
      resolveHiddenResourcePaymentPreselection(selection, [
        supportAction("duplicate-a", "swiss-a", "withdraw-1", 1),
        supportAction("duplicate-b", "swiss-a", "withdraw-1", 1),
      ]),
    ).toEqual({ kind: "invalid", windowId: 1 });
  });

  it("continues the original action only after bank support reached a fresh state", () => {
    const support = supportAction("support-1", "swiss-a", "withdraw-1", 1);
    const pending = pendingPaymentSupportContinuation("match-1", support, 12);
    expect(pending).toEqual({
      matchId: "match-1",
      windowId: 1,
      supportSubmittedAtStateVersion: 12,
    });

    const staleContinuation = continuation("running-interference", 1, 12);
    const freshContinuation = continuation("running-interference", 1, 13);
    expect(
      resolvePaymentSupportContinuation(pending!, 12, [staleContinuation]),
    ).toEqual({ kind: "waiting" });
    expect(
      resolvePaymentSupportContinuation(pending!, 13, [staleContinuation]),
    ).toEqual({ kind: "waiting" });
    expect(
      resolvePaymentSupportContinuation(pending!, 13, [freshContinuation]),
    ).toEqual({ kind: "match", action: freshContinuation });
    expect(
      resolvePaymentSupportContinuation(pending!, 13, [
        supportAction("more-support-needed", "chiba-a", "withdraw-0", 1, 13),
      ]),
    ).toEqual({ kind: "invalid" });
  });

  it("invalidates the local intent after turn, run, or source changes", () => {
    const swiss = card("swiss-a", [ability]);
    const selection = createHiddenResourcePaymentPreselection({
      matchId: "match-1",
      view: view([swiss]),
      card: swiss,
      ability,
    })!;
    expect(
      hiddenResourcePaymentPreselectionIsAvailable(
        selection,
        "match-2",
        view([swiss]),
      ),
    ).toBe(false);
    expect(
      hiddenResourcePaymentPreselectionIsAvailable(
        selection,
        "match-1",
        view([swiss], { turnSerial: 8 }),
      ),
    ).toBe(false);
    expect(
      hiddenResourcePaymentPreselectionIsAvailable(
        selection,
        "match-1",
        viewWithoutRun([swiss]),
      ),
    ).toBe(false);
  });

  it("renders one accessible marker per engine-projected ability", () => {
    const boardSource = readFileSync(
      new URL("../features/game-board/ActiveRunnerZoneBoard.tsx", import.meta.url),
      "utf8",
    );
    const swiss = card("swiss-a", [ability]);
    const html = renderToStaticMarkup(createElement(IntlProvider, {
      locale: "en", messages: en, timeZone: "UTC", children: createElement(CardView, {
        card: swiss, displayMode: "placeholder",
        paymentSupportShortcuts: [
          { identityKey: "withdraw-1", selected: false, disabled: false,
            gainCredits: 6, label: "Withdraw 6", selectedLabel: "Selected 6", onToggle() {} },
          { identityKey: "withdraw-2", selected: true, disabled: false,
            gainCredits: 3, label: "Withdraw 3", selectedLabel: "Selected 3", onToggle() {} },
        ],
      }),
    }));
    expect(markupAttributes(html, "button", "aria-pressed").filter(value => value === "true")).toHaveLength(1);
    expect(markupAttributes(html, "button", "aria-label")).toEqual(expect.arrayContaining(["Withdraw 6", "Selected 3"]));
    expect(markupElementTexts(html, "button", { name: "aria-label", value: "Withdraw 6" })).toEqual(["+6"]);
    expect(markupElementTexts(html, "button", { name: "aria-label", value: "Selected 3" })).toHaveLength(1);
    expect(boardSource).toContain(
      "rigCard.runnerPaymentSupportAbilities ?? []",
    );
    expect(boardSource).toContain("gainCredits: ability.gainCredits");
  });
});

function card(
  instanceId: string,
  abilities: VisibleRunnerPaymentSupportAbility[],
): VisibleCard {
  return {
    instanceId,
    known: true,
    title: "Swiss Bank Account",
    owner: "runner",
    controller: "runner",
    runnerPaymentSupportAbilities: abilities,
  };
}

function view(
  rig: VisibleCard[],
  overrides: Partial<PlayerView> = {},
): PlayerView {
  return {
    side: "runner",
    rulesFormatId: "unlimited",
    rulesFormatRevision: "classic-2026-12-06",
    stateVersion: 12,
    turnSerial: 7,
    timingPoint: "run.encounter_ice",
    activeSide: "runner",
    phase: "run",
    own: {
      identity: { instanceId: "runner-id", known: true },
      credits: 8,
      clicks: 2,
      agendaPoints: 0,
      gripOrHq: [],
      stackOrRdCount: 0,
      heapOrArchives: [],
      scoreArea: [],
      rig,
      maxHandSize: 5,
      tags: 0,
    },
    opponent: {
      identity: { instanceId: "corp-id", known: true },
      credits: 5,
      clicks: 2,
      agendaPoints: 0,
      tags: 0,
      handCount: 0,
      maxHandSize: 5,
      deckCount: 0,
      discardCount: 0,
      scoreArea: [],
    },
    servers: [],
    run: {
      runId: 1,
      attackedServerId: "hq",
      phase: "encounter_ice",
      successful: false,
    },
    publicEvents: [],
    legalActions: [],
    winner: null,
    agendaPointsToWin: 7,
    ...overrides,
  };
}

function viewWithoutRun(rig: VisibleCard[]): PlayerView {
  const result = view(rig);
  delete result.run;
  return result;
}

function supportAction(
  actionId: string,
  source: string,
  capabilityKey: string,
  windowId: number,
  stateVersion = 12,
): LegalAction {
  const sourceAbilityId = capabilityKey === "withdraw-1" ? 440 : 441;
  const result = action(
    actionId,
    "activated_card_ability",
    source,
    {
      cardId: source,
      cardImplementationCapabilityBindingKind: "card_spec_capability_key",
      cardImplementationAbilityId: sourceAbilityId,
      cardImplementationAbilityKey: capabilityKey,
      cardImplementationAbilityTiming: "runner_cost_penalty_support",
      costPenaltySupportWindowId: windowId,
    },
    stateVersion,
  );
  result.abilityRef = { sourceCardInstanceId: source, sourceAbilityId };
  return result;
}

function continuation(
  actionId: string,
  windowId: number,
  stateVersion = 12,
): LegalAction {
  return action(
    actionId,
    "play_event",
    "event-a",
    {
      runnerCostPenaltySupportContinuation: true,
      runnerCostPenaltySupportWindowId: windowId,
    },
    stateVersion,
  );
}

function action(
  actionId: string,
  type: LegalAction["type"],
  source: string,
  payload: NonNullable<LegalAction["payload"]>,
  stateVersion = 12,
): LegalAction {
  return {
    actionId,
    side: "runner",
    type,
    label: actionId,
    source,
    timingPoint: "run.encounter_ice",
    costs: [],
    targetRequirements: [],
    visibility: "private_to_actor",
    expiresAtStateVersion: stateVersion,
    payload,
  };
}
