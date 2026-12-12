import {
  buildMatchPlayerOffer,
  createGameAfterSetup,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";
import {
  apply,
  cardCounterAmount,
  MECHANIC_SMOKE_DECKS,
  moveRunnerCardToGrip,
  moveRunnerCardCopyToGrip,
  removeEverywhere,
  toRunnerTurn,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  boardCardActionLabel,
  runnerRigCardInstanceMarker,
} from "../../app/action-board-ui";
import { actionPresentationText } from "../../i18n/action-presentation";
import { APP_LOCALES } from "../../i18n/locale";
import type { PlayerView } from "../../lib/presented-player-view";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { CatalogCardPresentationsProvider } from "../catalog/catalog-card-presentations";
import { CardActionsPopover } from "./CardActionsPopover";
import { ChroniclePanel } from "../chronicle/ChroniclePanel";
import { RunnerHostedCardCluster } from "../game-board/RunnerHostedCardCluster";
import { cardActionMenuEntries } from "./card-action-run-menu";
import { useBoardCardActionLabel } from "./use-board-card-action-label";

const messages = { de, en, fr };
const title = "Zetatech Software Installer";
const presentations = { 287: { title, displayTitle: title } };

function installFixture() {
  const { runner, corp } = MECHANIC_SMOKE_DECKS.globalModifiers;
  let state = toRunnerTurn(
    createGameAfterSetup({
      seed: "two-installers-menu",
      runnerDeck: {
        ...runner,
        cards: [
          { id: 287, quantity: 2 },
          { id: 281, quantity: 1 },
          { id: 243, quantity: 1 },
          { id: 213, quantity: 1 },
          ...runner.cards,
        ],
      },
      corpDeck: corp,
    }),
  );
  state.runner.credits = 10;
  state.runner.clicks = 5;
  const source = moveRunnerCardToGrip(state, 213);
  const host = moveRunnerCardToGrip(state, 281);
  const hammer = moveRunnerCardToGrip(state, 243);
  const installers = Object.values(state.cardInstances)
    .filter((c) => c.definitionId === 287)
    .map((c) => c.instanceId)
    .sort()
    .reverse();
  for (const id of installers) {
    removeEverywhere(state, id);
    state.runner.grip.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "grip" };
  }
  state = apply(
    state,
    "runner",
    (a) => a.type === "install_card" && a.source === host,
  );
  for (const id of [hammer, ...installers]) {
    state = apply(
      state,
      "runner",
      (a) =>
        a.type === "install_card" &&
        a.source === id &&
        a.payload?.hostOnCardId === host,
    );
  }
  return { state, source };
}

function Menu({ view, source }: { view: PlayerView; source: string }) {
  const label = useBoardCardActionLabel(view);
  return (
    <CardActionsPopover
      actions={view.legalActions.filter((a) => a.source === source)}
      anchorRef={{ current: null }}
      disabled={false}
      actionLabelForAction={label}
      onAction={() => {}}
    />
  );
}

describe("installation payments in the hand menu", () => {
  const { state, source } = installFixture();
  const native = getPlayerView(state, "runner");

  it.each(APP_LOCALES)(
    "separates modes and keeps each rig payment in %s",
    (locale) => {
      for (const view of [native, buildMatchPlayerOffer(native)]) {
        const actions = view.legalActions.filter((a) => a.source === source);
        const groups = cardActionMenuEntries(actions);
        expect(actions).toHaveLength(12);
        expect(groups).toHaveLength(2);
        const html = renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="UTC"
          >
            <CatalogCardPresentationsProvider value={presentations}>
              <Menu view={view} source={source} />
            </CatalogCardPresentationsProvider>
          </IntlProvider>,
        );
        expect(
          html.match(/data-testid="card-action-install-menu"/g),
        ).toHaveLength(2);
        expect(html).not.toContain('data-testid="card-action-button"');
        for (const group of groups) {
          if (group.kind !== "install") throw Error("missing install branch");
          expect(group.actions).toHaveLength(6);
          const first = group.actions[0]!;
          const trash = first.payload?.runnerProgramTrashBeforeInstall === true;
          const mode = actionPresentationText(
            locale,
            trash ? "actionInstallWithProgramTrash" : "actionInstallNormal",
          );
          expect(html).toContain(mode);
          expect(
            boardCardActionLabel(view, first, presentations, locale, "heading"),
          ).toBe(`${mode} · ${title}`);
          const labels = group.actions.map((a) => {
            expect(actions.includes(a)).toBe(true);
            expect(a.payload?.runnerProgramTrashBeforeInstall === true).toBe(
              trash,
            );
            const short = boardCardActionLabel(
              view,
              a,
              presentations,
              locale,
              "payment",
            );
            const full = boardCardActionLabel(view, a, presentations, locale);
            expect(full).toContain(mode);
            expect(short).not.toContain(title);
            const amounts = String(
              a.payload?.runnerInstallPaymentSourceAmounts,
            ).split(",");
            const ids = String(a.payload?.runnerInstallPaymentSourceIds).split(
              ",",
            );
            ids.forEach((id, i) => {
              const marker = runnerRigCardInstanceMarker(view.own.rig!, id)!;
              if (amounts[i] === "0") expect(short).not.toContain(marker);
              else {
                expect(short).toContain(`${marker}: ${amounts[i]}`);
                expect(full).toContain(`${title} ${marker}: ${amounts[i]}`);
              }
            });
            return short;
          });
          expect(new Set(labels).size).toBe(6);
          expect(labels).toContain(
            actionPresentationText(locale, "installNoCardCredits"),
          );
        }
      }
    },
  );

  it("binds the choice to the displayed copy and leaves the other one untouched", () => {
    const action = native.legalActions.find(
      (a) =>
        a.source === source &&
        !a.payload?.runnerProgramTrashBeforeInstall &&
        boardCardActionLabel(native, a, presentations, "de", "payment") ===
          "#2: 2 Bits",
    )!;
    const after = apply(state, "runner", (a) => a.actionId === action.actionId);
    for (const card of native.own.rig!.filter((c) => c.definitionId === 287)) {
      const marker = runnerRigCardInstanceMarker(
        native.own.rig!,
        card.instanceId,
      );
      expect(cardCounterAmount(state, card.instanceId, "bit")).toBe(2);
      expect(cardCounterAmount(after, card.instanceId, "bit")).toBe(
        marker === "#2" ? 0 : 2,
      );
    }
    expect(after.runner.credits).toBe(state.runner.credits);
  });

  it("rejects incomplete or unknown payment bindings", () => {
    const action = native.legalActions.find((a) => a.source === source)!;
    for (const amounts of ["1", "1,", "-1,1"])
      expect(() =>
        boardCardActionLabel(native, {
          ...action,
          payload: {
            ...action.payload,
            runnerInstallPaymentSourceAmounts: amounts,
          },
        }),
      ).toThrow("runner_install_payment_presentation_invalid");
    expect(() =>
      boardCardActionLabel(
        { ...native, own: { ...native.own, rig: [] } },
        action,
      ),
    ).toThrow("runner_install_payment_source_missing");
  });
});

describe("Afreet inside Afreet", () => {
  const { runner, corp } = MECHANIC_SMOKE_DECKS.globalModifiers;
  const setup = toRunnerTurn(
    createGameAfterSetup({
      seed: "nested-afreet",
      runnerDeck: {
        ...runner,
        cards: [
          { id: 213, quantity: 2 },
          { id: 218, quantity: 1 },
          ...runner.cards,
        ],
      },
      corpDeck: corp,
    }),
  );
  setup.runner.credits = 40;
  setup.runner.memoryLimit = 1;
  const outer = moveRunnerCardToGrip(setup, 213);
  const breaker = moveRunnerCardToGrip(setup, 218);
  const before = apply(
    setup,
    "runner",
    (a) => a.type === "install_card" && a.source === outer,
  );
  const inner = moveRunnerCardCopyToGrip(before, 213);
  const nested = apply(
    before,
    "runner",
    (a) => a.source === inner && a.payload?.hostOnCardId === outer,
  );
  const after = apply(
    nested,
    "runner",
    (a) => a.source === breaker && a.payload?.hostOnCardId === inner,
  );

  it("uses only one runner MU, applies only the direct penalty and replays", () => {
    expect(after.runner.memoryUsed).toBe(1);
    expect(nested.runner.credits).toBe(before.runner.credits - 2);
    expect(after.cardInstances[inner]?.hostedOn).toBe(outer);
    expect(after.cardInstances[breaker]?.hostedOn).toBe(inner);
    expect(
      getPlayerView(after, "runner").own.rig?.find(
        (c) => c.instanceId === breaker,
      )?.strength,
    ).toBe(4);
    const replay = replayEvents(
      before,
      after.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(after));
  });

  it.each(APP_LOCALES)(
    "renders both hosts and the nested rig and chronicle in %s",
    (locale) => {
      const cards = { 213: { title: "Afreet", displayTitle: "Afreet" } };
      for (const [state, source, hosts] of [
        [before, inner, ["Afreet"]],
        [nested, breaker, ["Afreet #1", "Afreet #2"]],
      ] as const) {
        const native = getPlayerView(state, "runner");
        for (const view of [native, buildMatchPlayerOffer(native)]) {
          const html = renderToStaticMarkup(
            <IntlProvider
              locale={locale}
              messages={messages[locale]}
              timeZone="UTC"
            >
              <CatalogCardPresentationsProvider value={cards}>
                <Menu view={view} source={source} />
              </CatalogCardPresentationsProvider>
            </IntlProvider>,
          );
          for (const target of hosts)
            expect(html).toContain(
              actionPresentationText(locale, "actionInstallIn", { target }),
            );
        }
      }
      for (const side of ["corp", "runner"] as const) {
        const view = getPlayerView(after, side);
        const rig = (side === "runner" ? view.own : view.opponent).rig!;
        const event = getPlayerView(nested, side).publicEvents.at(-1)!;
        expect(event.publicPayload).toMatchObject({
          cardDefinitionId: 213,
          hostDefinitionId: 213,
        });
        const html = renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="UTC"
          >
            <RunnerHostedCardCluster
              hostCard={rig.find((c) => c.instanceId === outer)!}
              rig={rig}
              renderCard={(card) => <span data-copy={card.instanceId} />}
            />
            <ChroniclePanel
              events={[event]}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={cards}
              displayMode="text-card"
              detailMode="simple"
              cardLanguage="en"
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        for (const id of [outer, inner, breaker])
          expect(html.split(`data-copy="${id}"`)).toHaveLength(2);
        expect(html.replace(/<[^>]+>/g, "")).toContain(
          {
            de: "Afreet auf Afreet",
            en: "Afreet on Afreet",
            fr: "Afreet installé sur Afreet",
          }[locale],
        );
      }
    },
  );
});
