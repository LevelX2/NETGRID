import { useId } from "react";
import { useTranslations } from "use-intl/react";

/** The controller has no profile or selectable portrait ID. */
export function AiPortrait() {
  const id = useId();
  const t = useTranslations("Games.recent.identity");
  return (
    <span className="playerPortrait aiPortrait" role="img" aria-label={t("ai")}>
      <svg viewBox="0 0 80 80" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id={id + "-armor"} x2="0.62" y2="1">
            <stop stopColor="#f3ffff" />
            <stop offset=".43" stopColor="#66e5fa" />
            <stop offset="1" stopColor="#3475bc" />
          </linearGradient>
          <radialGradient id={id + "-iris"}>
            <stop offset=".18" stopColor="#fffde1" />
            <stop offset=".44" stopColor="#ffd252" />
            <stop offset=".68" stopColor="#ff6731" />
            <stop offset="1" stopColor="#ec224b" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="80" height="80" fill="#060f25" />
        <path fill="#123a66" d="M0 16 16 0h48l16 16v48L64 80H16L0 64Z" />
        <path
          stroke="#44efff"
          strokeWidth="2"
          fill="none"
          d="M2 32V18L18 2h12m20 0h12l16 16v14M2 54v8l16 16h6m32 0h6l16-16v-8"
        />
        <path fill="#081329" d="m8 26 19-17h26l19 17v29L52 76H28L8 55Z" />
        <path
          fill={`url(#${id}-armor)`}
          d="m10 30 9-14 12-8h18l12 8 9 14-21-5H31Zm1 10 10 9 8 2 6 18-12-8-10-10Zm58 0-10 9-8 2-6 18 12-8 10-10Z"
        />
        <path fill="#215693" d="m18 24 12-13h20l12 13-13-4H31Z" />
        <path fill="#091a32" d="M32 7h16l-3 13-5 4-5-4Z" />
        <path fill="#9affff" d="M36 8h8l-2 9-2 2-2-2Z" />
        <path
          fill="#42e8ff"
          d="M5 32h5v17l-5-4Zm70 0h-5v17l5-4ZM29 51l11 4 11-4-7 19h-8Z"
        />
        <path fill="#13294d" d="m34 56 6 2 6-2-4 12h-4Z" />
        <path fill="#ff5839" d="m12 32 28 3 28-3-7 9-21 4-21-4Z" />
        <path fill="#ffe89a" d="m15 34 25 4 25-4-5 5-20 3-20-3Z" />
        <circle cx="40" cy="39" r="15" fill={`url(#${id}-iris)`} />
        <path fill="#fffdf3" d="m40 31 6 8-6 8-6-8Z" />
      </svg>
    </span>
  );
}
