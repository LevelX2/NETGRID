import { accessibleCreditText } from "../../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  choose,
  install,
  main,
  movement,
  start,
} from "../../../../tests/maintenance-window/switchyard/fixture";
import {
  formatChronicleEffectItems,
  formatChronicleEvent,
  type ChronicleTranslate,
} from "./chronicle";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChronicleEntry } from "./ChronicleEntry";

const messages = { de, en, fr };
const cards = listPublicCardViews();

it.each(["de", "en", "fr"] as const)(
  "shows the native Switchyard region installation and paid movement in %s from both sides",
  (locale) => {
    const setup = main({ copies: 0 });
    const installed = install(setup.state, 652, "new_remote");
    const installId = installed.state.eventLog.at(-1)!.eventId;
    const f = start({
      ...setup,
      state: installed.state,
      sourceId: installed.id,
      sourceIds: [installed.id],
      targetId: installed.serverId,
    });
    const originLabel = f.state.corp.servers.find(
      (s) => s.id === f.originId,
    )!.label;
    const targetLabel = f.state.corp.servers.find(
      (s) => s.id === f.targetId,
    )!.label;
    const declined = choose(structuredClone(f.state), "pass");
    const declineId = declined.eventLog.at(-1)!.eventId;
    const regionSetup = main({ copies: 0 });
    const oldRegion = install(regionSetup.state, 572, "new_remote");
    const replaced = install(oldRegion.state, 652, oldRegion.serverId);
    const replacementId = replaced.state.eventLog.at(-1)!.eventId;
    const moved = choose(f.state, movement(f.state, installed.id, f.iceId).id);
    expect(installed.state.cardInstances[installed.id]).toMatchObject({
      rezzed: true,
      faceup: true,
    });
    expect(replaced.state.corp.archives).toContain(oldRegion.id);
    expect(
      replaced.state.corp.servers.find((s) => s.id === oldRegion.serverId)
        ?.root,
    ).toContain(replaced.id);
    expect(
      replaced.state.corp.servers.find((s) => s.id === oldRegion.serverId)
        ?.root,
    ).not.toContain(oldRegion.id);
    expect(moved.corp.credits).toBe(f.state.corp.credits - 2);
    expect(
      moved.corp.servers.find((s) => s.id === f.originId)?.ice ?? [],
    ).not.toContain(f.iceId);
    expect(moved.corp.servers.find((s) => s.id === f.targetId)?.ice).toContain(
      f.iceId,
    );
    expect(
      declined.corp.servers.find((s) => s.id === f.originId)?.ice,
    ).toContain(f.iceId);
    expect(
      declined.corp.servers.find((s) => s.id === f.targetId)?.ice,
    ).not.toContain(f.iceId);
    const moveId = moved.eventLog.at(-1)!.eventId;
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (error) => {
        throw error;
      },
    }) as unknown as ChronicleTranslate;
    const cardPresentationsById = Object.fromEntries(
      cards.map((card) => [
        card.cardDefinitionId,
        {
          title:
            locale === "en"
              ? card.title
              : (card.localizations?.[locale]?.title ?? card.title),
        },
      ]),
    );
    const sourceName = cardPresentationsById[652]!.title;
    for (const side of ["corp", "runner"] as const) {
      const offeredEvent = getPlayerView(f.state, side).publicEvents.at(-1)!;
      const offered = formatChronicleEvent(offeredEvent, side, {
        translate,
        cardPresentationsById,
      });
      expect([offered.title, offered.description].join(" ")).toContain(
        sourceName,
      );
      expect([offered.title, offered.description].join(" ")).toContain(
        targetLabel,
      );
      const declinedEvent = getPlayerView(declined, side).publicEvents.find(
        (e) => e.eventId === declineId,
      )!;
      const decline = formatChronicleEvent(declinedEvent, side, {
        translate,
        cardPresentationsById,
      });
      expect(decline.title).toContain(sourceName);
      expect(decline.title).toContain(targetLabel);
      expect(decline.title).toMatch(/verzichtet|declined|renoncé/u);
      expect(declined.corp.credits).toBe(f.state.corp.credits);
      const replacementEvent = getPlayerView(
        replaced.state,
        side,
      ).publicEvents.find((e) => e.eventId === replacementId)!;
      const replacementItems = [
        formatChronicleEvent(replacementEvent, side, {
          translate,
          cardPresentationsById,
        }),
        ...formatChronicleEffectItems(
          replacementEvent,
          side,
          cardPresentationsById,
          translate,
        ),
      ];
      expect(replacementItems.map((item) => item.title).join(" ")).toContain(
        cardPresentationsById[572]!.title,
      );
      const events = getPlayerView(moved, side).publicEvents;
      const installation = events.find((e) => e.eventId === installId)!;
      const movementEvent = events.find((e) => e.eventId === moveId)!;
      expect(installation.publicPayload.resolvedEffects).toContainEqual(
        expect.objectContaining({
          kind: "rez_card",
          cardDefinitionId: 652,
          reason: "region_install",
        }),
      );
      const installedItems = formatChronicleEffectItems(
        installation,
        side,
        cardPresentationsById,
        translate,
      );
      expect(installedItems.map((item) => item.title).join(" ")).toContain(
        sourceName,
      );
      const moveItem = formatChronicleEvent(movementEvent, side, {
        translate,
        cardPresentationsById,
      });
      const moveItems = [
        moveItem,
        ...formatChronicleEffectItems(
          movementEvent,
          side,
          cardPresentationsById,
          translate,
        ),
      ];
      const text = moveItems.map((item) => item.title).join(" ");
      expect(text).toContain(sourceName);
      expect(text).toContain(
        cardPresentationsById[f.state.cardInstances[f.iceId]!.definitionId]!
          .title,
      );
      expect(text).toContain(originLabel);
      expect(text).toContain(targetLabel);
      expect(text).toMatch(/2\s+(?:credits?|crédits?)/iu);
      const html = renderToStaticMarkup(
        <IntlProvider
          locale={locale}
          messages={messages[locale]}
          timeZone="UTC"
        >
          <ChronicleEntry
            item={moveItem}
            card={null}
            displayMode="text-card"
            detailMode="full"
            groupKind="corp"
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
      const visible = accessibleCreditText(html);
      expect(visible).toContain(sourceName);
      expect(visible).toContain(
        cardPresentationsById[f.state.cardInstances[f.iceId]!.definitionId]!
          .title,
      );
    }
  },
);
