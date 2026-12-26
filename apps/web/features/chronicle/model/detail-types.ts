import type { ChronicleItem } from "./types";

export type ChronicleDetail = Partial<ChronicleItem> & {
  /** The receipt supplies its own card, which may have no public identity. */
  replaceCardContext?: true;
};
