import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
import { testCardTitle } from "../../../tests/fixtures/card-title";
import { presentation } from "../test-utils/chronicle-run-start";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { createTranslator } from "use-intl/core";
import { expect, it } from "vitest";
import {
  fixture,
  activation,
  apply,
  chooseInstall,
  offered,
} from "../../../tests/maintenance-window/assembly-yard-seven/fixture";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import {
  formatChronicleEvent,
  shouldSuppressChronicleEventItem,
  type ChronicleTranslate,
} from "./chronicle";
import {
  choicePromptPresentationLabel,
  choiceOptionPresentationLabel,
  boardCardActionLabel,
} from "./action-board-ui";
const messages = { de, en, fr };

it.each(["de", "en", "fr"] as const)(
  "renders native first/second choices and one/two installs in %s without private titles",
  (locale) => {
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (e) => {
        throw e;
      },
    }) as unknown as ChronicleTranslate;
    const presentations = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const count of [1, 2]) {
      const f = fixture();
      const label = boardCardActionLabel(
        getPlayerView(f.state, "corp"),
        activation(f.state, f.source),
        presentations,
        locale,
      );
      expect(label).not.toContain(presentations[707]!.title);
      let state = apply(f.state, activation(f.state, f.source));
      const first = getPlayerView(state, "corp").pendingChoice!;
      expect(getPlayerView(state, "runner").pendingChoice).toBeUndefined();
      expect(choicePromptPresentationLabel(first, locale)).not.toMatch(
        /missing|corp_hq_upgrade/,
      );
      const option = first.options.find(
        (o) => o.value === f.targets[0] && o.metadata?.targetServerId === "hq",
      )!;
      expect(
        choiceOptionPresentationLabel(first, option, locale, presentations),
      ).toContain(presentations[672]!.title);
      state = chooseInstall(state, f.targets[0]);
      expect(state.corp.servers.find((s) => s.id === "hq")?.root).toContain(
        f.targets[0],
      );
      expect(state.corp.hq).toContain(f.targets[1]);
      const second = getPlayerView(state, "corp").pendingChoice!;
      expect(getPlayerView(state, "runner").pendingChoice).toBeUndefined();
      expect(second.options.some((o) => o.value === f.targets[0])).toBe(false);
      expect(
        second.options.some(
          (o) =>
            o.value === f.targets[1] && o.metadata?.targetServerId === "hq",
        ),
      ).toBe(true);
      expect(choicePromptPresentationLabel(second, locale)).not.toBe(
        choicePromptPresentationLabel(first, locale),
      );
      state =
        count === 2 ? chooseInstall(state, f.targets[1]) : chooseInstall(state);
      const hq = state.corp.servers.find((s) => s.id === "hq")!;
      expect(hq.root).toContain(f.targets[0]);
      expect(hq.root.includes(f.targets[1]!)).toBe(count === 2);
      expect(state.corp.credits).toBe(f.state.corp.credits);
      expect(state.pendingChoice).toBeUndefined();
      const runnerHq = getPlayerView(state, "runner").servers.find(
        (s) => s.id === "hq",
      )!;
      expect(runnerHq.root.filter((c) => !c.known)).toHaveLength(count);
      for (const side of ["corp", "runner"] as const) {
        const events = getPlayerView(state, side).publicEvents.filter(
          (e) => e.stateVersionAfter > f.state.stateVersion,
        );
        const texts = events.map((e) => {
          expect(withChroniclePresentationForTest(e, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
          return formatChronicleEvent(e, side, {
            translate,
            cardPresentationsById: presentations,
          }).title;
        });
        const subject = translate(side === "corp" ? "actor.you" : "actor.corp");
        expect(texts[0]).toBe(
          translate("details.upgradeBuildChoice", {
            subject,
            source: presentations[707]!.title,
          }),
        );
        expect(texts.at(-1)).toBe(
          translate("details.upgradeBuildComplete", {
            subject,
            source: presentations[707]!.title,
            server: locale === "fr" ? "QG" : "HQ",
            count,
            credits: 0,
            amount: 1,
          }),
        );
        for (const id of f.targets)
          expect(JSON.stringify(events)).not.toContain(id);
        expect(texts.join(" ")).not.toContain(presentations[672]!.title);
        expect(texts.join(" ")).not.toContain(presentations[624]!.title);
      }
    }
  },
);

it.each((["de", "en", "fr"] as const).flatMap(locale =>
  [[672], [652], [652, 652]].map(upgrades => ({ locale, upgrades }))))(
  "reports pending and completed draw replacement in $locale for $upgrades from both sides",
  ({ locale, upgrades }) => {
    const cards = listPublicCardViews();
    const f = fixture(upgrades, true);
    let state = apply(f.state, activation(f.state, f.source));
    for (const id of f.targets) state = chooseInstall(state, id);
    const pending = state;
    const count = upgrades.length, credits = f.state.corp.credits - pending.corp.credits;
    expect(credits).toBe(upgrades.filter(id => id === 652).length);
    state = apply(
      state,
      offered(state, "corp", (a) => a.type === "resolve_choice"),
      {
        choiceId: state.pendingChoice!.choiceId,
        selectedOptionIds: [state.pendingChoice!.options[0]!.id],
      },
    );
    for (const side of ["corp", "runner"] as const) {
      const view = presentation(cards, locale, side), t = view.translate;
      const opened = getPlayerView(pending, side).publicEvents.at(-1)!;
      const completed = getPlayerView(state, side).publicEvents.at(-1)!;
      for (const event of [opened, completed]) expect(withChroniclePresentationForTest(event, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
      const subject = t(side === "corp" ? "actor.you" : "actor.corp");
      const source = testCardTitle(29, locale);
      const server = locale === "fr" ? "QG" : "HQ";
      const installation = t("details.upgradeBuildPlacement", {
        subject, source: testCardTitle(707, locale), server, count, credits,
      });
      const question = t("details.corpDrawPending", { source, count: 2 });
      const draw = t("details.strategicPlanning", {
        subject, count: 2, base: 1, net: 1, extra: t("details.drawFromSource", { amount: 1, source }),
      });
      expect(view.show(opened).title).toBe(installation + " " + question);
      expect(view.show(completed).title).toBe(installation + " · " + draw);
      const events = getPlayerView(state, side).publicEvents.slice(f.state.eventLog.length);
      const region = testCardTitle(652, locale);
      for (const mode of ["simple", "medium", "full"] as const) {
        const panel = view.render(events, mode);
        expect(panel).not.toContain(question);
        expect(panel.split(installation)).toHaveLength(2);
        expect(panel.split(draw)).toHaveLength(2);
        expect(panel).not.toContain(view.show(events[0]!).title);
        if (count === 2) expect(panel).not.toContain(view.show(events[1]!).title);
        const rez = t("details.automaticRezPaid", { source: region, server, amount: 1 });
        const archived = t("details.regionArchived", { card: region, source: region });
        expect(panel.split(rez)).toHaveLength(credits + 1);
        expect(panel.split(archived)).toHaveLength(count);
      }
      for (const mismatch of [{ upgradeBuildInstalledCount: count + 1 }, { upgradeBuildCreditsPaid: credits + 1 }]) {
        const other = { ...completed, publicPayload: { ...completed.publicPayload, ...mismatch } };
        expect(view.render([opened, other], "full")).toContain(question);
      }
      expect(() => view.show({ ...completed, publicPayload: { ...completed.publicPayload, upgradeBuildDrawCount: 2 } }))
        .toThrow("chronicle_draw_replacement_result_missing");
    }
  },
);
