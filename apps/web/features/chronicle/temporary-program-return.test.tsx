import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { expect, it } from "vitest";
import {
  endTemporaryTurn,
  installOnHost,
  temporaryProgramInstall,
} from "../../../../packages/engine/src/test-fixtures/temporary-program-install";
import { presentation } from "../../test-utils/chronicle-run-start";

it.each(["stack", "heap"] as const)(
  "shows Sneak Preview from %s, the returned host and the actual guest trash",
  (origin) => {
    const { installed, target, guest } = temporaryProgramInstall(origin);
    const hosted = installOnHost(installed, guest, target);
    const returned = endTemporaryTurn(hosted);
    const plain = endTemporaryTurn(installed);
    const cards = listPublicCardViews();
    for (const locale of ["de", "en", "fr"] as const) {
      for (const side of ["corp", "runner"] as const) {
        const { render, cardPresentationsById: titles } = presentation(cards, locale, side);
        const text = (state: typeof returned) =>
          render(getPlayerView(state, side).publicEvents.slice(-1), "full");
        const preview = text(installed);
        expect(preview).toContain(titles[322]!.title);
        expect(preview).toContain(titles[213]!.title);
        expect(preview).toContain({
          stack: { de: "aus dem Stack", en: "from the Stack", fr: "depuis la Pile" },
          heap: { de: "aus der Ablage", en: "from the Heap", fr: "depuis le Tas" },
        }[origin][locale]);
        const installation = text(hosted);
        expect(installation).toContain(titles[213]!.title);
        expect(installation).toContain(titles[591]!.title);
        const end = text(returned);
        expect(end).toContain(titles[213]!.title);
        expect(end).toContain(titles[591]!.title);
        expect(end).toMatch({
          de: /auf die Hand zurückgenommen/,
          en: /from the rig to hand/,
          fr: /de la station vers la main/,
        }[locale]);
        const trash = {
          de: /als gehostetes Programm getrasht/,
          en: /was trashed when its host left play/,
          fr: /effacé au départ de son hôte/,
        }[locale];
        expect(end).toMatch(trash);
        expect(text(plain)).not.toMatch(trash);
      }
    }
  },
);
