import { describe, expect, it } from "vitest";
import { createRuntimeCardsById } from "@netgrid/catalog";
import {
  createPrivateCardImagePackTemplate,
  parseCardImageMappingCsv,
} from "@netgrid/card-images";
import { catalogPrintings, scanSet, sets } from "./catalog";
import { openPackage } from "./pack-files";
import { validatePackage } from "./validate";

describe("local IMG07 imports", () => {
  const cards = Object.values(createRuntimeCardsById());
  it.each(sets)(
    "binds $name to the same printing IDs in the same order as the package builder",
    (set) => {
      const rows = parseCardImageMappingCsv(
        createPrivateCardImagePackTemplate(set.profile, cards),
        cards,
      );
      expect(catalogPrintings(set.id)).toEqual(
        rows.map((row) => row.printingId),
      );
    },
  );
  it.each(["c", "r"])(
    "recognizes Chrysalid Matrix printings for side %s",
    (side) => {
      const first = "chrysalid_matrix_cm-" + side + "001";
      const last = "chrysalid_matrix_cm-" + side + "037";
      expect(catalogPrintings("chrysalid-matrix")).toEqual(
        expect.arrayContaining([first, last]),
      );
    },
  );
  it("keeps all other sets on NETGRID even for a hand-crafted manifest", async () => {
    const other = cards.filter(
      (card) => !sets.some((set) => set.id === card.setId),
    );
    expect(other.length).toBeGreaterThan(0);
    expect(other.filter((card) => scanSet(card.printingId))).toEqual([]);
    const data = new TextEncoder().encode(
      JSON.stringify({ setId: "maintenance-window" }),
    );
    await expect(
      validatePackage(
        new Map([
          [
            "netgrid-card-image-pack.json",
            { size: data.length, read: async () => data },
          ],
        ]),
      ),
    ).rejects.toMatchObject({ reason: "unsupported" });
  });
  function member(path: string) {
    return Object.defineProperty(
      new File(["x"], "image.png"),
      "webkitRelativePath",
      { value: path },
    );
  }
  it.each([
    "../images/x.png",
    "images/../x.png",
    "images/nested/x.png",
    "images/x.svg",
    "images/a\\x.png",
  ])(
    "rejects foreign paths and content types before reading %s",
    async (path) => {
      await expect(openPackage([member("set/" + path)])).rejects.toMatchObject({
        reason: "invalid",
      });
    },
  );
  it("rejects duplicate names and mixed directory roots", async () => {
    const first = member("set/images/x.png");
    await expect(openPackage([first, first])).rejects.toMatchObject({
      reason: "invalid",
    });
    await expect(
      openPackage([first, member("other/images/y.png")]),
    ).rejects.toMatchObject({ reason: "invalid" });
  });
});
