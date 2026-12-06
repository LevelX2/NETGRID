import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  fixture,
  install,
  rez,
  select,
} from "../../../tests/maintenance-window/calibration-station/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };
const installed = install(fixture().s);
const state = select(rez(installed.s, installed.source), "code_gate");
const cases = (["de", "en", "fr"] as const).flatMap((locale) =>
  (["corp", "runner"] as const).map((side) => ({ locale, side })),
);

it.each(cases)(
  "waits for the title catalog before rendering a native rez choice in $locale for $side",
  ({ locale, side }) => {
    const events = getPlayerView(state, side).publicEvents.slice(-2);
    const original = structuredClone(events);
    function render(status: "loading" | "error" | "ready") {
      return renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC">
          <ChroniclePanel
            events={events}
            side={side}
            cardDetailsById={{}}
            cardPresentationsById={
              status === "ready" ? { 672: { title: "Calibration Station" } } : {}
            }
            cardPresentationStatus={status}
            cardLanguage="en"
            displayMode="text-card"
            detailMode="simple"
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
    }

    const loading = render("loading");
    expect(loading).toContain('role="status"');
    expect(loading).toContain(messages[locale].Chronicle.panel.catalogLoading);
    expect(loading).not.toContain('class="chronicleEntry ');
    expect(loading).not.toContain(messages[locale].Chronicle.panel.empty);

    const failed = render("error");
    expect(failed).toContain('role="alert"');
    expect(failed).toContain(messages[locale].Chronicle.panel.catalogLoadFailed);
    expect(failed).not.toContain('class="chronicleEntry ');

    const ready = render("ready");
    expect(ready.match(/class="chronicleEntry /g)).toHaveLength(1);
    expect(ready).toContain("Calibration Station");
    expect(ready).toMatch(/gerezzt|rezzed|activée/iu);
    expect(ready).not.toMatch(/role="status"|role="alert"/u);
    expect(events).toEqual(original);
  },
);

it("keeps invalid rez result bindings visible after the title catalog is ready", () => {
  const result = getPlayerView(state, "corp").publicEvents.at(-1)!;
  for (const invalid of [
    { selectedSubtype: "invalid" },
    { selectedSubtypeCardDefinitionId: undefined },
  ]) {
    expect(() =>
      renderToStaticMarkup(
        <IntlProvider locale="en" messages={en} timeZone="UTC">
          <ChroniclePanel
            events={[
              {
                ...result,
                publicPayload: { ...result.publicPayload, ...invalid },
              },
            ]}
            side="corp"
            cardDetailsById={{}}
            cardPresentationsById={{ 672: { title: "Calibration Station" } }}
            cardPresentationStatus="ready"
            cardLanguage="en"
            displayMode="text-card"
            detailMode="simple"
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      ),
    ).toThrow("chronicle_rez_subtype_result_binding_missing");
  }
});
