"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "use-intl/react";
import type { PreferenceUpdate } from "../settings/preference-storage";
import {
  defaultLayout,
  visiblePanels,
  windowFeatures,
  type Geometry,
  type Panel,
  type RailLayout,
} from "./layout";

type Popup = { window: Window; host: HTMLElement; dispose(): void };
type Save = (update: PreferenceUpdate<RailLayout>) => boolean;

function createWindow(id: Panel, features: string, title: string) {
  const child = window.open("", "_blank", features);
  if (!child || child.closed) return null;
  try {
    child.opener = null;
    const doc = child.document;
    doc.title = title;
    // Only copy presentation. No application bootstrap, scripts, state or new transport.
    for (const style of document.querySelectorAll(
      'link[rel="stylesheet"],style',
    )) {
      const clone = style.cloneNode(true) as HTMLElement;
      if (style instanceof HTMLLinkElement)
        clone.setAttribute("href", style.href);
      doc.head.appendChild(clone);
    }
    const host = doc.createElement("main");
    host.className = "matchPopup";
    host.dataset.panel = id;
    doc.body.appendChild(host);
    return { window: child, host };
  } catch (error) {
    child.close();
    throw error;
  }
}

function geometry(child: Window): Geometry | undefined {
  if (child.closed || !child.innerWidth || !child.innerHeight) return;
  return {
    left: child.screenX,
    top: child.screenY,
    width: child.innerWidth,
    height: child.innerHeight,
  };
}

export function useMatchWindows(
  scope: string | null,
  chat: boolean,
  theme: string,
  layout: RailLayout,
  save: Save,
  reveal: () => void,
) {
  const t = useTranslations("MatchRail");
  const locale = useLocale();
  const [host, setHost] = useState<HTMLElement | null>(null);
  const [blocked, setBlocked] = useState<Panel | null>(null);
  const [revision, refresh] = useState(0);
  const popups = useMemo(() => new Map<Panel, Popup>(), [scope]);
  const revealRef = useRef(reveal);
  useLayoutEffect(() => {
    revealRef.current = reveal;
  });
  const available = visiblePanels(chat);
  const inline = available.filter((id) => !popups.has(id));

  function close(id: Panel, remember: boolean) {
    const popup = popups.get(id);
    if (!popup) return;
    popups.delete(id);
    popup.dispose();
    if (!popup.window.closed) popup.window.close();
    if (remember)
      save((previous) => ({
        ...previous,
        preferred: previous.preferred.filter((p) => p !== id),
      }));
    refresh((n) => n + 1);
  }
  function dock(id: Panel) {
    close(id, true);
    revealRef.current();
  }
  function open(id: Panel) {
    if (!scope || !available.includes(id) || popups.has(id)) return;
    let popup;
    try {
      popup = createWindow(
        id,
        windowFeatures(id, layout.windows[id], window.screen),
        t(id),
      );
    } catch (error) {
      if (!(error instanceof DOMException)) throw error;
      setBlocked(id);
      return;
    }
    if (!popup) {
      setBlocked(id);
      return;
    }
    setBlocked(null);
    const child = popup.window;
    let last = layout.windows[id];
    const record = () => {
      const rect = geometry(child);
      if (
        !rect ||
        (last &&
          last.width === rect.width &&
          last.height === rect.height &&
          last.left === rect.left &&
          last.top === rect.top)
      )
        return;
      last = rect;
      save((prev) => ({ ...prev, windows: { ...prev.windows, [id]: rect } }));
    };
    const returning = () => {
      if (popups.get(id)?.window === child) dock(id);
    };
    child.addEventListener("pagehide", returning);
    // Browser windows have no portable move event. Also detect a missing pagehide.
    const timer = window.setInterval(() => {
      if (child.closed) returning();
      else record();
    }, 750);
    popups.set(id, {
      ...popup,
      dispose() {
        window.clearInterval(timer);
        if (!child.closed) {
          child.removeEventListener("pagehide", returning);
          record();
        }
      },
    });
    save((prev) => ({
      ...prev,
      preferred: [...prev.preferred.filter((p) => p !== id), id],
      collapsed: { ...prev.collapsed, [id]: false },
    }));
    refresh((n) => n + 1);
  }

  useLayoutEffect(() => {
    for (const [id, popup] of popups) {
      const doc = popup.host.ownerDocument;
      doc.documentElement.lang = locale;
      doc.documentElement.dataset.theme = theme;
      doc.title = t(id);
    }
  }, [revision, popups, locale, theme, t]);

  useLayoutEffect(() => {
    if (!chat) close("chat", false);
  }, [chat]);

  useLayoutEffect(() => {
    setBlocked(null);
    const release = () => {
      for (const id of popups.keys()) close(id, false);
    };
    window.addEventListener("pagehide", release);
    return () => {
      window.removeEventListener("pagehide", release);
      release();
    };
  }, [scope, popups]);

  return {
    host,
    setHost,
    popups,
    inline,
    available,
    layout,
    save,
    open,
    dock,
    blocked,
    clearBlocked: () => setBlocked(null),
    toggle(id: Panel) {
      save((prev) => ({
        ...prev,
        collapsed: { ...prev.collapsed, [id]: !prev.collapsed[id] },
      }));
    },
    dockAll() {
      for (const id of popups.keys()) close(id, true);
      revealRef.current();
    },
    reset() {
      for (const id of popups.keys()) close(id, false);
      setBlocked(null);
      save(defaultLayout);
      revealRef.current();
    },
  };
}

export type MatchWindows = ReturnType<typeof useMatchWindows>;
