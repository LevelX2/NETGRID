import { withChroniclePresentationForTest } from "../../../../tests/fixtures/chronicle-presentation";
import { accessibleCreditText } from "../../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import {
  createGameAfterSetup,
  getPlayerView,
  hashState,
} from "@netgrid/engine";
import { DEMO_DECKS } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";
import {
  apply,
  moveRunnerCardToGrip,
  toCorpTurnFromRunnerMain,
  toRunnerTurnFromCorpMain,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";
import {
  formatChronicleEffectItems,
  formatChronicleEvent,
  type ChronicleTranslate,
} from "./chronicle";

const messages = { de, en, fr };
function freeze(value: unknown): void {
  if (value && typeof value === "object") {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
}

function nativeDerekTrash(protectedByTimeToCollect = false) {
  let state = createGameAfterSetup({
    seed: "chronicle-rip-derek",
    corpDeck: DEMO_DECKS.demo_corp_001,
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards,
        { id: 1258, quantity: 1 },
        ...(protectedByTimeToCollect ? [{ id: 211, quantity: 1 }] : []),
      ],
    },
  });
  state = apply(state, "corp", (action) => action.type === "mandatory_draw");
  state = toRunnerTurnFromCorpMain(state);
  state.runner.credits = 10;
  const source = moveRunnerCardToGrip(state, 1258);
  state = apply(
    state,
    "runner",
    (action) => action.type === "install_card" && action.source === source,
  );
  const installId = state.eventLog.at(-1)!.eventId;
  expect(state.runner.credits).toBe(9);
  if (protectedByTimeToCollect) {
    const protection = moveRunnerCardToGrip(state, 211);
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "install_card" && action.source === protection,
    );
  }
  state = toCorpTurnFromRunnerMain(state);
  state.corp.credits = 5;
  const clicks = state.corp.clicks;
  state = apply(
    state,
    "corp",
    (action) =>
      action.type === "trigger_ability" &&
      action.source === source &&
      action.payload?.corpAbility === "trash_installed_runner_resource_source",
  );
  expect(state.corp.credits).toBe(4);
  expect(state.corp.clicks).toBe(clicks - 1);
  if (protectedByTimeToCollect) {
    expect(state.runner.rig.resources).toContain(source);
    expect(state.runner.heap).not.toContain(source);
    expect(state.pendingChoice?.side).toBe("runner");
  } else {
    expect(state.runner.heap).toContain(source);
    expect(state.runner.rig.resources).not.toContain(source);
    expect(state.pendingChoice).toBeUndefined();
  }
  return { state, installId, trashId: state.eventLog.at(-1)!.eventId };
}

describe("RIP Derek chronicle", () => {
  it("shows native installation and paid Corp trash without claiming it is unpreventable", () => {
    const { state, installId, trashId } = nativeDerekTrash();
    const before = hashState(state);
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(state, side).publicEvents;
      const install = events.find((event) => event.eventId === installId)!;
      const trash = events.find((event) => event.eventId === trashId)!;
      expect(trash.publicPayload.trashCannotBePrevented).toBe(false);
      freeze(install);
      freeze(trash);
      for (const locale of ["de", "en", "fr"] as const) {
        const cards = Object.fromEntries(
          listPublicCardViews().map((card) => [
            card.cardDefinitionId,
            {
              ...card,
              title: card.localizations?.[locale]?.title ?? card.title,
            },
          ]),
        );
        const translate = createTranslator({
          locale,
          messages: messages[locale],
          namespace: "Chronicle",
          onError: (error) => {
            throw error;
          },
        }) as unknown as ChronicleTranslate;
        const context = { cardPresentationsById: cards, translate };
        expect(formatChronicleEvent(install, side, context).title).toContain(
          cards[1258]!.title,
        );
        const items = [
          formatChronicleEvent(trash, side, context),
          ...withChroniclePresentationForTest(trash, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, cards, translate),
        ];
        const text = items
          .map((item) => `${item.title} ${item.description ?? ""}`)
          .join(" ");
        expect(text).toContain(cards[1258]!.title);
        expect(text).toMatch(/getrasht|trashed|trashé/u);
        expect(text).not.toMatch(
          /unverhinderbar|nicht verhindert|cannot be prevented|ne peut pas être évité/u,
        );
        for (const detailMode of ["simple", "full"] as const) {
          const html = renderToStaticMarkup(
            <IntlProvider
              locale={locale}
              messages={messages[locale]}
              timeZone="Europe/Berlin"
              onError={(error) => {
                throw error;
              }}
            >
              <ChroniclePanel
                events={[trash]}
                side={side}
                cardDetailsById={{}}
                cardPresentationsById={cards}
                displayMode="text-card"
                detailMode={detailMode}
                cardLanguage={locale}
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          );
          const visible = accessibleCreditText(html);
          expect(visible).toContain(cards[1258]!.title);
          expect(
            visible.match(/(?:^|\D)1\s*(?:Credit|crédit)s?/giu),
          ).toHaveLength(1);
          expect(html).not.toContain("MISSING_MESSAGE");
          expect(html).not.toContain("UNKNOWN_FUNCTION");
        }
      }
    }
    expect(hashState(state)).toBe(before);
  });

  it("shows a paid attempt while the real Time to Collect protection window is still open", () => {
    const { state, trashId } = nativeDerekTrash(true);
    const before = hashState(state);
    for (const side of ["corp", "runner"] as const) {
      const event = getPlayerView(state, side).publicEvents.find(
        (entry) => entry.eventId === trashId,
      )!;
      expect(event.publicPayload).toMatchObject({
        corpAbility: "trash_installed_runner_resource_source",
        trashCannotBePrevented: false,
        eventModificationWindowOpened: true,
        imminentEventType: "runner_installed_trash",
      });
      for (const locale of ["de", "en", "fr"] as const) {
        const cards = Object.fromEntries(
          listPublicCardViews().map((card) => [
            card.cardDefinitionId,
            {
              ...card,
              title: card.localizations?.[locale]?.title ?? card.title,
            },
          ]),
        );
        const translate = createTranslator({
          locale,
          messages: messages[locale],
          namespace: "Chronicle",
          onError: (error) => {
            throw error;
          },
        }) as unknown as ChronicleTranslate;
        const item = formatChronicleEvent(event, side, {
          cardPresentationsById: cards,
          translate,
        });
        const pending = translate("details.corpResourceTrashPending", {
          subject: "",
          card: cards[1258]!.title,
          amount: 1,
        }).replace(/^\s*:\s*/u, "");
        expect(item.title).toContain(pending);
        expect(item.title).not.toMatch(/getrasht|trashed|trashé/u);
        const html = renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="Europe/Berlin"
          >
            <ChroniclePanel
              events={[event]}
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
        // Turn narration capitalizes an actorless English sentence in the panel.
        expect(accessibleCreditText(html).toLocaleLowerCase(locale)).toContain(
          pending.toLocaleLowerCase(locale),
        );
        // The visible paid-attempt wording already includes the exact price.
        if (side === "corp") expect(html).not.toContain(cards[211]!.title);
      }
    }
    expect(hashState(state)).toBe(before);
  });
});
