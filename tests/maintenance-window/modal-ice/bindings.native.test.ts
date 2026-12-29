import { expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
} from "../../../packages/engine/src/index";
import { buildMatchPlayerOffer } from "../../../packages/engine/src/game/player-offer";
import { buildAiDecisionInputDto } from "../../../packages/ai/src/input-dto";
import { printedSubroutineChoiceFacts } from "../../../packages/ai/src/actions/printed-subroutine-choice-facts";
import {
  choiceOptionPresentationLabel,
  choicePromptPresentationLabel,
} from "../../../apps/web/app/action-board-ui";
import type { PlayerView } from "../../../packages/shared/src/index";
import { choose, encounter, openModes } from "./fixture";

const normalOption = (view: PlayerView) =>
  view.pendingChoice!.options.find((o) => o.id === "normal")!;
const maintenanceOption = (view: PlayerView) =>
  view.pendingChoice!.options.find((o) => o.id === "maintenance")!;

const mutations: [string, (view: PlayerView) => void][] = [
  [
    "missing quote",
    (view) => {
      delete normalOption(view).subroutineModeQuote;
    },
  ],
  [
    "wrong version",
    (view) => {
      normalOption(view).subroutineModeQuote!.stateVersion++;
    },
  ],
  [
    "wrong run",
    (view) => {
      normalOption(view).subroutineModeQuote!.runId++;
    },
  ],
  [
    "wrong source",
    (view) => {
      normalOption(view).subroutineModeQuote!.sourceCardInstanceId = "foreign";
    },
  ],
  [
    "wrong option",
    (view) => {
      normalOption(view).subroutineModeQuote!.optionId = "foreign";
    },
  ],
  [
    "changed fee",
    (view) => {
      normalOption(view).subroutineModeQuote!.subroutine.amount = 99;
    },
  ],
  [
    "removed cost",
    (view) => {
      maintenanceOption(view).subroutineModeQuote!.costs = [];
    },
  ],
  [
    "missing outcome quote",
    (view) => {
      delete normalOption(view).subroutineModeQuote!.outcomeQuote;
    },
  ],
  [
    "changed shutdown outcome",
    (view) => {
      normalOption(view).subroutineModeQuote!.outcomeQuote!.sourceMaintenance =
        true;
    },
  ],
  [
    "unbound following ICE",
    (view) => {
      const source = view.servers
        .flatMap((server) => server.ice)
        .find((ice) => ice.definitionId === 659)!;
      normalOption(view).subroutineModeQuote!.outcomeQuote!.followingIce.push({
        instanceId: source.instanceId,
        definitionId: source.definitionId!,
        strength: source.strength!,
        subtypes: source.subtypes!,
        effectiveRunQuote: source.effectiveRunQuote!,
      });
    },
  ],
];
it.each(mutations)("rejects modal AI binding drift: %s", (_, mutate) => {
  const state = openModes(encounter(659, 5).state),
    view = getPlayerView(state, "corp"),
    legalActions = getLegalActions(state, "corp");
  mutate(view);
  const input = buildAiDecisionInputDto({
    side: "corp",
    difficulty: "hard",
    playerView: view,
    legalActions,
    eventTail: view.publicEvents,
    seed: "modal-binding",
    decisionId: "modal-binding",
    actionNumber: 0,
    profileId: "hard",
  });
  expect(() =>
    printedSubroutineChoiceFacts(
      input,
      input.legalActions[0]!,
      input.playerView.pendingChoice!,
    ),
  ).toThrow();
});
it.each(["de", "en"] as const)(
  "normal numeric offers localize both modal windows in %s and omit internal bindings",
  (locale) => {
    const state = openModes(encounter(659, 5).state),
      view = getPlayerView(state, "corp"),
      offered = buildMatchPlayerOffer(view);
    const choice = offered.pendingChoice!;
    expect(choice.presentationKey).toBe("printed_subroutine_mode");
    const normal = choice.options.find((option) => option.presentation === "normal")!;
    const overload = choice.options.find((option) => option.presentation === "maintenance")!;
    const sourceOverload = view.pendingChoice!.options.find((option) =>
      option.subroutineModeQuote?.costs.some((cost) => cost.kind === "enter_maintenance"),
    )!;
    expect(sourceOverload.subroutineModeQuote?.costs).toContainEqual({
      kind: "enter_maintenance", amount: 1,
    });
    expect(overload.value).toBe(sourceOverload.value);
    expect(choicePromptPresentationLabel(choice, locale)).toContain(
      locale === "de" ? "Modus" : "mode",
    );
    expect(
      choice.options.every(
        (option) =>
          typeof option.id === "number" &&
          !Object.hasOwn(option, "subroutineModeQuote"),
      ),
    ).toBe(true);
    expect(
      choiceOptionPresentationLabel(choice, normal, locale),
    ).toBe(locale === "de" ? "Grundmodus" : "Normal mode");
    expect(
      choiceOptionPresentationLabel(choice, overload, locale),
    ).toBe(locale === "de" ? "Überlastungsmodus" : "Overload mode");
    const payment = buildMatchPlayerOffer(
      getPlayerView(choose(state, "maintenance"), "runner"),
    ).pendingChoice!;
    expect(choicePromptPresentationLabel(payment, locale)).toContain(
      locale === "de" ? "Run" : "run",
    );
    expect(
      choiceOptionPresentationLabel(
        payment,
        payment.options.find((o) => o.value === true)!,
        locale,
      ),
    ).toContain("4");
    expect(
      choiceOptionPresentationLabel(
        payment,
        payment.options.find((o) => o.value === false)!,
        locale,
      ),
    ).toBe(locale === "de" ? "Run beenden" : "End the run");
  },
);
