import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join, resolve, sep } from "node:path";
import { homedir, tmpdir } from "node:os";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { EditableDeck } from "@netgrid/decks";
import { PUT } from "./library/route";
import {
  defaultDeckLibraryPath,
  deleteLibraryDeck,
  readDeckLibrary,
  saveLibraryDeck,
} from "./library-store";

const runnerDeck: EditableDeck = {
  deckId: "local_runner_test",
  deckVersion: "0.6.0-local",
  name: "Runner Test",
  side: "runner",
  identityCardId: 587,
  cardPoolSnapshotId: "card-snapshot-0.8",
  formatProfileId: "local-demo-v0.8",
  cards: [{ cardId: 9128, quantity: 2 }],
  createdAt: "2026-05-07T10:00:00.000Z",
  updatedAt: "2026-05-07T10:00:00.000Z",
};
const runnerDeckNeedsRevalidation = {
  ...runnerDeck,
  validationStatus: "needs_revalidation",
};

describe("deck file library", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("keeps release decks in the installed data root, independent of the Windows account", () => {
    const root = resolve("C:/NETGRID-release-library-fixture");
    for (const account of ["OriginalUser", "ElevatedAdministrator", "SYSTEM"]) {
      expect(
        defaultDeckLibraryPath({
          NODE_ENV: "production",
          NETGRID_RUNTIME_PROFILE: "release",
          NETGRID_DATA_ROOT: root,
          APPDATA: `C:\\Users\\${account}\\AppData\\Roaming`,
        }),
      ).toBe(join(root, "runtime", "decks"));
    }
  });

  it("does not use a developer or account-local path when the release root is missing", () => {
    expect(() =>
      defaultDeckLibraryPath({
        NODE_ENV: "production",
        NETGRID_RUNTIME_PROFILE: "release",
        APPDATA: "C:\\Users\\Fixture\\AppData\\Roaming",
      }),
    ).toThrow("release_data_root_required");
    expect(() =>
      defaultDeckLibraryPath({
        NODE_ENV: "production",
        NETGRID_RUNTIME_PROFILE: "release",
        NETGRID_DATA_ROOT: "relative",
      }),
    ).toThrow("absoluter Pfad");
  });

  it("allows an explicit release library only inside its data root", () => {
    const root = resolve("C:/NETGRID-release-library-fixture");
    const env: NodeJS.ProcessEnv = {
      NODE_ENV: "production",
      NETGRID_RUNTIME_PROFILE: "release",
      NETGRID_DATA_ROOT: root,
    };
    expect(
      defaultDeckLibraryPath({
        ...env,
        NETGRID_DECK_LIBRARY_PATH: join(root, "personal-decks"),
      }),
    ).toBe(join(root, "personal-decks"));
    for (const invalid of [
      "relative/decks",
      root,
      `${root}-other`,
      resolve(root, "..", "outside"),
      "   ",
    ]) {
      expect(() =>
        defaultDeckLibraryPath({ ...env, NETGRID_DECK_LIBRARY_PATH: invalid }),
      ).toThrow("release_deck_library_outside_data_root");
    }
  });

  it("uses APPDATA as the default application data folder when configured", () => {
    const appData = join(tmpdir(), "app-data");
    expect(
      defaultDeckLibraryPath({
        NODE_ENV: "test",
        APPDATA: appData,
      }),
    ).toBe(join(appData, "NetGrid", "Decks"));
  });

  it("retains the account-local development library even when a data root is configured", () => {
    const appData = resolve("C:/NETGRID-development-library-fixture");
    expect(
      defaultDeckLibraryPath({
        NODE_ENV: "development",
        NETGRID_RUNTIME_PROFILE: "development",
        NETGRID_DATA_ROOT: resolve("C:/NETGRID-release-library-fixture"),
        APPDATA: appData,
      }),
    ).toBe(join(appData, "NetGrid", "Decks"));
  });

  it("reads and writes the release library without importing or changing account-local decks", async () => {
    const dir = await mkdtemp(join(tmpdir(), "netgrid-release-decks-"));
    try {
      const root = join(dir, "installed-data");
      const appData = join(dir, "account-data");
      const accountLibrary = join(appData, "NetGrid", "Decks");
      const accountDeck = { ...runnerDeck, deckId: "account_only_deck" };
      await saveLibraryDeck(accountDeck, accountLibrary);
      const accountFile = join(accountLibrary, "account_only_deck.json");
      const before = await readFile(accountFile, "utf8");
      vi.stubEnv("NETGRID_RUNTIME_PROFILE", "release");
      vi.stubEnv("NETGRID_DATA_ROOT", root);
      vi.stubEnv("NETGRID_DECK_LIBRARY_PATH", "");
      vi.stubEnv("APPDATA", appData);

      expect(await readDeckLibrary()).toMatchObject({
        decks: [],
        storagePath: join(root, "runtime", "decks"),
      });
      const saved = await saveLibraryDeck(runnerDeck);
      expect(saved.storagePath).toBe(join(root, "runtime", "decks"));
      expect((await readDeckLibrary()).decks).toMatchObject([
        runnerDeckNeedsRevalidation,
      ]);
      vi.stubEnv("APPDATA", join(dir, "another-account"));
      expect((await readDeckLibrary()).decks).toMatchObject([
        runnerDeckNeedsRevalidation,
      ]);
      expect(await readFile(accountFile, "utf8")).toBe(before);
    } finally {
      // Only remove this test's resolved mkdtemp child, never a configured root.
      if (
        !resolve(dir).startsWith(
          `${resolve(tmpdir())}${sep}netgrid-release-decks-`,
        )
      )
        throw new Error("unexpected_test_cleanup_path");
      await rm(dir, { recursive: true, force: true });
    }
  });

  it.each(["Netgrid", "Custom"])(
    "uses the absolute NETGRID deck library override (%s) before defaults",
    (folder) => {
      // Absolute filesystem paths must be native to the host running the test.
      const configuredPath = join(tmpdir(), "decks", folder);
      expect(
        defaultDeckLibraryPath({
          NODE_ENV: "test",
          NETGRID_DECK_LIBRARY_PATH: configuredPath,
          APPDATA: join(tmpdir(), "ignored-app-data"),
          XDG_DATA_HOME: join(tmpdir(), "ignored-xdg-data"),
        }),
      ).toBe(configuredPath);
    },
  );

  it("resolves and normalizes a relative override against the working directory", () => {
    expect(
      defaultDeckLibraryPath({
        NODE_ENV: "test",
        NETGRID_DECK_LIBRARY_PATH: "relative-decks/../selected-decks",
      }),
    ).toBe(join(process.cwd(), "selected-decks"));
  });

  it("uses XDG_DATA_HOME when APPDATA is absent", () => {
    const dataHome = join(tmpdir(), "xdg-data");
    expect(
      defaultDeckLibraryPath({ NODE_ENV: "test", XDG_DATA_HOME: dataHome }),
    ).toBe(join(dataHome, "netgrid", "decks"));
  });

  it("uses the user home when no storage environment setting is present", () => {
    expect(defaultDeckLibraryPath({ NODE_ENV: "test" })).toBe(
      join(homedir(), ".netgrid", "decks"),
    );
  });

  it("writes editable decks as local JSON files and reads them back", async () => {
    const dir = await mkdtemp(join(tmpdir(), "netgrid-decks-"));
    try {
      await saveLibraryDeck({ ...runnerDeck, iconId: "Ghost" }, dir);
      const file = await readFile(join(dir, "local_runner_test.json"), "utf8");
      expect(file).toContain("netgrid-editable-deck-v1");
      const result = await readDeckLibrary(dir);
      expect(result.decks).toMatchObject([
        { ...runnerDeckNeedsRevalidation, iconId: "Ghost" },
      ]);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("removes deleted decks without failing on unrelated invalid JSON", async () => {
    const dir = await mkdtemp(join(tmpdir(), "netgrid-decks-"));
    try {
      await saveLibraryDeck(runnerDeck, dir);
      await writeFile(join(dir, "broken.json"), "{", "utf8");
      expect((await readDeckLibrary(dir)).decks).toMatchObject([
        runnerDeckNeedsRevalidation,
      ]);
      await deleteLibraryDeck(runnerDeck.deckId, dir);
      expect((await readDeckLibrary(dir)).decks).toEqual([]);
      expect(await readFile(join(dir, "broken.json"), "utf8")).toBe("{");
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("preserves other drafts and rejects malformed edits before changing files", async () => {
    const dir = await mkdtemp(join(tmpdir(), "netgrid-decks-"));
    try {
      const second = { ...runnerDeck, deckId: "second_draft", cards: [{ cardId: 9128, quantity: 3 }] };
      await Promise.all([
        saveLibraryDeck(runnerDeck, dir),
        saveLibraryDeck(second, dir),
      ]);
      const target = join(dir, "local_runner_test.json");
      const previous = await readFile(target, "utf8");
      await expect(
        saveLibraryDeck({ ...runnerDeck, name: 17 }, dir),
      ).rejects.toMatchObject({ code: "deck_library_payload_invalid" });
      await expect(
        saveLibraryDeck({ ...runnerDeck, cards: [{ cardId: 9128 }] }, dir),
      ).rejects.toMatchObject({ code: "deck_library_payload_invalid" });
      vi.stubEnv("NETGRID_DECK_LIBRARY_PATH", dir);
      const bulk = await PUT(
        new Request("http://local/api/decks/library", {
          method: "PUT",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ decks: [second] }),
        }),
      );
      expect(bulk.status).toBe(400);
      expect(await readFile(target, "utf8")).toBe(previous);
      await saveLibraryDeck({ ...runnerDeck, name: "Updated" }, dir);
      expect(
        (await readDeckLibrary(dir)).decks
          .map(({ deckId, name, identityCardId, cards }) => ({ deckId, name, identityCardId, cards: cards.map(({ cardId, quantity }) => [cardId, quantity]) }))
          .sort((left, right) => left.deckId.localeCompare(right.deckId)),
      ).toEqual([
        { deckId: runnerDeck.deckId, name: "Updated", identityCardId: 587, cards: [[9128, 2]] },
        { deckId: second.deckId, name: runnerDeck.name, identityCardId: 587, cards: [[9128, 3]] },
      ]);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("checks the deck identity before replacing or deleting a colliding filename", async () => {
    const dir = await mkdtemp(join(tmpdir(), "netgrid-decks-"));
    try {
      const deck = { ...runnerDeck, deckId: "my_deck" };
      const collidingDeck = { ...runnerDeck, deckId: "my deck" };
      await saveLibraryDeck(deck, dir);
      await expect(saveLibraryDeck(collidingDeck, dir)).rejects.toMatchObject({
        code: "deck_library_file_conflict",
      });
      await expect(
        deleteLibraryDeck(collidingDeck.deckId, dir),
      ).rejects.toMatchObject({ code: "deck_library_file_conflict" });
      expect(
        (await readDeckLibrary(dir)).decks.map((entry) => entry.deckId),
      ).toEqual([deck.deckId]);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
