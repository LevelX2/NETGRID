import { useLayoutEffect, useRef } from "react";
import { useTranslations } from "use-intl/react";
import {
  minimumHeight,
  resizePair,
  widthsForViewport,
  type Panel,
  type Weights,
} from "./layout";
import type { MatchWindows } from "./useMatchWindows";

function applyWeights(host: HTMLElement, weights: Weights) {
  for (const id of Object.keys(weights) as Panel[]) {
    host.style.setProperty("--grow-" + id, String(weights[id] * 100));
    host.style.setProperty("--min-" + id, minimumHeight[id] + "px");
  }
}

function applyWidth(main: HTMLElement, width: number | null) {
  if (width === null) main.style.removeProperty("--custom-rail-width");
  else main.style.setProperty("--custom-rail-width", width + "px");
}

export function useRailSizes({ host, layout }: MatchWindows) {
  useLayoutEffect(() => {
    if (!host) return;
    applyWeights(host, layout.weights);
    const main = host.closest<HTMLElement>(".main")!;
    applyWidth(main, layout.width);
    return () => {
      main.style.removeProperty("--custom-rail-width");
    };
  }, [host, layout.weights, layout.width]);
}

type Drag = { move(delta: number): void; end(commit: boolean): void };
export function Divider({
  rail,
  pair,
}: {
  rail: MatchWindows;
  pair?: [Panel, Panel];
}) {
  const { host, layout, save } = rail;
  const t = useTranslations("MatchRail");
  const drag = useRef<{ start: number; action: Drag } | null>(null);
  const grip = useRef<HTMLDivElement>(null);
  const isWidth = !pair;
  useLayoutEffect(() => {
    const handle = grip.current;
    if (!isWidth || !host || !handle) return;
    const measure = () => {
      const { min, max } = widthsForViewport(window.innerWidth);
      handle.ariaValueMin = String(min);
      handle.ariaValueMax = String(max);
      handle.ariaValueNow = String(
        Math.round(host.getBoundingClientRect().width),
      );
    };
    const observer = new ResizeObserver(measure);
    observer.observe(host);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [host, isWidth]);
  const label = pair
    ? t("resizeHeight", { above: t(pair[0]), below: t(pair[1]) })
    : t("resizeWidth");
  function start(): Drag {
    const target = host!;
    if (!pair) {
      const main = target.closest<HTMLElement>(".main")!;
      const initial = target.getBoundingClientRect().width;
      const { min, max } = widthsForViewport(window.innerWidth);
      let width = initial;
      return {
        move(delta) {
          width = Math.round(Math.min(max, Math.max(min, initial - delta)));
          applyWidth(main, width);
        },
        end(commit) {
          if (!commit || !save((prev) => ({ ...prev, width })))
            applyWidth(main, layout.width);
        },
      };
    }
    const measure = (id: Panel) =>
      target
        .querySelector('[data-rail-title="' + id + '"]')!
        .parentElement!.getBoundingClientRect().height;
    const heights: [number, number] = [measure(pair[0]), measure(pair[1])];
    let weights = layout.weights;
    return {
      move(delta) {
        weights = resizePair(layout.weights, pair[0], pair[1], heights, delta);
        applyWeights(target, weights);
      },
      end(commit) {
        if (!commit || !save((prev) => ({ ...prev, weights })))
          applyWeights(target, layout.weights);
      },
    };
  }
  function finish(commit: boolean) {
    drag.current?.action.end(commit);
    drag.current = null;
  }
  return (
    <div
      ref={grip}
      tabIndex={0}
      role="separator"
      aria-valuenow={
        pair
          ? Math.round(
              (100 * layout.weights[pair[0]]) /
                (layout.weights[pair[0]] + layout.weights[pair[1]]),
            )
          : undefined
      }
      aria-label={label}
      title={label}
      aria-orientation={pair ? "horizontal" : "vertical"}
      className={pair ? "railSplit" : "railWidth"}
      onPointerDown={(e) => {
        if (e.button !== 0 || !e.isPrimary) return;
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { start: pair ? e.clientY : e.clientX, action: start() };
      }}
      onPointerMove={(e) => {
        if (!drag.current || !e.currentTarget.hasPointerCapture(e.pointerId))
          return;
        drag.current.action.move(
          (pair ? e.clientY : e.clientX) - drag.current.start,
        );
      }}
      onPointerUp={() => finish(true)}
      onLostPointerCapture={() => finish(false)}
      onPointerCancel={() => finish(false)}
      onKeyDown={(e) => {
        const delta =
          e.key === (pair ? "ArrowUp" : "ArrowLeft")
            ? -1
            : e.key === (pair ? "ArrowDown" : "ArrowRight")
              ? 1
              : 0;
        if (!delta) return;
        e.preventDefault();
        const action = start();
        action.move(delta * (e.shiftKey ? 40 : 12));
        action.end(true);
      }}
    />
  );
}
