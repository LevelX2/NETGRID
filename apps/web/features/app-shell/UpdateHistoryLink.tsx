import { useTranslations } from "use-intl/react";

export function UpdateHistoryLink({ className }: { className: string }) {
  const t = useTranslations("Settings");
  return (
    <a
      className={className}
      href="https://github.com/LevelX2/NETGRID/wiki/Update-History"
      hrefLang="en"
      target="_blank"
      rel="noopener noreferrer"
    >
      {t("whatsNew")}
      <span className="srOnly"> {t("wikiNewTab")}</span>
    </a>
  );
}
