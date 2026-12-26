import { createTranslator } from "use-intl/core";
import deMessages from "../../../messages/de.json";
import type { ChronicleTranslate } from "./types";

export const germanChronicleTranslate = createTranslator({
  locale: "de",
  messages: deMessages,
  namespace: "Chronicle",
  onError: (error) => {
    throw error;
  },
}) as unknown as ChronicleTranslate;
