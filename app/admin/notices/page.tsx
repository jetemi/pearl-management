import { createClient } from "@/lib/supabase/server";
import { NoticesView } from "@/components/notices/notices-view";
import { format } from "date-fns";
import { PageHeader } from "@/components/ui/page-header";

export default async function NoticesPage() {
  const supabase = await createClient();

  const { data: notices } = await supabase
    .from("notices")
    .select("id, title, body, created_at")
    .order("created_at", { ascending: false });

  const formattedNotices = (notices ?? []).map((n) => ({
    ...n,
    created_at_formatted: format(new Date(n.created_at), "MMM d, yyyy"),
  }));

  return (
    <div>
      <PageHeader
        title="Notice board"
        description="Post announcements residents see on their home page, and email any notice to every resident when it needs their attention."
      />
      <NoticesView notices={formattedNotices} />
    </div>
  );
}
