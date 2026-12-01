import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { getAuthenticatorCode } from "@/lib/authenticator.functions";
import { CopyButton } from "@/components/copy-button";

export function AuthenticatorCode({ token }: { token: string }) {
  const fetchCode = useServerFn(getAuthenticatorCode);
  const [now, setNow] = useState(0);
  const query = useQuery({
    queryKey: ["authenticator-code", token],
    queryFn: async () => {
      const result = await fetchCode({ data: { token } });
      return { result, receivedAt: Date.now() };
    },
    refetchInterval: (q) => {
      const data = q.state.data;
      return data?.result.ok ? Math.max(500, data.result.expiresAt - data.result.serverTime - (Date.now() - data.receivedAt) + 100) : 5000;
    },
    refetchOnWindowFocus: "always",
    retry: 1,
    gcTime: 0,
  });
  useEffect(() => {
    setNow(Date.now());
    const interval = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(interval);
  }, []);
  const data = query.data;
  const result = data?.result;
  const remaining = result?.ok && data ? Math.max(0, Math.ceil((result.expiresAt - result.serverTime - (now - data.receivedAt)) / 1000)) : 0;
  const active = result?.ok && remaining > 0;
  return (
    <div className="space-y-2 py-2">
      <p className="text-xs text-muted-foreground">Authenticator code</p>
      <div className="flex items-center gap-3">
        <p aria-label="Six-digit authenticator code" className="min-h-10 font-mono text-4xl font-bold tabular-nums text-primary">{active ? result.code : "------"}</p>
        <CopyButton label="Authenticator code" value={active ? result.code : ""} disabled={!active} canCopy={() => Boolean(result?.ok && data && result.expiresAt - result.serverTime - (Date.now() - data.receivedAt) > 0)} />
      </div>
      <p className="text-xs text-muted-foreground">{active ? `Expires in ${remaining}s` : query.isFetching ? "Refreshing code…" : "Code unavailable"}</p>
      {result && !result.ok && <p role="alert" className="text-sm text-destructive">{result.message}</p>}
      {query.isError && <><p role="alert" className="text-sm text-destructive">Could not refresh your code.</p><Button variant="outline" size="sm" onClick={() => query.refetch()}>Retry</Button></>}
    </div>
  );
}