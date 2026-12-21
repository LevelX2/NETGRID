import { listPublicCardViews } from "@netgrid/cards/server";
import {
  applyMatchActionOffer,
  buildMatchPlayerOffer,
  getPlayerView,
} from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { afterEach, expect, it, vi } from "vitest";
import {
  setupNemesis,
  successfulNemesisRun,
} from "../../../../packages/engine/src/test-fixtures/nemesis-defense-center-fixture";
import { accessibleCreditText } from "../../test-utils/markup";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { CatalogCardPresentationsProvider } from "../catalog/catalog-card-presentations";
import { RunTimelineOverlay } from "./RunTimelineOverlay";

const messages = { de, en, fr };
const cards = Object.fromEntries(
  listPublicCardViews()
    .filter((c) => [695, 703].includes(c.cardDefinitionId))
    .map((c) => [c.cardDefinitionId, c]),
);
const noop = () => {};
afterEach(() => vi.unstubAllGlobals());

function nemesisChoice() {
  const f = setupNemesis(2, 1);
  f.state.cardInstances[f.ice]!.definitionId = 703;
  return successfulNemesisRun(f.state, f.event);
}

it.each([
  ["de", "Ablehnen", "bis zu 2 Credits", "Aufspüren 3"],
  ["en", "Decline", "up to 2 credits", "Trace 3"],
  ["fr", "Refuser", "jusqu’à 2 crédits", "Traque 3"],
] as const)(
  "renders the Nemesis decision after a successful R&D run and reconnect in %s",
  (locale, pass, loss, trace) => {
    vi.stubGlobal("document", { body: {} });
    const state = nemesisChoice();
    const native = getPlayerView(state, "corp");
    const offered = buildMatchPlayerOffer(native);
    expect(offered.pendingChoice!.options).toHaveLength(3);
    const render = (view: typeof native | typeof offered, catalog = cards) =>
      accessibleCreditText(
        renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="UTC"
          >
            <CatalogCardPresentationsProvider value={catalog}>
              <RunTimelineOverlay
                inline
                view={view}
                legalActions={view.legalActions}
                runActions={view.legalActions}
                cardDetailsById={{}}
                actionDisabled={false}
                corpRunAutoPassActive={false}
                onAction={noop}
                onChoiceOption={noop}
                onCorpRunAutoPassEnabled={noop}
              />
            </CatalogCardPresentationsProvider>
          </IntlProvider>,
        ),
      );
    const online = render(JSON.parse(JSON.stringify(offered)));
    expect(online).toEqual(render(native));
    const reconnect = render(offered, {});
    for (const label of [pass, loss, trace, "ICE 1"]) {
      expect(online).toContain(label);
      expect(reconnect).toContain(label);
    }
    const incomplete = structuredClone(offered);
    delete incomplete.pendingChoice!.options.find(
      (o) => o.presentation === "trace",
    )!.presentation;
    expect(() => render(incomplete)).toThrow(
      "choice_corp_successful_run_ice_strain_binding_missing",
    );
  },
);

it.each(["decline", "credit_loss", "trace"] as const)(
  "resolves the numbered %s option with the offered effect",
  (mode) => {
    const state = nemesisChoice();
    const offer = buildMatchPlayerOffer(getPlayerView(state, "corp"));
    const choice = offer.pendingChoice!;
    const option = choice.options.find((o) => o.presentation === mode)!;
    const result = applyMatchActionOffer(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: offer.legalActions.find((a) => a.type === "resolve_choice")!
        .actionId,
      clientKnownStateVersion: state.stateVersion,
      clientKnownMatchVersion: state.stateVersion + 1,
      idempotencyKey: "nemesis-" + mode,
      selectedChoices: {
        choiceId: choice.choiceId,
        selectedOptionIds: [option.id],
      },
    });
    if (!result.ok) throw Error(result.error.message);
    const target = state.corp.servers.find((s) => s.id === "rd")!.ice[0]!;
    expect(result.state.cardInstances[target]!.counters?.strain ?? 0).toBe(
      mode === "decline" ? 0 : 1,
    );
    expect(result.state.runner.credits).toBe(
      mode === "credit_loss"
        ? Math.max(0, state.runner.credits - 2)
        : state.runner.credits,
    );
    expect(result.state.trace?.traceLimit).toBe(
      mode === "trace" ? 3 : undefined,
    );
    expect(Boolean(result.state.run?.breach)).toBe(mode !== "trace");
  },
);
