import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  apply,
  applyChoice,
  toRunnerTurn,
  v181CardReleaseGame,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addRezzedCorpIceForTest } from "../../../../packages/engine/src/test-fixtures/index-test-helpers";
import { projectEngineEventToPublicEvent } from "../../../server/src/event-projection";
import { spectatorEvent } from "../../../server/src/spectator-view";
import {
  markupElementTexts,
  accessibleCreditText,
} from "../../test-utils/markup";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";
import {
  formatChronicleEffectItems,
  type ChronicleTranslate,
} from "./chronicle";
import { publicChronicleCardDefinitionIds } from "./chronicle-public-card-ids";

const messages = { de, en, fr };
const cards = listPublicCardViews();
const normalize = (text: string) =>
  text.replace(/\s+/gu, " ").replace(/\s+:/gu, ":").trim();

it.each(["rd", "archives", "decline"] as const)(
  "keeps the Corp decision and its payment inside the Runner turn (%s)",
  (target) => {
    const before = toRunnerTurn(v181CardReleaseGame("chronicle-entrapment"));
    before.corp.credits = 12;
    addRezzedCorpIceForTest(before, 14, "hq", "trap");
    addRezzedCorpIceForTest(before, 440, "rd", "barrier");
    const start = apply(
      before,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    );
    const open = apply(start, "runner", (a) => a.type === "continue_run");
    const redirected = target !== "decline";
    const after = applyChoice(
      open,
      "corp",
      redirected ? "server_" + target : "decline",
    );
    expect(open.corp.credits).toBe(12);
    expect(after.corp.credits).toBe(redirected ? 10 : 12);
    expect(after.run?.attackedServerId).toBe(redirected ? target : "hq");
    if (redirected)
      expect(after.run?.phase).toBe(
        target === "rd" ? "encounter_ice" : "movement",
      );
    const replay = replayEvents(
      before,
      after.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(after));
    for (const viewer of ["corp", "runner", "observer"] as const) {
      const read = (state: typeof before) =>
        viewer === "observer"
          ? state.eventLog
              .slice(-3)
              .map((e) => spectatorEvent(projectEngineEventToPublicEvent(e)))
          : getPlayerView(state, viewer).publicEvents.slice(-3);
      const events = read(after);
      expect(read(replay.state)).toEqual(events);
      const decision = events.at(-1)!;
      expect(decision.publicPayload).toMatchObject({
        actor: "corp",
        deflectedRun: redirected,
        paidCredits: redirected ? 2 : 0,
        resolvedEffects: [
          {
            subroutineType: "deflect_run",
            side: "runner",
            sourceDefinitionId: 14,
          },
        ],
      });
      for (const locale of ["de", "en", "fr"] as const) {
        const translate = createTranslator({
          locale,
          messages: messages[locale],
          namespace: "Chronicle",
          onError(e) {
            throw e;
          },
        }) as unknown as ChronicleTranslate;
        const ids = events.flatMap(publicChronicleCardDefinitionIds);
        const catalog = Object.fromEntries(
          cards
            .filter((c) => ids.includes(c.cardDefinitionId))
            .map((c) => [
              c.cardDefinitionId,
              { title: c.localizations?.[locale]?.title ?? c.title },
            ]),
        );
        const source = catalog[14]!.title;
        const subject = translate(
          viewer === "corp" ? "actor.you" : "actor.corp",
        );
        const items = formatChronicleEffectItems(
          decision,
          viewer,
          catalog,
          translate,
        );
        expect(items).toHaveLength(1);
        const item = items[0]!;
        expect(item.actor).toBe("corp");
        expect(item.chips).toContain(translate("side.corp"));
        expect(item.chips).not.toContain(translate("side.runner"));
        expect(item.title).toContain(subject);
        expect(item.title).toContain(source);
        if (redirected) expect(normalize(item.title)).toMatch(/2 (?:[cC]redits|crédits)/u);
        else expect(item.title).not.toMatch(/\d+\s+(?:[cC]redits|crédits)/u);
        const server = translate(redirected ? "server." + target : "server.hq");
        if (redirected) expect(item.title).toContain(server);
        const expected = normalize(
          translate(
            redirected
              ? "details.groupedRedirectDecision"
              : "details.redirectRefused",
            { source, number: 1, subject, paid: redirected ? 2 : 0 },
          ),
        );
        expect(expected).toContain(subject);
        expect(expected).toContain(source);
        if (redirected) expect(expected).toMatch(/2 (?:[cC]redits|crédits)/u);
        for (const detailMode of ["simple", "medium", "full"] as const) {
          const html = renderToStaticMarkup(
            <IntlProvider
              locale={locale}
              messages={messages[locale]}
              timeZone="UTC"
              onError={(e) => {
                throw e;
              }}
            >
              <ChroniclePanel
                events={events}
                side={viewer}
                cardPresentationsById={catalog}
                cardDetailsById={{}}
                displayMode="text-card"
                detailMode={detailMode}
                cardLanguage={locale}
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          );
          const text = normalize(accessibleCreditText(html));
          expect(
            markupElementTexts(html, "strong", undefined, true).map(normalize),
          ).toContain(expected);
          expect(text.split(expected), text).toHaveLength(2);
          expect(text.split(server), text).toHaveLength(2);
          if (redirected && detailMode !== "simple")
            expect(text).toContain(
              normalize(
                translate(
                  target === "rd"
                    ? "details.redirectRezzed"
                    : "details.redirectPassed",
                ),
              ),
            );
        }
      }
    }
  },
);
