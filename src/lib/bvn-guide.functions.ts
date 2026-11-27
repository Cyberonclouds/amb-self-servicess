import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const Input = z.object({
  bvnType: z.string().max(40),
  category: z.string().max(80),
  bank: z.string().max(60).optional(),
  description: z.string().trim().min(10, "Describe your correction in a bit more detail.").max(1500),
});

export type BvnGuide = { summary: string; documents: string[]; steps: string[]; warnings: string[] };
const list = { type: "array", items: { type: "string" } } as const;

export const generateBvnGuide = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => Input.parse(d))
  .handler(async ({ data }): Promise<{ guide: BvnGuide | null; error: string | null }> => {
    const { generateResponse, GatewayError } = await import("@lovable.dev/ai-gateway");
    try {
      const res = await generateResponse({
        model: "openai/gpt-6-astra",
        instructions: "You help Nigerian customers of AMB Communication Tech Ltd prepare BVN modification requests. Give a practical, tailored document checklist and next steps. Rules of this service: only First Bank, Heritage Bank, Unity Bank and Fidelity Bank are treated for Bank BVN; total change of name is not accepted; date of birth changes of 5 years or more are not accepted; documents must be very clear and any affidavit must be properly signed by the deponent. If the request breaks a rule, say so in warnings. Never ask for or repeat a BVN number. Keep items short and plain.",
        input: [{ role: "user", content: `BVN type: ${data.bvnType}\nModification category: ${data.category}\nBank: ${data.bank || "not given"}\nCustomer description: ${data.description}` }],
        text: { format: { type: "json_schema", name: "bvn_guide", strict: true, schema: {
          type: "object", additionalProperties: false, required: ["summary", "documents", "steps", "warnings"],
          properties: { summary: { type: "string" }, documents: list, steps: list, warnings: list },
        } } },
      });
      let text = "";
      for (const item of res.output ?? []) if (item.type === "message") for (const c of item.content) if (c.type === "output_text") text += c.text;
      if (!text) return { guide: null, error: "The assistant could not prepare a checklist for this request." };
      return { guide: JSON.parse(text) as BvnGuide, error: null };
    } catch (e) {
      if (e instanceof GatewayError) { console.error("bvn guide", e.code, e.ids); return { guide: null, error: e.code === "payment_required" ? "The assistant is out of credits right now. Please try later." : "The assistant is unavailable right now. Please try again shortly." }; }
      throw e;
    }
  });
