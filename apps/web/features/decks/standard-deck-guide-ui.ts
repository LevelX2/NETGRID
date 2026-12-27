import type {
  StandardDeckGuideEntry,
  StandardDeckGuideStatus,
} from "@netgrid/decks";
import type messages from "../../messages/de.json";
import { standardDeckPlans } from "./standard-deck-plans.generated";

type PlanMessages = typeof messages.Decks.purpose.plan;
export type StandardDeckPlan = {
  version: string;
  side: "runner" | "corp";
  identification: "distinct" | "competing" | "conditional" | "open";
  conditional: boolean;
  goals: {
    goal: keyof PlanMessages["goals"];
    methods: (keyof PlanMessages["methods"])[];
  }[];
  directSource?: { cardId: number; copies: number };
};

export function standardDeckPlan(
  guide: Pick<StandardDeckGuideEntry, "standardDeckId" | "sourceDeckVersion">,
  side: StandardDeckPlan["side"],
) {
  const plan = standardDeckPlans[guide.standardDeckId];
  if (plan?.side === side && plan.version === guide.sourceDeckVersion)
    return plan;
}

export type DeckSlotSnapshot = {
  formatReports?: import("@netgrid/decks").DeckFormatReport[];
  deckSnapshotId: string;
  sourceDeckId: string;
  standardDeckVersion?: string;
  name: string;
  guideStatus?: StandardDeckGuideStatus;
  guide?: StandardDeckGuideEntry;
};

export type StandardDeckGuideControlState = {
  label: string;
  disabled: boolean;
  status: StandardDeckGuideStatus;
  guide?: StandardDeckGuideEntry;
};

export function standardDeckGuideControlState(input: {
  source: "snapshot" | "local" | "random_standard";
  snapshot?: DeckSlotSnapshot;
}): StandardDeckGuideControlState | null {
  if (input.source !== "snapshot" || !input.snapshot) return null;
  if (input.snapshot.guideStatus === "available" && input.snapshot.guide) {
    return {
      label: "Deck-Anleitung",
      disabled: false,
      status: "available",
      guide: input.snapshot.guide,
    };
  }
  if (
    input.snapshot.guideStatus === "stale" ||
    input.snapshot.guideStatus === "invalid"
  ) {
    return {
      label: "Anleitung muss aktualisiert werden",
      disabled: true,
      status: input.snapshot.guideStatus,
    };
  }
  return {
    label: "Anleitung fehlt noch",
    disabled: true,
    status: "missing",
  };
}

export function attachStandardDeckGuides<
  TSnapshot extends {
    deckSnapshotId: string;
    sourceDeckId: string;
    name: string;
    formatReports?: import("@netgrid/decks").DeckFormatReport[];
  },
  TStandard extends {
    standardDeckId: string;
    version: string;
    guideStatus?: StandardDeckGuideStatus;
    guide?: StandardDeckGuideEntry;
  },
>(snapshots: TSnapshot[], standards: TStandard[]): DeckSlotSnapshot[] {
  const standardsById = new Map(
    standards.map((standard) => [standard.standardDeckId, standard]),
  );
  return snapshots.map((snapshot) => {
    const standard = standardsById.get(snapshot.sourceDeckId);
    return {
      ...snapshot,
      // The snapshot's deckVersion is an editable-deck revision. The catalog
      // version belongs to the standard list that produced this snapshot.
      ...(standard &&
      snapshot.deckSnapshotId ===
        `standard_${standard.standardDeckId}_${standard.version}`
        ? { standardDeckVersion: standard.version }
        : {}),
      deckSnapshotId: snapshot.deckSnapshotId,
      sourceDeckId: snapshot.sourceDeckId,
      name: snapshot.name,
      guideStatus: standard?.guideStatus ?? "missing",
      ...(standard?.guide ? { guide: standard.guide } : {}),
    };
  });
}
