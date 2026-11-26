export type Txn = { id: string; date: string; desc: string; amount: number };
export type Work = { token: string; service: string; type?: string; name: string; createdAt: number; expiresAt: number; usesLeft: number };
type State = { balance: number; txns: Txn[]; works: Work[] };

const KEY = "amb-self-services";
export const SESSION_FEE = 500;
export const TOKEN_DAYS = 4;
export const TOKEN_USES = 3;

export function load(): State {
  if (typeof window === "undefined") return { balance: 12500, txns: [], works: [] };
  try { const s = localStorage.getItem(KEY); if (s) return JSON.parse(s) as State; } catch { /* ignore */ }
  return { balance: 12500, txns: [{ id: "t0", date: new Date().toISOString(), desc: "Wallet opening balance", amount: 12500 }], works: [] };
}
function save(s: State) { localStorage.setItem(KEY, JSON.stringify(s)); }
function log(s: State, desc: string, amount = 0) { s.txns.unshift({ id: crypto.randomUUID(), date: new Date().toISOString(), desc, amount }); }

export function createWork(service: string, name: string, type?: string): { ok: true; work: Work } | { ok: false; error: string } {
  const s = load();
  if (s.balance < SESSION_FEE) { log(s, `Failed: insufficient balance for ${service}`); save(s); return { ok: false, error: "Insufficient wallet balance. Please fund your wallet." }; }
  s.balance -= SESSION_FEE;
  const token = "AMB-" + Math.random().toString(36).slice(2, 8).toUpperCase();
  const now = Date.now();
  const work: Work = { token, service, name, createdAt: now, expiresAt: now + TOKEN_DAYS * 864e5, usesLeft: TOKEN_USES, ...(type ? { type } : {}) };
  s.works.unshift(work);
  log(s, `${service}${type ? ` (${type})` : ""} — ${name} · token ${token}`, -SESSION_FEE);
  save(s);
  return { ok: true, work };
}

export function useToken(token: string): { ok: true; work: Work } | { ok: false; error: string } {
  const s = load();
  const w = s.works.find((x) => x.token === token.trim().toUpperCase());
  if (!w) { log(s, `Failed token attempt: ${token}`); save(s); return { ok: false, error: "Token not found." }; }
  if (Date.now() > w.expiresAt) return { ok: false, error: "This token has expired." };
  if (w.usesLeft <= 0) return { ok: false, error: "This token has no uses left." };
  w.usesLeft -= 1;
  log(s, `Previous work accessed with token ${w.token} (${w.usesLeft} uses left)`);
  save(s);
  return { ok: true, work: w };
}

export function otpFor(token: string, slot: number) {
  let h = 2166136261;
  for (const c of token + slot) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return String(Math.abs(h) % 1e6).padStart(6, "0");
}

export const PORTALS: Record<string, string> = {
  CAC: "https://search.cac.gov.ng",
  "Court Affidavit": "https://www.ecourt.gov.ng",
};
