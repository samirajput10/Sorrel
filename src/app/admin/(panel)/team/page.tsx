import type { Metadata } from "next";
import { Suspense } from "react";

import { TeamManager } from "@/components/admin/team-manager";
import { PageHeader, PageSkeleton } from "@/components/admin/ui";
import { dateTime } from "@/lib/admin-format";
import { requireAdmin } from "@/lib/server/auth";
import { listTeam } from "@/lib/server/data/users";
import { storeTimezone } from "@/lib/server/store";

export const metadata: Metadata = { title: "Team" };

async function Team() {
  const admin = await requireAdmin("team:manage", "/admin/team");
  const tz = storeTimezone();
  const team = await listTeam();
  const rows = team.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role as "staff" | "admin",
    createdAt: u.createdAt,
    lastLogin: u.lastLoginAt ? dateTime(u.lastLoginAt, tz) : "Never",
    self: u.id === admin.id,
  }));
  return (
    <>
      <PageHeader title="Team" description="People who can sign in to this dashboard. Role changes take effect immediately — the person is signed out." />
      <TeamManager rows={rows} />
    </>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Team />
    </Suspense>
  );
}
