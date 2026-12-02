import { Loader2 } from "lucide-react";

export default function Spinner({ full = false }: { full?: boolean }) {
  return (
    <div className={`flex items-center justify-center text-navy-600 ${full ? "min-h-screen" : "py-10"}`}>
      <Loader2 className="h-6 w-6 animate-spin" />
    </div>
  );
}
