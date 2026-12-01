import { redirect } from "next/navigation";
import { getCurrentResident } from "@/lib/auth";
import { canAccessAdminArea } from "@/lib/auth-roles";
import { ResidentShell } from "@/components/shell/resident-shell";

export default async function MyLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const resident = await getCurrentResident();

  if (!resident) {
    redirect("/login");
  }

  const estateName =
    process.env.NEXT_PUBLIC_ESTATE_NAME ?? "Estate Management";

  return (
    <ResidentShell
      estateName={estateName}
      flatNumber={resident.units?.flat_number}
      showHousehold={!!resident.unit_id}
      showAdmin={canAccessAdminArea(resident.role)}
    >
      {children}
    </ResidentShell>
  );
}
