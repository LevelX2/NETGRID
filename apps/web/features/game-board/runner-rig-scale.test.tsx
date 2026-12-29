import { createGameAfterSetup, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";
import { markupAttributes } from "../../test-utils/markup";
import en from "../../messages/en.json";
import { CardScaleSettingsContext } from "../cards/card-display-settings";
import { CatalogCardPresentationsProvider } from "../catalog/catalog-card-presentations";
import type { CardDisplayMode } from "../settings/settings-model";
import { RunnerRigStrip } from "./RunnerBoardStrips";

const view = getPlayerView(
  createGameAfterSetup({ seed: "runner-rig-scale" }),
  "corp",
);
view.opponent.rig = [
  {
    instanceId: "installed-program",
    definitionId: 597,
    title: "Simple Fracter",
    type: "program",
    known: true,
    rezzed: true,
  },
];

function renderRig(
  rigPercent: number,
  zonePercent: number,
  mode: CardDisplayMode,
) {
  return renderToStaticMarkup(
    <IntlProvider locale="en" messages={en} timeZone="UTC">
      <CatalogCardPresentationsProvider value={{}}>
        <CardScaleSettingsContext.Provider
          value={{
            tooltipPercent: 135,
            handPercent: 100,
            archivePercent: 100,
            zonePercent,
            boardPercent: 100,
            rigPercent,
            specialZonePercent: 100,
          }}
        >
          <RunnerRigStrip
            view={view}
            cardDetailsById={{}}
            displayMode={mode}
            selectedContext={null}
            contextualActions={[]}
            actionDisabled
            onFocus={() => undefined}
            onActionContext={() => undefined}
            onAction={() => undefined}
          />
        </CardScaleSettingsContext.Provider>
      </CatalogCardPresentationsProvider>
    </IntlProvider>,
  );
}

describe.each(["placeholder", "text-card", "compact"] as const)(
  "opponent Runner Rig scaling in %s mode",
  (mode) => {
    it.each([25, 50, 100, 170])(
      "uses the Rig setting at %i percent independently of Stack/Heap",
      (rigPercent) => {
        const expectedWidth = Math.round((108 * rigPercent) / 100);

        for (const zonePercent of [25, 50, 100, 170]) {
          const html = renderRig(rigPercent, zonePercent, mode);
          const rigStyle = markupAttributes(html, "div", "style").find(style => style.includes("--mini-cards-min-width"));
          expect(rigStyle).toBeDefined();
          const properties = new Map(rigStyle!.split(";").filter(Boolean).map(property => {
            const [name, value] = property.split(":");
            return [name!.trim(), value?.trim()] as const;
          }));
          expect(properties.get("--zone-card-scale")).toBe(String(rigPercent / 100));
          expect(properties.get("--mini-cards-min-width")).toBe(`${expectedWidth}px`);
          expect(html).toContain('data-testid="known-card"');
        }
      },
    );
  },
);
