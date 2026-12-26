import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView, replayEvents, hashState } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { createTranslator } from "use-intl/core";
import { expect, it } from "vitest";
import {
  fixture,
  beginTrace,
  runnerBid,
  apply,
  offer,
} from "../../../../tests/maintenance-window/return-channel/fixture";
import { projectEngineEventToPublicEvent } from "../../../server/src/event-projection";
import { spectatorEvent } from "../../../server/src/spectator-view";
import { accessibleCreditText } from "../../test-utils/markup";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import { publicChronicleCardDefinitionIds } from "./chronicle-public-card-ids";

const messages = { de, en, fr };
const cards = listPublicCardViews();
const normalize = (text: string) =>
  text.replace(/\s+/gu, " ").replace(/\s+:/gu, ":").trim();
it.each([
  [453, 2],
  [458, 1],
] as const)(
  "separates the lock imposed by ICE %i from a later action costing %i",
  (ice, cost) => {
    const { state, ice: id } = fixture(0);
    state.cardInstances[id]!.definitionId = ice;
    const opened = beginTrace(state);
    const locked = runnerBid(opened, 0);
    expect(locked.runner.credits).toBe(opened.runner.credits);
    expect(locked.runnerTurnFlags?.runnerRunLockCreditCost).toBe(cost);
    const paid = apply(
      locked,
      offer(
        locked,
        "runner",
        (a) =>
          a.type === "trigger_ability" &&
          a.payload?.v1920RunnerRunLockAbility === "pay_to_remove_run_lock",
      ),
    );
    expect(paid.runnerTurnFlags?.runnerRunLockCreditCost).toBe(0);
    expect(paid.runner.clicks).toBe(locked.runner.clicks - 1);
    expect(paid.runner.credits).toBe(locked.runner.credits - cost);
    const replay = replayEvents(
      state,
      paid.eventLog.slice(state.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(paid));
    for (const side of ["corp", "runner", "observer"] as const) {
      const eventsFor = (s: typeof paid) =>
        side === "observer"
          ? s.eventLog
              .slice(-2)
              .map((e) => spectatorEvent(projectEngineEventToPublicEvent(e)))
          : getPlayerView(s, side).publicEvents.slice(-2);
      const events = eventsFor(paid);
      expect(eventsFor(replay.state)).toEqual(events);
      const lock = events[0]!,
        payment = events[1]!;
      expect(lock.publicPayload).toMatchObject({
        sourceDefinitionId: ice,
        runnerRunEnded: true,
        runnerRunLockCreditCost: cost,
      });
      expect(payment.publicPayload).toMatchObject({
        actionCostClicks: 1,
        runnerRunLockCleared: true,
        runnerRunLockCreditCost: cost,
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
        const ids = publicChronicleCardDefinitionIds(lock);
        const cardPresentationsById = Object.fromEntries(
          cards
            .filter((c) => ids.includes(c.cardDefinitionId))
            .map((c) => [
              c.cardDefinitionId,
              { title: c.localizations?.[locale]?.title ?? c.title },
            ]),
        );
        const context = { translate, cardPresentationsById };
        const requirement = translate("details.traceRunLock", {
          source: cardPresentationsById[ice]!.title,
          cost,
        });
        const item = formatChronicleEvent(lock, side, context);
        const receipt = formatChronicleEvent(payment, side, context);
        expect(item.title).toContain(requirement);
        expect(receipt.title).toContain(
          translate(
            side === "runner"
              ? "trace.runLockClearedYou"
              : "trace.runLockClearedOther",
            {
              subject: translate(
                side === "runner" ? "actor.you" : "side.runner",
              ),
              amount: cost,
            },
          )
            .split(":")
            .at(-1)!
            .trim(),
        );
        expect(receipt.title).not.toContain(requirement);
        if (locale === "de") {
          for (const e of events)
            expect(
              formatChronicleEvent(e, side, { cardPresentationsById }),
            ).toEqual(formatChronicleEvent(e, side, context));
          for (const e of events)
            expect(() =>
              formatChronicleEvent(
                {
                  ...e,
                  publicPayload: {
                    ...e.publicPayload,
                    runnerRunLockCreditCost: undefined,
                  },
                },
                side,
                context,
              ),
            ).toThrow(/chronicle_trace_run_lock/);
        }
        for (const detailMode of ["simple", "medium", "full"] as const) {
          const text = normalize(
            accessibleCreditText(
              renderToStaticMarkup(
                <IntlProvider
                  locale={locale}
                  messages={messages[locale]}
                  timeZone="UTC"
                >
                  <ChroniclePanel
                    events={events}
                    cardPresentationsById={cardPresentationsById}
                    side={side}
                    cardDetailsById={{}}
                    displayMode="text-card"
                    detailMode={detailMode}
                    cardLanguage={locale}
                    onFocusCard={() => {}}
                  />
                </IntlProvider>,
              ),
            ),
          );
          expect(text.split(normalize(requirement))).toHaveLength(2);
          expect(text).toContain(
            normalize(receipt.title).split(":").at(-1)!.trim(),
          );
        }
      }
    }
  },
);
