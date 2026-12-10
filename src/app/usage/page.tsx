import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getOptionalUser } from "@/lib/auth";
import { getTokenUsageSummary } from "@/lib/db";
import { UsageDashboard } from "@/components/usage-dashboard";

export const metadata: Metadata = {
  title: "Model & Token Usage · Resume Pipeline",
};

export const dynamic = "force-dynamic";

export default async function UsagePage() {
  const user = await getOptionalUser();
  if (!user) {
    redirect("/login");
  }

  const isAdmin = user.role === "admin";
  const summary = await getTokenUsageSummary({
    userId: isAdmin ? undefined : user.id,
    isAdmin,
    days: null,
    limit: 100,
  });

  return (
    <div className="flex flex-1 flex-col overflow-y-auto">
      <UsageDashboard initialSummary={summary} isAdmin={isAdmin} />
    </div>
  );
}

