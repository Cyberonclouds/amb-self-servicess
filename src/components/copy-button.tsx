import { useState } from "react";
import { Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function CopyButton({ value, label, disabled = false, canCopy }: { value: string; label: string; disabled?: boolean; canCopy?: () => boolean }) {
  const [busy, setBusy] = useState(false);
  const copy = async () => {
    if (disabled || busy || !value || (canCopy && !canCopy())) return;
    setBusy(true);
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${label} copied`);
    } catch {
      toast.error(`Could not copy ${label.toLowerCase()}. Please try again.`);
    } finally {
      setBusy(false);
    }
  };
  return <Button type="button" variant="ghost" size="icon" className="shrink-0 text-muted-foreground" aria-label={`Copy ${label.toLowerCase()}`} title={`Copy ${label.toLowerCase()}`} disabled={disabled || busy || !value} onClick={copy}><Copy /></Button>;
}