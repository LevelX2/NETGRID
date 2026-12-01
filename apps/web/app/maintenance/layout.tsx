import type { Metadata } from "next";
import type { ReactNode } from "react";

import MaintenanceShell from "./maintenance-shell";

export const metadata: Metadata = {
  title: "NETGRID Maintenance",
  icons: {
    icon: "/brand/netgrid-maintenance.ico",
    shortcut: "/brand/netgrid-maintenance.ico",
  },
};

export default function MaintenanceLayout({
  children,
}: {
  children: ReactNode;
}) {
  return <MaintenanceShell>{children}</MaintenanceShell>;
}
