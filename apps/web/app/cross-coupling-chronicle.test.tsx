import { buildMatchPlayerOffer, getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import { movementIntoEncounter } from "../../../tests/fixtures/chronicle-run-start-movement";
import { addRezzedCorpIceForTest, addRezzedCorpRootForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { movement } from "../../../tests/maintenance-window/switchyard/fixture";
import { spectatorEvent } from "../../server/src/spectator-view";
import { projectEngineEventToPublicEvent } from "../../server/src/event-projection";
import { presentation } from "../test-utils/chronicle-run-start";
import { deriveOpponentActionCues } from "./action-cues";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  main,
  install,
  start,
  swap,
  choose,
  fort,
} from "../../../tests/maintenance-window/cross-coupling/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { LegalActionsPanel } from "../features/actions/LegalActionsPanel";
import { CardImagePreferenceContext } from "../features/cards/card-display-settings";
import { CatalogCardPresentationsProvider } from "../features/catalog/catalog-card-presentations";
import {
  choiceOptionPresentationLabel,
  choicePromptPresentationLabel,
} from "./action-board-ui";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import { publicChronicleCardDefinitionIds } from "../features/chronicle/chronicle-public-card-ids";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };

const cards = listPublicCardViews();
const modes = ["simple", "medium", "full"] as const;

it.each([[93, false, 2], [93, true, 6], [703, false, undefined]] as const)(
  "keeps Cross Coupling as the source on entry into %i (pass %s)", (ice, pass, die) => {
    const { initial, after } = movementIntoEncounter("swap", ice, pass);
    const steps = after.eventLog.slice(initial.eventLog.length);
    const replay = replayEvents(initial, steps);
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(after));
    for (const side of ["corp", "runner"] as const) {
      const view = getPlayerView(after, side);
      const events = view.publicEvents.slice(-steps.length);
      expect(getPlayerView(replay.state, side).publicEvents.slice(-steps.length)).toEqual(events);
      const event = events.at(-1)!;
      expect(event.publicPayload.runStartIceMovement?.payment?.sourceDefinitionId).toBe(709);
      expect(event.publicPayload.sourceDefinitionId).toBe(ice);
      for (const locale of ["de", "en", "fr"] as const) {
        const { show, render, translate, cardPresentationsById } = presentation(cards, locale, side);
        const item = show(event);
        const upgrade = cardPresentationsById[709]!.title;
        const defender = cardPresentationsById[ice]!.title;
        const encounter = ice === 703
          ? translate("details.encounterStrengthOpened", { source: defender, strength: 4, amount: 1 })
          : translate(pass ? "details.iceRollPassed" : "details.iceRollStrength", {
              source: defender, roll: die!, amount: die!,
            });
        const check = (text: string) => {
          expect(text).toContain(translate("details.namedRootSlot", { card: upgrade, position: 1 }));
          expect(text).toContain(cardPresentationsById[622]!.title);
          expect(text).toContain(translate("server.hq"));
          expect(text.split(encounter), text).toHaveLength(2);
          expect(text.indexOf(upgrade)).toBeLessThan(text.indexOf(encounter));
          expect(text.split(translate("server.remote") + " 1"), text).toHaveLength(2);
          expect(text).toMatch(/\b1 (?:Credit|credit|crédit)\b/);
        };
        expect(item.cardDefinitionId).toBe(709);
        expect(item.cardTitle).toBe(upgrade);
        check(item.title);
        const [cue] = deriveOpponentActionCues({
          viewerSide: side, playerView: view, events: [event], translate, includeOwnActions: true,
          contextByEventId: { [event.eventId]: { cardPresentationsById, translate } },
        });
        expect(cue!.title).toBe(item.title);
        expect(cue!.cardDefinitionId).toBe(709);
        expect(cue!.relatedCard).toBeUndefined();
        expect(cue!.relatedCardPositionBadge).toBeUndefined();
        expect(cue!.highlight).toMatchObject({ kind: "run", serverId: "r1" });
        if (locale === "de")
          expect(formatChronicleEvent(event, side, { cardPresentationsById }).title).toBe(item.title);
        for (const mode of modes) {
          check(render(events, mode));
          check(render([event], mode));
        }
      }
    }
  },
);

it.each(["last credit", "pass", "two swaps", "swap then pass", "swap then move",
  "move then swap", "redirect", "siren pass", "atlas pass", "herman first"] as const)(
  "keeps both directions, slots and current offers for Cross Coupling (%s)", sequence => {
    const mixed = ["swap then pass", "swap then move", "move then swap"].includes(sequence);
    const setup = main({
      copies: 2, local: [622, 655], other: sequence === "move then swap" ? [491, 622] : [491],
      herman: sequence === "herman first",
    });
    if (mixed) setup.state = install(setup.state, 652, setup.targetId).state;
    if (sequence === "redirect" || sequence === "siren pass")
      addRezzedCorpRootForTest(setup.state, 132, "r2", "siren");
    if (sequence === "atlas pass") addRezzedCorpIceForTest(setup.state, 699, "r1", "atlas");
    if (sequence === "last credit") setup.state.corp.credits = 1;
    if (sequence === "swap then pass") setup.state.corp.credits = 2;
    const f = start(setup);
    let state = f.state;
    const paid = ["last credit", "two swaps", "swap then pass", "swap then move", "move then swap"].includes(sequence);
    if (sequence === "herman first") {
      state = choose(state, "herman_" + f.hermanId);
      state = choose(state, ...state.pendingChoice!.options.map(o => o.id).reverse());
    }
    if (sequence === "move then swap") {
      state = choose(f.state, movement(f.state, undefined, f.otherIds[1]).id);
    }
    if (paid) state = choose(state, swap(state, f.sourceIds[1], f.otherIds[0], f.localIds[1]).id);
    if (sequence === "two swaps")
      state = choose(state, swap(state, f.sourceIds[0], f.localIds[1], f.otherIds[0]).id);
    if (sequence === "swap then move") state = choose(state, movement(state).id);
    if (sequence === "redirect") state = choose(state, state.pendingChoice!.options.find(o => o.id.startsWith("redirect_"))!.id);
    else if (state.pendingChoice) state = choose(state, "pass");
    const steps = state.eventLog.slice(f.initial.eventLog.length);
    const replay = replayEvents(f.initial, steps);
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(state, side).publicEvents.slice(-steps.length);
      expect(getPlayerView(replay.state, side).publicEvents.slice(-steps.length)).toEqual(events);
      for (const [i, event] of events.entries()) {
        const spectator = spectatorEvent(projectEngineEventToPublicEvent(steps[i]!));
        expect(spectator.publicPayload.runStartIceMovement).toEqual(event.publicPayload.runStartIceMovement);
        for (const id of [...f.localIds, ...f.otherIds, ...f.sourceIds]) {
          expect(JSON.stringify(event)).not.toContain(id);
          expect(JSON.stringify(spectator)).not.toContain(id);
        }
      }
      const payments = events.filter(e => e.publicPayload.runStartIceMovement?.payment?.sourceDefinitionId === 709);
      expect(payments).toHaveLength(sequence === "two swaps" ? 2 : paid ? 1 : 0);
      for (const locale of ["de", "en", "fr"] as const) {
        const { render, show, translate: t, cardPresentationsById: titles } = presentation(cards, locale, side);
        const upgrade = titles[709]!.title;
        const destination = t("server.remote") + " 1";
        const origin = t("server.remote") + " 2";
        const slot = (position: number) => t("details.namedRootSlot", { card: upgrade, position });
        const prompt = (position: number) => t("details.groupedFortIceSwapOffered", { source: slot(position), amount: 1 });
        const subject = t(side === "corp" ? "actor.you" : "actor.corp");
        const declined = (position: number) => t("details.groupedFortIceSwapDeclined", { subject, source: slot(position) });
        const receipt = (reverse: boolean) => t("details.groupedFortIceSwapped", {
          subject, source: slot(reverse ? 1 : 2), origin, amount: 1,
          ice: titles[reverse ? 655 : 491]!.title, firstPosition: 1,
          other: titles[reverse ? 491 : 655]!.title, secondPosition: 2,
        });
        for (const [i, payment] of payments.entries()) {
          const item = show(payment);
          expect(item.title.split(destination), item.title).toHaveLength(2);
          expect(item.title.split(origin), item.title).toHaveLength(2);
          expect(show(payment, "r1").title).toContain(receipt(i === 1));
          expect(show(payment, "rd").title).toBe(item.title);
          expect(item.cardDefinitionId).toBe(709);
        }
        for (const mode of modes) {
          const opening = render(events.slice(0, 1), mode);
          expect(opening.split(destination), opening).toHaveLength(2);
          expect(opening).toContain(prompt(1));
          expect(opening).toContain(prompt(2));
          const complete = render(events, mode);
          if (locale === "fr") expect(complete).not.toMatch(/Vous – (?:A |Choisit )/u);
          expect(complete).not.toContain(prompt(1));
          expect(complete).not.toContain(prompt(2));
          if (sequence === "redirect") {
            expect(complete).not.toContain(upgrade);
            expect(complete).toContain(titles[132]!.title);
            continue;
          }
          expect(complete.split(destination), complete).toHaveLength(2);
          if (paid) expect(complete.split(receipt(false)), complete).toHaveLength(2);
          else expect(complete).toContain(declined(2));
          if (sequence === "two swaps") expect(complete).toContain(receipt(true));
          else if (!paid || sequence === "swap then pass" || sequence === "move then swap")
            expect(complete).toContain(declined(1));
          if (sequence === "swap then pass") {
            const renewed = render(events.slice(0, 2), mode);
            expect(renewed.split(prompt(1)), renewed).toHaveLength(2);
            expect(renewed).not.toContain(prompt(2));
            expect(renewed).not.toContain(titles[652]!.title);
          }
          if (sequence === "swap then move" || sequence === "move then swap") expect(complete).toContain(titles[652]!.title);
          if (sequence === "siren pass") expect(complete).toContain(titles[132]!.title);
          if (sequence === "atlas pass") expect(complete).toContain(titles[699]!.title);
          if (sequence === "herman first") expect(complete).toContain(titles[118]!.title);
        }
      }
    }
  },
);

it.each(["de", "en", "fr"] as const)(
  "renders native and numbered target pairs and the actual chronicle in %s from both sides",
  (locale) => {
    const presentations = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const setup = main({ copies: 2, other: [491, 655] });
    const hidden = setup.otherIds[1]!;
    Object.assign(setup.state.cardInstances[hidden]!, {
      rezzed: false,
      faceup: false,
    });
    const f = start(setup);
    const title = presentations[709]!.title;
    const incomingName = presentations[491]!.title,
      outgoingName = presentations[622]!.title;
    const native = getPlayerView(f.state, "corp");
    for (const view of [native, buildMatchPlayerOffer(native)]) {
      const choice = view.pendingChoice!;
      const swaps = choice.options.filter(
        (o) => o.metadata?.optionKind === "swap_rezzed_ice_between_forts_at_run_start",
      );
      expect(new Set(swaps.map((o) => o.metadata?.sourceCardInstanceId))).toEqual(new Set(f.sourceIds));
      for (const option of swaps) {
        expect(option.metadata).toMatchObject({
          targetCardInstanceId: f.otherIds[0],
          sourceServerId: f.originId,
          sourceIcePosition: 0,
          exchangedCardInstanceId: f.localIds[0],
          targetServerId: f.targetId,
          targetIcePosition: 0,
          creditCost: 1,
        });
        expect(option.metadata?.sourceRootPosition).toBe(fort(f.state, f.targetId).root.indexOf(option.metadata!.sourceCardInstanceId!));
      }
      const labels = swaps.map((o) =>
        choiceOptionPresentationLabel(choice, o, locale, presentations),
      );
      expect(labels).toHaveLength(2);
      expect(new Set(labels).size).toBe(2);
      for (const label of labels) {
        expect(label).toContain(title);
        expect(label).toContain(incomingName);
        expect(label).toContain(outgoingName);
        expect(label.match(/ICE 1/g)).toHaveLength(2);
        expect(label).toMatch(/\b1 (?:Credit|credit|crédit)s?\b/);
        expect(label).not.toMatch(/ice_move_|undefined/);
      }
      expect(
        choicePromptPresentationLabel(choice, locale, presentations),
      ).toMatch(/Effekt|effect|effet/);
      const html = renderToStaticMarkup(
        <IntlProvider
          locale={locale}
          messages={messages[locale]}
          timeZone="UTC"
        >
          <CatalogCardPresentationsProvider value={presentations}>
            <CardImagePreferenceContext.Provider
              value={{
                cardLanguage: locale,
                cardImageSourcePreference: "netgrid",
                showSetBadges: true,
              }}
            >
              <LegalActionsPanel
                cardPreview={{
                  cardDetailsById: {},
                  cardDetailRequests: {
                    failedDetailIds: new Set(),
                    requestCardDetail: () => {},
                  },
                  displayMode: "placeholder",
                  onFocusCard: () => {},
                }}
                view={view}
                primaryActions={view.legalActions}
                contextualActions={[]}
                selectedContext={null}
                hasHiddenContextActions={false}
                actionCapacities={{ corp: 3, runner: 4 }}
                priorityWindowHoldEnabled={false}
                disabled={false}
                selectedDiscardOptionIds={[]}
                selectedFieldCardChoiceOptionIds={[]}
                onAction={() => {}}
                onChoiceOption={() => {}}
                onChoiceOptions={() => {}}
                onDiscardChoiceToggle={() => {}}
                onFieldCardChoiceClear={() => {}}
                onPriorityWindowHoldEnabled={() => {}}
                enrichCard={(card) => card}
                connection="online"
                onClearContext={() => {}}
              />
            </CardImagePreferenceContext.Provider>
          </CatalogCardPresentationsProvider>
        </IntlProvider>,
      );
      expect(html).toContain(title);
      expect(html).toContain(incomingName);
      expect(html).toContain(outgoingName);
      expect(html).not.toContain(hidden);
      expect(html).not.toContain("ice_move_");
    }
    const paid = choose(f.state, swap(f.state, f.sourceIds[1], f.otherIds[0], f.localIds[0]).id);
    expect(paid.corp.credits).toBe(f.state.corp.credits - 1);
    expect(fort(paid, f.targetId).ice[0]).toBe(f.otherIds[0]);
    expect(fort(paid, f.originId).ice[0]).toBe(f.localIds[0]);
    expect(fort(paid, f.originId).ice).toContain(hidden);
    const declined = choose(f.state, "pass");
    expect(declined.corp.credits).toBe(f.state.corp.credits);
    expect(fort(declined, f.targetId).ice[0]).toBe(f.localIds[0]);
    expect(fort(declined, f.originId).ice[0]).toBe(f.otherIds[0]);
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (e) => {
        throw e;
      },
    }) as unknown as ChronicleTranslate;
    for (const [kind, state] of [
      ["offered", f.state],
      ["paid", paid],
      ["declined", declined],
    ] as const) {
      for (const side of ["corp", "runner"] as const) {
        const event = getPlayerView(state, side).publicEvents.at(-1)!;
        expect(publicChronicleCardDefinitionIds(event)).toContain(709);
        expect(publicChronicleCardDefinitionIds(event)).not.toContain(655);
        const item = formatChronicleEvent(event, side, {
          translate,
          cardPresentationsById: presentations,
        });
        const html = renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="UTC"
          >
            <ChroniclePanel
              events={[event]}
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
        expect(html, kind + ":" + side + ":" + item.title).toContain(title);
        expect(html).not.toMatch(
          /Aktion ausgeführt|Auswahl aufgelöst|missing|undefined/,
        );
        expect(html).not.toContain(hidden);
        if (kind === "paid") {
          expect(event.publicPayload).toMatchObject({
            targetDefinitionId: 491,
            exchangedDefinitionId: 622,
            sourceDefinitionId: 709,
            sourceIceIndex: 0,
            targetIceIndex: 0,
            creditCost: 1,
          });
          expect(item.title).toContain(incomingName);
          expect(item.title).toContain(outgoingName);
          expect(item.title).toMatch(/dauerhaft|permanently|définitivement/);
          expect(item.title).toMatch(/\b1 (?:Credit|credit|crédit)\b/);
          expect(html).toContain(incomingName);
          expect(html).toContain(outgoingName);
        } else if (kind === "declined") {
          expect(item.title).toMatch(/verzichtet|Declined|refusé/);
          const subject = translate(side === "corp" ? "actor.you" : "actor.corp");
          const destination = translate("server.remote") + " 1";
          const source = (position: number) => translate("details.namedRootSlot", { card: title, position });
          expect(item.title).toBe([
            translate("details.fortIceSwapDeclined", { subject, source: source(1), destination }),
            translate("details.groupedFortIceSwapDeclined", { subject, source: source(2) }),
          ].join(" "));
        } else {
          expect(item.title).toMatch(/tauschen|swap|échanger/);
          for (const position of [1, 2]) expect(item.title).toContain(translate(
            "details.groupedFortIceSwapOffered", {
              source: translate("details.namedRootSlot", { card: title, position }), amount: 1,
            },
          ));
        }
      }
    }
  },
);
