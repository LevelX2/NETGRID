import { markupText } from "../../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getLegalActions, getPlayerView, hashState } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  cyberpunkBreachFixture,
  hitOnRdId,
} from "../../../../tests/cards/cyberpunk-breach/fixture";
import { apply } from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { actionPresentationText } from "../../i18n/action-presentation";
import { actionButtonLabel } from "../../app/action-board-ui";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };

it.each(["de", "en", "fr"] as const)(
  "shows real F&E access and the actual Solo spend without leaking the queue in %s",
  (locale) => {
    const t = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle.details",
      onError: (err) => {
        throw err;
      },
    });
    const presentations = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const source = presentations[hitOnRdId]!.title;
    const target = presentations[493]!.title;
    const f = cyberpunkBreachFixture({
      seed: `crew-rd-web-${locale}`,
      target: "rd",
      cardId: hitOnRdId,
    });
    f.before.runner.credits = 0;
    let breach = apply(f.before, "runner", (a) => a.source === f.source);
    for (let i = 0; i < 12 && !breach.run?.breach; ++i)
      breach = apply(
        breach,
        breach.activeSide,
        (a) => a.type === "continue_run",
      );
    expect(breach.run?.breach?.queue).toHaveLength(1);
    const current = apply(breach, "runner", (a) => a.type === "access_card");
    const chosen = getLegalActions(current, "runner").find(
      (a) =>
        a.type === "trash_accessed_card" &&
        a.payload?.cyberpunkBreachTrashSource === hitOnRdId,
    )!;
    expect(actionButtonLabel(chosen, presentations, locale)).toContain(
      actionPresentationText(locale, "actionCyberpunkBreachTrash", {
        remaining: 1,
      }),
    );
    const after = apply(
      current,
      "runner",
      (a) => a.actionId === chosen.actionId,
    );
    const h = hashState(after);
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(after, side).publicEvents.filter(
        (e) =>
          e.publicPayload.cyberpunkBreachSource === hitOnRdId ||
          e.publicPayload.cyberpunkBreachTrashSource === hitOnRdId,
      );
      expect(events).toHaveLength(2);
      const html = renderToStaticMarkup(
        <IntlProvider
          locale={locale}
          messages={messages[locale]}
          timeZone="Europe/Berlin"
          onError={(err) => {
            throw err;
          }}
        >
          <ChroniclePanel
            events={events}
            side={side}
            displayMode="text-card"
            detailMode="full"
            cardLanguage={locale}
            cardDetailsById={{}}
            cardPresentationsById={presentations}
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
      const visible = markupText(html);
      expect(visible).toContain(
        t("cyberpunkBreachStarted", { source, extra: 0, remaining: 1 }),
      );
      expect(visible).toContain(
        t("cyberpunkBreachTrash", { source, target, remaining: 0 }),
      );
      for (const cid of f.targetIds.filter(
        (id) => id !== current.run?.accessedCardId,
      ))
        expect(html).not.toContain(cid);
    }
    expect(hashState(after)).toBe(h);
  },
);
