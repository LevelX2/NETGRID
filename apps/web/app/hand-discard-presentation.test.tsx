import { markupText, markupAttributes } from "../test-utils/markup";
import { createTranslator } from "use-intl/core";
import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { afterEach, expect, it, vi } from "vitest";
import * as registry from "../../../packages/engine/src/card-implementations/registry";
import {
  activateHandDiscard,
  handDiscardFixture,
  setHandAndStackSize,
} from "../../../packages/engine/src/test-fixtures/hand-discard-fixture";
import {
  applyChoice,
  applyChoices,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { expectDirectDecision } from "../test-utils/chronicle-direct";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import {
  choicePromptPresentationLabel,
  choiceOptionPresentationLabel,
} from "./action-board-ui";
import { localizedCardCapabilityActionLabel } from "../i18n/card-capability-action-translations";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const parameters = vi.hoisted(() => ({ draw: 2, discard: 1, gain: 1 }));
vi.mock("@netgrid/cards/engine", async (original) => {
  const actual = await original<typeof import("@netgrid/cards/engine")>();
  return {
    ...actual,
    cardSpecImplementationById: (id: number) => {
      const rule = actual.cardSpecImplementationById(id);
      if (id !== 1244 || !rule) return rule;
      return {
        ...rule,
        abilities: rule.abilities!.map((a) => ({
          ...a,
          effects: a.effects.map((e) =>
            e.kind === "draw_cards"
              ? { ...e, amount: parameters.draw }
              : e.kind === "discard_from_grip"
                ? { ...e, amount: parameters.discard }
                : e.kind === "gain_credits"
                  ? { ...e, amount: parameters.gain }
                  : e,
          ),
        })),
      };
    },
    engineCardByDefinitionId: (id: number) => {
      const card = actual.engineCardByDefinitionId(id);
      if (id !== 1244 || !card) return card;
      return {
        ...card,
        engine: {
          ...card.engine,
          abilities: card.engine.abilities!.map((a) => ({
            ...a,
            effects: a.effects.map((e) =>
              e.kind === "draw_cards"
                ? { ...e, amount: parameters.draw }
                : e.kind === "discard_from_grip"
                  ? { ...e, amount: parameters.discard }
                  : e.kind === "gain_credits"
                    ? { ...e, amount: parameters.gain }
                    : e,
            ),
          })),
        },
      };
    },
  };
});
afterEach(() => {
  vi.restoreAllMocks();
  Object.assign(parameters, { draw: 2, discard: 1, gain: 1 });
});
const messages = { de, en, fr };

it.each(["de", "en", "fr"] as const)(
  "renders native and numbered actions, choices and real chronicle in %s",
  (locale) => {
    const originalImplementation = registry.cardImplementationForDefinitionId;
    vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
      (id) => {
        const rule = originalImplementation(id);
        if (id !== 1244 || !rule) return rule;
        return {
          ...rule,
          abilities: rule.abilities!.map((a) => ({
            ...a,
            effects: a.effects.map((e) =>
              e.kind === "draw_cards"
                ? { ...e, amount: parameters.draw }
                : e.kind === "discard_from_grip"
                  ? { ...e, amount: parameters.discard }
                  : e.kind === "gain_credits"
                    ? { ...e, amount: parameters.gain }
                    : e,
            ),
          })),
        };
      },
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
    for (const mode of ["normal", "replacement", "empty", "amounts"] as const) {
      Object.assign(
        parameters,
        mode === "amounts"
          ? { draw: 3, discard: 2, gain: 4 }
          : { draw: 2, discard: 1, gain: 1 },
      );
      const { state, sourceId } = handDiscardFixture(mode === "replacement");
      if (mode === "empty") setHandAndStackSize(state, 0, 0);
      for (const view of [
        getPlayerView(state, "runner"),
        buildMatchPlayerOffer(getPlayerView(state, "runner")),
      ]) {
        const offer = view.legalActions.find(
          (a) =>
            a.type === "activated_card_ability" && a.source === sourceId &&
            a.payload?.cardImplementationEffectKind === "draw_discard_gain",
        )!;
        const label = localizedCardCapabilityActionLabel(offer, locale);
        expect(label).toBe(
          {
            de: `${parameters.draw} Karten ziehen, ${parameters.discard} ${parameters.discard === 1 ? "Karte" : "Karten"} abwerfen und ${parameters.gain} ${parameters.gain === 1 ? "Credit" : "Credits"} erhalten`,
            en: `Draw ${parameters.draw} cards, discard ${parameters.discard} ${parameters.discard === 1 ? "card" : "cards"} and gain ${parameters.gain} ${parameters.gain === 1 ? "credit" : "credits"}`,
            fr: `Piocher ${parameters.draw} cartes, défausser ${parameters.discard} ${parameters.discard === 1 ? "carte" : "cartes"} et gagner ${parameters.gain} ${parameters.gain === 1 ? "crédit" : "crédits"}`,
          }[locale],
        );
        expect(label).not.toContain("Nuri");
      }
      let pending = activateHandDiscard(state, sourceId);
      const snapshots = [pending];
      if (mode === "replacement") {
        pending = applyChoice(
          pending,
          "runner",
          pending.pendingChoice!.options.find((o) => o.id.startsWith("top_"))!
            .id,
        );
        snapshots.push(pending);
      }
      expect(pending.runner.grip).toHaveLength(state.runner.grip.length + (mode === "empty" ? 0 : parameters.draw));
      for (const id of pending.runner.grip.filter((id) => !state.runner.grip.includes(id))) {
        expect(state.runner.stack).toContain(id);
        expect(pending.runner.stack).not.toContain(id);
      }
      if (pending.pendingChoice) {
        expect(getPlayerView(pending, "corp").pendingChoice).toBeUndefined();
        for (const view of [
          getPlayerView(pending, "runner"),
          buildMatchPlayerOffer(getPlayerView(pending, "runner")),
        ]) {
          const choice = view.pendingChoice!;
          expect(choicePromptPresentationLabel(choice, locale)).toBe(
            {
              de: "Wirf die geforderte Anzahl Karten deiner Wahl aus deiner Hand ab.",
              en: "Discard the required number of cards of your choice from your hand.",
              fr: "Défaussez le nombre requis de cartes de votre choix de votre main.",
            }[locale],
          );
          for (const option of choice.options) {
            expect(
              choiceOptionPresentationLabel(
                choice,
                option,
                locale,
                titles,
                view,
              ),
            ).not.toMatch(/undefined|card_/);
          }
        }
        const beforeDiscard = pending;
        const selected = beforeDiscard.pendingChoice!.options.slice(0, parameters.discard);
        const chosen = selected.map((o) => String(o.value));
        for (const id of chosen) expect(beforeDiscard.runner.grip).toContain(id);
        pending = applyChoices(beforeDiscard, "runner", selected.map((o) => o.id));
        expect(pending.runner.grip).toHaveLength(beforeDiscard.runner.grip.length - chosen.length);
        for (const id of chosen) {
          expect(pending.runner.heap).toContain(id);
          expect(pending.runner.grip).not.toContain(id);
          expect(pending.cardInstances[id]!.faceup).toBe(true);
        }
        for (const id of beforeDiscard.runner.grip.filter((id) => !chosen.includes(id))) {
          expect(pending.runner.grip).toContain(id);
        }
        snapshots.push(pending);
      }
      expect(pending.runner.credits).toBe(
        state.runner.credits + parameters.gain,
      );
      for (const snapshot of snapshots)
        for (const side of ["corp", "runner"] as const) {
          const events = getPlayerView(snapshot, side).publicEvents.slice(
            state.eventLog.length,
          );
          if (locale === "de")
            for (const event of events)
              if (event.publicPayload.handDiscardStatus) expectDirectDecision(event, side, titles);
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
          expect(text).toContain(titles[1244]!.title);
          expect(text).not.toMatch(
            /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved|missing|undefined/,
          );
          if (mode === "normal" || mode === "amounts") {
            expect(text).toContain(
              {
                de: `${parameters.draw} Karten gezogen`,
                en: `drew ${parameters.draw} cards`,
                fr: `${parameters.draw} cartes piochées`,
              }[locale],
            );
          }
          if (
            snapshot.pendingChoice?.presentationKey ===
            "card_effect_discard_from_grip"
          )
            expect(text).toContain(
              t("details.handDiscardPending", {
                source: titles[1244]!.title,
                count: parameters.discard,
              }).slice(0, -1),
            );
          if (snapshot === snapshots.at(-1)) {
            if (mode === "replacement") {
              expect(text).toContain(titles[369]!.title);
              expect(text).not.toContain(
                t("details.handDiscardPending", {
                  source: titles[1244]!.title,
                  count: parameters.discard,
                }).slice(0, -1),
              );
            }
            if (mode === "normal" || mode === "amounts") {
              expect(markupAttributes(html, "div", "data-read-key")).toHaveLength(1);
              expect(text).toContain(
                t("details.discardedGrip", { count: parameters.discard }),
              );
            } else
              expect(text).toContain(
                t("details.handDiscardResolved", {
                  source: titles[1244]!.title,
                  subject: t(side === "runner" ? "actor.you" : "actor.runner"),
                  count: mode === "empty" ? 0 : parameters.discard,
                }).slice(0, -1),
              );
            expect(html).toContain(`data-credit-amount="${parameters.gain}"`);
            expect(html).toContain(
              `aria-label="${parameters.gain} ${parameters.gain === 1 ? { de: "Credit", en: "credit", fr: "crédit" }[locale] : { de: "Credits", en: "credits", fr: "crédits" }[locale]}"`,
            );
          }
          for (const id of state.runner.stack.slice(0, 4))
            expect(JSON.stringify(events)).not.toContain(id);
        }
    }
  },
);
