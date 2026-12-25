import { hiddenVisibleCardId } from "../../../packages/engine/src/game/view/hidden-card-slot";
import { markupText } from "../test-utils/markup";
import { createTranslator } from "use-intl/core";
import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { afterEach, expect, it, vi } from "vitest";
import { mockOnPlayEffects } from "../../../packages/engine/src/test-fixtures/mock-on-play-effects";
import { applyChoice } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  sparePartReturnFixture,
  playSparePartRun,
  reachSparePartReturn,
} from "../../../packages/engine/src/test-fixtures/spare-part-return-fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import {
  choiceOptionPresentationLabel,
  choicePromptPresentationLabel,
} from "./action-board-ui";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import { cardSpec as shipment } from "../../../packages/cards/src/specs/maintenance-window/mw_r74_wheres-the-shipment.card-spec";
const runEffect = shipment.engine.abilities[0]!.effects[0]!;
const messages = { de, en, fr };
afterEach(() => vi.restoreAllMocks());

it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    [0, runEffect.successfulRunBeforeAccessCreditGain, 5].map((amount) => ({
      locale,
      amount,
    })),
  ),
)(
  "presents reward $amount, choice and results in $locale from both sides",
  ({ locale, amount }) => {
    if (amount !== runEffect.successfulRunBeforeAccessCreditGain)
      mockOnPlayEffects(1248, (effects) =>
        effects.map((e) =>
          e.kind === "make_run"
            ? { ...e, successfulRunBeforeAccessCreditGain: amount }
            : e,
        ),
      );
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
    for (const decline of [false, true]) {
      const f = sparePartReturnFixture();
      const afterPayment =
        f.state.runner.credits -
        shipment.engine.characteristics.playCost.credits;
      const run = playSparePartRun(f.state, f.event);
      expect(run.runner.credits).toBe(afterPayment);
      let state = reachSparePartReturn(run);
      expect(state.runner.credits).toBe(afterPayment + amount);
      expect(state.run?.attackedServerId).toBe("hq");
      expect(state.run?.successful).toBe(true);
      expect(state.cardInstances[f.target]!.iceReserve?.sourceCardId).toBe(f.source);
      expect(state.corp.archives).not.toContain(f.target);
      expect(state.specialZones?.setAside).toContain(f.target);
      expect(state.pendingChoice?.options.some(o => o.value === f.target)).toBe(true);
      const targetRef = hiddenVisibleCardId(state, f.target);
      for (const view of [
        getPlayerView(state, "runner"),
        buildMatchPlayerOffer(getPlayerView(state, "runner")),
      ]) {
        const choice = view.pendingChoice!;
        expect(choicePromptPresentationLabel(choice, locale)).not.toMatch(
          /missing|undefined/,
        );
        const option = choice.options.find((o) => o.value === targetRef)!;
        const label = choiceOptionPresentationLabel(
          choice,
          option,
          locale,
          titles,
          view,
        );
        expect(label).toContain(titles[491]!.title);
        expect(label).toContain(
          { de: "verwerten", en: "Salvage", fr: "Récupérer" }[locale],
        );
        expect(
          choiceOptionPresentationLabel(
            choice,
            choice.options.find((o) => o.value === "decline")!,
            locale,
            titles,
            view,
          ),
        ).not.toMatch(/missing|undefined/);
      }
      const opened = state;
      state = applyChoice(state, "runner", decline ? "decline" : f.target);
      state = reachSparePartReturn(state);
      expect(state.runner.credits).toBe(
        opened.runner.credits +
          (decline ? 0 : runEffect.successfulRunReturnSparePart.credits),
      );
      expect(state.corp.archives.includes(f.target)).toBe(!decline);
      expect(state.cardInstances[f.target]!.iceReserve?.sourceCardId).toBe(decline ? f.source : undefined);
      expect(state.corp.servers.find((s) => s.id === "hq")!.root).toContain(f.source);
      expect(state.cardInstances[f.target]!.faceup).toBe(true);
      expect(state.run?.breach).toBeDefined();
      for (const side of ["runner", "corp"] as const) {
        const changes = getPlayerView(state, side).publicEvents.slice(f.state.eventLog.length).flatMap((e) => e.publicPayload.iceReserveChanges ?? []);
        expect(changes.some((c) => c.status === (decline ? "salvage_declined" : "salvaged"))).toBe(true);
      }
      for (const snapshot of [opened, state])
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
          expect(text).toContain(titles[1248]!.title);
          expect(text).not.toMatch(
            /missing|undefined|NaN|Aktion ausgeführt|Auswahl aufgelöst/,
          );
          for (const event of events)
            for (const change of event.publicPayload.iceReserveChanges ?? []) {
              const source = change.sourceDefinitionId === 1248 ? 1248 : 1229;
              const expected = t(`details.iceReserve_${change.status}`, {
                source: titles[source]!.title,
                target: titles[491]!.title,
                server: locale === "fr" ? "QG" : "HQ",
                ...(change.credits === undefined
                  ? {}
                  : { credits: change.credits }),
              }).replace(/ (Credits|credits|crédits)/g, "");
              expect(text).toContain(expected);
            }
        }
    }
  },
);
