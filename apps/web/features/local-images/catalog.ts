import { fullCardImageCollections } from "@netgrid/runtime-data/browser-display-assets";

// Only sets listed here accept personal scans in the browser.
export const sets = [
  {
    id: "originalset-v1",
    name: "Originalset",
    profile: "originalset",
    prefix: "onr_v1_",
  },
  {
    id: "proteus",
    name: "Proteus",
    profile: "proteus",
    prefix: "onr_proteus_",
  },
  {
    id: "classic",
    name: "Classic",
    profile: "classic",
    prefix: "onr_classic_",
  },
  {
    id: "chrysalid-matrix",
    name: "Chrysalid Matrix",
    profile: "chrysalid-matrix",
    prefix: "chrysalid_matrix_cm-",
  },
] as const;
export type SetId = (typeof sets)[number]["id"];
export function scanSet(printingId: string) {
  return sets.find((set) => printingId.startsWith(set.prefix));
}
export function catalogPrintings(id: SetId) {
  // These printings use a zero-padded ordinal in collector order.
  return fullCardImageCollections
    .flatMap(({ data }) => data.cards.map((card) => card.printingId))
    .filter((key) => scanSet(key)?.id === id)
    .sort();
}
export type Summary = {
  id: SetId;
  count: number;
  bytes: number;
  revision: string;
};
export type Failure =
  | "invalid"
  | "unsupported"
  | "integrity"
  | "workerError"
  | "imageError"
  | "storageError"
  | "quota";
export type ImportMessage =
  | { type: "ready"; id: SetId; total: number }
  | { type: "progress"; done: number; total: number }
  | { type: "failed"; reason: Failure }
  | { type: "complete"; summary: Summary };
export class ImportFailure extends Error {
  constructor(readonly reason: Failure) {
    super(reason);
  }
}
