import type {
  Side,
  MatchEventId,
  CardDefinitionId,
  PublicGameEvent,
} from "@netgrid/shared";
import type { RunPaymentScope } from "./run-credit-payment";
import type { ChronicleCardTextReference } from "../chronicle-card-references";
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

/** An observer belongs to neither side and is never addressed as "you". */
export type ChronicleViewer = Side | "observer";

export type ChronicleContext = {
  side: ChronicleViewer;
  translate?: ChronicleTranslate;
  runPayments?: RunPaymentScope;
  cardPresentationsById?: PublicCardPresentationsById;
  cardTitle?: string | null;
  cardText?: string | null;
  cardType?: string | null;
  cardDetailLines?: string[];
  agendaPoints?: number | null;
  turnNumber?: number | null;
  turnSide?: Side | null;
  omitTurnActorPrefix?: boolean;
  /** This opening has a matching paid start inside the visible, contiguous window. */
  runFundingSettled?: boolean;
  runServerLabel?: string | null;
  /** Only the panel can establish a visible run heading with this exact target. */
  runGroupServerId?: string | null;
  encounterFundingSettled?: boolean;
  actionUse?: ChronicleActionUse | null;
  /** The source action already has a separately bound result-list header. */
  resultListOwnsAction?: boolean;
  resultListSourceDefinitionId?: CardDefinitionId;
  /** Public installation source established by an accepted result-list plan; title only. */
  resultListInstallationSourceDefinitionId?: CardDefinitionId;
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

export type ChronicleResultLine = { key: string; text: string; cardDefinitionIds: CardDefinitionId[]; pending?: true; diagnostic?: "faceup-hq-discard-invalid" };

export type ChronicleItem = {
  id: string;
  category: ChronicleCategory;
  diagnostic?: "post-pass-payment-invalid" | "subroutine-payment-invalid" | "break-cost-invalid" | "rewind-receipt-invalid" | "access-replacement-invalid" | "revealed-search-install-invalid" | "stack-inspection-invalid" | "revealed-stack-install-invalid" | "chosen-exposure-invalid" | "agenda-purge-invalid" | "direct-stack-install-invalid" | "temporary-program-install-invalid" | "corp-archives-recovery-invalid" | "runner-grip-return-invalid";
  importance: ChronicleImportance;
  visibility: ChronicleVisibility;
  icon?: ChronicleIcon;
  encounterTaxStatus?: "pending" | "paid" | "unpaid";
  /** Public result attached to this entry, independent of translated chips. */
  impact?: { kind: "tag_gain"; amount: number } | { kind: "access_damage" };
  /** A bare continuation has no separate outcome beside its entry effect. */
  coveredByEncounterTax?: boolean;
  /** A concrete choice result or a separate projected receipt. False marks a bare acknowledgement. */
  hasProjectedOutcome?: boolean;
  /** This question already belongs to the new turn, alongside the closing action. */
  turnStartSide?: Side;
  actor?: Side;
  actionUse?: ChronicleActionUse;
  title: string;
  resultLines?: ChronicleResultLine[];
  description?: string;
  chips: string[];
  /** A separately evidenced public source in a title with a protected outcome. */
  publicTitleSource?: ChronicleCardTextReference;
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
