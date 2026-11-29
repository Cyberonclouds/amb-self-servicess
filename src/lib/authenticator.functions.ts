import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const getAuthenticatorCode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ token: z.string().trim().min(1).max(100) }))
  .handler(async ({ data, context }) => {
    // The database verifies ownership, blocking and a session opened by create_work/use_token.
    // This privileged read is necessary because authenticator secrets must never reach browsers.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: key, error } = await supabaseAdmin.rpc("authenticator_secret", { _user_id: context.userId, _token: data.token });
    if (error) return { ok: false as const, message: "Access expired or unavailable. Open your previous work again with your token." };
    const { generateAuthenticatorCode } = await import("./totp.server");
    try {
      return { ok: true as const, ...generateAuthenticatorCode(key ?? "") };
    } catch {
      return { ok: false as const, message: "The authenticator key has not been configured correctly. Please contact AMB Tech." };
    }
  });