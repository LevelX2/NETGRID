import { createGameAfterSetup, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { VisibleChoiceRequest } from "../../lib/presented-player-view";
import type { AppLocale } from "../../i18n/locale";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { CatalogCardPresentationsProvider } from "../catalog/catalog-card-presentations";
import { CardChoicePanel } from "./CardChoicePanel";

vi.mock("react-dom", async (importOriginal) => ({
  ...await importOriginal<typeof import("react-dom")>(),
  createPortal: (children: unknown) => children,
}));

const view = getPlayerView(createGameAfterSetup({ seed: "choice-context" }), "corp");
const choice: VisibleChoiceRequest = {
  choiceId: 7,
  side: "corp",
  source: "card_implementation.strategic_planning_group_draw:source:transaction",
  sourceCardDefinitionId: 29,
  presentationKey: "corp_draw_extra_then_bottom_one",
  prompt: "Technical prompt must not be shown",
  kind: "select_cards",
  options: [
    { id: 1, label: "Keeper", value: "keeper" },
    { id: 2, label: "Data Fort Remapping", value: "remapping" },
  ],
  minSelections: 1,
  maxSelections: 1,
  stateVersion: 6,
  visibility: "hidden_info_barrier",
};

function renderChoice(
  pendingChoice: VisibleChoiceRequest,
  locale: AppLocale,
  messages: typeof de,
): string {
  return renderToStaticMarkup(
    <IntlProvider locale={locale} messages={messages} timeZone="Europe/Berlin">
      <CatalogCardPresentationsProvider value={{ 29: { title: "Strategic Planning Group" } }}>
        <CardChoicePanel
          choice={pendingChoice}
          action={view.legalActions[0]!}
          view={view}
          disabled={false}
          highlighted={false}
          enrichCard={(card) => card}
          onChoiceOptions={() => undefined}
        />
      </CatalogCardPresentationsProvider>
    </IntlProvider>,
  );
}

describe("card choice context above the cards", () => {
  beforeEach(() => vi.stubGlobal("document", { body: {} }));
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ["de", de, "Die gewählte Karte wird unter R&amp;D", "alle übrigen gezeigten Karten kommen in HQ"],
    ["en", en, "The selected card goes on the bottom of R&amp;D", "all other cards shown go to HQ"],
    ["fr", fr, "La carte choisie est placée sous R&amp;D", "toutes les autres cartes présentées rejoignent le QG"],
  ] as const)("explains the source and the selection outcome in %s", (locale, messages, destination, remaining) => {
    const markup = renderChoice(choice, locale, messages);
    const header = markup.slice(markup.indexOf("<header"), markup.indexOf("</header>"));
    expect(header).toContain("Strategic Planning Group");
    expect(header).toContain(destination);
    expect(header).toContain(remaining);
    expect(markup).toContain('aria-describedby="card-choice-context"');
    expect(markup).not.toContain(choice.prompt);
  });

  it("also puts an existing search effect before its cards", () => {
    const markup = renderChoice({
      ...choice,
      side: "runner",
      source: "runner.stack_search_to_grip:source:1",
      presentationKey: "generic_select_cards",
      cardSearchPresentation: {
        sourceZone: "stack",
        selectableFilter: "any_card",
        destination: "grip",
        reveal: "public",
        shuffleAfter: true,
        showNonMatchingCards: true,
      },
    }, "de", de);
    const header = markup.slice(markup.indexOf("<header"), markup.indexOf("</header>"));
    const footer = markup.slice(markup.indexOf("<footer"));
    expect(header).toContain("Die gewählte Karte wird vorgezeigt und in den Grip genommen");
    expect(header).toContain("danach wird der Stack gemischt");
    expect(footer).not.toContain("danach wird der Stack gemischt");
  });
});
