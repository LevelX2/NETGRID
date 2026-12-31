import { afterEach, expect, it, vi } from "vitest";
import type { CardDefinition, GameState } from "@netgrid/shared";

afterEach(() => {
  vi.doUnmock("../../card-implementations/registry");
  vi.resetModules();
});

it.each(["missing", "duplicate", "invalid"] as const)(
  "preserves the current-rule diagnosis at the actual lookup: %s (controlled static declarations)",
  async (kind) => {
    vi.resetModules();
    vi.doMock("../../card-implementations/registry", async (importOriginal) => {
      const original =
        await importOriginal<
          typeof import("../../card-implementations/registry")
        >();
      const entries = [...original.CARD_IMPLEMENTATIONS];
      const index = entries.findIndex(
        (i) => i.virusCounter?.accessTrash?.server === "hq",
      );
      const source = entries[index]!;
      if (kind === "missing") entries.splice(index, 1);
      else if (kind === "duplicate") entries.push(source);
      else
        entries[index] = {
          ...source,
          virusCounter: {
            ...source.virusCounter!,
            accessTrash: {
              ...source.virusCounter!.accessTrash!,
              includeNormallyUntrashable: false as unknown as true,
            },
          },
        };
      return { ...original, CARD_IMPLEMENTATIONS: entries };
    });
    // Import must not throw: only the relevant live lookup diagnoses metadata.
    const { freeTrashAccessSourceForContext } =
      await import("./access-actions");
    const state = {
      runner: { rig: { programs: [], hardware: [], resources: [] } },
      corp: { servers: [] },
      cardInstances: {},
      purgeableRunnerVirusCounters: { corp: { crumble: 0 } },
    } as unknown as GameState;
    const def = { type: "upgrade" } as CardDefinition;
    const lookup = () =>
      freeTrashAccessSourceForContext(state, def, {
        zone: "remote_root",
        serverId: "hq",
        allowedZones: [],
      });
    const expected =
      kind === "duplicate"
        ? "Expected exactly one virus access-trash owner for hq; received 2."
        : "Virus access-trash must explicitly include untrashable cards.";
    for (const n of [0, 2]) {
      state.purgeableRunnerVirusCounters = { corp: { crumble: n } };
      expect(
        freeTrashAccessSourceForContext(state, def, {
          zone: "archives",
          serverId: "hq",
          allowedZones: [],
        }),
      ).toEqual({ enabled: false });
      expect(
        freeTrashAccessSourceForContext(state, def, {
          zone: "hq",
          serverId: "hq",
          allowedZones: ["hq"],
        }),
      ).toEqual({ enabled: true });
      if (kind === "missing") expect(lookup()).toEqual({ enabled: false });
      else expect(lookup).toThrow(expected);
    }
  },
);
