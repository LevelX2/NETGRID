import { accessibleCreditText, markupText } from "../test-utils/markup";
import { createTranslator } from "use-intl/core";
import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { install, swap } from "../../../tests/maintenance-window/kestrel-m-2/fixture";
import {
  apply,
  applyChoice,
  moveRunnerCardToGrip,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  programReserveFixture,
  installReserveSource,
  runToReserveChoice,
  finishReserveRun,
  nextRunnerTurn,
} from "../../../packages/engine/src/test-fixtures/program-reserve-fixture";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { SparePartBoard } from "../features/game-board/spare-part-board.fixture";
import {
  boardCardActionLabel,
  choiceOptionPresentationLabel,
  choicePromptPresentationLabel,
} from "./action-board-ui";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
const messages = { de, en, fr };
it.each(["de", "en", "fr"] as const)(
  "renders native and numbered choices and every public lifecycle result in %s",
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
    for (const mode of ["decline", "install", "free", "return", "replace"] as const) {
      const replace = mode === "return" || mode === "replace";
      const definition = mode === "free" ? 226 : 227;
      const f = programReserveFixture(
        definition,
        replace ? [{ id: 220, quantity: 3 }] : [],
      );
      let state = installReserveSource(f.state, f.source);
      state = runToReserveChoice(state);
      for (const view of [
        getPlayerView(state, "runner"),
        buildMatchPlayerOffer(getPlayerView(state, "runner")),
      ]) {
        const choice = view.pendingChoice!;
        const labels = choice.options.map((o) =>
          choiceOptionPresentationLabel(choice, o, locale, titles, view),
        );
        expect(labels[0]).toContain(titles[definition]!.title);
        expect(labels[0]).toContain(
          { de: "Ersatzteil", en: "spare part", fr: "pièce de rechange" }[
            locale
          ],
        );
        expect(labels[1]).not.toMatch(/missing|decline/);
        expect(choicePromptPresentationLabel(choice, locale)).toContain(
          { de: "späteren Zug", en: "later turn", fr: "prochain tour" }[locale],
        );
      }
      const snapshots = [state];
      state = applyChoice(
        state,
        "runner",
        mode === "decline" ? "decline" : f.target,
      );
      snapshots.push(state);
      if (mode === "decline") {
        expect(state.runner.heap).toContain(f.target);
        expect(state.cardInstances[f.target]!.programReserve).toBeUndefined();
      }
      if (mode !== "decline") {
        expect(state.runner.heap).not.toContain(f.target);
        expect(state.cardInstances[f.target]!.programReserve?.sourceCardId).toBe(f.source);
        expect(state.runner.rig.programs).not.toContain(f.target);
        state = nextRunnerTurn(finishReserveRun(state));
        const view = getPlayerView(state, "runner");
        for (const shown of [view, buildMatchPlayerOffer(view)]) {
          const install = shown.legalActions.find(
            (a) => a.type === "install_card" && a.source === f.target,
          )!;
          expect(install).toBeDefined();
          expect(install.costs.reduce((n, c) => n + (c.credits ?? 0), 0)).toBe(
            mode === "free" ? 0 : 5,
          );
          expect(install.costs.reduce((n, c) => n + (c.clicks ?? 0), 0)).toBe(
            1,
          );
          const installLabel = boardCardActionLabel(
            shown,
            install,
            titles,
            locale,
          );
          expect(installLabel.toLocaleLowerCase(locale)).toContain(
            { de: "installieren", en: "install", fr: "installer" }[locale],
          );
          expect(installLabel).not.toContain(titles[definition]!.title);
          for (const compact of [false, true]) {
            const board = renderToStaticMarkup(
              <IntlProvider
                locale={locale}
                messages={messages[locale]}
                timeZone="UTC"
              >
                <SparePartBoard
                  view={shown}
                  selected={f.target}
                  compact={compact}
                />
              </IntlProvider>,
            );
            expect(board).not.toContain("special-zones");
            expect(board).toContain(`data-host-card-id="${f.source}"`);
            expect(board).toContain(
              { de: "Ersatzteil", en: "Spare part", fr: "Pièce de rechange" }[
                locale
              ],
            );
          }
        }
        if (replace) {
          for (const [id, card] of Object.entries(state.cardInstances).filter(
            ([, c]) => c.definitionId === 220,
          )) {
            removeFromAllZones(state, id);
            state.runner.rig.programs.push(id);
            Object.assign(card, {
              faceup: true,
              rezzed: true,
              zone: { side: "runner", zone: "rig" },
            });
          }
          state.runner.memoryUsed = 4;
          const other = mode === "return" ? moveRunnerCardToGrip(state, 264) : f.target;
          state = apply(
            state,
            "runner",
            (a) =>
              a.type === "install_card" &&
              a.source === other &&
              a.payload?.runnerProgramTrashBeforeInstall === true,
          );
          state = applyChoice(state, "runner", `card_${f.source}`);
          expect(state.runner.rig.programs).toContain(other);
          expect(state.runner.heap).toContain(f.source);
          expect(state.runner.heap.includes(f.target)).toBe(mode === "return");
          expect(state.cardInstances[f.target]!.programReserve).toBeUndefined();
        } else {
          const credits = state.runner.credits;
          const clicks = state.runner.clicks;
          state = apply(
            state,
            "runner",
            (a) =>
              a.type === "install_card" &&
              a.source === f.target &&
              !a.payload?.runnerProgramTrashBeforeInstall,
          );
          expect(state.runner.credits).toBe(credits - (mode === "free" ? 0 : 5));
          expect(state.runner.clicks).toBe(clicks - 1);
          expect(state.runner.rig.programs).toContain(f.target);
          expect(state.cardInstances[f.target]!.programReserve).toBeUndefined();
        }
        snapshots.push(state);
      }
      for (const snapshot of snapshots)
        for (const side of ["runner", "corp"] as const) {
          const view = getPlayerView(snapshot, side);
          const events = view.publicEvents.slice(f.state.eventLog.length);
          const board = renderToStaticMarkup(
            <IntlProvider
              locale={locale}
              messages={messages[locale]}
              timeZone="UTC"
            >
              <SparePartBoard view={view} selected={f.target} />
            </IntlProvider>,
          );
          const reserved = mode !== "decline" && snapshot === snapshots[1];
          expect(board.includes(messages[locale].Cards.sparePart)).toBe(
            reserved,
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
          if (snapshot === snapshots.at(-1) && mode !== "decline") {
            const visible = accessibleCreditText(html);
            const cost = mode === "free" ? 0 : mode === "return" ? 7 : 5;
            const price = t("details.installCost", { total: cost }).replace(/\.$/u, "");
            expect(visible.split(price)).toHaveLength(mode === "return" ? 2 : 1);
            if (replace) {
              const cards = titles[1221]!.title;
              const trash = mode === "return"
                ? t("details.programInstalledAfterTrash", {
                    subject: "",
                    program: titles[264]!.title, cards,
                  })
                : t("details.muTrashed", { count: 1, cards });
              const phrase = trash.replace(/^\s*:\s*/u, "").replace(/\.$/u, "");
              expect(visible.toLocaleLowerCase(locale).split(phrase.toLocaleLowerCase(locale)),
                mode).toHaveLength(2);
            }
          }
          expect(text).toContain(titles[1221]!.title);
          expect(text).not.toMatch(
            /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved|missing|undefined/,
          );
          for (const event of events)
            for (const change of event.publicPayload.programReserveChanges ??
              []) {
              expect(change.sourceDefinitionId).toBe(1221);
              if (["prepared", "installed", "returned"].includes(change.status)) expect(change.targetDefinitionId).toBe(definition);
              if (change.status === "installed") expect(change.credits).toBe(mode === "free" ? 0 : 5);
              if (change.status === "opened" && snapshot !== snapshots[0]) {
                expect(text).not.toContain(
                  t("details.programReserve_opened", {
                    source: titles[1221]!.title,
                  }).slice(0, -1),
                );
                continue;
              }
              expect(text).toContain(
                t(`details.programReserve_${change.status}`, {
                  source: titles[1221]!.title,
                  ...(change.targetDefinitionId
                    ? { target: titles[change.targetDefinitionId]!.title }
                    : {}),
                  ...(change.credits === undefined
                    ? {}
                    : { credits: change.credits }),
                })
                  .slice(0, -1)
                  .replace(/ (Credits|credits|crédits)/g, ""),
              );
            }
        }
    }
  },
);

it("keeps a reserve returned at the opening of a swap before and after the MU choice", () => {
  const f = programReserveFixture(227, [716, 226, 266].map(id => ({ id, quantity: 1 })));
  let state = installReserveSource(f.state, f.source);
  state = applyChoice(runToReserveChoice(state), "runner", f.target);
  state = nextRunnerTurn(finishReserveRun(state));
  const source = moveRunnerCardToGrip(state, 716);
  state = install(state, source);
  const old = moveRunnerCardToGrip(state, 226);
  state = install(state, old);
  const target = moveRunnerCardToGrip(state, 266);
  const pending = swap(state, source, f.source, target, a =>
    a.payload?.runnerProgramTrashBeforeInstall === true);
  expect(pending.runner.heap).toContain(f.target);
  const result = applyChoice(pending, "runner", `card_${old}`);
  expect(result.runner.rig.programs).toContain(target);
  for (const locale of ["de", "en", "fr"] as const) {
    const titles = Object.fromEntries(listPublicCardViews().map(c =>
      [c.cardDefinitionId, { title: c.localizations?.[locale]?.title ?? c.title }]));
    for (const side of ["runner", "corp"] as const)
      for (const snapshot of [pending, result]) {
        const events = getPlayerView(snapshot, side).publicEvents.slice(state.eventLog.length);
        const text = accessibleCreditText(renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC">
            <ChroniclePanel events={events} side={side} cardDetailsById={{}}
              cardPresentationsById={titles} displayMode="text-card" detailMode="simple"
              cardLanguage={locale} onFocusCard={() => {}} />
          </IntlProvider>,
        ));
        for (const id of [716, 227]) expect(text.split(titles[id]!.title)).toHaveLength(2);
        for (const id of [226, 266])
          expect(text.split(titles[id]!.title)).toHaveLength(snapshot === pending ? 1 : 2);
      }
  }
});
