import { createGameAfterSetup, getPlayerView } from "@netgrid/engine";
import type { PublicGameEvent, Side } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { beforeAll, describe, expect, it } from "vitest";
import {
  apply,
  applyChoice,
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
  putCorpRootInRemote,
  toRunnerTurn,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  chronicleRunGroupLabelFromEvent,
  formatChronicleEvent,
  shouldSuppressChronicleEventItem,
  type ChronicleTranslate,
} from "../../app/chronicle";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChronicleEntry } from "./ChronicleEntry";

const messages = { de, en, fr };
const cards = { 132: { title: "Siren" } };

function sirenEvents() {
  const before = toRunnerTurn(
    createGameAfterSetup({
      seed: "chronicle-siren",
      runnerDeck: ONR_V1_1_2K_RUNNER_DECK,
      corpDeck: {
        ...ONR_V1_1_2K_CORP_DECK,
        cards: [...ONR_V1_1_2K_CORP_DECK.cards, { id: 132, quantity: 1 }],
      },
    }),
  );
  before.corp.credits = 10;
  const sirenId = putCorpRootInRemote(before, 132);
  before.cardInstances[sirenId]!.rezzed = true;
  before.cardInstances[sirenId]!.faceup = true;
  const started = apply(
    before,
    "runner",
    (action) =>
      action.type === "start_run" && action.payload?.serverId === "hq",
  );
  const redirected = applyChoice(started, "corp", `redirect_${sirenId}`);
  const passed = applyChoice(started, "corp", "pass");
  return {
    sirenId,
    started: getPlayerView(started, "runner").publicEvents.at(-1)!,
    redirected: (side: Side) =>
      getPlayerView(redirected, side).publicEvents.at(-1)!,
    passed: getPlayerView(passed, "runner").publicEvents.at(-1)!,
  };
}

let events: ReturnType<typeof sirenEvents>;
beforeAll(() => {
  events = sirenEvents();
});

describe.each(["de", "en", "fr"] as const)(
  "Siren chronicle in %s",
  (locale) => {
    const t = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (error) => {
        throw error;
      },
    }) as unknown as ChronicleTranslate;
    const format = (event: PublicGameEvent, side: Side = "runner") =>
      formatChronicleEvent(event, side, {
        translate: t,
        cardPresentationsById: cards,
      });

    it.each(["runner", "corp"] as const)(
      "shows the real paid redirect to %s in simple mode",
      (side) => {
        const event = events.redirected(side);
        expect(shouldSuppressChronicleEventItem(event)).toBe(false);
        const item = format(event, side);
        const server = `${t("server.remote")} 1`;
        expect(item).toMatchObject({
          category: "run",
          visibility: "public",
          cardDefinitionId: 132,
          title: t("details.runStartRedirect", {
            subject: t(side === "corp" ? "actor.you" : "actor.corp"),
            source: "Siren",
            originalServer: "HQ",
            server,
            amount: 1,
          }),
          groupLabel: t("group.run", { server }),
        });
        expect(chronicleRunGroupLabelFromEvent(event, t)).toBe(item.groupLabel);
        expect(JSON.stringify(event.publicPayload)).not.toContain(
          events.sirenId,
        );
        const html = renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="UTC"
          >
            <ChronicleEntry
              item={item}
              card={null}
              displayMode="compact"
              detailMode="simple"
              groupKind="run"
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        for (const text of ["Siren", "HQ", server])
          expect(html).toContain(text);
      },
    );

    it("reads the normalized result without depending on duplicated top-level fields", () => {
      const event = structuredClone(events.redirected("runner"));
      for (const key of [
        "startOfRunRedirectDecision",
        "originalServerId",
        "originalServerLabel",
        "redirectedServerId",
        "redirectedServerLabel",
        "paidCredits",
      ])
        delete event.publicPayload[key];
      expect(shouldSuppressChronicleEventItem(event)).toBe(false);
      expect(format(event).title).toBe(
        format(events.redirected("runner")).title,
      );
      expect(chronicleRunGroupLabelFromEvent(event, t)).toBe(
        t("group.run", { server: `${t("server.remote")} 1` }),
      );
    });

    it("shows a declined redirect without claiming Siren was used", () => {
      expect(shouldSuppressChronicleEventItem(events.passed)).toBe(false);
      expect(format(events.passed).title).toBe(
        t("details.runStartRedirectPassed", {
          subject: t("actor.corp"),
          server: "HQ",
        }),
      );
      expect(format(events.passed).cardDefinitionId).toBeUndefined();
      expect(format(events.passed).cardTitle).toBeUndefined();
      expect(format(events.passed).groupLabel).toBe(
        t("group.run", { server: "HQ" }),
      );
    });

    it("does not announce a redirect before the Corp has decided", () => {
      expect(format(events.started).title).toContain("HQ");
      expect(format(events.started).title).not.toContain("Siren");
    });

    it("diagnoses an incomplete result instead of assuming a free activation", () => {
      const event = structuredClone(events.redirected("runner"));
      delete event.publicPayload.paidCredits;
      delete event.publicPayload.amounts?.paidCredits;
      expect(shouldSuppressChronicleEventItem(event)).toBe(false);
      expect(format(event).title).toBe(t("details.runStartRedirectMissing"));
    });
  },
);

it("keeps the German default formatter's Siren result visible too", () => {
  const item = formatChronicleEvent(events.redirected("runner"), "runner", {
    cardPresentationsById: cards,
  });
  for (const text of ["Siren", "HQ", "Remote 1", "1 Credit"])
    expect(item.title).toContain(text);
  expect(item.category).toBe("run");
  expect(item.groupLabel).toBe("Run auf Remote 1");
});
