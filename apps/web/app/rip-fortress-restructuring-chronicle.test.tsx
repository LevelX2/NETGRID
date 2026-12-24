import { accessibleCreditText, spacedMarkupText } from "../test-utils/markup";
import { getLegalActions, getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  restructuring,
  restructuringFixture,
  wall,
} from "../../../tests/cards/fortress-restructuring/fixture";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { boardCardActionLabel } from "./action-board/card-menu";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
it.each([
  ["de", de, "innerstes ICE", "Installationskosten"],
  ["en", en, "innermost ICE", "Installation cost"],
  ["fr", fr, "au plus près", "Coût d’installation"],
] as const)(
  "localizes the private paired menu and public concealed install in %s",
  (locale, messages, inner, installationCost) => {
    const f = restructuringFixture({ credits: 4 });
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const view = getPlayerView(f.state, "corp");
    const legal = getLegalActions(f.state, "corp").filter(
      (a) =>
        a.source === f.operation &&
        a.payload?.operationInnermostIceServerId === f.server,
    );
    const menus = legal.map((a) =>
      boardCardActionLabel(view, a, cards, locale),
    );
    expect(new Set(menus).size).toBe(2);
    expect(
      menus.every((m) => m.includes(inner) && m.includes(cards[wall]!.title)),
    ).toBe(true);
    const picked = legal.find(
      (a) => a.payload?.operationInnermostIcePrivateId === f.two,
    )!;
    expect(
      legal.map((a) => a.payload?.operationInnermostIcePrivateId).sort(),
    ).toEqual([f.one, f.two].sort());
    const installed = apply(
      f.state,
      "corp",
      (a) => a.actionId === picked.actionId,
    );
    expect(installed.corp.credits).toBe(f.state.corp.credits - 4);
    expect(installed.corp.servers.find((s) => s.id === f.server)!.ice).toEqual([
      f.two,
      ...f.existing,
    ]);
    expect(installed.corp.hq).toContain(f.one);
    expect(installed.cardInstances[f.two]).toMatchObject({
      faceup: false,
      rezzed: false,
    });
    expect(
      getPlayerView(installed, "runner").servers.find((s) => s.id === f.server)!
        .ice[0]!.known,
    ).toBe(false);
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(installed, side).publicEvents.slice(-1);
      expect(events[0]!.publicPayload).toMatchObject({
        sourceDefinitionId: restructuring,
        operationInnermostIceServerId: f.server,
        operationInnermostIceInstalledCount: 1,
        operationInnermostIceInstallCostPaid: 0,
        operationInnermostIcePosition: 1,
      });
      expect(events[0]!.publicPayload).not.toHaveProperty(
        "operationInnermostIcePrivateDefinitionId",
      );
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel
            events={events}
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
      const plain = spacedMarkupText(html);
      expect(plain).toContain(cards[restructuring]!.title);
      expect(plain).toContain(inner);
      expect(
        accessibleCreditText(html).slice(
          accessibleCreditText(html).indexOf(installationCost),
        ),
      ).toMatch(/^.*?:\s*0\b/u);
      expect(plain).not.toContain(cards[wall]!.title);
    }
  },
);
