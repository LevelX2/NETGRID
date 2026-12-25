import { publicInstallationOf } from "../../../packages/engine/src/game/state/public-installation";
import { hiddenVisibleCardId } from "../../../packages/engine/src/game/view/hidden-card-slot";
import { markupText } from "../test-utils/markup";
import { createTranslator } from "use-intl/core";
import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { afterEach, expect, it, vi } from "vitest";
import * as registry from "../../../packages/engine/src/card-implementations/registry";
import {
  sparePartMemoryFixture,
  installMemoryAdapter,
  attachSparePart,
  moveDistinctRunnerCardToGrip,
} from "../../../packages/engine/src/test-fixtures/spare-part-memory-fixture";
import { sellHardware } from "../../../packages/engine/src/test-fixtures/still-worth-something";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { CardView } from "../features/cards/CardView";
import { SparePartBoard } from "../features/game-board/spare-part-board.fixture";
import {
  runAwareActionButtonLabel,
  boardCardActionLabel,
} from "./action-board-ui";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
const messages = { de, en, fr };
afterEach(() => vi.restoreAllMocks());

it.each(["de", "en", "fr"] as const)(
  "renders real and numbered menus, spare cards and native chronicle in %s",
  (locale) => {
    const titles = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const t = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
    });
    const original = registry.cardImplementationForDefinitionId;
    for (const [actions, memoryBonus] of [
      [1, 1],
      [2, 3],
    ] as const) {
      vi.spyOn(
        registry,
        "cardImplementationForDefinitionId",
      ).mockImplementation((id) => {
        const impl = original(id);
        return id === 1231 && impl?.runnerSparePartMemory
          ? {
              ...impl,
              runnerSparePartMemory: {
                ...impl.runnerSparePartMemory,
                actions,
                memoryBonus,
              },
            }
          : impl;
      });
      const f = sparePartMemoryFixture(358, [{ id: 1224, quantity: 1 }]);
      const event = moveDistinctRunnerCardToGrip(f.state, 1224, []);
      let state = installMemoryAdapter(f.state, f.source);
      const snapshots = [state];
      const baseMemory = getPlayerView(f.state, "runner").own.memoryLimit!;
      const installedMemory = getPlayerView(state, "runner").own.memoryLimit!;
      expect(installedMemory).toBe(baseMemory + 1);
      expect(state.runner.heap).toContain(f.target);
      expect(state.cardInstances[f.target]!.programReserve).toBeUndefined();
      const beforeAttach = state;
      const native = getPlayerView(state, "runner");
      for (const view of [native, buildMatchPlayerOffer(native)]) {
        const offers = view.legalActions.filter(
          (a) =>
            a.source === f.source &&
            a.payload?.cardImplementationEffectKind ===
              "reserve_heap_card_for_memory",
        );
        expect(offers).toHaveLength(1);
        const offer = offers[0]!;
        expect(offer.costs.map((cost) => cost.clicks)).toEqual([actions]);
        expect(offer.payload?.targetCardId).toBe(f.target);
        const label = boardCardActionLabel(view, offer, titles, locale);
        expect(runAwareActionButtonLabel(view, offer, titles, locale)).toBe(
          label,
        );
        expect(label).toContain(`+${memoryBonus} MU`);
        expect(label).toContain(titles[358]!.title);
        expect(label).not.toContain(titles[1231]!.title);
        const html = renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="UTC"
          >
            <CardView
              card={view.own.rig!.find((c) => c.instanceId === f.source)!}
              displayMode="text-card"
              selected
              actions={offers}
              actionLabelForAction={(a) =>
                boardCardActionLabel(view, a, titles, locale)
              }
              onAction={() => {}}
            />
          </IntlProvider>,
        );
        expect(html).toContain(label);
      }
      state = attachSparePart(state, f.source, f.target);
      snapshots.push(state);
      expect(getPlayerView(state, "runner").own.memoryLimit).toBe(installedMemory + memoryBonus);
      expect(state.runner.clicks).toBe(beforeAttach.runner.clicks - actions);
      expect(state.runner.heap).not.toContain(f.target);
      expect(state.runner.rig.hardware).not.toContain(f.target);
      expect(getPlayerView(state, "runner").legalActions.some((a) => a.source === f.target)).toBe(false);
      expect(state.specialZones?.setAside).toContain(f.target);
      expect(state.cardInstances[f.target]!.programReserve?.sourceCardId).toBe(f.source);
      expect(state.runner.rig.hardware).toContain(f.source);
      for (const side of ["runner", "corp"] as const) {
        const sourceRef = side === "runner" ? f.source : publicInstallationOf(state, f.source);
        const targetRef = side === "runner" ? f.target : hiddenVisibleCardId(state, f.target);
        const view = getPlayerView(state, side);
        const part = view.specialZones!.setAside.find(
          (c) => c.instanceId === targetRef,
        )!;
        expect(part).toMatchObject({
          known: true,
          rezzed: false,
          programReserve: { sourceCardId: sourceRef },
        });
        for (const compact of [false, true]) {
          const html = renderToStaticMarkup(
            <IntlProvider
              locale={locale}
              messages={messages[locale]}
              timeZone="UTC"
            >
              <SparePartBoard
                view={buildMatchPlayerOffer(view)}
                selected={targetRef}
                compact={compact}
              />
            </IntlProvider>,
          );
          expect(html).not.toContain("special-zones");
          expect(html).toContain(`data-host-card-id="${sourceRef}"`);
          expect(html).toContain(
            { de: "Ersatzteil", en: "Spare part", fr: "Pièce de rechange" }[
              locale
            ],
          );

          expect(html).toContain("Zetatech");
        }
      }
      state = sellHardware(state, event, f.source);
      snapshots.push(state);
      expect(state.runner.heap).toContain(f.source);
      expect(state.runner.heap).toContain(f.target);
      expect(state.cardInstances[f.target]!.programReserve).toBeUndefined();
      expect(getPlayerView(state, "runner").own.memoryLimit).toBe(baseMemory);
      for (const snapshot of snapshots)
        for (const side of ["runner", "corp"] as const) {
          const events = getPlayerView(snapshot, side).publicEvents.slice(
            f.state.eventLog.length,
          );
          const html = renderToStaticMarkup(
            <IntlProvider
              locale={locale}
              messages={messages[locale]}
              timeZone="UTC"
            >
              <ChroniclePanel
                events={events}
                side={side}
                cardDetailsById={{}}
                cardPresentationsById={titles}
                displayMode="text-card"
                detailMode="simple"
                cardLanguage="en"
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          );
          const text = markupText(html);
          expect(text).toContain(titles[1231]!.title);
          expect(text).not.toMatch(
            /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved|missing|undefined/,
          );
          for (const event of events)
            for (const change of event.publicPayload.programReserveChanges ??
              []) {
              expect(text).toContain(
                t(
                  change.memoryBonus === undefined
                    ? `details.programReserve_${change.status}`
                    : "details.programReserve_memory",
                  {
                    source: titles[1231]!.title,
                    target: titles[358]!.title,
                    ...(change.memoryBonus === undefined
                      ? {}
                      : { amount: memoryBonus, actions }),
                  },
                ).slice(0, -1),
              );
            }
        }
    }
  },
);
