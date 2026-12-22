"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { useLocale, useTranslations } from "use-intl/react";

import {
  APP_LOCALES,
  appLocaleCookie,
  normalizeAppLocale,
  type AppLocale,
} from "./locale";

const APP_LOCALE_MESSAGE_KEYS: Record<
  AppLocale,
  "german" | "english" | "french"
> = {
  de: "german",
  en: "english",
  fr: "french",
};

const APP_LOCALE_SELF_NAMES: Record<AppLocale, string> = {
  de: "Deutsch",
  en: "English",
  fr: "Français",
};

export function LocaleSelect({
  className = "",
  presentation = "default",
}: {
  className?: string;
  presentation?: "default" | "header";
}) {
  const locale = normalizeAppLocale(useLocale());
  const t = useTranslations("LocaleSettings");
  const router = useRouter();

  function selectLocale(nextLocale: AppLocale): void {
    if (nextLocale === locale) return;
    document.cookie = appLocaleCookie(nextLocale);
    document.documentElement.lang = nextLocale;
    router.refresh();
  }

  if (presentation === "default") {
    return (
      <FlagMenu className={className} locale={locale} onSelect={selectLocale} />
    );
  }

  return (
    <label className={`localeSelect ${className}`.trim()}>
      <LanguageGlobeIcon />
      <span className="srOnly">{t("groupLabel")}</span>
      <select
        value={locale}
        onChange={(event) =>
          selectLocale(normalizeAppLocale(event.target.value))
        }
        aria-label={t("groupLabel")}
        title={t("groupLabel")}
      >
        {APP_LOCALES.map((optionLocale) => (
          <option key={optionLocale} value={optionLocale}>
            {APP_LOCALE_SELF_NAMES[optionLocale]}
          </option>
        ))}
      </select>
    </label>
  );
}

function FlagMenu({
  className,
  locale,
  onSelect,
}: {
  className: string;
  locale: AppLocale;
  onSelect(locale: AppLocale): void;
}) {
  const t = useTranslations("LocaleSettings");
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const label = t("groupLabel");

  function close() {
    setOpen(false);
    trigger.current?.focus();
  }

  return (
    <div
      className={`localeFlagMenu ${className}`.trim()}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          event.preventDefault();
          close();
          return;
        }
        if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key))
          return;
        event.preventDefault();
        if (!open) {
          setOpen(true);
          return;
        }
        const items = Array.from(
          event.currentTarget.querySelectorAll<HTMLButtonElement>(
            '[role="menuitemradio"]',
          ),
        );
        const current = items.indexOf(
          document.activeElement as HTMLButtonElement,
        );
        const offset = event.key === "ArrowDown" ? 1 : -1;
        const next =
          event.key === "Home"
            ? 0
            : event.key === "End"
              ? items.length - 1
              : (current + offset + items.length) % items.length;
        items[next]?.focus();
      }}
    >
      <button
        type="button"
        ref={trigger}
        aria-label={`${label} – ${t(APP_LOCALE_MESSAGE_KEYS[locale])}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        title={label}
        onClick={() => setOpen(!open)}
      >
        <LocaleFlag locale={locale} />
        {t(APP_LOCALE_MESSAGE_KEYS[locale])}
        <svg width="12" height="8" viewBox="0 0 12 8" aria-hidden="true">
          <path
            d="M1 1l5 5 5-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          />
        </svg>
      </button>
      {open && (
        <div role="menu" id={menuId} aria-label={label}>
          {APP_LOCALES.map((value) => (
            <button
              key={value}
              type="button"
              role="menuitemradio"
              aria-checked={value === locale}
              autoFocus={value === locale}
              tabIndex={-1}
              onClick={() => {
                close();
                onSelect(value);
              }}
            >
              <LocaleFlag locale={value} />
              {t(APP_LOCALE_MESSAGE_KEYS[value])}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function LocaleFlag({ locale }: { locale: AppLocale }) {
  return (
    <svg
      data-locale-flag={locale}
      viewBox="0 0 60 40"
      width="24"
      height="16"
      aria-hidden="true"
    >
      {locale === "de" && (
        <g transform="scale(1 1.333333)">
          <path fill="#000" d="M0 0h60v10H0z" />
          <path fill="#d00" d="M0 10h60v10H0z" />
          <path fill="#ffce00" d="M0 20h60v10H0z" />
        </g>
      )}
      {locale === "en" && (
        <g transform="translate(-10 0) scale(1.333333)">
          <path fill="#012169" d="M0 0h60v30H0z" />
          <path stroke="#fff" strokeWidth="6" d="M0 0l60 30M60 0L0 30" />
          <path
            fill="#c8102e"
            d="M0 0l30 15h-4.47L0 2.24zM60 30L30 15h4.47L60 27.76zM60 0L30 15v-2.24L55.53 0zM0 30l30-15v2.24L4.47 30z"
          />
          <path stroke="#fff" strokeWidth="10" d="M30 0v30M0 15h60" />
          <path stroke="#c8102e" strokeWidth="6" d="M30 0v30M0 15h60" />
        </g>
      )}
      {locale === "fr" && (
        <>
          <path fill="#002654" d="M0 0h20v40H0z" />
          <path fill="#fff" d="M20 0h20v40H20z" />
          <path fill="#ed2939" d="M40 0h20v40H40z" />
        </>
      )}
    </svg>
  );
}

function LanguageGlobeIcon() {
  return (
    <svg
      className="optionsHeaderLocaleIcon"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <circle className="optionsHeaderLocaleIconFill" cx="12" cy="12" r="10" />
      <path
        className="optionsHeaderLocaleIconGrid"
        d="M2.75 12h18.5M12 2c2.85 2.72 4.4 6.2 4.4 10S14.85 19.28 12 22M12 2c-2.85 2.72-4.4 6.2-4.4 10S9.15 19.28 12 22"
      />
    </svg>
  );
}
