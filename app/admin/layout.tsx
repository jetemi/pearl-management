import { redirect } from "next/navigation";
import { getCurrentResident } from "@/lib/auth";
import { canAccessAdminArea } from "@/lib/auth-roles";
import { AdminNav } from "@/components/admin/admin-nav";
import { displayFont } from "@/lib/fonts";
import { InteractionFeedback } from "@/components/shell/interaction-feedback";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const resident = await getCurrentResident();

  if (!resident) {
    redirect("/login");
  }

  if (!canAccessAdminArea(resident.role)) {
    redirect("/my");
  }

  const estateName =
    process.env.NEXT_PUBLIC_ESTATE_NAME ?? "Estate Management";

  return (
    <div
      className={`${displayFont.variable} estate-theme flex min-h-dvh flex-col bg-zinc-50 text-zinc-900 md:flex-row dark:bg-zinc-950 dark:text-zinc-100`}
    >
      <AdminNav estateName={estateName} role={resident.role} />
      <main className="min-w-0 flex-1 px-4 pt-6 pb-12 md:px-8 md:pt-8 print:p-0">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
      <InteractionFeedback />
    </div>
  );
}
