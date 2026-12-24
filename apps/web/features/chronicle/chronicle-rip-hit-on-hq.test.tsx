import { markupText } from "../../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getLegalActions, getPlayerView, hashState } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  cyberpunkBreachFixture,
  hitOnHqId,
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
  "shows real extra HQ access and the actual Solo spend without leaking the queue in %s",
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
    const source = presentations[hitOnHqId]!.title;
    const target = presentations[493]!.title;
    const f = cyberpunkBreachFixture({ seed: `crew-web-${locale}` });
    f.before.runner.credits = 0;
    let breach = apply(f.before, "runner", (a) => a.source === f.source);
    for (let i = 0; i < 12 && !breach.run?.breach; ++i)
      breach = apply(
        breach,
        breach.activeSide,
        (a) => a.type === "continue_run",
      );
    const queue = breach.run?.breach?.queue ?? [];
    expect(queue).toHaveLength(3);
    expect(new Set(queue.map((entry) => entry.cardInstanceId)).size).toBe(3);
    expect(
      queue.every(
        (entry) =>
          entry.zone === "hq" && f.targetIds.includes(entry.cardInstanceId),
      ),
    ).toBe(true);
    expect(breach.run?.cyberpunkBreach).toMatchObject({
      sourceDefinitionId: hitOnHqId,
      accessBonus: 2,
      freeTrashesRemaining: 1,
    });
    const current = apply(breach, "runner", (a) => a.type === "access_card");
    const chosen = getLegalActions(current, "runner").find(
      (a) =>
        a.type === "trash_accessed_card" &&
        a.payload?.cyberpunkBreachTrashSource === hitOnHqId,
    )!;
    const accessed = current.run!.accessedCardId!;
    expect(chosen.source).toBe(accessed);
    expect(chosen.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0)).toBe(0);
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
    expect(after.corp.archives).toContain(accessed);
    expect(after.corp.hq).not.toContain(accessed);
    expect(after.runner.credits).toBe(current.runner.credits);
    expect(after.run?.cyberpunkBreach?.freeTrashesRemaining).toBe(0);
    const h = hashState(after);
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(after, side).publicEvents.filter(
        (e) =>
          e.publicPayload.cyberpunkBreachSource === hitOnHqId ||
          e.publicPayload.cyberpunkBreachTrashSource === hitOnHqId,
      );
      expect(events).toHaveLength(2);
      expect(events[0]?.publicPayload).toMatchObject({
        cyberpunkBreachSource: hitOnHqId,
        cyberpunkBreachAccessBonus: 2,
        cyberpunkBreachFreeTrashes: 1,
      });
      expect(events[1]?.publicPayload).toMatchObject({
        cyberpunkBreachTrashSource: hitOnHqId,
        cyberpunkBreachTrashedDefinitionId: 493,
        cyberpunkBreachFreeTrashes: 0,
      });
      for (const id of f.targetIds)
        expect(JSON.stringify(events[0])).not.toContain(id);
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
        t("cyberpunkBreachStarted", { source, extra: 2, remaining: 1 }),
      );
      expect(visible).toContain(
        t("cyberpunkBreachTrash", { source, target, remaining: 0 }),
      );
      for (const cid of f.targetIds.filter(
        (id) => id !== current.run?.accessedCardId,
      )) {
        expect(html).not.toContain(cid);
        expect(JSON.stringify(events)).not.toContain(cid);
      }
    }
    expect(hashState(after)).toBe(h);
  },
);
