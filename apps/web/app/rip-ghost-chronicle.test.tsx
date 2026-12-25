import {
  applyAction,
  buildMatchPlayerOffer,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { publicInstallationOf } from "../../../packages/engine/src/game/state/public-installation";
import { bindMatchActionOffer } from "../../../packages/engine/src/game/player-offer";
import { applyChoice } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  ghost,
  ghostSetup,
  reachGhost,
} from "../../../tests/cards/ghost/fixture";
import {
  decoder,
  otherBreaker,
} from "../../../tests/cards/variable-access-code/fixture";
import { CardChoicePanel } from "../features/actions/CardChoicePanel";
import { CardImagePreferenceContext } from "../features/cards/card-display-settings";
import { formatCardTypeLine } from "../features/cards/card-text-lines";
import { CatalogCardPresentationsProvider } from "../features/catalog/catalog-card-presentations";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

vi.mock("react-dom", async (original) => ({
  ...(await original<typeof import("react-dom")>()),
  createPortal: (children: unknown) => children,
}));
beforeEach(() => vi.stubGlobal("document", { body: {} }));
afterEach(() => vi.unstubAllGlobals());

const plain = (html: string) =>
  html
    .replace(/<[^>]*>/gu, " ")
    .replace(/\s+/gu, " ")
    .replace(/\s+([:.;])/gu, "$1");
it.each([
  ["de", de, "Upgrade – Sysop / Hinterhalt", "mit RIP-Markern zum Trashen"],
  ["en", en, "Upgrade – Sysop / Ambush", "with RIP counters to trash"],
  [
    "fr",
    fr,
    "Mise à niveau – Sysop / Embuscade",
    "avec des pions RIP à effacer",
  ],
] as const)(
  "shows Ghost's mandatory marked choice and actual public result in %s",
  (locale, messages, typeLine, promptFragment) => {
    const f = ghostSetup({ marks: [2, 0, 1] });
    const opened = reachGhost(f.before);
    const resolved = applyChoice(opened, "corp", `target_${f.primary}`);
    const none = reachGhost(ghostSetup({ marks: [0, 0, 0] }).before);
    const cards = listPublicCardViews();
    const presentations = Object.fromEntries(
      cards.map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const title = presentations[ghost]!.title;
    const classify = createTranslator({
      locale,
      messages,
      namespace: "Cards.classification",
      onError(e) {
        throw e;
      },
    });
    const publicCard = presentations[ghost]!;
    const displayedType = formatCardTypeLine(
      { type: publicCard.cardType, subtypes: publicCard.subtypes },
      classify,
      locale,
    );
    for (const classification of typeLine.split(/ [–/] /u))
      expect(displayedType).toContain(classification);
    expect(publicCard.subtypes).not.toContain("rip");

    const native = getPlayerView(opened, "corp");
    const marked = [f.primary, f.utility];
    expect(opened.pendingChoice!.options.map(option => option.value).sort()).toEqual([...marked].sort());
    const publicMarked = marked.map(id => publicInstallationOf(opened, id));

    for (const view of [native, buildMatchPlayerOffer(native)]) {
      const choice = view.pendingChoice!;
      const action = view.legalActions.find(
        (a) => a.type === "resolve_choice",
      )!;
      expect(choice.options.map(option => option.card?.instanceId).sort()).toEqual([...publicMarked].sort());
      for (const id of marked) expect(JSON.stringify(choice)).not.toContain(id);
      expect(choice).toMatchObject({
        minSelections: 1,
        maxSelections: 1,
        presentationKey: "trash_rip_marked_programs",
      });
      const markup = plain(
        renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <CatalogCardPresentationsProvider value={presentations}>
              <CardImagePreferenceContext.Provider
                value={{
                  cardImageSourcePreference: "netgrid",
                  cardLanguage: locale,
                  showSetBadges: true,
                }}
              >
                <CardChoicePanel
                  choice={choice}
                  action={action}
                  view={view}
                  disabled={false}
                  highlighted={false}
                  enrichCard={(card) => card}
                  onChoiceOptions={() => {}}
                />
              </CardImagePreferenceContext.Provider>
            </CatalogCardPresentationsProvider>
          </IntlProvider>,
        ),
      );
      expect(markup).toContain(promptFragment);
      expect(markup).toContain(presentations[decoder]!.title);
      expect(markup).not.toContain(presentations[otherBreaker]!.title);
    }

    const details = createTranslator({
      locale,
      messages,
      namespace: "Chronicle.details",
      onError(e) {
        throw e;
      },
    });
    for (const side of ["corp", "runner"] as const) {
      const renderHistory = (s: typeof opened, n: number) =>
        plain(
          renderToStaticMarkup(
            <IntlProvider locale={locale} messages={messages} timeZone="UTC">
              <ChroniclePanel
                events={getPlayerView(s, side).publicEvents.slice(-n)}
                side={side}
                cardDetailsById={{}}
                cardPresentationsById={presentations}
                displayMode="text-card"
                detailMode="full"
                cardLanguage={locale}
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          ),
        );
      const open = renderHistory(opened, 1);
      expect(open).toContain(
        details("accessRipProgramTrashOpened", {
          source: title,
          count: 1,
        }).replace(/\s+([:.;])/gu, "$1"),
      );
      const result = renderHistory(resolved, 1);
      expect(result).toContain(title);
      expect(result).toContain(presentations[decoder]!.title);
      expect(result).toContain(
        details("accessRipProgramTrashTargets", { count: 1 }),
      );
      expect(result).not.toContain(presentations[otherBreaker]!.title);
      expect(renderHistory(none, 1)).toContain(
        plain(details("accessRipProgramTrashNone", { source: title })),
      );
    }
    expect(resolved.runner.heap).toContain(f.primary);
    expect(resolved.runner.rig.programs).toEqual(expect.arrayContaining([f.secondary, f.utility]));
    expect(resolved.runner.rig.programs).not.toContain(f.primary);
    expect(getPlayerView(opened, "runner").pendingChoice).toBeUndefined();
  },
);

it("distinguishes and resolves either of two same-title Ghost targets in the numbered card menu", () => {
  const f = ghostSetup({ marks: [2, 1, 0], duplicateBreakers: true });
  const state = reachGhost(f.before);
  const view = buildMatchPlayerOffer(getPlayerView(state, "corp"));
  const choice = view.pendingChoice!;
  const action = view.legalActions.find((a) => a.type === "resolve_choice")!;
  expect(choice.options).toHaveLength(2);
  const presentations = Object.fromEntries(
    listPublicCardViews().map((c) => [c.cardDefinitionId, c]),
  );
  const html = renderToStaticMarkup(
    <IntlProvider locale="en" messages={en} timeZone="UTC">
      <CatalogCardPresentationsProvider value={presentations}>
        <CardImagePreferenceContext.Provider
          value={{
            cardImageSourcePreference: "netgrid",
            cardLanguage: "en",
            showSetBadges: true,
          }}
        >
          <CardChoicePanel
            choice={choice}
            action={action}
            view={view}
            disabled={false}
            highlighted={false}
            enrichCard={(card) => card}
            onChoiceOptions={() => {}}
          />
        </CardImagePreferenceContext.Provider>
      </CatalogCardPresentationsProvider>
    </IntlProvider>,
  );
  const slots = html.split('<div class="cardChoiceOptionSlot').slice(1);
  expect(slots).toHaveLength(2);
  const targets = new Map<string, string>([f.primary, f.secondary].map(id => [publicInstallationOf(state, id), id]));
  expect(new Set(choice.options.map(option => option.card?.instanceId))).toEqual(new Set(targets.keys()));
  for (const [index, option] of choice.options.entries()) {
    const target = targets.get(option.card!.instanceId);
    if (!target) throw Error("Missing native marked target");
    expect(state.pendingChoice!.options[index]!.value).toBe(target);
    expect(JSON.stringify(option)).not.toContain(target);
    expect(option.card!.definitionId).toBe(decoder);
    const count = target === f.primary ? 2 : 1;
    expect(option.card!.counterDisplays).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ counterType: "rip", amount: count }),
      ]),
    );
    expect(slots[index]).toMatch(
      new RegExp(`aria-label="[^"]*${count}[^"]*RIP`, "i"),
    );
    const binding = bindMatchActionOffer(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
      clientKnownMatchVersion: 1,
      idempotencyKey: "rip-ghost-duplicate-" + option.id,
      selectedChoices: {
        choiceId: choice.choiceId,
        selectedOptionIds: [option.id],
      },
    });
    if (!("action" in binding)) throw Error(binding.errorCode);
    const resolved = applyAction(state, binding.action);
    if (!resolved.ok) throw Error(resolved.error.message);
    const after = resolved.state;
    expect(after.runner.heap).toEqual([target]);
    expect(after.runner.rig.programs).toContain(
      target === f.primary ? f.secondary : f.primary,
    );
    const replay = replayEvents(
      f.before,
      after.eventLog.slice(f.before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(after));
  }
});
