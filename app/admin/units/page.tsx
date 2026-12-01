import { createClient } from "@/lib/supabase/server";
import { UnitsTable, AddUnitButton, ImportUnitsButton } from "@/components/units/units-table";
import { PageHeader } from "@/components/ui/page-header";

export default async function UnitsPage() {
  const supabase = await createClient();
  const { data: units } = await supabase
    .from("units")
    .select("*")
    .order("flat_number");

  return (
    <div>
      <PageHeader
        title="Units"
        description="Every flat in the estate, who owns it and whether it's on the generator, so billing goes to the right people."
        actions={
          <>
            <ImportUnitsButton />
            <AddUnitButton />
          </>
        }
      />
      <UnitsTable units={units ?? []} />
    </div>
  );
}
