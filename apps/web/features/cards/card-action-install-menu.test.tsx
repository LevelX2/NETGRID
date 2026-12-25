import { publicInstallationOf } from "../../../../packages/engine/src/game/state/public-installation";
import { markupText } from "../../test-utils/markup";
import {
  applyMatchActionOffer,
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
  applyChoices,
  cardCounterAmount,
  MECHANIC_SMOKE_DECKS,
  moveRunnerCardToGrip,
  moveRunnerCardCopyToGrip,
  removeEverywhere,
  toRunnerTurn,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  boardCardActionLabel,
  fieldCardChoiceInfo,
  shouldUseFieldCardChoice,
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
import { FieldCardChoicePanel } from "../actions/ChoicePanels";
import { ChroniclePanel } from "../chronicle/ChroniclePanel";
import { RunnerHostedCardCluster } from "../game-board/RunnerHostedCardCluster";
import { cardActionMenuEntries } from "./card-action-run-menu";
import { useBoardCardActionLabel } from "./use-board-card-action-label";

const messages = { de, en, fr };
const title = "Zetatech Software Installer";
const presentations = {
  257: { title: "Newsgroup Filter", displayTitle: "Newsgroup Filter" },
  287: { title, displayTitle: title },
  281: { title: "Succubus", displayTitle: "Succubus" },
};

function installFixture() {
  const { runner, corp } = MECHANIC_SMOKE_DECKS.globalModifiers;
  let state = toRunnerTurn(
    createGameAfterSetup({
      seed: "two-installers-menu",
      runnerDeck: {
        ...runner,
        cards: [
          { id: 287, quantity: 2 },
          { id: 281, quantity: 2 },
          { id: 257, quantity: 2 },
          { id: 226, quantity: 1 },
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
  return { state, source, host };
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
        expect(actions).toHaveLength(18);
        expect(groups).toHaveLength(3);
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
        ).toHaveLength(3);
        expect(html).not.toContain('data-testid="card-action-button"');
        for (const group of groups) {
          if (group.kind !== "install") throw Error("missing install branch");
          expect(group.actions).toHaveLength(6);
          const first = group.actions[0]!;
          const trash = first.payload?.runnerProgramTrashBeforeInstall === true;
          const mode = first.payload?.hostOnCardId
            ? actionPresentationText(locale, "choiceReplaceOnHost", {
                target: "Succubus",
              })
            : actionPresentationText(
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

describe("replacing installer #2 in a full Succubus", () => {
  const { state, host } = installFixture();
  state.runner.memoryLimit = 1;
  const source = moveRunnerCardCopyToGrip(state, 281);
  const native = getPlayerView(state, "runner");
  const rig = native.own.rig!;
  const installer = rig.find(
    (c) =>
      c.definitionId === 287 &&
      runnerRigCardInstanceMarker(rig, c.instanceId) === "#2",
  )!.instanceId;
  const other = rig.find(
    (c) => c.definitionId === 287 && c.instanceId !== installer,
  )!.instanceId;
  const open = (hosted: boolean) =>
    apply(
      state,
      "runner",
      (a) =>
        a.source === source &&
        a.payload?.runnerProgramTrashBeforeInstall === true &&
        a.payload.hostOnCardId === (hosted ? host : undefined) &&
        boardCardActionLabel(native, a, presentations, "de", "payment") ===
          "#2: 2 Bits",
    );

  it("recognizes the selected guest's daemon even from a resumed general choice", () => {
    for (const hosted of [false, true]) {
      const pending = structuredClone(open(hosted));
      const actor = getPlayerView(pending, "runner");
      expect(getPlayerView(pending, "corp").pendingChoice).toBeUndefined();
      for (const view of [actor, buildMatchPlayerOffer(actor)]) {
        const choice = view.pendingChoice!;
        expect(shouldUseFieldCardChoice(choice, view)).toBe(true);
        expect(choice.options.some((o) => o.value === host)).toBe(!hosted);
        const option = choice.options.find((o) => o.value === installer)!;
        const info = fieldCardChoiceInfo(
          choice,
          [option.id],
          "de",
          presentations,
          view,
        );
        expect(info.canSubmit).toBe(true);
        expect(info.title).toBe("Succubus installieren");
        expect(info.counterLabel).toContain("1/1 MU");
        expect(info.prompt).toContain("Succubus");
        expect(info.prompt).not.toContain("Rig");
        if (!hosted) {
          expect(choice.programInstallMemory?.freedByCard[installer]).toBe(0);
          const root = choice.options.find((o) => o.value === host)!;
          const inRig = fieldCardChoiceInfo(
            choice,
            [root.id],
            "de",
            presentations,
            view,
          );
          expect(inRig.prompt).toContain("Rig");
          expect(inRig.canSubmit).toBe(true);
        }
        expect(
          fieldCardChoiceInfo(choice, [], "de", presentations, view)
            .submitLabel,
        ).toBe("Nicht installieren");
      }
      const cancelled = applyChoices(pending, "runner", []);
      expect(cancelled.runner.grip).toContain(source);
      expect(cancelled.runner.credits).toBe(state.runner.credits);
      expect(cancelled.runner.clicks).toBe(state.runner.clicks);
      expect(cardCounterAmount(cancelled, installer, "bit")).toBe(2);
    }
  });

  it.each([false, true])(
    "pays with copy #2 and replays with a preselected host %s",
    (hosted) => {
      const pending = open(hosted);
      if (hosted) {
        expect(pending.pendingChoice!.options).toHaveLength(3);
        expect(() =>
          applyChoices(pending, "runner", [`card_${host}`]),
        ).toThrow();
      }
      const after = applyChoices(pending, "runner", [`card_${installer}`]);
      expect(after.runner.heap).toContain(installer);
      expect(after.runner.memoryUsed).toBe(1);
      expect(after.runner.clicks).toBe(state.runner.clicks - 1);
      expect(after.runner.credits).toBe(state.runner.credits - 1);
      expect(cardCounterAmount(after, other, "bit")).toBe(2);
      expect(after.cardInstances[source]!.hostedOn).toBe(host);
      expect(after.cardInstances[other]!.hostedOn).toBe(host);
      expect(
        after.runner.rig.programs.filter(
          (id) => after.cardInstances[id]?.hostedOn === host,
        ),
      ).toHaveLength(3);
      const replay = replayEvents(
        state,
        after.eventLog.slice(state.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(hashState(replay.state)).toBe(hashState(after));
      const offered = buildMatchPlayerOffer(getPlayerView(pending, "runner"));
      const choice = offered.pendingChoice!;
      const submission = {
        matchId: pending.matchId,
        side: "runner" as const,
        actionId: offered.legalActions.find((a) => a.type === "resolve_choice")!
          .actionId,
        clientKnownStateVersion: pending.stateVersion,
        clientKnownMatchVersion: pending.stateVersion,
        idempotencyKey: "replace-installer-2",
        selectedChoices: {
          choiceId: choice.choiceId,
          selectedOptionIds: [
            choice.options.find((o) => o.value === installer)!.id,
          ],
        },
      };
      const matched = applyMatchActionOffer(pending, submission);
      if (!matched.ok) throw Error(matched.error.message);
      expect(hashState(matched.state)).toBe(hashState(after));
      expect(applyMatchActionOffer(matched.state, submission)).toMatchObject({
        ok: false,
        error: { code: "ERR_STALE_STATE" },
      });
      const next = structuredClone(after);
      next.runner.clicks = 1;
      const nextGuest = moveRunnerCardCopyToGrip(next, 213);
      const nested = apply(
        next,
        "runner",
        (a) => a.source === nextGuest && a.payload?.hostOnCardId === source,
      );
      expect(nested.cardInstances[nextGuest]?.hostedOn).toBe(source);
      expect(nested.runner.memoryUsed).toBe(1);
    },
  );

  it("keeps a full 4/4 rig and two full daemons separate in the general choice", () => {
    let start = structuredClone(state);
    start.runner.memoryLimit = 4;
    start.runner.clicks = 6;
    start.runner.credits = 40;
    const install = (definitionId: number, destination?: string) => {
      const id = moveRunnerCardCopyToGrip(start, definitionId);
      start = apply(
        start,
        "runner",
        (a) =>
          a.type === "install_card" &&
          a.source === id &&
          !a.payload?.runnerProgramTrashBeforeInstall &&
          a.payload?.hostOnCardId === destination,
      );
      return id;
    };
    const afreet = install(213);
    install(257, afreet);
    const sibling = install(226, afreet);
    install(257);
    expect(start.runner.memoryUsed).toBe(4);
    const pending = apply(
      start,
      "runner",
      (a) =>
        a.source === source &&
        a.payload?.runnerProgramTrashBeforeInstall === true &&
        !a.payload.hostOnCardId,
    );
    const view = buildMatchPlayerOffer(getPlayerView(pending, "runner"));
    const choice = view.pendingChoice!;
    const info = (...ids: string[]) =>
      fieldCardChoiceInfo(
        choice,
        ids.map((id) => choice.options.find((o) => o.value === id)!.id),
        "de",
        {
          281: { title: "Succubus", displayTitle: "Sukkubus" },
          213: { title: "Afreet", displayTitle: "Afrit" },
        },
        view,
      );
    expect(info(installer)).toMatchObject({
      title: "Sukkubus installieren",
      prompt: "Programmtausch in Sukkubus",
      counterLabel: "1/1 MU gewählt. Auswahl bestätigen?",
      canSubmit: true,
    });
    expect(info(sibling).prompt).toContain("Afrit");
    expect(info(installer, sibling).canSubmit).toBe(false);
    expect(() =>
      applyChoices(pending, "runner", [`card_${installer}`, `card_${sibling}`]),
    ).toThrow(/MU/);
    const after = applyChoices(pending, "runner", [`card_${installer}`]);
    expect(after.cardInstances[source]!.hostedOn).toBe(host);
    expect(after.cardInstances[sibling]!.hostedOn).toBe(afreet);
    expect(after.runner.memoryUsed).toBe(4);
    for (const side of ["runner", "corp"] as const) {
      const event = getPlayerView(after, side).publicEvents.at(-1)!;
      expect(event.publicPayload.hostDefinitionId).toBe(281);
    }
  });

  it.each([false, true])(
    "requires two guests for two MU with a preselected host %s",
    (hosted) => {
      const start = structuredClone(state);
      // The unbound offer needs one more rig MU, but the full host needs two.
      start.runner.memoryLimit = hosted ? 4 : 2;
      start.runner.credits = 30;
      const target = moveRunnerCardCopyToGrip(start, 257);
      const pending = apply(
        start,
        "runner",
        (a) =>
          a.source === target &&
          a.payload?.hostOnCardId === (hosted ? host : undefined) &&
          a.payload?.runnerProgramTrashBeforeInstall === true,
      );
      const view = buildMatchPlayerOffer(getPlayerView(pending, "runner"));
      const choice = view.pendingChoice!;
      const ids = [installer, other].map(
        (id) => choice.options.find((o) => o.value === id)!.id,
      );
      expect(
        fieldCardChoiceInfo(choice, ids.slice(0, 1), "de", presentations, view),
      ).toMatchObject({
        title: "Newsgroup Filter installieren",
        counterLabel: "1/2 MU gewählt. Noch 1 MU freimachen.",
        canSubmit: false,
      });
      expect(
        fieldCardChoiceInfo(choice, ids, "de", presentations, view).canSubmit,
      ).toBe(true);
      const options = [installer, other].map(
        (id) => pending.pendingChoice!.options.find((o) => o.value === id)!.id,
      );
      expect(() =>
        applyChoices(pending, "runner", options.slice(0, 1)),
      ).toThrow(/MU/);
      const result = applyChoices(pending, "runner", options);
      expect(result.cardInstances[target]?.hostedOn).toBe(host);
      expect(result.runner.memoryUsed).toBe(1);
    },
  );

  it.each(
    APP_LOCALES.flatMap((locale) =>
      [false, true].map((hosted) => ({ locale, hosted })),
    ),
  )(
    "renders the host menu and both chronicles in $locale with a preselected host $hosted",
    ({ locale, hosted }) => {
      const pending = open(hosted);
      const after = applyChoices(pending, "runner", [`card_${installer}`]);
      const render = (child: React.ReactNode) =>
        renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="UTC"
          >
            <CatalogCardPresentationsProvider value={presentations}>
              {child}
            </CatalogCardPresentationsProvider>
          </IntlProvider>,
        );
      for (const view of [native, buildMatchPlayerOffer(native)]) {
        expect(render(<Menu view={view} source={source} />)).toContain(
          actionPresentationText(locale, "choiceReplaceOnHost", {
            target: "Succubus",
          }),
        );
      }
      const offered = buildMatchPlayerOffer(getPlayerView(pending, "runner"));
      const choice = offered.pendingChoice!;
      const field = render(
        <FieldCardChoicePanel
          view={offered}
          choice={choice}
          action={
            offered.legalActions.find((a) => a.type === "resolve_choice")!
          }
          selected={[choice.options.find((o) => o.value === installer)!.id]}
          disabled={false}
          highlighted={false}
          onClear={() => {}}
          onChoiceOptions={() => {}}
        />,
      );
      expect(field).toContain(
        actionPresentationText(locale, "choiceInstallProgram", {
          program: "Succubus",
        }),
      );
      expect(field).toContain(
        actionPresentationText(locale, "choiceHostMemory", {
          target: "Succubus",
        }),
      );
      expect(field).not.toMatch(
        /disabled=""[^>]*data-testid="field-card-choice-submit"/,
      );
      expect(field).toContain("1/1");
      expect(field).toContain(
        actionPresentationText(locale, "choiceConfirmMemory"),
      );
      for (const side of ["runner", "corp"] as const) {
        const events = getPlayerView(after, side).publicEvents.slice(-2);
        expect(events[0]!.publicPayload.hostDefinitionId).toBe(
          hosted ? 281 : undefined,
        );
        expect(events[1]!.publicPayload.hostDefinitionId).toBe(281);
        for (const count of [1, 2]) {
          const html = render(
            <ChroniclePanel
              events={events.slice(0, count)}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={presentations}
              displayMode="text-card"
              detailMode="simple"
              cardLanguage="en"
              onFocusCard={() => {}}
            />,
          );
          expect(html.match(/class="chronicleEntry /g)).toHaveLength(1);
          const text = markupText(html);
          expect(text).toContain("Succubus");
          if (count === 2) {
            expect(text).toContain(title);
            expect(text).toContain(
              {
                de: "Succubus in Succubus installiert",
                en: "installed Succubus on Succubus",
                fr: "installé Succubus sur Succubus",
              }[locale],
            );
          } else if (hosted) {
            expect(text.match(/Succubus/g)?.length).toBeGreaterThanOrEqual(2);
            expect(text).toContain(
              {
                de: "Programme in Succubus zum Trashen",
                en: "programs to trash on Succubus",
                fr: "programmes à effacer sur Succubus",
              }[locale],
            );
          } else {
            expect(text).toContain(
              {
                de: "zuerst muss MU freigemacht werden",
                en: "MU must be freed first",
                fr: "des UM doivent",
              }[locale],
            );
          }
        }
      }
    },
  );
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
        expect(after.cardInstances[inner]!.hostedOn).toBe(outer);
        expect(after.cardInstances[breaker]!.hostedOn).toBe(inner);
        const refs = [outer, inner, breaker].map(id => side === "runner" ? id : publicInstallationOf(after, id));
        expect(new Set(refs).size).toBe(3);
        expect(rig.find(c => c.instanceId === refs[1])?.hostedOn).toBe(refs[0]);
        expect(rig.find(c => c.instanceId === refs[2])?.hostedOn).toBe(refs[1]);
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
              hostCard={rig.find((c) => c.instanceId === refs[0])!}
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
        for (const id of refs)
          expect(html.split(`data-copy="${id}"`)).toHaveLength(2);
        expect(markupText(html)).toContain(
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
