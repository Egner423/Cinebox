import { TriangleAlert } from "lucide-react";
import { getMaintenance } from "@/lib/catalog";

export async function MaintenanceBanner() {
  let msg: string | null = null;
  try {
    msg = await getMaintenance();
  } catch {
    msg = null;
  }
  if (!msg) return null;
  return (
    <div role="status" className="relative z-[70] flex items-start justify-center gap-2 bg-amber-500 px-4 py-2 text-center text-sm font-medium text-black">
      <TriangleAlert size={16} className="mt-0.5 shrink-0" />
      <span>{msg}</span>
    </div>
  );
}
