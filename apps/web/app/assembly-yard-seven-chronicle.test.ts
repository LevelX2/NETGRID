import { testCardTitle } from "../../../tests/fixtures/card-title";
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
          expect(shouldSuppressChronicleEventItem(e)).toBe(false);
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

it.each(["de", "en", "fr"] as const)(
  "reports pending and completed draw replacement in %s from both sides",
  (locale) => {
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (e) => {
        throw e;
      },
    }) as unknown as ChronicleTranslate;
    const f = fixture([672], true);
    let state = chooseInstall(
      apply(f.state, activation(f.state, f.source)),
      f.targets[0],
    );
    const pending = state;
    state = apply(
      state,
      offered(state, "corp", (a) => a.type === "resolve_choice"),
      {
        choiceId: state.pendingChoice!.choiceId,
        selectedOptionIds: [state.pendingChoice!.options[0]!.id],
      },
    );
    const presentations = {
      707: { title: testCardTitle(707, locale) },
    };
    for (const side of ["corp", "runner"] as const) {
      for (const [s, status] of [
        [pending, "upgradeBuildDrawing"],
        [state, "upgradeBuildComplete"],
      ] as const) {
        const event = getPlayerView(s, side).publicEvents.at(-1)!;
        expect(shouldSuppressChronicleEventItem(event)).toBe(false);
        expect(
          formatChronicleEvent(event, side, {
            translate,
            cardPresentationsById: presentations,
          }).title,
        ).toBe(
          translate("details." + status, {
            subject: translate(side === "corp" ? "actor.you" : "actor.corp"),
            source: presentations[707].title,
            server: locale === "fr" ? "QG" : "HQ",
            count: 1,
            credits: 0,
            amount: status === "upgradeBuildComplete" ? 1 : 0,
          }),
        );
      }
    }
  },
);
