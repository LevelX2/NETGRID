import {
  applyMatchActionOffer,
  buildMatchPlayerOffer,
  getPlayerView,
} from "@netgrid/engine";
import { isMatchOfferId } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it, vi } from "vitest";
import {
  apply,
  assertReplay,
  fixture,
  offer,
  operation,
} from "../../../../tests/maintenance-window/system-housekeeping/fixture";
import {
  corpFixture,
  toRunner,
} from "../../../../tests/maintenance-window/repair-reactive-group/fixture";
import {
  choiceOptionPresentationLabel,
  choicePromptPresentationLabel,
  fieldCardChoiceOptionsForCard,
  shouldUseFieldCardChoice,
} from "../../app/action-board-ui";
import type { PublicCardPresentationsById } from "../../app/public-card-presentation";
import type { SelectionId } from "../../lib/presented-player-view";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { CardView } from "../cards/CardView";
import { FieldCardChoicePanel } from "./ChoicePanels";
import { hqBottomCardChoiceProps } from "./hq-bottom-card-choice";
import { exactHq } from "../../../../tests/maintenance-window/repair-reactive-group/ai-fixture";

function drawChoice() {
  const f = fixture();
  const state = apply(f.state, operation(f.state, f.source));
  return { state, view: buildMatchPlayerOffer(getPlayerView(state, "corp")) };
}

function orderedChoice() {
  let state = toRunner(corpFixture([674]).state);
  state = apply(
    state,
    offer(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    ),
  );
  return { state, view: buildMatchPlayerOffer(getPlayerView(state, "corp")) };
}

describe("HQ bottom choice on the existing hand cards", () => {
  it.each([
    ["de", de, "Ohne Karten überlasten", "Passen"],
    ["en", en, "Overload without moving cards", "Pass"],
    ["fr", fr, "Surcharger sans déplacer de carte", "Passer"],
  ] as const)(
    "keeps empty-HQ zero use and pass separate in %s",
    (locale, messages, zeroLabel, passLabel) => {
      const f = corpFixture([674]);
      exactHq(f.state, []);
      let state = toRunner(f.state);
      state = apply(
        state,
        offer(
          state,
          "runner",
          (a) => a.type === "start_run" && a.payload?.serverId === "hq",
        ),
      );
      for (const view of [
        getPlayerView(state, "corp"),
        buildMatchPlayerOffer(getPlayerView(state, "corp")),
      ]) {
        const choice = view.pendingChoice!;
        const option = choice.options[0]!;
        const action = view.legalActions.find(
          (a) => a.type === "resolve_choice",
        )!;
        expect(option.card).toBeUndefined();
        expect(choiceOptionPresentationLabel(choice, option, locale)).toBe(
          zeroLabel,
        );
        expect(shouldUseFieldCardChoice(choice, view)).toBe(true);
        const markup = renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <FieldCardChoicePanel
              choice={choice}
              action={action}
              selected={[]}
              disabled={false}
              highlighted={false}
              onClear={vi.fn()}
              onChoiceOptions={vi.fn()}
            />
          </IntlProvider>,
        );
        expect(markup).toContain(zeroLabel);
        expect(markup).toContain(passLabel);
        expect(markup).toContain(
          'data-testid="field-card-choice-auxiliary-option"',
        );
        expect(markup).not.toContain("[missing");
        if (isMatchOfferId(option.id)) {
          const result = applyMatchActionOffer(state, {
            matchId: state.matchId,
            side: "corp",
            actionId: action.actionId as number,
            clientKnownStateVersion: state.stateVersion,
            clientKnownMatchVersion: 1,
            idempotencyKey: `zero-hq-${locale}`,
            selectedChoices: {
              choiceId: choice.choiceId as number,
              selectedOptionIds: [option.id],
            },
          });
          expect(result.ok).toBe(true);
          if (!result.ok) throw new Error(result.error.code);
          expect(
            result.state.cardInstances[f.installed[674]![0]!]!.maintenance,
          ).toBe(true);
          assertReplay(state, result.state);
        }
      }
    },
  );
  it.each([
    ["de", de, "Wähle 1 HQ-Karte", "Deutsche Karte", /Passen|Reihenfolge/],
    ["en", en, "Choose 1 HQ card", "English card", /pass|order/],
    ["fr", fr, "Choisissez 1 carte du QG", "Carte française", /passer|ordre/],
  ] as const)(
    "uses %s names and mandatory single-card wording",
    (locale, messages, prompt, title, wrongHint) => {
      const { view } = drawChoice();
      const choice = view.pendingChoice!;
      const option = choice.options[0]!;
      const presentations: PublicCardPresentationsById = {
        [option.card!.definitionId!]: {
          title: "Raw English title",
          localizations: {
            de: { title: "Deutsche Karte", rulesText: "" },
            en: { title: "English card", rulesText: "" },
            fr: { title: "Carte française", rulesText: "" },
          },
        },
      };
      expect(
        choiceOptionPresentationLabel(choice, option, locale, presentations),
      ).toBe(title);
      expect(choicePromptPresentationLabel(choice, locale)).toContain(prompt);
      expect(choicePromptPresentationLabel(choice, locale)).not.toMatch(
        wrongHint,
      );
      expect(shouldUseFieldCardChoice(choice, view)).toBe(true);
      for (const card of view.own.gripOrHq) {
        expect(fieldCardChoiceOptionsForCard(choice, view, card)).toHaveLength(
          1,
        );
      }
      expect(
        fieldCardChoiceOptionsForCard(choice, view, view.servers[0]!.ice[0]!),
      ).toHaveLength(0);
      const markup = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <FieldCardChoicePanel
            choice={choice}
            action={view.legalActions[0]!}
            selected={[]}
            disabled={false}
            highlighted={false}
            onClear={vi.fn()}
            onChoiceOptions={vi.fn()}
          />
        </IntlProvider>,
      );
      expect(markup).not.toContain('data-testid="field-card-choice-submit"');
      expect(markup).not.toContain('data-testid="field-card-choice-clear"');
      expect(markup).toContain("lucide-flask-conical");
    },
  );

  it("submits the offered single card immediately and really puts it under R&D", () => {
    const { state, view } = drawChoice();
    const choice = view.pendingChoice!;
    const action = view.legalActions.find((a) => a.type === "resolve_choice")!;
    const option = choice.options[1]!;
    const card = option.card!;
    const onToggle = vi.fn();
    let result: ReturnType<typeof applyMatchActionOffer> | undefined;
    const onSubmit = vi.fn((ids: SelectionId[]) => {
      if (!ids.every(isMatchOfferId))
        throw new Error("Expected offered option IDs");
      result = applyMatchActionOffer(state, {
        matchId: state.matchId,
        side: "corp",
        actionId: action.actionId,
        clientKnownStateVersion: state.stateVersion,
        clientKnownMatchVersion: 1,
        idempotencyKey: "systempflege-direct-bottom",
        selectedChoices: { choiceId: choice.choiceId, selectedOptionIds: ids },
      });
    });
    const props = hqBottomCardChoiceProps({
      choice,
      option,
      selected: [],
      disabled: false,
      locale: "de",
      presentations: {},
      onSubmit,
      onToggle,
    });
    expect(props.choiceShortcut?.icon).toBe("rd");
    const markup = renderToStaticMarkup(
      <IntlProvider locale="de" messages={de} timeZone="UTC">
        <CardView card={card} displayMode="text-card" {...props} />
      </IntlProvider>,
    );
    expect(markup).toContain('data-testid="field-card-choice-shortcut"');
    expect(markup).toContain("lucide-flask-conical");
    expect(markup).not.toContain('data-testid="hand-discard-shortcut"');
    props.choiceShortcut!.onToggle();
    expect(onSubmit).toHaveBeenCalledExactlyOnceWith([option.id]);
    expect(onToggle).not.toHaveBeenCalled();
    expect(result?.ok).toBe(true);
    if (!result?.ok) throw new Error("Offered bottom choice failed");
    expect(result.state.corp.rd).toEqual([...state.corp.rd, card.instanceId]);
    expect(result.state.corp.hq).not.toContain(card.instanceId);
    expect(result.state.pendingChoice).toBeUndefined();
    assertReplay(state, result.state);
    const blocked = hqBottomCardChoiceProps({
      choice,
      option,
      selected: [],
      disabled: true,
      locale: "de",
      presentations: {},
      onSubmit,
      onToggle,
    });
    blocked.choiceShortcut!.onToggle();
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it("numbers an optional ordered selection and submits cards in that order", () => {
    const { state, view } = orderedChoice();
    const choice = view.pendingChoice!;
    const options = [choice.options[1]!, choice.options[0]!];
    const selected = options.map((o) => o.id);
    expect(choice.minSelections).toBe(0);
    expect(choice.selectionOrdering).toBe("ordered");
    expect(shouldUseFieldCardChoice(choice, view)).toBe(true);
    expect(choicePromptPresentationLabel(choice, "de")).toContain("Zum Passen");
    expect(choicePromptPresentationLabel(choice, "de")).toContain(
      "Auswahlreihenfolge",
    );
    const onSubmit = vi.fn(),
      onToggle = vi.fn();
    for (const [index, option] of options.entries()) {
      const props = hqBottomCardChoiceProps({
        choice,
        option,
        selected,
        disabled: false,
        locale: "de",
        presentations: {},
        onSubmit,
        onToggle,
      });
      expect(props.choiceShortcut?.selectionOrder).toBe(index + 1);
      props.choiceShortcut!.onToggle();
      expect(onToggle).toHaveBeenLastCalledWith([option.id]);
      expect(onSubmit).not.toHaveBeenCalled();
    }
    const action = view.legalActions.find((a) => a.type === "resolve_choice")!;
    const result = applyMatchActionOffer(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
      clientKnownMatchVersion: 1,
      idempotencyKey: "ordered-hq-bottom",
      selectedChoices: {
        choiceId: choice.choiceId,
        selectedOptionIds: selected,
      },
    });
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.error.code);
    expect(result.state.corp.rd.slice(-2)).toEqual(
      options.map((o) => o.card!.instanceId),
    );
    assertReplay(state, result.state);
  });
});
