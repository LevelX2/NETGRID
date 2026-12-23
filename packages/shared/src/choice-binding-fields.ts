import {
  isCardDefinitionId,
  type CardDefinitionId,
  type CardInstanceId,
} from "./identifiers";
import { isRemoteServerId, type ServerId } from "./server-ids";

/**
 * One `:`-separated value of a choice source.
 *
 * - `required` must be present.
 * - `optional` keeps its position: an empty token means "absent", and absent
 *   values at the end are left out.
 * - `marker` has no fixed position: it is recognised by its own text and left
 *   out completely when absent.
 */
export type BindingField<
  T,
  P extends "required" | "optional" | "marker" = "required",
> = {
  readonly presence: P;
  encode(value: T): string;
  /** `undefined` for every text that `encode` could not have produced. */
  decode(token: string): T | undefined;
};

export function text<T extends string = string>(): BindingField<T> {
  return {
    presence: "required",
    encode: (value) => value,
    decode: (token) => (token === "" ? undefined : (token as T)),
  };
}

export function oneOf<const T extends string>(
  ...values: readonly T[]
): BindingField<T> {
  return {
    presence: "required",
    encode: (value) => value,
    decode: (token) => values.find((value) => value === token),
  };
}

/** Canonical decimal notation only: no sign, fraction or leading zero. */
export const integer: BindingField<number> = {
  presence: "required",
  encode: String,
  decode: (token) => {
    if (!/^(?:0|[1-9]\d*)$/.test(token)) return undefined;
    const value = Number(token);
    return Number.isSafeInteger(value) ? value : undefined;
  },
};

/** Ids that count from one: runs, traces, windows. */
export const positiveInteger: BindingField<number> = {
  presence: "required",
  encode: String,
  decode: (token) => integer.decode(token) || undefined,
};

export const card: BindingField<CardInstanceId> = text<CardInstanceId>();

export const definition: BindingField<CardDefinitionId> = {
  presence: "required",
  encode: String,
  decode: (token) => {
    const value = integer.decode(token);
    return isCardDefinitionId(value) ? value : undefined;
  },
};

export const fort: BindingField<Exclude<ServerId, "new_remote">> = {
  presence: "required",
  encode: (value) => value,
  decode: (token) =>
    token === "hq" ||
    token === "rd" ||
    token === "archives" ||
    isRemoteServerId(token)
      ? token
      : undefined,
};

/** Free text that may contain separators, percent-encoded as a URI component. */
export const encodedText: BindingField<string> = {
  presence: "required",
  encode: encodeURIComponent,
  decode: (token) => {
    try {
      const value = decodeURIComponent(token);
      return value !== "" && encodeURIComponent(value) === token
        ? value
        : undefined;
    } catch {
      return undefined;
    }
  },
};

/** An empty token is the empty list. */
export function list<T>(
  item: BindingField<T>,
  separator: "," | "|",
): BindingField<readonly T[]> {
  return {
    presence: "required",
    encode: (values) =>
      values.map((value) => item.encode(value)).join(separator),
    decode: (token) => {
      if (token === "") return [];
      const values: T[] = [];
      for (const part of token.split(separator)) {
        const value = item.decode(part);
        if (value === undefined) return undefined;
        values.push(value);
      }
      return values;
    },
  };
}

/** A value that may be replaced by one fixed word. */
export function orWord<T, const W extends string>(
  field: BindingField<T>,
  word: W,
): BindingField<T | W> {
  return {
    presence: "required",
    encode: (value) => (value === word ? word : field.encode(value as T)),
    decode: (token) => (token === word ? word : field.decode(token)),
  };
}

/** `1` or `0`. */
export const bit: BindingField<boolean> = {
  presence: "required",
  encode: (value) => (value ? "1" : "0"),
  decode: (token) => (token === "1" ? true : token === "0" ? false : undefined),
};

export function marker<T>(field: BindingField<T>): BindingField<T, "marker"> {
  return { ...field, presence: "marker" };
}

/** Written only when it applies. */
export function flag(name: string): BindingField<true, "marker"> {
  return {
    presence: "marker",
    encode: () => name,
    decode: (token) => (token === name ? true : undefined),
  };
}

export type InstallPaymentBinding = {
  /** Comma-separated, as in the payload of the install action. */
  readonly sourceIds: string;
  readonly sourceAmounts: string;
};

export const installPayment: BindingField<InstallPaymentBinding, "marker"> = {
  presence: "marker",
  encode: ({ sourceIds, sourceAmounts }) =>
    `payment=ids=${sourceIds};amounts=${sourceAmounts}`,
  decode: (token) => {
    const match = /^payment=ids=([^;]*);amounts=([^;]*)$/.exec(token);
    return match
      ? { sourceIds: match[1]!, sourceAmounts: match[2]! }
      : undefined;
  },
};

export function optional<T>(
  field: BindingField<T>,
): BindingField<T, "optional"> {
  return { ...field, presence: "optional" };
}
