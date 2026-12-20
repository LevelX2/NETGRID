import type { ApiPlayerIdentityKind } from "@netgrid/shared";
import { useTranslations } from "use-intl/react";

export function ChatAuthor({
  displayName,
  identityKind,
}: {
  displayName: string;
  identityKind: ApiPlayerIdentityKind;
}) {
  const t = useTranslations("MatchStart.join");
  return (
    <strong>
      <bdi>{displayName}</bdi>
      {identityKind === "guest" && ` (${t("guest")})`}
    </strong>
  );
}
