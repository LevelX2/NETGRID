import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { CopyX, Eye } from "lucide-react";
import { describe, expect, it, vi } from "vitest";
import { ChronicleEntry } from "./ChronicleEntry";
import type { ChronicleItem } from "./chronicle";
import en from "../../messages/en.json";

vi.mock("lucide-react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("lucide-react")>()),
  CopyX: vi.fn(() => null),
  Eye: vi.fn(() => null),
}));

describe("ChronicleEntry", () => {
  it("renders the discard glyph instead of the hidden-information eye", () => {
    // Synthetic presentation inputs: public discard count and a generic
    // redacted event, with no concealed card identity passed to the renderer.
    const hidden: ChronicleItem = {
      id: "redacted-entry",
      category: "hidden",
      visibility: "redacted",
      importance: "normal",
      title: "Hidden information",
      groupLabel: "Hidden",
      chips: [],
      cardDetailLines: [],
    };
    const render = (item: ChronicleItem) =>
      renderToStaticMarkup(
        createElement(IntlProvider, {
          locale: "en",
          messages: en,
          timeZone: "UTC",
          children: createElement(ChronicleEntry, {
            item,
            card: null,
            displayMode: "text-card",
            detailMode: "simple",
            groupKind: "neutral",
            onFocusCard: () => {},
          }),
        }),
      );
    vi.clearAllMocks();
    render({ ...hidden, icon: "discard", title: "Discarded 1 card" });
    expect(CopyX).toHaveBeenCalled();
    expect(Eye).not.toHaveBeenCalled();
    vi.clearAllMocks();
    render(hidden);
    expect(Eye).toHaveBeenCalled();
    expect(CopyX).not.toHaveBeenCalled();
  });
});
