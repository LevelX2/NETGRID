import { accessibleCreditText } from "../../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import type { PublicGameEvent } from "@netgrid/shared";
import { projectEngineEventToPublicEvent } from "../../../server/src/event-projection";
import { spectatorEvent } from "../../../server/src/spectator-view";
import { deriveOpponentActionCues } from "../../app/action-cues";
import { movementIntoEncounter } from "../../../../tests/fixtures/chronicle-run-start-movement";
import {
  addRezzedCorpIceForTest, addRezzedCorpRootForTest,
} from "../../../../packages/engine/src/test-fixtures/index-test-helpers";
import { ChroniclePanel } from "./ChroniclePanel";
import { chronicleChoiceProgressProjection } from "./model/chronicle-choice-progress";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  choose,
  install,
  main,
  movement,
  start,
} from "../../../../tests/maintenance-window/switchyard/fixture";
import {
  formatChronicleEffectItems,
  formatChronicleEvent,
  type ChronicleTranslate,
} from "./chronicle";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChronicleEntry } from "./ChronicleEntry";

const messages = { de, en, fr };
const cards = listPublicCardViews();

function presentation(locale: keyof typeof messages, side: "corp" | "runner") {
  const translate = createTranslator({
    locale, messages: messages[locale], namespace: "Chronicle", onError(e) { throw e; },
  }) as unknown as ChronicleTranslate;
  const cardPresentationsById = Object.fromEntries(cards.map(c => [
    c.cardDefinitionId, { title: c.localizations?.[locale]?.title ?? c.title },
  ]));
  const context = { cardPresentationsById, translate };
  function show(event: PublicGameEvent, runGroupServerId?: string) {
    return formatChronicleEvent(event, side, {
      ...context, ...(runGroupServerId ? { runGroupServerId } : {}),
    });
  }
  function render(events: PublicGameEvent[], mode: "simple" | "medium" | "full") {
    return accessibleCreditText(renderToStaticMarkup(
      <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC" onError={e => { throw e; }}>
        <ChroniclePanel events={events} side={side} displayMode="text-card" detailMode={mode}
          cardLanguage={locale} cardDetailsById={{}} cardPresentationsById={cardPresentationsById}
          onFocusCard={() => {}} />
      </IntlProvider>,
    ));
  }
  return { ...context, render, show };
}

it.each([2, 3])("shows a renewed Siren offer only if still payable after Switchyard (%i credits)", credits => {
  const f = start(main(), state => {
    state.corp.credits = credits;
    addRezzedCorpRootForTest(state, 132, "r2", "siren");
  });
  const result = choose(f.state, movement(f.state).id);
  expect(result.corp.credits).toBe(credits - 2);
  const reopened = credits === 3;
  expect(result.pendingChoice?.options.some(o => o.id.startsWith("redirect_")) ?? false).toBe(reopened);
  const replay = replayEvents(f.initial, result.eventLog.slice(f.initial.eventLog.length));
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(result));
  for (const side of ["corp", "runner"] as const) {
    const events = getPlayerView(result, side).publicEvents.slice(-2);
    expect(events[0]!.publicPayload.startOfRunRedirectWindowOpened).toBe(true);
    expect(events[1]!.publicPayload.startOfRunRedirectWindowOpened).toBe(reopened ? true : undefined);
    expect(getPlayerView(replay.state, side).publicEvents.slice(-2)).toEqual(events);
    for (const locale of ["de", "en", "fr"] as const) {
      const { render, cardPresentationsById: titles, translate: t } = presentation(locale, side);
      const prompt = t("details.groupedRunRedirectOffered", { source: titles[132]!.title });
      for (const mode of ["simple", "medium", "full"] as const) {
        expect(render(events.slice(0, 1), mode)).toContain(prompt);
        const paid = render(events, mode);
        expect(paid.split(prompt), paid).toHaveLength(reopened ? 2 : 1);
        expect(paid).toContain(titles[652]!.title);
        expect(paid.split(t("server.remote") + " 1"), paid).toHaveLength(2);
      }
    }
  }
});

it("keeps the Switchyard choice open for unrelated payments", () => {
  const { after } = movementIntoEncounter("move", 93);
  const [offer, result] = getPlayerView(after, "runner").publicEvents.slice(-2);
  const binding = result!.publicPayload.runStartIceMovement!;
  const payment = binding.payment!;
  for (const change of [
    { ...binding, runId: binding.runId + 1 },
    { ...binding, serverId: "rd" as const },
    { ...binding, payment: { ...payment, creditCost: 1 } },
    { ...binding, payment: { ...payment, sourceDefinitionId: 709 } },
    { ...binding, payment: { ...payment, sourceRootPosition: 1 } },
  ]) {
    const plan = chronicleChoiceProgressProjection([
      offer!, { ...result!, publicPayload: { ...result!.publicPayload, runStartIceMovement: change } },
    ]);
    expect(plan.eventOverridesById[offer!.eventId]).toBeUndefined();
  }
});

it.each([[93, false, 4], [93, true, 6], [703, false, undefined]] as const)(
  "keeps the Switchyard payment before the encounter with %i (passed %s)", (ice, pass, die) => {
    const { after } = movementIntoEncounter("move", ice, pass);
    const closed = ice === 703 ? choose(after, "decline") : undefined;
    for (const side of ["corp", "runner"] as const) {
      const view = getPlayerView(after, side);
      const events = view.publicEvents.slice(-2);
      const event = events[1]!;
      for (const locale of ["de", "en", "fr"] as const) {
        const { show, render, translate, cardPresentationsById } = presentation(locale, side);
        const item = show(event);
        const yard = cardPresentationsById[652]!.title;
        const defender = cardPresentationsById[ice]!.title;
        expect(item.cardDefinitionId).toBe(652);
        expect(item.title).toContain(yard);
        expect(item.title).toContain(defender);
        expect(item.title.split(translate("server.remote") + " 1")).toHaveLength(2);
        const check = (text: string) => {
          expect(text).toContain(yard);
          expect(text).toContain(defender);
          const outcome = ice === 703 ? translate("details.encounterStrengthOpened", { source: defender, strength: 4, amount: 1 })
            : translate(pass ? "details.iceRollPassed" : "details.iceRollStrength", {
                source: defender, roll: die!, amount: die!,
              });
          expect(text).toContain(outcome);
          expect(text.indexOf(yard)).toBeLessThan(text.indexOf(outcome));
        };
        check(item.title);
        const cue = deriveOpponentActionCues({
          viewerSide: side, playerView: view, events: [event], translate, includeOwnActions: true,
          contextByEventId: { [event.eventId]: { cardPresentationsById, translate } },
        })[0]!;
        expect(cue.title).toBe(item.title);
        if (locale === "de")
          expect(formatChronicleEvent(event, side, { cardPresentationsById }).title).toBe(item.title);
        for (const mode of ["simple", "medium", "full"] as const) {
          check(render(events, mode));
          check(render([event], mode));
          if (closed) {
            const final = render(getPlayerView(closed, side).publicEvents.slice(-3), mode);
            expect(final).toContain(yard);
            expect(final).toMatch(/2\s+(Credits|credits|crédits)/u);
            expect(final).not.toContain(translate("details.encounterStrengthOpened", {
              source: defender, strength: 4, amount: 1,
            }));
            expect(final).toContain(translate("details.encounterStrengthDeclined", {
              source: defender, strength: 4, amount: 1,
            }));
          }
        }
      }
    }
  },
);

it.each(["move", "pass", "atlas first", "move first", "both pass", "redirect", "siren pass"] as const)(
  "keeps Switchyard's own receipt through %s", sequence => {
    const mixed = ["atlas first", "move first", "both pass"].includes(sequence);
    const redirect = sequence === "redirect" || sequence === "siren pass";
    const setup = main({ localIce: [491], donors: [] });
    const f = start(setup, state => {
      addRezzedCorpIceForTest(state, 622, "rd", "inner");
      addRezzedCorpIceForTest(state, 622, "rd", "outer");
      if (mixed) addRezzedCorpIceForTest(state, 699, "r1", "atlas");
      if (redirect) addRezzedCorpRootForTest(state, 132, "r2", "siren");
    });
    const select = (state: typeof f.state, prefix: string) =>
      choose(state, state.pendingChoice!.options.find(o => o.id.startsWith(prefix))!.id);
    const move = (state: typeof f.state) =>
      choose(state, state.pendingChoice!.options.find(o => o.metadata?.sourceIcePosition === 1 &&
        o.metadata.optionKind === "move_rezzed_ice_from_other_fort_to_outermost_at_run_start")!.id);
    const paid = sequence === "move" || sequence === "move first" || sequence === "atlas first";
    const after = sequence === "redirect" ? select(f.state, "redirect_")
      : sequence === "move first" ? select(move(f.state), "ice_strength_")
      : sequence === "atlas first" ? move(select(f.state, "ice_strength_"))
      : paid ? move(f.state) : choose(f.state, "pass");
    const steps = after.eventLog.slice(f.initial.eventLog.length);
    const replay = replayEvents(f.initial, steps);
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(after));
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(after, side).publicEvents.slice(-steps.length);
      expect(getPlayerView(replay.state, side).publicEvents.slice(-steps.length)).toEqual(events);
      for (const [i, event] of events.entries()) {
        expect(spectatorEvent(projectEngineEventToPublicEvent(steps[i]!)).publicPayload.runStartIceMovement)
          .toEqual(event.publicPayload.runStartIceMovement);
        expect(event.publicPayload).not.toHaveProperty("runStartIceMoveTargetServerLabel");
        expect(JSON.stringify(event)).not.toContain(f.localIceIds[0]!);
      }
      for (const locale of ["de", "en", "fr"] as const) {
        const { translate: t, cardPresentationsById: titles, render, show } = presentation(locale, side);
        const destination = t("server.remote") + " 1";
        const origin = t("server.rd");
        const source = titles[652]!.title;
        const ice = titles[622]!.title;
        const label = locale === "fr" ? "glace" : "ICE";
        const first = events[0]!;
        expect(show(first).title.split(destination)).toHaveLength(2);
        expect(show(first).title).toContain(source);
        expect(show(first).title).toMatch(/2\s+(Credits|credits|crédits)/u);
        if (sequence !== "redirect") {
          const receipt = events.find(e => e.publicPayload.runStartIceMovement?.payment ||
            e.publicPayload.runStartIceMoveDecision === "declined")!;
          const item = show(receipt);
          expect(item.title).toContain(source);
          expect(item.title.split(destination), item.title).toHaveLength(2);
          expect(show(receipt, "hq").title).toBe(item.title);
          expect(show(receipt, f.targetId).title).not.toContain(destination);
          if (paid) {
            expect(item.cardDefinitionId).toBe(652);
            expect(item.title).toContain(ice);
            expect(item.title).toContain(origin);
            expect(item.title).toContain(label + " 2");
            expect(item.title).toContain(label + (mixed ? " 3" : " 2"));
            expect(item.title).toMatch(/2\s+(Credits|credits|crédits)/u);
          } else expect(item.title).toMatch(/Verschiebekosten|movement cost|coût de déplacement/u);
        }
        for (const mode of ["simple", "medium", "full"] as const) {
          const open = render([first], mode);
          expect(open.split(destination), open).toHaveLength(2);
          expect(open).toContain(source);
          const completed = render(events, mode);
          expect(completed.split(destination), completed).toHaveLength(sequence === "redirect" ? 3 : 2);
          expect(completed).not.toMatch(/kann mit|can use|peut utiliser/u);
          if (sequence === "redirect") expect(completed).not.toContain(source);
          else expect(completed).toContain(source);
          if (paid) {
            expect(completed.split(origin), completed).toHaveLength(2);
            expect(completed).toContain(ice);
          }
          if (mixed) {
            expect(completed).toContain(titles[699]!.title);
            expect(completed).not.toMatch(/kann .*überlasten|can overload|peut surcharger/u);
          }
          if (redirect) expect(completed).toContain(titles[132]!.title);
          expect(render(events.slice(-1), mode)).toContain(destination);
          expect(completed).not.toContain(titles[491]!.title);
        }
      }
    }
  },
);

it.each(["de", "en", "fr"] as const)(
  "shows the native Switchyard region installation and paid movement in %s from both sides",
  (locale) => {
    const setup = main({ copies: 0 });
    const installed = install(setup.state, 652, "new_remote");
    const installId = installed.state.eventLog.at(-1)!.eventId;
    const f = start({
      ...setup,
      state: installed.state,
      sourceId: installed.id,
      sourceIds: [installed.id],
      targetId: installed.serverId,
    });
    const originLabel = messages[locale].Chronicle.server.remote + " " + f.originId.slice(1);
    const targetLabel = messages[locale].Chronicle.server.remote + " " + f.targetId.slice(1);
    const declined = choose(structuredClone(f.state), "pass");
    const declineId = declined.eventLog.at(-1)!.eventId;
    const regionSetup = main({ copies: 0 });
    const oldRegion = install(regionSetup.state, 572, "new_remote");
    const replaced = install(oldRegion.state, 652, oldRegion.serverId);
    const replacementId = replaced.state.eventLog.at(-1)!.eventId;
    const moved = choose(f.state, movement(f.state, installed.id, f.iceId).id);
    expect(installed.state.cardInstances[installed.id]).toMatchObject({
      rezzed: true,
      faceup: true,
    });
    expect(replaced.state.corp.archives).toContain(oldRegion.id);
    expect(
      replaced.state.corp.servers.find((s) => s.id === oldRegion.serverId)
        ?.root,
    ).toContain(replaced.id);
    expect(
      replaced.state.corp.servers.find((s) => s.id === oldRegion.serverId)
        ?.root,
    ).not.toContain(oldRegion.id);
    expect(moved.corp.credits).toBe(f.state.corp.credits - 2);
    expect(
      moved.corp.servers.find((s) => s.id === f.originId)?.ice ?? [],
    ).not.toContain(f.iceId);
    expect(moved.corp.servers.find((s) => s.id === f.targetId)?.ice).toContain(
      f.iceId,
    );
    expect(
      declined.corp.servers.find((s) => s.id === f.originId)?.ice,
    ).toContain(f.iceId);
    expect(
      declined.corp.servers.find((s) => s.id === f.targetId)?.ice,
    ).not.toContain(f.iceId);
    const moveId = moved.eventLog.at(-1)!.eventId;
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (error) => {
        throw error;
      },
    }) as unknown as ChronicleTranslate;
    const cardPresentationsById = Object.fromEntries(
      cards.map((card) => [
        card.cardDefinitionId,
        {
          title:
            locale === "en"
              ? card.title
              : (card.localizations?.[locale]?.title ?? card.title),
        },
      ]),
    );
    const sourceName = cardPresentationsById[652]!.title;
    for (const side of ["corp", "runner"] as const) {
      const offeredEvent = getPlayerView(f.state, side).publicEvents.at(-1)!;
      const offered = formatChronicleEvent(offeredEvent, side, {
        translate,
        cardPresentationsById,
      });
      expect([offered.title, offered.description].join(" ")).toContain(
        sourceName,
      );
      expect([offered.title, offered.description].join(" ")).toContain(
        targetLabel,
      );
      const declinedEvent = getPlayerView(declined, side).publicEvents.find(
        (e) => e.eventId === declineId,
      )!;
      const decline = formatChronicleEvent(declinedEvent, side, {
        translate,
        cardPresentationsById,
      });
      expect(decline.title).toContain(sourceName);
      expect(decline.title).toContain(targetLabel);
      expect(decline.title).toMatch(/verzichtet|declined|renoncé/iu);
      expect(declined.corp.credits).toBe(f.state.corp.credits);
      const replacementEvent = getPlayerView(
        replaced.state,
        side,
      ).publicEvents.find((e) => e.eventId === replacementId)!;
      const replacementItems = [
        formatChronicleEvent(replacementEvent, side, {
          translate,
          cardPresentationsById,
        }),
        ...formatChronicleEffectItems(
          replacementEvent,
          side,
          cardPresentationsById,
          translate,
        ),
      ];
      expect(replacementItems.map((item) => item.title).join(" ")).toContain(
        cardPresentationsById[572]!.title,
      );
      const events = getPlayerView(moved, side).publicEvents;
      const installation = events.find((e) => e.eventId === installId)!;
      const movementEvent = events.find((e) => e.eventId === moveId)!;
      expect(installation.publicPayload.resolvedEffects).toContainEqual(
        expect.objectContaining({
          kind: "rez_card",
          cardDefinitionId: 652,
          reason: "region_install",
        }),
      );
      const installedItems = formatChronicleEffectItems(
        installation,
        side,
        cardPresentationsById,
        translate,
      );
      expect(installedItems.map((item) => item.title).join(" ")).toContain(
        sourceName,
      );
      const moveItem = formatChronicleEvent(movementEvent, side, {
        translate,
        cardPresentationsById,
      });
      const moveItems = [
        moveItem,
        ...formatChronicleEffectItems(
          movementEvent,
          side,
          cardPresentationsById,
          translate,
        ),
      ];
      const text = moveItems.map((item) => item.title).join(" ");
      expect(text).toContain(sourceName);
      expect(text).toContain(
        cardPresentationsById[f.state.cardInstances[f.iceId]!.definitionId]!
          .title,
      );
      expect(text).toContain(originLabel);
      expect(text).toContain(targetLabel);
      expect(text).toMatch(/2\s+(?:credits?|crédits?)/iu);
      const html = renderToStaticMarkup(
        <IntlProvider
          locale={locale}
          messages={messages[locale]}
          timeZone="UTC"
        >
          <ChronicleEntry
            item={moveItem}
            card={null}
            displayMode="text-card"
            detailMode="full"
            groupKind="corp"
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
      const visible = accessibleCreditText(html);
      expect(visible).toContain(sourceName);
      expect(visible).toContain(
        cardPresentationsById[f.state.cardInstances[f.iceId]!.definitionId]!
          .title,
      );
    }
  },
);
