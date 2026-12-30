import { listPublicCardViews } from "@netgrid/cards/server";
import { getLegalActions, getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import { readRevealedSearchInstallReceipt } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { apply, applyChoices } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { cyberpunkResource, euroId, eurotheaterFixture, hardwareOutsideFilter, otherResource } from "../../../tests/cards/eurotheater/fixture";
import { rustbeltFixture, rustbeltId, secondHardwareId } from "../../../tests/cards/rustbelt/fixture";
import { accessibleCreditText, markupAttributes } from "../test-utils/markup";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { chronicleSequencePresentation } from "../features/chronicle/model/sequence-presentation";
import { formatChronicleResultList } from "../features/chronicle/model/result-list";
import type { ChronicleTranslate } from "./chronicle";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const profiles = [
  {
    filter: "resource",
    definition: euroId,
    installPrice: 3,
    fixture: () => {
      const f = eurotheaterFixture({ credits: 1 });
      return { state: f.state, source: f.source, target: f.targets.ordinary,
        targetDefinition: otherResource, unselected: f.targets.cyberpunk, unselectedDefinition: cyberpunkResource };
    },
  },
  {
    filter: "hardware",
    definition: rustbeltId,
    installPrice: 1,
    fixture: () => {
      const f = rustbeltFixture({ credits: 1 });
      return { state: f.state, source: f.rust, target: f.targets.hardware,
        targetDefinition: hardwareOutsideFilter, unselected: f.extra, unselectedDefinition: secondHardwareId };
    },
  },
] as const;

// These are two existing generic effect parameters, not card-specific presentation rules.
it.each(profiles)("binds the existing activated $filter search to one result list for found and empty choices", profile => {
  const f = profile.fixture();
  const offer = getLegalActions(f.state, "runner").find(a => a.type === "activated_card_ability" && a.source === f.source);
  expect(offer).toBeDefined();
  const opened = apply(f.state, "runner", a => a.actionId === offer!.actionId);
  expect(opened.runner.clicks).toBe(f.state.runner.clicks - 1);
  expect(opened.runner.credits).toBe(f.state.runner.credits);
  expect(opened.pendingChoice).toMatchObject({ minSelections: 0, maxSelections: 1 });
  expect(opened.pendingChoice!.revealedSearchOrigin).toMatchObject({
    sourceCardInstanceId: f.source, sourceDefinitionId: profile.definition,
    sourceActionType: "activated_card_ability", sourceAbilityId: offer!.payload?.cardImplementationAbilityId,
    filter: profile.filter, optional: true, maxSelections: 1, openedAtStateVersion: opened.stateVersion,
  });
  const selected = opened.pendingChoice!.options.find(o => o.value === f.target)!;
  expect(selected.selectable).not.toBe(false);
  const unselected = opened.pendingChoice!.options.find(o => o.value === f.unselected);
  expect(unselected).toBeDefined();
  expect(unselected!.selectable).not.toBe(false);

  for (const found of [true, false]) {
    const done = applyChoices(opened, "runner", found ? [selected.id] : []);
    expect(done.runner.credits).toBe(f.state.runner.credits);
    expect(done.runner.clicks).toBe(opened.runner.clicks);
    expect(done.runner.grip.includes(f.target)).toBe(found);
    expect(done.runner.stack.includes(f.target)).toBe(!found);
    expect(done.randomCounter).toBeGreaterThan(opened.randomCounter);
    expect(getLegalActions(done, "runner").some(a => a.type === "activated_card_ability" && a.source === f.source)).toBe(false);
    expect(replayEvents(f.state, done.eventLog.slice(f.state.eventLog.length)).actualFinalStateHash).toBe(hashState(done));

    for (const side of ["runner", "corp", "observer"] as const) {
      const view = getPlayerView(done, side === "observer" ? "corp" : side, side === "observer" ? { publicTable: true } : {});
      const events = view.publicEvents.filter(e => e.stateVersionAfter > f.state.stateVersion);
      expect(events).toHaveLength(2);
      const facts = events.map(event => {
        const parts = event.publicPayload.chronicleParts!.filter(p => p.receipt.kind === "revealedSearchInstall");
        expect(parts).toHaveLength(1);
        return readRevealedSearchInstallReceipt(event, parts[0]!);
      });
      expect(facts).toMatchObject([
        { phase: "opened", sourceDefinitionId: profile.definition, played: false, paidCredits: 0, searchOnly: true },
        { phase: "searched", sourceDefinitionId: profile.definition, foundDefinitionIds: found ? [f.targetDefinition] : [] },
      ]);
      expect(events[1]!.publicPayload).toMatchObject({ selectedCount: found ? 1 : 0, movedCardCount: found ? 1 : 0, shufflePerformed: true });
      expect(JSON.stringify(events)).not.toContain(JSON.stringify(f.unselected));

      for (const [locale, messages] of [["de", de], ["en", en], ["fr", fr]] as const) {
        const cards = Object.fromEntries(listPublicCardViews().map(c => [c.cardDefinitionId, { title: c.localizations?.[locale]?.title ?? c.title }]));
        const t = createTranslator({ locale, messages, namespace: "Chronicle", onError: error => { throw error; } }) as unknown as ChronicleTranslate;
        const plan = chronicleSequencePresentation(events, cards, locale);
        expect(plan.diagnostics).toEqual([]);
        const lists = [...plan.resultLists.listsByAnchor.values()].flat().filter(p => p.startId === 7);
        expect(lists).toHaveLength(1);
        expect(lists[0]!.steps.map(s => s.step.part.step)).toEqual([0, 1]);
        const result = formatChronicleResultList(lists[0]!, cards, t);
        const title = t("resultList.activated", { source: cards[profile.definition]!.title });
        const outcome = found ? t("details.searchRevealed", { target: cards[f.targetDefinition]!.title }) : t("details.searchPrivate", { count: 0 });
        const shuffle = t("details.searchShuffled");
        expect(result.title).toBe(title);
        expect(result.resultLines!.filter(line => line.text.includes(outcome) && line.text.includes(shuffle))).toHaveLength(1);

        for (const mode of ["simple", "medium", "full"] as const) {
          const render = (data: typeof events) => renderToStaticMarkup(
            <IntlProvider locale={locale} messages={messages} timeZone="UTC">
              <ChroniclePanel events={data} side={side} cardDetailsById={{}} cardPresentationsById={cards}
                displayMode="text-card" detailMode={mode} cardLanguage={locale} onFocusCard={() => {}} />
            </IntlProvider>,
          );
          const html = render(events), text = accessibleCreditText(html);
          expect(text.split(title)).toHaveLength(2);
          expect(text.split(outcome)).toHaveLength(2);
          expect(text.split(shuffle)).toHaveLength(2);
          expect(text).not.toContain(cards[f.unselectedDefinition]!.title);
          if (!found) expect(text).not.toContain(cards[f.targetDefinition]!.title);
          expect(text).not.toContain(t("resultList.paid", { amount: profile.installPrice }));
          expect(markupAttributes(html, "span", "aria-label").filter(label => label === result.actionUse!.title)).toHaveLength(1);
          if (found) {
            const opening = accessibleCreditText(render(events.slice(0, 1)));
            expect(opening).toContain(t("resultList.searchOpen"));
            expect(opening).not.toContain(cards[f.targetDefinition]!.title);
            expect(opening).not.toContain(cards[f.unselectedDefinition]!.title);
          }
        }
      }
    }
  }
});
