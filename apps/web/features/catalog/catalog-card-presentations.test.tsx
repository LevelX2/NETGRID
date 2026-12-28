import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { describe, expect, it } from "vitest";

import {
  publicCardPresentation,
  publicCardTitle,
} from "../../app/public-card-presentation";
import {
  CatalogCardPresentationsProvider,
  catalogCardPresentationsFor,
  useCatalogCardPresentations,
} from "./catalog-card-presentations";

describe("catalog card presentations", () => {
  it("projects sanitized titles and set IDs with their catalog identities", () => {
    const sourceRows = [
      {
        catalogCardId: 587,
        title: "Runner Identity",
        type: "identity",
        setId: "originalset-v1",
        rulesText: "must not cross the presentation boundary",
      },
      {
        catalogCardId: 597,
        title: "Simple Fracter",
        type: "program",
        setId: "maintenance-window",
        rarity: { code: "rare", sourceId: "private source metadata" },
        engine: { hidden: true },
      },
      {
        catalogCardId: 42,
        title: "Gypsy™ Schedule Analyzer",
        type: "hardware",
        setId: "originalset-v1",
        planningAnnotations: { hidden: true },
      },
    ];
    const presentations = catalogCardPresentationsFor(sourceRows);

    expect(Object.keys(presentations).sort()).toEqual(["42", "587", "597"]);
    for (const card of Object.values(presentations)) {
      expect(card).not.toHaveProperty("rulesText");
      expect(card).not.toHaveProperty("engine");
      expect(card).not.toHaveProperty("planningAnnotations");
      expect(card).not.toHaveProperty("rarity");
    }
    expect(presentations).toMatchObject({
      587: {
        title: "Runner Identity",
        type: "identity",
        setId: "originalset-v1",
      },
      597: {
        title: "Simple Fracter",
        type: "program",
        setId: "maintenance-window",
        rarityCode: "rare",
      },
      42: {
        title: "Gypsy™ Schedule Analyzer",
        type: "hardware",
        setId: "originalset-v1",
      },
    });
  });

  it("keeps migrated cards fail-closed without the injected DTO", () => {
    expect(publicCardTitle(597)).toBeUndefined();
    expect(publicCardPresentation(597)).toBeUndefined();
    expect(
      publicCardTitle(42),
    ).toBeUndefined();
    expect(
      publicCardPresentation(42),
    ).toBeUndefined();
    expect(
      publicCardTitle(597, {
        597: { title: "Simple Fracter", type: "program" },
      }),
    ).toBe("Simple Fracter");
    expect(
      publicCardTitle(42, {
        42: {
          title: "Gypsy™ Schedule Analyzer",
          type: "hardware",
        },
      }),
    ).toBe("Gypsy™ Schedule Analyzer");
  });

  it("makes an asynchronously replaceable DTO value visible to components", () => {
    function Probe() {
      const presentations = useCatalogCardPresentations();
      return createElement(
        "span",
        null,
        publicCardTitle(597, presentations),
      );
    }

    expect(renderToStaticMarkup(createElement(Probe)).replace(/<[^>]+>/g, "")).toBe("");
    expect(
      renderToStaticMarkup(
        createElement(CatalogCardPresentationsProvider, {
          value: {
            597: {
              title: "Simple Fracter",
              type: "program",
            },
          },
          children: createElement(Probe),
        }),
      ).replace(/<[^>]+>/g, ""),
    ).toBe("Simple Fracter");
  });
});
