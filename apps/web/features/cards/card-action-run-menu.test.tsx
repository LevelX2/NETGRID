import { testCardTitle } from "../../../../tests/fixtures/card-title";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { listPublicCardViews } from "@netgrid/cards/server";
import {
  applyMatchActionOffer,
  buildMatchPlayerOffer,
  getPlayerView,
  hashGameState,
  replayEvents,
} from "@netgrid/engine";
import type { LegalAction as EngineLegalAction } from "@netgrid/shared";
import { frontMoneyMenuFixture } from "../../../../tests/fixtures/front-money-menu";
import { apply } from "../../../../tests/maintenance-window/front-money/fixture";
import { boardCardActionLabel } from "../../app/action-board-ui";
import { actionPresentationText } from "../../i18n/action-presentation";
import { APP_LOCALES } from "../../i18n/locale";
import { CardActionsPopover } from "./CardActionsPopover";
import {
  cardActionMenuEntries,
  cardRunTargetLabel,
} from "./card-action-run-menu";
import { ChroniclePanel } from "../chronicle/ChroniclePanel";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";

const messages = { de, en, fr };
const presentations = Object.fromEntries(
  listPublicCardViews().map((card) => [card.cardDefinitionId, card]),
);

describe("two-stage overload/income run menu", () => {
  it.each(APP_LOCALES)(
    "preserves offered routes, execution and visible chronicle in %s",
    (locale) => {
      const { state, source } = frontMoneyMenuFixture();
      const before = hashGameState(state);
      const native = getPlayerView(state, "runner");
      for (const view of [native, buildMatchPlayerOffer(native)]) {
        const actions = view.legalActions.filter((a) => a.source === source);
        const entries = cardActionMenuEntries(actions);
        expect(entries).toHaveLength(2);
        expect(entries[0]!.kind).toBe("action");
        const group = entries[1]!;
        if (group.kind !== "run") throw Error("run group missing");
        expect(group.actions.map((a) => a.payload?.serverId)).toEqual([
          "hq",
          "rd",
          "archives",
          "r1",
          "r2",
        ]);
        expect(group.actions.every((a) => actions.includes(a))).toBe(true);
        const html = renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="Europe/Berlin"
            onError={(e) => {
              throw e;
            }}
          >
            <CardActionsPopover
              actions={actions}
              anchorRef={{ current: null }}
              disabled={false}
              actionLabelForAction={(action) =>
                boardCardActionLabel(view, action, presentations, locale)
              }
              onAction={() => {}}
            />
          </IntlProvider>,
        );
        expect(html).toContain(actionPresentationText(locale, "cardRunMenu"));
        expect(html.match(/data-testid="card-action-button"/g)).toHaveLength(1);
        expect(html).not.toContain('class="costChip maintenance"');
        for (const selected of group.actions) {
          expect(cardRunTargetLabel(selected, locale)).toBeTruthy();
          let after;
          if (typeof selected.actionId === "number") {
            const result = applyMatchActionOffer(state, {
              matchId: state.matchId,
              side: "runner",
              actionId: selected.actionId,
              clientKnownStateVersion: state.stateVersion,
              clientKnownMatchVersion: 1,
              idempotencyKey: `run-menu-${selected.actionId}`,
            });
            if (!result.ok) throw Error(result.error.code);
            after = result.state;
          } else after = apply(state, selected as EngineLegalAction);
          expect(after.run?.attackedServerId).toBe(selected.payload?.serverId);
          expect(after.runner.credits).toBe(state.runner.credits + 4);
          expect(after.runner.clicks).toBe(state.runner.clicks - 1);
          expect(after.cardInstances[source]!.maintenance).toBe(true);
          const replay = replayEvents(
            state,
            after.eventLog.slice(state.eventLog.length),
          );
          expect(replay.ok).toBe(true);
          expect(hashGameState(replay.state)).toBe(hashGameState(after));
          for (const side of ["runner", "corp"] as const) {
            const chronicle = renderToStaticMarkup(
              <IntlProvider
                locale={locale}
                messages={messages[locale]}
                timeZone="Europe/Berlin"
                onError={(e) => {
                  throw e;
                }}
              >
                <ChroniclePanel
                  events={getPlayerView(after, side).publicEvents.slice(
                    state.eventLog.length,
                  )}
                  side={side}
                  cardDetailsById={{}}
                  cardPresentationsById={presentations}
                  displayMode="text-card"
                  detailMode="simple"
                  cardLanguage={locale}
                  onFocusCard={() => {}}
                />
              </IntlProvider>,
            );
            expect(chronicle).toContain(
              testCardTitle(651, locale),
            );
            const server = String(selected.payload?.serverId);
            const chronicleTarget = /^r[0-9]+$/.test(server)
              ? `${messages[locale].Chronicle.server.remote} ${server.slice(1)}`
              : cardRunTargetLabel(selected, locale);
            expect(chronicle).toContain(
              chronicleTarget.replaceAll("&", "&amp;"),
            );
            expect(chronicle).not.toMatch(
              /Aktion ausgeführt|Auswahl aufgelöst|undefined|Chronicle\./,
            );
          }
        }
      }
      expect(hashGameState(state)).toBe(before);
    },
  );

  it("keeps a single offered route behind the same navigation and invalidates the old group after a state change", () => {
    const { state, source } = frontMoneyMenuFixture();
    const actions = getPlayerView(state, "runner").legalActions.filter(
      (a) => a.source === source,
    );
    const single = cardActionMenuEntries(
      actions.filter(
        (a) => !a.payload?.serverId || a.payload.serverId === "hq",
      ),
    );
    expect(single).toHaveLength(2);
    const group = single[1]!;
    if (group.kind !== "run") throw Error("run group missing");
    expect(group.actions).toHaveLength(1);
    const after = apply(state, actions[0]!);
    const fresh = cardActionMenuEntries(
      getPlayerView(after, "runner").legalActions.filter(
        (a) => a.source === source,
      ),
    );
    expect(
      fresh.some((entry) => entry.kind === "run" && entry.key === group.key),
    ).toBe(false);
  });
});
