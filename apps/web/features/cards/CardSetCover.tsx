"use client";

import { useEffect, useId, useRef, useState, type Ref } from "react";
import { createPortal } from "react-dom";
import type { CardSetMetadata } from "@netgrid/shared";
import { useLocale, useTranslations } from "use-intl/react";
import type { AppLocale } from "../../i18n/locale";

// Display lettering on a 10-unit cap height. Cut corners and counters stay
// aligned with the foil print, independently of the client's installed fonts.
const glyphs: Record<string, string> = {
  A: "M0 10V2L2 0H9V10H6.5V6.6H2.5V10ZM2.5 4.5H6.5V2.2H3.2L2.5 2.9Z",
  B: "M0 0H7.4L9 1.6V4L8 5L9 6V8.4L7.4 10H0ZM2.5 2V4H6.4V2ZM2.5 6V8H6.4V6Z",
  C: "M9 0L7.4 2.3H3.3L2.5 3.1V7L3.2 7.7H9L7.4 10H2L0 8V2L2 0Z",
  D: "M0 0H6.8L9 2.2V7.8L6.8 10H0ZM2.5 2.3V7.7H5.6L6.5 6.8V3.2L5.6 2.3Z",
  E: "M0 0H9L7.5 2.2H2.5V4H8L6.6 6H2.5V7.8H9L7.5 10H0Z",
  F: "M0 0H9L7.4 2.3H2.5V4.2H8L6.5 6.4H2.5V10H0Z",
  G: "M9 0L7.4 2.3H3.3L2.5 3.1V7L3.2 7.7H6.6V6.1H4L5.4 4H9V10H2L0 8V2L2 0Z",
  H: "M0 0H2.5V3.9H6.5V0H9V10H6.5V6.1H2.5V10H0Z",
  I: "M0 0H2.6V10H0Z",
  K: "M0 0H2.5V4H3.7L6.2 0H9.2L5.9 5L9.2 10H6.2L3.7 6.1H2.5V10H0Z",
  L: "M0 0H2.5V7.7H9L7.4 10H0Z",
  M: "M0 10V0H2.4L5.5 4.6L8.6 0H11V10H8.5V4.5L5.5 8.7L2.5 4.5V10Z",
  N: "M0 10V0H2.4L6.5 5.7V0H9V10H6.6L2.5 4.3V10Z",
  O: "M2 0H9V8L7 10H0V2ZM3.2 2.3L2.5 3V7.7H5.8L6.5 7V2.3Z",
  P: "M0 0H7.3L9 1.7V5L7 7H2.5V10H0ZM2.5 2.2V4.8H5.9L6.5 4.2V2.2Z",
  R: "M0 0H7.4L9 1.6V5L7 6.7L9.5 10H6.4L3.9 6.7H2.5V10H0ZM2.5 2.2V4.6H6L6.5 4.1V2.2Z",
  S: "M9 0L7.5 2.2H2.5V3.9H7.3L9 5.6V8.2L7.2 10H0L1.5 7.8H6.5V6.1H1.7L0 4.4V1.8L1.8 0Z",
  T: "M0 0H9V2.3H5.8V10H3.2V2.3H0Z",
  U: "M0 0H2.5V7.7H5.8L6.5 7V0H9V8L7 10H0Z",
  V: "M0 0H2.6L4.5 6.4L6.4 0H9L5.9 10H3.1Z",
  W: "M0 0H2.5V5.8L5.5 1.8L8.5 5.8V0H11V10H8.6L5.5 5.9L2.4 10H0Z",
  X: "M0 0H3L4.5 2.8L6.2 0H9L6.1 5L9 10H6L4.5 7.1L2.8 10H0L2.9 5Z",
  Y: "M0 0H2.9L4.5 3.6L6.2 0H9L5.8 6.2V10H3.2V6.2Z",
};
glyphs["Ê"] = glyphs.E + "M1 -1L3.6 -3.4H5.4L8 -1H5.7L4.5 -2L3.3 -1Z";

function Lettering({
  text,
  y,
  height,
  width,
}: {
  text: string;
  y: number;
  height: number;
  width: number;
}) {
  let advance = 0;
  const letters = Array.from(text, (letter, index) => {
    const x = advance;
    if (letter === " ") {
      advance += 4;
      return null;
    }
    const path = glyphs[letter];
    if (!path) throw new Error(`set_cover_glyph_missing:${letter}`);
    advance +=
      (letter === "I" ? 2.6 : letter === "M" || letter === "W" ? 11 : 9) + 1.5;
    return <path key={index} transform={`translate(${x})`} d={path} />;
  });
  const scale = width / (advance - 1.5);
  return (
    <g
      fillRule="evenodd"
      transform={`translate(${192 - width / 2 + height * 0.08} ${y}) skewX(-9) scale(${scale} ${height / 10})`}
    >
      {letters}
    </g>
  );
}

function printLines(title: string) {
  if (title === "WARTUNGSFENSTER") return ["WARTUNGS", "FENSTER"];
  if (title === "FENÊTRE DE MAINTENANCE") return ["FENÊTRE DE", "MAINTENANCE"];
  return title.length <= 11 ? [title] : title.split(" ");
}

function PackArtwork({
  set,
  ref,
}: {
  set: CardSetMetadata;
  ref?: Ref<HTMLSpanElement>;
}) {
  const locale = useLocale() as AppLocale;
  const t = useTranslations("CardSets");
  const base = set.cardPoolRole === "base";
  const title = (base ? t("basePack") : set.displayNames[locale]).toUpperCase();
  const lines = printLines(title);
  const height = lines.length === 1 ? 53 : lines.length === 2 ? 40 : 35;
  const top = 568 - (height + 8) * lines.length + 8;
  const id = useId();
  return (
    <span
      ref={ref}
      className="cardSetPack"
      data-pack={set.setId}
      aria-hidden="true"
    >
      <img
        className="cardSetCover"
        src={`/set-covers/${encodeURIComponent(set.setId)}.webp`}
        alt=""
        width={384}
        height={624}
        loading="lazy"
        decoding="async"
      />
      <svg viewBox="0 0 384 624" data-pack-title={title} focusable="false">
        <defs>
          <linearGradient id={id + "-shade"} x2="0" y2="1">
            <stop stopColor="#040612" stopOpacity="0" />
            <stop offset=".54" stopColor="#030511" stopOpacity=".91" />
            <stop offset="1" stopColor="#02030b" />
          </linearGradient>
          <linearGradient id={id + "-ink"} x2="0" y2="1">
            <stop stopColor="#fff" />
            <stop offset=".53" stopColor="currentColor" />
            <stop offset="1" stopColor="currentColor" stopOpacity=".83" />
          </linearGradient>
        </defs>
        <rect
          x="0"
          y={top - 153}
          width="384"
          height={753 - top}
          fill={`url(#${id}-shade)`}
        />
        {!base && (
          <g
            fill="currentColor"
            data-pack-kind="booster"
            transform={`translate(0 ${top - 39})`}
          >
            <path d="M22 8H78L75 12H19Z M306 8H365L362 12H303Z" />
            <Lettering text="BOOSTER PACK" y={0} height={18} width={202} />
          </g>
        )}
        <g fill={`url(#${id}-ink)`}>
          {lines.map((text, index) => (
            <Lettering
              key={index}
              text={text}
              y={top + index * (height + 8)}
              height={height}
              width={Math.min(326, text.length * height * 1.1)}
            />
          ))}
        </g>
        <path
          fill="currentColor"
          d="M21 582H167L164 586H18Z M220 582H366L363 586H217Z M176 580H183L177 588H170Z M189 580H196L190 588H183Z M202 580H209L203 588H196Z"
        />
      </svg>
    </span>
  );
}

function previewPosition(anchor: HTMLElement) {
  const box = anchor.getBoundingClientRect();
  const gap = 12;
  const right = window.innerWidth - box.right;
  const width = Math.min(
    224,
    ((window.innerHeight - 2 * gap) * 384) / 624,
    window.innerWidth - 2 * gap,
  );
  const height = (width * 624) / 384;
  const clamp = (value: number, limit: number) =>
    Math.max(gap, Math.min(value, limit - gap));
  const beside = Math.max(right, box.left) >= width + 2 * gap;
  // Prefer the side with more room, away from the catalogue text.
  const left = beside
    ? right >= box.left
      ? box.right + gap
      : box.left - gap - width
    : (box.left + box.right - width) / 2;
  const top = beside
    ? (box.top + box.bottom - height) / 2
    : box.top > window.innerHeight - box.bottom
      ? box.top - height - gap
      : box.bottom + gap;
  return {
    width,
    left: clamp(left, window.innerWidth - width),
    top: clamp(top, window.innerHeight - height),
  };
}

export function CardSetCover({ set }: { set: CardSetMetadata }) {
  const locale = useLocale() as AppLocale;
  const pack = useRef<HTMLSpanElement>(null);
  const [position, setPosition] =
    useState<ReturnType<typeof previewPosition>>();

  useEffect(() => {
    const image = pack.current!;
    // The transparent checkbox covers the entire label, including the pack.
    const trigger = image.parentElement?.matches("label, button")
      ? image.parentElement
      : image;
    const controller = new AbortController();
    const { signal } = controller;
    let pending: AbortController | undefined;
    let timer: number | undefined;
    function hide() {
      window.clearTimeout(timer);
      pending?.abort();
      setPosition(undefined);
    }
    function show(keyboard: boolean) {
      hide();
      pending = new AbortController();
      const options = { signal: pending.signal, capture: true };
      if (keyboard) window.addEventListener("pointermove", hide, options);
      window.addEventListener("scroll", hide, options);
      window.addEventListener("pointerdown", hide, options);
      window.addEventListener("blur", hide, { signal: pending.signal });
      window.addEventListener("resize", hide, options);
      window.addEventListener(
        "keydown",
        (event) => {
          if (event.key === "Escape" && timer === undefined)
            event.stopPropagation();
          hide();
        },
        options,
      );
      timer = window.setTimeout(() => {
        timer = undefined;
        setPosition(previewPosition(image));
      }, 250);
    }
    trigger.addEventListener(
      "pointerenter",
      (event) => {
        if (event.pointerType === "mouse") show(false);
      },
      { signal },
    );
    // A booster quantity can sit beside its explicit label.
    const control =
      trigger instanceof HTMLLabelElement && trigger.htmlFor
        ? trigger.control
        : null;
    const focusTarget = control ?? trigger;
    let pointerFocus = false;
    if (control) {
      const byPointer = () => {
        pointerFocus = true;
      };
      const reset = () => {
        pointerFocus = false;
      };
      for (const element of [trigger, control]) {
        element.addEventListener("pointerdown", byPointer, { signal });
        element.addEventListener("pointercancel", reset, { signal });
      }
      window.addEventListener("keydown", reset, { signal });
    }
    focusTarget.addEventListener(
      "focusin",
      (event) => {
        if (
          !pointerFocus &&
          event.target instanceof HTMLElement &&
          event.target.matches(":focus-visible")
        )
          show(true);
      },
      { signal },
    );
    trigger.addEventListener("pointerleave", hide, { signal });
    focusTarget.addEventListener("focusout", hide, { signal });

    return () => {
      controller.abort();
      pending?.abort();
      window.clearTimeout(timer);
    };
  }, []);

  return (
    <>
      <PackArtwork ref={pack} set={set} />
      {position &&
        createPortal(
          <span
            className="cardSetPreview"
            role="tooltip"
            aria-label={set.displayNames[locale]}
            style={position}
          >
            <PackArtwork set={set} />
          </span>,
          document.body,
        )}
    </>
  );
}

export function CardSetStrip({ sets }: { sets: readonly CardSetMetadata[] }) {
  const locale = useLocale() as AppLocale;
  if (!sets.length) return null;
  return (
    <span
      className="cardSetStrip"
      role="img"
      aria-label={sets.map((set) => set.displayNames[locale]).join(", ")}
    >
      {sets.map((set) => (
        <span key={set.setId}>
          <CardSetCover set={set} />
        </span>
      ))}
    </span>
  );
}
