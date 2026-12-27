import { afterEach, describe, expect, it, vi } from "vitest";
import { importDeck, exportDeck, type EditableDeck } from "@netgrid/decks";
import { standardDeckCatalogData } from "@netgrid/runtime-data/standard-decks";
import { firstBloodCatalog } from "@netgrid/runtime-data/first-blood";
import { loadAccountDecks } from "../../../../features/account/account-deck-client";
import { visibleGuestDecks } from "../../../../features/decks/deck-library-visibility";
import { editableStandardDeckPreview } from "../../../../features/decks/standard-deck-table-preview";
import {
  requestDeckProfile,
  type EditorReading,
} from "../../../../features/decks/deck-strategy-profile-request";
import { GET } from "../library/route";
import * as editor from "./first-blood-editor";
import { POST } from "./route";

const readLibrary = vi.hoisted(() => vi.fn());
vi.mock("../library-store", () => ({
  readDeckLibrary: readLibrary,
  saveLibraryDeck: vi.fn(),
  deleteLibraryDeck: vi.fn(),
  DeckLibraryMutationError: class extends Error {},
}));

function preview(id: string) {
  const source = standardDeckCatalogData.decks.find(
    (d) => d.standardDeckId === id,
  )!;
  if (source.side !== "corp" && source.side !== "runner") throw Error("side");
  return editableStandardDeckPreview({
    ...source,
    side: source.side,
    status: "active",
    guideStatus: "missing",
  });
}
function countCalculations() {
  const calculate = vi.fn();
  const bind = editor.bindEditorFacts;
  vi.spyOn(editor, "bindEditorFacts").mockImplementation((...args) => {
    const input = bind(...args);
    if (input.status === "unavailable") return input;
    return {
      ...input,
      calculate() {
        calculate();
        return input.calculate();
      },
    };
  });
  return calculate;
}
function request(deck: EditableDeck, previous?: EditorReading) {
  return requestDeckProfile(
    deck,
    new AbortController().signal,
    previous,
    async (path, init) => {
      const result = await POST(
        new Request("http://localhost" + String(path), init),
      );
      expect(result.headers.get("cache-control")).toBe("private, no-store");
      return result;
    },
  );
}
async function account(deck: EditableDeck) {
  const data = await loadAccountDecks(async () =>
    Response.json({ decks: [{ deck }] }),
  );
  return data.decks[0]!.deck;
}
async function guest(deck: EditableDeck) {
  readLibrary.mockResolvedValueOnce({ decks: [deck], storagePath: "test" });
  const body = await (await GET()).json();
  return visibleGuestDecks(body.decks)[0]!;
}
function imported(deck: EditableDeck) {
  const value = importDeck(exportDeck(deck));
  if (!value.ok) throw Error(value.errors.join(","));
  return value.deck;
}
afterEach(() => {
  vi.restoreAllMocks();
});

describe("First Blood in the private deck editor", () => {
  it("discards a mismatched reuse response without altering the existing viewer", async () => {
    const deck = preview("standard_runner_trq14_a5_2");
    const { response, firstBlood } = await request(deck);
    const result = await requestDeckProfile(
      deck,
      new AbortController().signal,
      firstBlood,
      async () =>
        Response.json({
          response,
          firstBlood: {
            key: "wrong",
            status: "ready",
            problems: [],
            unchanged: true,
          },
        }),
    );
    expect(result.response).toEqual(response);
    expect(result.firstBlood).toEqual({
      status: "unavailable",
      problems: ["first_blood_binding_mismatch"],
    });
  });
  it.each([
    ["standard_runner_trq14_a5_2", 166, 320, 6],
    ["standard_corp_express_shutdown", 518, 502, 1],
  ] as const)(
    "reuses %s and isolates changed lists across account, guest and import",
    async (id, from, to, quantity) => {
      const standard = preview(id);
      const fresh = editor.bindEditorFacts(standard);
      if (fresh.status !== "ready") throw Error("standard invalid");
      expect(Reflect.get(firstBloodCatalog.profiles, fresh.key)).toEqual(
        fresh.calculate(),
      );
      const calculate = countCalculations();
      const { response, firstBlood } = await request(standard);
      expect(firstBlood).toMatchObject({
        status: "ready",
        key: fresh.key,
        facts: { side: standard.side },
      });
      const legacy = await POST(
        new Request("http://localhost", {
          method: "POST",
          body: JSON.stringify({ deck: standard }),
        }),
      );
      expect(response).toEqual(await legacy.json());
      expect(response.status).toBe("available");
      const copy = {
        ...structuredClone(standard),
        deckId: "own-list",
        name: "Privat",
      };
      copy.cards.reverse();
      for (const deck of [
        await guest(copy),
        await account(copy),
        imported(copy),
      ])
        expect((await request(deck)).firstBlood).toEqual(firstBlood);
      expect(calculate).not.toHaveBeenCalled();
      copy.cards.find((c) => c.cardId === from)!.quantity -= quantity;
      copy.cards.push({ cardId: to, quantity });
      const changed = (await request(await account(copy), firstBlood))
        .firstBlood;
      if (changed.status !== "ready")
        throw Error(JSON.stringify(changed.problems));
      expect(changed.key).not.toBe(fresh.key);
      expect(changed.facts.directPublicity?.printedPoints).toBe(
        standard.side === "runner" ? 6 : undefined,
      );
      copy.name = "Umbenannt";
      const split = copy.cards.find((c) => c.quantity > 1)!;
      split.quantity--;
      copy.cards.push({ cardId: split.cardId, quantity: 1 });
      for (const deck of [
        await guest(copy),
        imported(copy),
        await account(copy),
      ]) {
        const reused = (await request(deck, changed)).firstBlood;
        if (reused.status !== "ready") throw Error("copy invalid");
        expect(reused.facts).toBe(changed.facts);
      }
      expect(calculate).toHaveBeenCalledTimes(1);
      expect((await request(imported(copy))).firstBlood).toEqual(changed);
      expect(calculate).toHaveBeenCalledTimes(2);
      expect((await request(standard, changed)).firstBlood).toEqual(firstBlood);
      expect(calculate).toHaveBeenCalledTimes(2);
    },
  );
  it("revalidates drafts, format changes and invalid cards before reuse", async () => {
    const deck = preview("standard_runner_trq14_a5_2");
    const calculate = countCalculations();
    const base = (await request(deck)).firstBlood;
    const blank = (await request({ ...deck, name: "" }, base)).firstBlood;
    expect(blank).toMatchObject({
      status: "draft",
      problems: ["deck_name_required"],
    });
    expect(calculate).not.toHaveBeenCalled();
    const unlimited = (
      await request({ ...deck, formatProfileId: "unlimited" }, base)
    ).firstBlood;
    expect(unlimited.status).toBe("ready");
    expect(calculate).toHaveBeenCalledTimes(1);
    deck.cards.find((c) => c.cardId === 166)!.quantity--;
    const draft = (await request(deck, base)).firstBlood;
    expect(draft).toMatchObject({ status: "draft", facts: { totalCards: 44 } });
    expect(calculate).toHaveBeenCalledTimes(2);
    for (const bad of [{ cardId: 999999, quantity: 1 }, null]) {
      const invalid = (
        await request(
          { ...deck, cards: [...deck.cards, bad] } as EditableDeck,
          draft,
        )
      ).firstBlood;
      expect(invalid.status).toBe("unavailable");
      expect(invalid).not.toHaveProperty("facts");
    }
    expect(calculate).toHaveBeenCalledTimes(2);
  });
  it("leaves an unselected pool open even with a historical pool label", async () => {
    const deck = preview("standard_runner_mobile_werkstatt");
    const calculate = countCalculations();
    expect((await request(deck)).firstBlood.status).toBe("ready");
    expect(calculate).not.toHaveBeenCalled();
  });
});
