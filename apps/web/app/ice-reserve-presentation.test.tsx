import { publicInstallationOf } from "../../../packages/engine/src/game/state/public-installation";
import { hiddenVisibleCardId } from "../../../packages/engine/src/game/view/hidden-card-slot";
import { markupText } from "../test-utils/markup";
import { createTranslator } from "use-intl/core";
import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  apply,
  applyChoice,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  iceReserveFixture,
  prepareIceReserve,
  approachIceReserve,
  deployIceReserve,
} from "../../../packages/engine/src/test-fixtures/ice-reserve-fixture";
import { accessNext } from "../../../packages/engine/src/test-fixtures/central-trash-tax";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import { CorpSparePartBoard } from "../features/game-board/spare-part-board.fixture";
import { CardView } from "../features/cards/CardView";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import {
  actionButtonLabel,
  contextualCardActionLabel,
  boardCardActionLabel,
  choiceOptionPresentationLabel,
  choicePromptPresentationLabel,
} from "./action-board-ui";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
const messages = { de, en, fr };

it("keeps the reserve mask off hidden faces, forced backs and previews", () => {
  const f = iceReserveFixture();
  const state = prepareIceReserve(f.state, f.source, f.target);
  expect(state.specialZones?.setAside).toContain(f.target);
  expect(state.cardInstances[f.target]!.iceReserve?.sourceCardId).toBe(f.source);
  const targetRef = hiddenVisibleCardId(state, f.target);
  const card = getPlayerView(state, "runner").specialZones!.setAside.find(
    (part) => part.instanceId === targetRef,
  )!;
  const render = (options: {
    known?: boolean;
    preview?: boolean;
    back?: boolean;
  }) =>
    renderToStaticMarkup(
      <IntlProvider locale="de" messages={de} timeZone="UTC">
        <CardView
          card={{ ...card, known: options.known ?? card.known }}
          displayMode="placeholder"
          preview={options.preview === true}
          {...(options.back ? { forceCardBack: "corp" as const } : {})}
        />
      </IntlProvider>,
    );
  expect(card.definitionId).toBe(491);
  expect(card.known).toBe(true);
  expect(render({})).toContain(de.Cards.sparePart);
  for (const options of [{ known: false }, { back: true }, { preview: true }]) {
    const markup = render(options);
    expect(markup).not.toContain("data-reserve-card");
    expect(markup).not.toContain(de.Cards.sparePart);
    if ("known" in options && options.known === false) {
      expect(markup).not.toContain(card.title!);
      expect(markup).not.toMatch(/\/api\/card-images\/491(?:\b|\/)/);
    }
  }
});

it.each(["de", "en", "fr"] as const)(
  "renders native and numbered offers and actual public lifecycle in %s",
  (locale) => {
    const t = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
    });
    const titles = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const mode of ["free", "paid", "decline", "return"] as const) {
      const f = iceReserveFixture();
      if (mode === "paid")
        for (let i = 0; i < 3; i++) {
          const c = Object.values(f.state.cardInstances).find(
            (c) =>
              c.definitionId === 491 &&
              c.instanceId !== f.target &&
              c.zone.zone !== "serverIce",
          )!;
          removeFromAllZones(f.state, c.instanceId);
          f.state.corp.hq.push(c.instanceId);
          c.zone = { side: "corp", zone: "hq" };
          f.state = apply(
            f.state,
            "corp",
            (a) =>
              a.type === "install_card" &&
              a.source === c.instanceId &&
              a.payload?.serverId === "hq",
          );
        }
      let state = apply(
        f.state,
        "corp",
        (a) =>
          a.type === "install_card" &&
          a.source === f.source &&
          a.payload?.serverId === "hq",
      );
      state = apply(
        state,
        "corp",
        (a) => a.type === "rez_card" && a.source === f.source,
      );
      for (const v of [
        getPlayerView(state, "corp"),
        buildMatchPlayerOffer(getPlayerView(state, "corp")),
      ]) {
        const a = v.legalActions.find(
          (a) =>
            a.payload?.corpIceReserveAction === "prepare" &&
            a.payload.targetCardId === f.target,
        )!;
        const label = boardCardActionLabel(v, a, titles, locale);
        expect(actionButtonLabel(a, titles, locale)).toBe(label);
        expect(contextualCardActionLabel(a, titles, locale)).toBe(label);
        expect(label).toContain(titles[491]!.title);
        expect(label).not.toContain(titles[1229]!.title);
        expect(label).toContain(
          { de: "Ersatzteil", en: "spare part", fr: "pièce de rechange" }[
            locale
          ],
        );
      }
      state = apply(
        state,
        "corp",
        (a) =>
          a.payload?.corpIceReserveAction === "prepare" &&
          a.payload.targetCardId === f.target,
      );
      expect(state.corp.servers.find(s => s.id === "hq")!.root).toContain(f.source);
      expect(state.specialZones?.setAside).toContain(f.target);
      for (const side of ["runner", "corp"] as const) {
        const sourceRef = side === "corp" ? f.source : publicInstallationOf(state, f.source);
        const targetRef = side === "corp" ? f.target : hiddenVisibleCardId(state, f.target);
        const native = getPlayerView(state, side);
        for (const view of [native, buildMatchPlayerOffer(native)]) {
          const board = renderToStaticMarkup(
            <IntlProvider
              locale={locale}
              messages={messages[locale]}
              timeZone="UTC"
            >
              <CorpSparePartBoard view={view} />
            </IntlProvider>,
          );
          expect(board).toContain(`data-host-card-id="${sourceRef}"`);
          expect(board).not.toContain("special-zones");
          const label = createTranslator({
            locale,
            messages: messages[locale],
            namespace: "Board.hosted",
          });
          expect(board).toContain(label("spareParts", { count: 1 }));
          expect(view.specialZones?.setAside.filter((p) => p.iceReserve?.sourceCardId === sourceRef).map((p) => p.instanceId)).toEqual([targetRef]);
          expect(board).toContain(messages[locale].Cards.sparePart);
        }
      }
      expect(state.cardInstances[f.target]!.iceReserve?.sourceCardId).toBe(f.source);
      state = approachIceReserve(state);
      for (const v of [
        getPlayerView(state, "corp"),
        buildMatchPlayerOffer(getPlayerView(state, "corp")),
      ]) {
        const choice = v.pendingChoice!;
        expect(choicePromptPresentationLabel(choice, locale)).not.toMatch(
          /missing|undefined/,
        );
        const option = choice.options.find((o) => o.value === f.target)!;
        const label = choiceOptionPresentationLabel(
          choice,
          option,
          locale,
          titles,
          v,
        );
        expect(label).toContain(titles[491]!.title);
        expect(label).toContain(locale === "fr" ? "QG" : "HQ");
        expect(label).toContain(locale === "fr" ? "GLACE 1" : "ICE 1");
        expect(label).toContain(String(mode === "paid" ? 1 : 0));
        expect(
          choice.options
            .map((o) =>
              choiceOptionPresentationLabel(choice, o, locale, titles, v),
            )
            .join(" "),
        ).not.toMatch(/missing|undefined/);
        if (typeof choice.choiceId === "number")
          expect(
            v.legalActions.every(
              (a) => a.payload?.corpIceReserveQuoteJson === undefined,
            ),
          ).toBe(true);
      }
      expect(state.run?.attackedServerId).toBe("hq");
      const runnerChoice = getPlayerView(state, "runner").pendingChoice;
      expect(runnerChoice?.options ?? []).toHaveLength(0);
      const before = state;
      const snapshots = [state];
      state =
        mode === "decline" || mode === "return"
          ? applyChoice(state, "corp", "decline")
          : deployIceReserve(state, f.target);
      if (mode === "free" || mode === "paid") {
        expect(state.corp.servers.find((s) => s.id === "hq")!.ice).toContain(f.target);
        expect(state.cardInstances[f.target]!.iceReserve).toBeUndefined();
        expect(state.cardInstances[f.target]!.rezzed).toBe(false);
        expect(state.corp.credits).toBe(before.corp.credits - (mode === "paid" ? 1 : 0));
        for (const side of ["runner", "corp"] as const) {
          const board = renderToStaticMarkup(
            <IntlProvider
              locale={locale}
              messages={messages[locale]}
              timeZone="UTC"
            >
              <CorpSparePartBoard view={getPlayerView(state, side)} />
            </IntlProvider>,
          );
          expect(board).not.toContain("data-reserve-card");
          expect(board).not.toContain(messages[locale].Cards.sparePart);
        }
      }
      snapshots.push(state);
      if (mode === "return") {
        state = accessNext(state, f.source);
        state = apply(state, "runner", (a) => a.type === "trash_accessed_card");
        expect(state.corp.archives).toContain(f.target);
        snapshots.push(state);
      }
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
          expect(text).not.toMatch(
            /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved|missing|undefined/,
          );
          for (const event of events)
            for (const c of event.publicPayload.iceReserveChanges ?? []) {
              expect(text).toContain(
                t(`details.iceReserve_${c.status}`, {
                  source: titles[1229]!.title,
                  target: titles[491]!.title,
                  ...(c.serverId ? { server: locale === "fr" ? "QG" : "HQ" } : {}),
                  ...(c.credits === undefined ? {} : { credits: c.credits }),
                })
                  .slice(0, -1)
                  .replace(/ (Credits|credits|crédits)/g, ""),
              );
            }
        }
    }
  },
);
