import { PrivateAccess } from "../features/account/PrivateAccess";
import type { Metadata } from "next";
import { cookies } from "next/headers";

import { AppIntlProvider } from "../i18n/AppIntlProvider";
import { APP_LOCALE_COOKIE_NAME, normalizeAppLocale } from "../i18n/locale";
import { loadAppMessages } from "../i18n/messages";
import { CardImageCollectionRevisionProvider } from "../features/cards/card-image-service";
import { currentPersonalCardImageCollectionRevision } from "../server/card-image-runtime";
import { NETGRID_BUILD_INFO } from "../lib/app-build-info";
import { configuredServerHttp } from "../lib/server-endpoint";
import "./globals.css";
import "./styles/entry.css";
import "./styles/match-start.css";

export const metadata: Metadata = {
  title: "NETGRID",
  description: "Private NETGRID Spieloberfläche",
  icons: {
    icon: "/brand/netgrid.ico",
    shortcut: "/brand/netgrid.ico",
  },
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const privateAccess =
    process.env.NETGRID_DEPLOYMENT_PROFILE === "private_internet";
  const cookieStore = await cookies();
  const locale = normalizeAppLocale(
    cookieStore.get(APP_LOCALE_COOKIE_NAME)?.value,
  );
  const messages = await loadAppMessages(locale);
  const cardImageCollectionRevision =
    await currentPersonalCardImageCollectionRevision();

  return (
    <html
      lang={locale}
      data-netgrid-account-required={privateAccess ? "true" : undefined}
      data-netgrid-server-origin={configuredServerHttp()}
      data-netgrid-build={`${NETGRID_BUILD_INFO.productVersion}/${NETGRID_BUILD_INFO.buildNumber}/${NETGRID_BUILD_INFO.commit}`}
    >
      <body>
        <AppIntlProvider locale={locale} messages={messages}>
          <CardImageCollectionRevisionProvider
            revision={cardImageCollectionRevision}
          >
            {privateAccess ? (
              <PrivateAccess>{children}</PrivateAccess>
            ) : (
              children
            )}
          </CardImageCollectionRevisionProvider>
        </AppIntlProvider>
      </body>
    </html>
  );
}
