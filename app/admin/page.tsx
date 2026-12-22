import { Workspace } from "@/components/Workspace";
import { DEFAULT } from "@/lib/permissions";
export const dynamic = "force-dynamic";
export default function AdminPage() {
  return <Workspace slug={DEFAULT} />;
}
