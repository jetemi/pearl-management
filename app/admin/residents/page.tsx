import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentResident } from "@/lib/auth";
import type { ResidentRole } from "@/lib/auth-roles";
import { ResidentsTable } from "@/components/residents/residents-table";
import { PageHeader } from "@/components/ui/page-header";

type DirectoryRow = {
  id: string;
  unit_id: string | null;
  role: string;
  phone: string | null;
  flat_number: string | null;
  owner_name: string | null;
  unit_phone: string | null;
  auth_email: string | null;
};

export default async function ResidentsPage() {
  const resident = await getCurrentResident();

  if (!resident) {
    redirect("/login");
  }

  if (resident.role !== "chairman") {
    return (
      <div>
        <PageHeader title="Residents" />
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 md:p-6 dark:border-amber-400/20 dark:bg-amber-400/10">
          <h2 className="font-semibold text-amber-950 dark:text-amber-100">
            Only the chairman can change roles
          </h2>
          <p className="mt-1 text-sm text-amber-900 dark:text-amber-200">
            If someone&apos;s role or WhatsApp number needs updating, ask the chairman to
            change it from this page.
          </p>
        </div>
      </div>
    );
  }

  const supabase = await createClient();
  const { data: rows, error } = await supabase.rpc(
    "get_residents_directory_for_chairman"
  );

  if (error) {
    throw new Error(error.message);
  }

  const residents = (rows as DirectoryRow[] | null)?.map((r) => ({
    id: r.id,
    unit_id: r.unit_id,
    role: r.role as ResidentRole,
    phone: r.phone,
    auth_email: r.auth_email,
    units:
      r.unit_id == null
        ? null
        : {
            flat_number: r.flat_number ?? "",
            owner_name: r.owner_name ?? "",
            phone: r.unit_phone,
          },
  }));

  const sorted = (residents ?? []).sort((a, b) => {
    const getFlat = (u: {
      units?: { flat_number?: string } | { flat_number?: string }[] | null;
    }) =>
      Array.isArray(u.units)
        ? u.units[0]?.flat_number ?? ""
        : u.units?.flat_number ?? "";
    const flatA = getFlat(a);
    const flatB = getFlat(b);
    if (flatA !== flatB) return flatA.localeCompare(flatB, undefined, { numeric: true });
    const roleOrder = {
      chairman: 0,
      treasurer: 1,
      secretary: 2,
      resident: 3,
      facility_manager: 4,
    };
    return (
      roleOrder[a.role as keyof typeof roleOrder] -
      roleOrder[b.role as keyof typeof roleOrder]
    );
  });

  return (
    <div>
      <PageHeader
        title="Residents"
        description="Everyone who can sign in, the role they hold, and the WhatsApp number used when you share links with them."
      />
      <p className="-mt-2 mb-5 max-w-[62ch] text-sm text-zinc-600 md:-mt-4 dark:text-zinc-400">
        Facility managers get request notifications at their sign-in email.
        WhatsApp share links use the number set here, or the phone on the unit
        registry.
      </p>
      <ResidentsTable residents={sorted} />
    </div>
  );
}
