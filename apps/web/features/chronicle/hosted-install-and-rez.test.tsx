import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { expect, it } from "vitest";
import { boardCardActionLabel } from "../../app/action-board/card-menu";
import { presentation } from "../../test-utils/chronicle-run-start";
import {
  daemonInstall,
  pavitRun,
} from "../../../../packages/engine/src/test-fixtures/hosted-install-and-fort";
import {
  apply,
  applyChoices,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  scrapEaterAtTurnEnd,
  choose,
} from "../../../../tests/chrysalid-matrix/sympathetic-vibrations/fixture";

it("distinguishes hosted targets and reports each rez and private choice in both views", () => {
  const { state, host, widow, morph, targets } = daemonInstall();
  const view = getPlayerView(state, "runner");
  const installed = apply(
    state,
    "runner",
    (a) =>
      a.source === widow &&
      a.payload?.hostOnCardId === host &&
      a.payload?.selectedCardId === targets[1],
  );
  const breaker = apply(
    state,
    "runner",
    (a) =>
      a.source === morph &&
      a.payload?.hostOnCardId === host &&
      a.payload?.selectedSubtype === "wall",
  );
  const { declared, pavit, asset } = pavitRun();
  const window = apply(declared, "runner", (a) => a.type === "continue_run");
  const replaced = apply(
    window,
    "corp",
    (a) => a.type === "rez_card" && a.source === pavit,
  );
  const resolved = applyChoices(replaced, "corp", ["card_" + asset]);
  const { end, candidates } = scrapEaterAtTurnEnd();
  const opened = choose(end, "rez:fixed");
  const hosted = applyChoices(opened, "corp", ["card_" + candidates[0]]);
  const declined = choose(hosted, "decline");
  const cards = listPublicCardViews();
  for (const locale of ["de", "en", "fr"] as const) {
    const byId = Object.fromEntries(
      cards.map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const menu = view.legalActions
      .filter(
        (a) =>
          a.payload?.hostOnCardId === host &&
          (a.source === widow || a.source === morph),
      )
      .map((a) => boardCardActionLabel(view, a, byId, locale));
    expect(new Set(menu).size).toBe(5);
    for (const label of menu) {
      expect(label).toContain(byId[213]!.title);
      expect(label).not.toContain(byId[138]!.title);
      expect(label).not.toContain(byId[150]!.title);
    }
    for (const variant of ["ICE 1", "ICE 2", "Wall", "Sentry", "Code Gate"])
      expect(menu.some((label) => label.includes(variant))).toBe(true);
    const revealed = structuredClone(state);
    revealed.cardInstances[targets[0]!]!.rezzed = true;
    revealed.cardInstances[targets[0]!]!.faceup = true;
    const known = getPlayerView(revealed, "runner");
    const knownAction = known.legalActions.find(
      (a) =>
        a.source === widow &&
        a.payload?.hostOnCardId === host &&
        a.payload.selectedTargetIcePosition === 1,
    )!;
    expect(boardCardActionLabel(known, knownAction, byId, locale)).toContain(
      byId[457]!.title,
    );
    for (const side of ["runner", "corp"] as const) {
      const { render, cardPresentationsById: titles } = presentation(
        cards,
        locale,
        side,
      );
      const text = (stage: typeof state) =>
        render(getPlayerView(stage, side).publicEvents.slice(-1), "full");
      const installText = text(installed);
      for (const term of [
        titles[138]!.title,
        titles[213]!.title,
        "9",
        locale === "fr" ? "glace 2" : "ICE 2",
      ])
        expect(installText).toContain(term);
      for (const secret of [
        titles[449]!.title,
        titles[457]!.title,
        ...targets,
      ]) {
        expect(menu.join(" ")).not.toContain(secret);
        expect(installText).not.toContain(secret);
      }
      for (const term of [
        titles[150]!.title,
        titles[213]!.title,
        "10",
        locale === "fr" ? "mur" : "Wall",
      ])
        expect(text(breaker)).toContain(term);
      const openedFort = text(replaced);
      expect(openedFort).toMatch(
        /Ersatzkarte|replacement card|carte de remplacement/,
      );
      expect(openedFort.match(/2 (?:[Cc]redits|crédits)/gu)).toHaveLength(1);
      const result = text(resolved);
      expect(result).toMatch(/installiert|installs|installe/);
      for (const message of [openedFort, result]) {
        expect(message).toContain(titles[127]!.title);
        expect(message).toContain(
          locale === "fr" ? "Serveur distant 1" : "Remote 1",
        );
        for (const secret of [titles[594]!.title, titles[606]!.title, asset])
          expect(message).not.toContain(secret);
      }
      for (const stage of [opened, hosted, declined]) {
        const message = text(stage);
        expect(message).toContain(titles[1070]!.title);
        expect(message).toContain(titles[1319]!.title);
        expect(message).toContain(
          (locale === "fr" ? "glace " : "ICE ") + (stage === opened ? 1 : 2),
        );
        for (const id of candidates) expect(message).not.toContain(id);
      }
      expect(text(opened)).toContain("0 ");
      expect(text(opened)).toContain("Archiv");
      expect(text(hosted)).toMatch(/1 ICE|une glace/);
      expect(text(declined)).toMatch(/derezzt gelassen|derezzed|dérézzée/);
    }
  }
});
