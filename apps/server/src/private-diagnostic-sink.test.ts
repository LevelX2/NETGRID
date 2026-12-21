import { randomUUID } from "node:crypto";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import type { DiagnosticEnvelope } from "./private-diagnostic-consent";
import { supportsPrivateDiagnosticStorage } from "./private-diagnostic-receiver";
import { createPrivateDiagnosticSink } from "./private-diagnostic-sink";

it.runIf(supportsPrivateDiagnosticStorage())(
  "preserves two synthetic technical reports under one reference without exporting their local slots",
  async () => {
    const directory = await mkdtemp(
      join(tmpdir(), "netgrid-private-sink-test-"),
    );
    try {
      const recipient = "fixture-analysis";
      const options = { directory, recipient, retentionDays: 1 };
      const sink = createPrivateDiagnosticSink(options);
      const reference = randomUUID();
      const generatedAt = new Date().toISOString();
      function envelope(language: "de" | "fr"): DiagnosticEnvelope {
        return {
          version: 1,
          reference,
          recipient,
          generatedAt,
          deliveryId: randomUUID(),
          scopes: ["technical"],
          technical: { occurredAt: generatedAt, area: "match", language },
        };
      }
      const a = envelope("de");
      const b = envelope("fr");
      expect(await sink(a, "player_a")).toBe("queued");
      expect(await sink(b, "player_b")).toBe("queued");
      const restarted = createPrivateDiagnosticSink(options);
      expect(await restarted(envelope("de"), "player_a")).toBe("queued");
      const stored = await Promise.all(
        (await readdir(directory))
          .filter((f) => !f.startsWith("relay-"))
          .map(async (f) => await readFile(join(directory, f), "utf8")),
      );
      expect(stored).toHaveLength(2);
      expect(
        stored
          .map((body) => JSON.parse(body))
          .sort((x, y) =>
            x.technical.language.localeCompare(y.technical.language),
          ),
      ).toEqual([a, b]);
      expect(stored.join(" ")).not.toMatch(/player_[ab]|technicalSlot/);
    } finally {
      await rm(directory, { force: true, recursive: true });
    }
  },
);
