import { createGameAfterSetup, getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import { isCardDefinitionId } from "@netgrid/shared";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { addRunnerHandCard } from "../../../../tests/cards/electronic-interference/fixture";
import { accessRevealFromLatestEvent } from "../actions/access-review-derivation";
import { addRezzedCorpRootForTest, passRootRezWindowBeforeAccessIfOpen } from "../../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  apply, applyChoice, installRunnerHardwareForTest, putCorpCardOnTopOfRd,
  toRunnerTurn, v192CardReleaseGame,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { chronicleServerLabel } from "./model/chronicle-public-location";
import { chronicleRunGroupFromEvent } from "./model/grouping";
import { accessibleCreditText, markupElementTexts } from "../../test-utils/markup";
import { publicChronicleCardDefinitionIds } from "./chronicle-public-card-ids";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import { ChroniclePanel } from "./ChroniclePanel";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";

const messages = { de, en, fr };
const catalog = listPublicCardViews();

it("counts the four actual accesses after two Namatoki cleanups, including a combined trash", () => {
  const initial = toRunnerTurn(createGameAfterSetup({ seed: "two-namatoki-cleanups" }));
  initial.runner.credits = 20;
  const add = (definitionId: number, tag: string) => addRezzedCorpRootForTest(initial, definitionId, "r1", tag);
  add(573, "plaza-first");
  add(549, "rockerboy-kept");
  add(573, "plaza-second");
  const removed = [add(549, "rockerboy-removed"), add(132, "siren-removed")];
  const upgrade = add(578, "upgrade-kept");
  for (const id of removed) {
    initial.cardInstances[id]!.rezzed = false;
    initial.cardInstances[id]!.faceup = false;
  }
  let state = apply(initial, "runner", a => a.type === "start_run" && a.payload?.serverId === "r1");
  const access = () => apply(passRootRezWindowBeforeAccessIfOpen(state), "runner", a => a.type === "access_card");
  for (const [i, id] of removed.entries()) {
    if (i === 1) state = apply(access(), "runner", a => a.type === "decline_trash");
    state = apply(access(), "runner", a => a.type === "trash_accessed_card");
    const option = state.pendingChoice?.options.find(o => o.value === id);
    if (!option) throw Error("missing_namatoki_cleanup");
    state = applyChoice(state, "corp", option.id);
  }
  state = access();
  expect(state.run?.accessedCardId).toBe(upgrade);
  const after = apply(state, "runner", a => a.type === "trash_accessed_card");
  expect(after.corp.archives).toContain(upgrade);
  const log = after.eventLog.slice(initial.eventLog.length);
  const replay = replayEvents(initial, log);
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(after));
  for (const side of ["runner", "corp"] as const) {
    const events = getPlayerView(after, side, { publicEventLimit: 20 }).publicEvents.slice(-log.length);
    expect(getPlayerView(replay.state, side, { publicEventLimit: 20 }).publicEvents.slice(-log.length)).toEqual(events);
    const accesses = events.filter(e => e.publicPayload.actionType === "access_card");
    expect(accesses).toHaveLength(4);
    const last = accesses[3]!;
    expect(last.publicPayload).toMatchObject({
      accessIndex: 5, serverCardsAccessed: 4, installedUpgradesAccessed: 0,
      effectiveAccessCount: 4, cardDefinitionId: 578,
    });
    const ids = events.flatMap(publicChronicleCardDefinitionIds);
    for (const locale of ["de", "en", "fr"] as const) {
      const t = createTranslator({
        locale, messages: messages[locale], namespace: "Chronicle", onError(e) { throw e; },
      }) as unknown as ChronicleTranslate;
      const cards = Object.fromEntries(catalog.filter(c => ids.includes(c.cardDefinitionId)).map(c => [
        c.cardDefinitionId, { title: c.localizations?.[locale]?.title ?? c.title },
      ]));
      const position = t("access.cardPosition", { number: 4, total: 4 });
      const context = { cardPresentationsById: cards, translate: t };
      for (const runGroupServerId of ["r1", null]) {
        const item = formatChronicleEvent(last, side, { ...context, runGroupServerId });
        expect(item.title).toContain(position);
        expect(item.title).toContain(cards[578]!.title);
      }
      if (locale === "de")
        expect(formatChronicleEvent(last, side, { runGroupServerId: "r1" }).title).toContain(position);
      for (const source of [events.slice(0, -1), events]) {
        const panel = renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC" onError={e => { throw e; }}>
            <ChroniclePanel events={source} side={side} displayMode="text-card" detailMode="full"
              cardLanguage={locale} cardDetailsById={{}} cardPresentationsById={cards} onFocusCard={() => {}} />
          </IntlProvider>,
        );
        const title = markupElementTexts(panel, "strong").filter(line => line.includes(position));
        expect(title, accessibleCreditText(panel)).toHaveLength(1);
        expect(title[0]).toContain(cards[578]!.title);
        expect(title[0]).not.toContain(chronicleServerLabel("r1", t));
      }
    }
    const review = accessRevealFromLatestEvent(last, {}, [], side);
    expect(review?.hasMoreAccesses).toBe(false);
  }
});

it.each(["single", "double", "root", "remote", "private"] as const)(
  "omits only a matching fort for a %s access and preserves the visible card and position", mode => {
    const initial = toRunnerTurn(v192CardReleaseGame("native-chronicle-sequence"));
    initial.runner.credits = 12;
    const multi = mode === "double" || mode === "private";
    if (multi) {
      addRunnerHandCard(initial, "private-interface", 351);
      installRunnerHardwareForTest(initial, 351);
      putCorpCardOnTopOfRd(initial, 588);
    }
    if (mode === "private") addRunnerHandCard(initial, "private-ldl", 318);
    putCorpCardOnTopOfRd(initial, 596);
    if (mode === "root") addRezzedCorpRootForTest(initial, 567, "hq", "root");
    if (mode === "remote") addRezzedCorpRootForTest(initial, 28, "r1", "remote");
    const attacked = mode === "root" || mode === "private" ? "hq" : mode === "remote" ? "r1" : "rd";
    const accessed = mode === "private" ? "rd" : attacked;
    const started = apply(initial, "runner", a => mode === "private"
      ? a.type === "play_event" && a.source === "private-ldl"
      : a.type === "start_run" && a.payload?.serverId === attacked);
    const first = apply(started, "runner", a => a.type === "access_card");
    const next = mode === "root" ? apply(first, "runner", a => a.type === "decline_trash") : first;
    const after = multi || mode === "root" ? apply(next, "runner", a => a.type === "access_card") : next;
    const log = after.eventLog.slice(initial.eventLog.length);
    const replay = replayEvents(initial, log);
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(after));
    for (const side of ["runner", "corp"] as const) {
      const events = getPlayerView(after, side).publicEvents.slice(-log.length);
      expect(getPlayerView(replay.state, side).publicEvents.slice(-log.length)).toEqual(events);
      expect(chronicleRunGroupFromEvent(events[0]!)?.serverId).toBe(attacked);
      const accesses = events.filter(e => e.publicPayload.actionType === "access_card");
      const ids = events.flatMap(publicChronicleCardDefinitionIds);
      for (const locale of ["de", "en", "fr"] as const) {
        const t = createTranslator({
          locale, messages: messages[locale], namespace: "Chronicle", onError(e) { throw e; },
        }) as unknown as ChronicleTranslate;
        const cards = Object.fromEntries(catalog.filter(c => ids.includes(c.cardDefinitionId)).map(c => [
          c.cardDefinitionId, { title: c.localizations?.[locale]?.title ?? c.title },
        ]));
        const context = { cardPresentationsById: cards, translate: t };
        const target = chronicleServerLabel(accessed, t);
        const hidden = accessed === "rd" && side === "corp";
        const lines: string[] = [];
        const archivedLines: string[] = [];
        const archived = events.map(event => ({
          ...event,
          publicPayload: { ...event.publicPayload, chronicleTurnSide: "runner" as const, chronicleTurnNumber: 1 },
        }));
        for (const [i, event] of accesses.entries()) {
          const p = event.publicPayload;
          expect(p.serverId).toBe(accessed);
          if (hidden) expect(p.cardDefinitionId).toBeUndefined();
          const ctx = hidden ? { ...context, cardTitle: "FOREIGN" } : context;
          const single = formatChronicleEvent(event, side, ctx);
          const matching = formatChronicleEvent(event, side, { ...ctx, runGroupServerId: accessed });
          const different = formatChronicleEvent(event, side, { ...ctx, runGroupServerId: "archives" });
          const { serverId: _serverId, ...withoutBinding } = p;
          const unbound = formatChronicleEvent({ ...event, publicPayload: withoutBinding }, side,
            { ...ctx, runGroupServerId: accessed });
          expect(single.title).toContain(target);
          expect(matching.title, matching.title).not.toContain(target);
          expect(matching.chips).not.toContain(target);
          expect(different.title).toBe(single.title);
          expect(unbound.title).toBe(single.title);
          for (const item of [single, matching]) {
            if (hidden) {
              expect(item.title).toContain(t("card.unknown"));
              expect(item.cardDefinitionId).toBeUndefined();
              expect(JSON.stringify(item)).not.toContain("FOREIGN");
            } else {
              if (!isCardDefinitionId(p.cardDefinitionId)) throw Error("missing_fixture_card");
              expect(item.title).toContain(cards[p.cardDefinitionId]!.title);
            }
            if (accesses.length === 2) expect(item.title).toContain(t("access.cardPosition", { number: i + 1, total: 2 }));
            if (mode === "root" && i === 0) expect(item.title).toMatch(/Root|racine/iu);
          }
          if (locale === "de") {
            const german = formatChronicleEvent(event, side, {
              cardPresentationsById: cards, runGroupServerId: accessed,
              ...(hidden ? { cardTitle: "FOREIGN" } : {}),
            });
            expect(german.title).not.toContain(target);
            expect(german.chips).not.toContain(target);
            expect(JSON.stringify(german)).not.toContain("FOREIGN");
            if (accesses.length === 2) expect(german.title).toContain(`Karte ${i + 1} von 2`);
          }
          const full = attacked === accessed ? matching : single;
          const withTurn = { ...ctx, runGroupServerId: attacked, omitTurnActorPrefix: true };
          const compact = formatChronicleEvent(event, side, { ...withTurn, turnSide: "runner" });
          expect(compact.title).not.toBe(full.title);
          expect(compact.title).not.toContain(t(side === "runner" ? "actor.you" : "actor.runner"));
          expect(formatChronicleEvent(event, side, { ...withTurn, turnSide: "corp" }).title).toBe(full.title);
          lines.push(full.title);
          archivedLines.push(compact.title);
        }
        for (const detailMode of ["simple", "medium", "full"] as const) {
          const panel = (clipped: boolean, source = events) => renderToStaticMarkup(
            <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC" onError={e => { throw e; }}>
              <ChroniclePanel events={clipped ? [accesses[0]!] : source} side={side} displayMode="text-card"
                detailMode={detailMode} cardLanguage={locale} cardDetailsById={{}}
                cardPresentationsById={cards} onFocusCard={() => {}} />
            </IntlProvider>,
          );
          const full = panel(false);
          const titles = markupElementTexts(full, "strong");
          const text = accessibleCreditText(full);
          expect(text).toContain(t("group.run", { server: chronicleServerLabel(attacked, t) }));
          for (const line of lines) expect(titles.join(" "), text).toContain(line);
          const archivedTitles = markupElementTexts(panel(false, archived), "strong").join(" ");
          for (const line of archivedLines) expect(archivedTitles).toContain(line);
          expect(markupElementTexts(panel(true), "strong").join(" ")).toContain(target);
        }
      }
    }
  },
);
