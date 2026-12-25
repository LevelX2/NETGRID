import { markupText } from "../test-utils/markup";
import { createTranslator } from "use-intl/core";
import { listPublicCardViews } from "@netgrid/cards/server";
import {
  buildMatchPlayerOffer,
  getPlayerView,
  getLegalActions,
} from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { actionPresentationText } from "../i18n/action-presentation";
import {
  apply,
  applyChoices,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  scoredIceReserveFixture,
  scoreReserve,
  nextReserveTurn,
} from "../../../packages/engine/src/test-fixtures/scored-ice-reserve-fixture";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import { reservedIceIds } from "../../../packages/engine/src/game/install/corp-ice-reserve";
import { publicIceReserveChanges } from "../../../packages/engine/src/game/events/public-ice-reserve-context";
import { CorpSparePartBoard } from "../features/game-board/spare-part-board.fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import {
  choiceOptionPresentationLabel,
  choicePromptPresentationLabel,
} from "./action-board-ui";
import { iceReserveDetail } from "./chronicle-ice-reserve";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
const messages = { de, en, fr };

it.each(["de", "en", "fr"] as const)(
  "presents score selection, start-turn offers and actual public history in %s",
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
    for (const mode of ["free", "paid", "decline", "empty"] as const) {
      const f = scoredIceReserveFixture();
      let state = f.state;
      const hqIce = f.targets[0]!;
      removeFromAllZones(state, hqIce);
      state.corp.hq.push(hqIce);
      state.cardInstances[hqIce]!.zone = { side: "corp", zone: "hq" };
      const count = mode === "paid" ? 3 : 0;
      for (let i = 0; i < count; i++) {
        const c = Object.values(state.cardInstances).find(
          (c) =>
            c.definitionId === 491 &&
            !f.targets.includes(c.instanceId) &&
            c.zone.zone !== "serverIce",
        )!;
        removeFromAllZones(state, c.instanceId);
        state.corp.hq.push(c.instanceId);
        c.zone = { side: "corp", zone: "hq" };
        state = apply(
          state,
          "corp",
          (a) =>
            a.type === "install_card" &&
            a.source === c.instanceId &&
            a.payload?.serverId === "hq",
        );
      }
      const start = state.eventLog.length;
      state = scoreReserve(state, f.source);
      const snapshots = [state];
      for (const view of [
        getPlayerView(state, "corp"),
        buildMatchPlayerOffer(getPlayerView(state, "corp")),
      ]) {
        const choice = view.pendingChoice!;
        expect(choicePromptPresentationLabel(choice, locale)).toBe(
          actionPresentationText(locale, "choicePromptIceReservePrepareHqOrArchives", {
            amount: 2,
          }),
        );
        const sameName = choice.options.filter(
          (o) => o.metadata?.cardTitle === choice.options.find(
            (candidate) => candidate.metadata?.iceReserveSourceZone === "hq",
          )?.metadata?.cardTitle,
        );
        expect(sameName.length).toBeGreaterThanOrEqual(2);
        for (const zone of ["hq", "archives"] as const) {
          const option = sameName.find(
            (candidate) => candidate.metadata?.iceReserveSourceZone === zone,
          )!;
          expect(option).toBeDefined();
          expect(choiceOptionPresentationLabel(choice, option, locale, titles, view)).toBe(
            actionPresentationText(
              locale,
              zone === "hq" ? "actionPrepareIceReserveHq" : "actionPrepareIceReserve",
              { card: titles[491]!.title },
            ),
          );
        }
        for (const option of choice.options) {
          const label = choiceOptionPresentationLabel(
            choice,
            option,
            locale,
            titles,
            view,
          );
          if (option.card?.known) {
            const id = option.card.definitionId;
            if (id === undefined) throw Error("Known reserve ICE has no definition");
            expect(label).toContain(titles[id]!.title);
          } else {
            expect(label).toContain(option.metadata!.cardTitle!);
          }
          expect(label).not.toContain(titles[1243]!.title);
          expect(label).not.toMatch(/missing|undefined/);
        }
      }
      const runner = getPlayerView(state, "runner");
      for (const view of [runner, buildMatchPlayerOffer(runner)]) {
        const serialized = JSON.stringify(view);
        expect(serialized).not.toContain(hqIce);
        expect(serialized).not.toContain(f.targets[2]);
        expect(serialized).not.toContain("iceReserveSourceZone");
        expect(view.pendingChoice).toBeUndefined();
      }
      state = applyChoices(
        state,
        "corp",
        mode === "empty" ? [] : f.targets.slice(0, 2),
      );
      snapshots.push(state);
      expect(reservedIceIds(state, f.source).slice().sort()).toEqual(mode === "empty" ? [] : f.targets.slice(0, 2).sort());
      if (mode !== "empty") {
        const scoreIndex = state.corp.scoreArea.indexOf(f.source);
        expect(scoreIndex).toBeGreaterThanOrEqual(0);
        for (const side of ["runner", "corp"] as const) {
          const sourceRef = side === "corp" ? f.source : `corp-score-${scoreIndex + 1}`;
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
            expect(board).toContain(label("spareParts", { count: 2 }));
            expect(board.match(/data-reserve-card="true"/g)).toHaveLength(2);
          }
        }
        state = nextReserveTurn(state);
        snapshots.push(state);
        for (const view of [
          getPlayerView(state, "corp"),
          buildMatchPlayerOffer(getPlayerView(state, "corp")),
        ]) {
          const choice = view.pendingChoice!;
          expect(choicePromptPresentationLabel(choice, locale)).not.toMatch(
            /missing|undefined/,
          );
          const option = choice.options.find(
            (o) => o.metadata?.targetServerId === "hq",
          )!;
          const label = choiceOptionPresentationLabel(
            choice,
            option,
            locale,
            titles,
            view,
          );
          expect(label).toContain(titles[491]!.title);
          expect(label).toContain(locale === "fr" ? "QG" : "HQ");
          expect(label).toContain(
            (locale === "fr" ? "GLACE " : "ICE ") + (count + 1),
          );
          expect(label).toContain(String(Math.max(0, count - 2)));
          for (const o of choice.options)
            expect(
              choiceOptionPresentationLabel(choice, o, locale, titles, view),
            ).not.toMatch(/missing|undefined/);
          if (typeof choice.choiceId === "number")
            expect(
              view.legalActions.every(
                (a) => a.payload?.corpIceReserveQuoteJson === undefined,
              ),
            ).toBe(true);
        }
        const option = state.pendingChoice!.options.find(
          (o) =>
            o.value === f.targets[0] && o.metadata?.targetServerId === "hq",
        )!;
        const beforeCredits = state.corp.credits;
        state = applyChoices(state, "corp", [
          mode === "decline" ? "decline" : option.id,
        ]);
        expect(state.corp.credits).toBe(beforeCredits - (mode === "decline" ? 0 : Math.max(0, count - 2)));
        if (mode === "decline") expect(reservedIceIds(state, f.source).slice().sort()).toEqual(f.targets.slice(0, 2).sort());
        else {
          expect(state.corp.servers.find((s) => s.id === "hq")!.ice.at(-1)).toBe(f.targets[0]);
          expect(reservedIceIds(state, f.source)).toEqual([f.targets[1]]);
        }
        snapshots.push(state);
      }
      for (const snapshot of snapshots)
        for (const side of ["corp", "runner"] as const) {
          const events = getPlayerView(snapshot, side).publicEvents.slice(
            start,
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
          expect(JSON.stringify(events)).not.toContain(f.targets[2]);
          expect(JSON.stringify(events)).not.toContain("iceReserveSourceZone");
          for (const event of events)
            for (const change of event.publicPayload.iceReserveChanges ?? []) {
              const key = change.status === "preparation_opened"
                ? "preparation_opened_hq_or_archives"
                : change.status;
              expect(change.sourceDefinitionId).toBe(1243);
              if (change.status === "preparation_opened") {
                expect(change.preparation?.sources).toBe("hq_or_archives");
                expect(change.preparation?.capacity).toBe(2);
              }
              if (change.status === "turn_installed") {
                expect(change.targetDefinitionId).toBe(491);
                expect(change.serverId).toBe("hq");
                expect(change.credits).toBe(Math.max(0, count - 2));
              }
              const expected = t(`details.iceReserve_${key}`, {
                capacity: 2,
                source: titles[1243]!.title,
                target: titles[491]!.title,
                ...(change.serverId ? { server: locale === "fr" ? "QG" : "HQ" } : {}),
                ...(change.credits === undefined
                  ? {}
                  : { credits: change.credits }),
              });
              expect(text).toContain(
                expected
                  .slice(0, -1)
                  .replace(/ (Credits|credits|crédits)/g, ""),
              );
            }
        }
      const statuses = getPlayerView(state, "corp")
        .publicEvents.flatMap((e) => e.publicPayload.iceReserveChanges ?? [])
        .map((c) => c.status);
      expect(statuses).toContain("preparation_opened");
      expect(statuses).toContain(
        mode === "empty" ? "preparation_declined" : "score_prepared",
      );
      if (mode !== "empty")
        expect(statuses).toEqual(
          expect.arrayContaining([
            "turn_opened",
            mode === "decline" ? "turn_declined" : "turn_installed",
          ]),
        );
      // A score-area loss currently has no player action in this card. Exercise
      // the shared movement and public-result owner, then the actual detail renderer.
      if (mode === "decline") {
        const after = structuredClone(state);
        removeFromAllZones(after, f.source);
        after.corp.archives.push(f.source);
        after.cardInstances[f.source]!.zone = {
          side: "corp",
          zone: "archives",
        };
        const changes = publicIceReserveChanges(
          state,
          after,
          getLegalActions(state, "corp")[0]!,
        );
        const event = getPlayerView(state, "corp").publicEvents.at(-1)!;
        const detail = iceReserveDetail(
          {
            ...event,
            publicPayload: {
              ...event.publicPayload,
              iceReserveChanges: changes,
            },
          },
          {
            translate: (key, values) =>
              t(key as Parameters<typeof t>[0], values),
            cardPresentationsById: titles,
          },
        );
        expect(detail?.title).toContain(
          t("details.iceReserve_score_returned", {
            source: titles[1243]!.title,
            target: titles[491]!.title,
          }),
        );
      }
    }
  },
);
