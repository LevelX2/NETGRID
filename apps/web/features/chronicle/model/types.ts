import type {
  Side,
  MatchEventId,
  CardDefinitionId,
  PublicGameEvent,
} from "@netgrid/shared";
import type { PublicCardPresentationsById } from "../../cards/public-card-presentation";

export type ChronicleCategory =
  | "turn"
  | "economy"
  | "card"
  | "run"
  | "agenda"
  | "danger"
  | "system"
  | "hidden";

export type ChronicleImportance = "normal" | "important" | "critical";

export type ChronicleVisibility = "public" | "side" | "redacted" | "system";

export type ChronicleIcon = "discard";

export type ChronicleContext = {
  sequenceOpeningCredits?: number | undefined;
  sequencePresentation?: import("./chronicle-sequences").ChronicleSequencePresentation | undefined;
  side: Side;
  translate?: ChronicleTranslate;
  cardPresentationsById?: PublicCardPresentationsById;
  cardTitle?: string | null;
  cardText?: string | null;
  cardType?: string | null;
  cardDetailLines?: string[];
  agendaPoints?: number | null;
  turnNumber?: number | null;
  turnSide?: Side | null;
  omitTurnActorPrefix?: boolean;
  runServerLabel?: string | null;
  actionUse?: ChronicleActionUse | null;
  accessContext?: ChronicleAccessContext | null;
};

export type ChronicleAccessContext = {
  number: number;
  total: number;
  serverLabel?: string;
};

export type ChronicleAccessOutcomePlan = {
  suppressedAccessEventIds: ReadonlySet<MatchEventId>;
  accessContextByOutcomeEventId: Record<MatchEventId, ChronicleAccessContext>;
};

export type ChronicleTranslate = (
  key: string,
  values?: Record<string, string | number>,
) => string;

export type ChronicleItem = {
  id: string;
  category: ChronicleCategory;
  importance: ChronicleImportance;
  visibility: ChronicleVisibility;
  icon?: ChronicleIcon;
  actor?: Side;
  actionUse?: ChronicleActionUse;
  title: string;
  description?: string;
  /** Keep a rendered public supplement when the sequence replaces this primary action. */
  retainSequenceSupplement?: true;
  chips: string[];
  cardDefinitionId?: CardDefinitionId;
  cardTitle?: string;
  cardText?: string;
  cardDetailLines: string[];
  groupLabel: string;
};

export type ChronicleActionUse = {
  label: string;
  title: string;
  clicks: number;
  start: number;
  end: number;
};

export type ChronicleEventProjectionPlan = {
  suppressedEventIds: ReadonlySet<MatchEventId>;
  actionUseByEventId: Record<MatchEventId, ChronicleActionUse>;
  eventOverridesById: Record<MatchEventId, PublicGameEvent>;
  sequences: ReturnType<typeof import("./chronicle-sequences").projectChronicleSequences>;
};

export const CHRONICLE_CATEGORY_LABELS: Record<ChronicleCategory, string> = {
  turn: "Zug",
  economy: "Economy",
  card: "Karte",
  run: "Run",
  agenda: "Agenda",
  danger: "Gefahr",
  system: "System",
  hidden: "Verdeckt",
};

export type EffectSummary = {
  category?: ChronicleCategory;
  suffix?: string;
  sentence?: string;
  chips: string[];
  sourceTitle?: string;
};
