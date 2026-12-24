import { spacedMarkupText } from "../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  activateDamageControl,
  damageControlFixture,
} from "../../../tests/cards/negotiated-exchange/damage-control-fixture";
import {
  apply,
  applyChoice,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { passCorpApproachRezWindowIfOpen } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { choiceOptionPresentationLabel } from "./action-board/choice-option";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import en from "../messages/en.json";
import de from "../messages/de.json";
import fr from "../messages/fr.json";

it.each([
  [
    "de",
    de,
    "4 Punkte schlechte Publicity entfernen",
    "Schlechte Publicity entfernt: 4; verbleibend: 1",
  ],
  [
    "en",
    en,
    "Remove 4 Bad Publicity",
    "Bad Publicity removed: 4; remaining: 1",
  ],
  [
    "fr",
    fr,
    "Retirer 4 points de mauvaise publicité",
    "Mauvaise publicité retirée : 4 ; restante : 1",
  ],
] as const)(
  "shows the exact publicity choice and public result in %s",
  (locale, messages, label, event) => {
    const f = damageControlFixture(5);
    let state = toRunnerTurnFromCorpMain(f.state);
    state.runner.credits = 10;
    state = apply(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === f.remote,
    );
    state = passCorpApproachRezWindowIfOpen(state);
    state = apply(state, "runner", (a) => a.type === "access_card");
    const trashed = apply(
      state,
      "runner",
      (a) => a.type === "trash_accessed_card",
    );
    const cards = Object.fromEntries(
      listPublicCardViews().map((card) => [card.cardDefinitionId, card]),
    );
    const view = getPlayerView(trashed, "corp");
    const choice = view.pendingChoice!;
    const option = choice.options.find((item) => item.value === 4)!;
    expect(
      choiceOptionPresentationLabel(choice, option, locale, cards, view),
    ).toContain(label);
    expect(getPlayerView(trashed, "runner").pendingChoice).toBeUndefined();
    expect(trashed.corp.badPublicity).toBe(5);
    const after = applyChoice(trashed, "corp", option.id);
    expect(after.corp.badPublicity).toBe(trashed.corp.badPublicity - 4);
    expect(after.pendingChoice).toBeUndefined();
    for (const side of ["corp", "runner"] as const) {
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel
            events={getPlayerView(after, side).publicEvents.slice(-1)}
            side={side}
            cardDetailsById={{}}
            cardPresentationsById={cards}
            displayMode="text-card"
            detailMode="full"
            cardLanguage={locale}
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
      expect(spacedMarkupText(html)).toContain(event);
    }
    f.state.purgeableRunnerVirusCounters = { corp: { thought: 1 } };
    const virus = activateDamageControl(
      f.state,
      f.source,
      "runner_choose_public_virus_counter",
    );
    expect(getPlayerView(virus, "corp").pendingChoice).toBeUndefined();
    const runner = getPlayerView(virus, "runner");
    expect(
      choiceOptionPresentationLabel(
        runner.pendingChoice!,
        runner.pendingChoice!.options[0]!,
        locale,
        cards,
        runner,
      ),
    ).toContain("thought");
  },
);
