import { markupElementTexts } from "../../test-utils/markup";
import {
  apply,
  MECHANIC_SMOKE_GAMES,
  moveRunnerCardToGrip,
  toRunnerTurn,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { testCardTitle } from "../../../../tests/fixtures/card-title";
import {
  createGameAfterSetup,
  getPlayerView,
  buildMatchPlayerOffer,
} from "@netgrid/engine";
import { fixture as crowbarEncounter } from "../../../../tests/maintenance-window/crowbar/fixture";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { LegalAction, PlayerView } from "../../lib/presented-player-view";
import type { AppLocale } from "../../i18n/locale";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { CatalogCardPresentationsProvider } from "../catalog/catalog-card-presentations";
import {
  CardImagePreferenceContext,
  CardTooltipSettingsContext,
} from "../cards/card-display-settings";
import { RunTimelineOverlay } from "./RunTimelineOverlay";

vi.mock("react-dom", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-dom")>()),
  createPortal: (children: unknown) => children,
}));

const messages = { de, en, fr };
const laserWire = listPublicCardViews().find(
  (card) => card.cardDefinitionId === 465,
)!;
const presentations = {
  317: { title: "Priority Wreck", type: "event" },
  465: { ...laserWire, type: "ice" },
  473: {
    title: "Quandary",
    type: "ice",
    localizations: { de: { title: "Zwickmühle", rulesText: "Beende den Run." } },
  },
  624: {
    title: "Load Regulator",
    type: "asset",
    localizations: { de: { title: "Lastregler", rulesText: "" } },
  },
};
const baseView = getPlayerView(
  createGameAfterSetup({ seed: "run-card-language" }),
  "corp",
);

function fixture() {
  const ice = {
    instanceId: "quandary",
    definitionId: 473,
    title: "Quandary",
    type: "ice" as const,
    known: true,
    rezzed: false,
  };
  const action: LegalAction = {
    actionId: "rez-quandary",
    side: "corp",
    type: "rez_ice",
    label: "Quandary rezzen",
    source: ice.instanceId,
    timingPoint: "run.approach_ice",
    costs: [{ credits: 2 }],
    targetRequirements: [],
    visibility: "public",
    expiresAtStateVersion: baseView.stateVersion,
    payload: { cardId: ice.instanceId, serverId: "r1" },
  };
  const view: PlayerView = {
    ...structuredClone(baseView),
    timingPoint: "run.approach_ice",
    servers: [{ id: "r1", label: "Remote 1", ice: [ice], root: [] }],
    run: {
      attackedServerId: "r1",
      phase: "approach_ice",
      position: { kind: "ice", serverId: "r1", iceIndex: 0 },
      approachedIce: ice,
      successful: false,
    },
    legalActions: [action],
  };
  return { view, action };
}

function renderRun(
  view: PlayerView,
  locale: AppLocale,
  cardLanguage: AppLocale,
) {
  return renderToStaticMarkup(
    <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC">
      <CatalogCardPresentationsProvider value={presentations}>
        <CardImagePreferenceContext.Provider
          value={{
            cardImageSourcePreference: "netgrid",
            cardLanguage,
            showSetBadges: true,
          }}
        >
          <CardTooltipSettingsContext.Provider
            value={{ language: "en", mode: "enhanced", hoverOpenDelayMs: 1000 }}
          >
            <RunTimelineOverlay
              view={view}
              legalActions={view.legalActions}
              runActions={view.legalActions}
              cardDetailsById={{}}
              actionDisabled={false}
              corpRunAutoPassActive={false}
              onAction={() => undefined}
              onChoiceOption={() => undefined}
              onCorpRunAutoPassEnabled={() => undefined}
            />
          </CardTooltipSettingsContext.Provider>
        </CardImagePreferenceContext.Provider>
      </CatalogCardPresentationsProvider>
    </IntlProvider>,
  );
}

describe("card language in the run dialog", () => {
  beforeEach(() => vi.stubGlobal("document", { body: {} }));
  afterEach(() => vi.unstubAllGlobals());

  it("shows a single source and offered payment amounts for Priority Wreck", () => {
    const initial = toRunnerTurn(
      MECHANIC_SMOKE_GAMES.runAccess("amount-payment"),
    );
    initial.runner.credits = 4;
    const source = moveRunnerCardToGrip(initial, 317);
    const state = apply(
      initial,
      "runner",
      (a) =>
        a.type === "play_event" &&
        a.source === source &&
        a.payload?.serverId === "hq",
    );
    const native = getPlayerView(state, "runner");
    for (const view of [native, buildMatchPlayerOffer(native)]) {
      const html = renderRun(view, "de", "en");
      expect(markupElementTexts(html, "strong").filter(text => text === "Priority Wreck")).toHaveLength(1);
      expect(
        markupElementTexts(html, "button", { name: "data-testid", value: "run-choice-button" }).map(text => Number(text.trim())),
      ).toEqual(view.pendingChoice!.options.map((o) => o.value));
    }
  });

  for (const locale of ["de", "en", "fr"] as const) {
    it.each(["de", "en", "fr"] as const)(
      `uses %s card names in the header and rez action with ${locale} UI`,
      (cardLanguage) => {
        const { view } = fixture();
        const before = structuredClone(view);
        const title = testCardTitle(473, cardLanguage);
        const label =
          locale === "de"
            ? `${title} rezzen`
            : locale === "en"
              ? `Rez ${title}`
              : `Activer ${title}`;
        const markup = renderRun(view, locale, cardLanguage);

        expect(markup).toContain(
          `title="ICE 1 · ${title}">ICE 1 · ${title}</small>`,
        );
        expect(markup).toContain(`aria-label="${label}"`);
        expect(markup).toContain(`class="actionButtonLabel">${label}</span>`);
        expect(markup).not.toContain(
          cardLanguage === "de" ? "Quandary" : "Zwickmühle",
        );
        expect(view).toEqual(before);
      },
    );
  }

  it.each(["de", "en", "fr"] as const)(
    "renders Laser Wire routines on separate symbol rows with %s cards",
    (cardLanguage) => {
      const { state } = crowbarEncounter("Laser Wire");
      const native = getPlayerView(state, "runner");
      expect(native.run!.encounteredIce!.definitionId).toBe(465);
      for (const view of [native, buildMatchPlayerOffer(native)]) {
        const before = structuredClone(view);
        const markup = renderRun(view, "de", cardLanguage);
        const rules = markup.match(
          /<div class="encounterFocusRules">(.*?)<\/div>/s,
        )?.[1];
        expect(rules).toBeDefined();
        expect(rules!.match(/<p class="subroutineLine">/g)).toHaveLength(2);
        expect(rules!.match(/class="subroutineIcon"/g)).toHaveLength(2);
        expect(rules).not.toContain("[Subroutine]");
        const expected = {
          de: ["Verursache 1 Netzwerkschaden.", "Beende den Run."],
          en: ["Do 1 net damage.", "End the run."],
          fr: ["Infligez 1 dégât réseau.", "Mettez fin au piratage."],
        }[cardLanguage];
        for (const text of expected)
          expect(rules).toContain(renderToStaticMarkup(<span>{text}</span>));
        expect(view).toEqual(before);
      }
    },
  );

  it("keeps passive ICE text as a paragraph without a subroutine symbol", () => {
    const { view } = fixture();
    const approachedIce = {
      ...view.run!.approachedIce!,
      rulesText: "Passive ICE ability.\n[Subroutine] End the run.",
    };
    delete approachedIce.definitionId;
    view.run!.approachedIce = approachedIce;
    view.servers[0]!.ice = [approachedIce];
    view.legalActions = [];
    const markup = renderRun(view, "en", "en");
    expect(markup).toContain("<p><span>Passive ICE ability.</span></p>");
    expect(markup.match(/class="subroutineIcon"/g)).toHaveLength(1);
  });

  it("does not render a concealed ICE's rules or symbols", () => {
    const { view } = fixture();
    view.side = "runner";
    view.legalActions = [];
    view.run!.approachedIce = {
      ...view.run!.approachedIce!,
      known: false,
      rulesText: laserWire.rulesText,
      title: laserWire.title,
      definitionId: 465,
    };
    view.servers[0]!.ice = [view.run!.approachedIce];
    const markup = renderRun(view, "de", "de");
    expect(markup).not.toContain("encounterFocusRules");
    expect(markup).not.toContain("Laserdraht");
    expect(markup).not.toContain("subroutineIcon");
  });

  it.each(["movement", "encounter_ice"] as const)(
    "also localizes the ICE header during %s",
    (phase) => {
      const { view } = fixture();
      view.run!.phase = phase;
      view.legalActions = [];
      expect(renderRun(view, "en", "de")).toContain("ICE 1 · Zwickmühle");
    },
  );

  it.each(["de", "en", "fr"] as const)(
    "keeps concealed ICE anonymous with %s cards",
    (cardLanguage) => {
      const { view } = fixture();
      view.side = "runner";
      view.servers[0]!.ice[0]!.known = false;
      view.legalActions = [];
      const markup = renderRun(view, "de", cardLanguage);
      expect(markup).toContain(`ICE 1 · ${de.Board.run.hiddenIce}`);
      expect(markup).not.toContain("Zwickmühle");
      expect(markup).not.toContain("Quandary");
    },
  );

  it.each([
    ["x_strength", { variableRezValue: 3 }, "Zwickmühle mit X=3 rezzen"],
    [
      "paid_end_the_run_subroutines",
      { variableRezValue: 2 },
      "Zwickmühle mit 2 ETR-Subroutinen rezzen",
    ],
    [
      "alternate_subtype",
      { selectedSubtypesAfterRez: "sentry,wall" },
      "Zwickmühle als sentry/wall rezzen",
    ],
  ] as const)(
    "keeps the %s rez variant visible with a translated name",
    (kind, payload, label) => {
      const { view, action } = fixture();
      action.payload = { ...action.payload, variableRezKind: kind, ...payload };
      expect(renderRun(view, "de", "de")).toContain(`aria-label="${label}"`);
    },
  );

  it("keeps a visible discount source and derezzed donor in the action label", () => {
    const { view, action } = fixture();
    const source = {
      instanceId: "regulator",
      definitionId: 624,
      known: true,
      title: "Load Regulator",
      type: "asset" as const,
    };
    const donor = {
      instanceId: "donor",
      title: "Donor ICE",
      known: true,
      type: "ice" as const,
    };
    view.servers.push({ id: "hq", label: "HQ", ice: [donor], root: [source] });
    action.payload = {
      ...action.payload,
      iceRezDerezSourceCardId: source.instanceId,
      iceRezDerezDonorIceId: donor.instanceId,
    };
    expect(renderRun(view, "de", "de")).toContain(
      'aria-label="Lastregler: Donor ICE (HQ) derezzen, Zwickmühle rezzen"',
    );
    delete action.payload.iceRezDerezDonorIceId;
    delete action.payload.iceRezDerezSourceCardId;
    action.payload.discountedRezSourceCardId = source.instanceId;
    expect(renderRun(view, "de", "de")).toContain(
      'aria-label="Lastregler: Zwickmühle rezzen"',
    );
  });
});
