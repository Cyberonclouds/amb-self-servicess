import { supabase } from "@/integrations/supabase/client";

export type WalletDepositStatus = "Pending" | "Approved" | "Rejected";

export type WalletDeposit = {
  id: string;
  user_id: string;
  user_email: string | null;
  amount: number;
  reference: string;
  note: string | null;
  status: WalletDepositStatus;
  created_at: string;
  reviewed_at: string | null;
};

export const MIN_DEPOSIT = 100;
export const MAX_DEPOSIT = 5_000_000;

export function isValidDepositAmount(value: number): boolean {
  return Number.isSafeInteger(value) && value >= MIN_DEPOSIT && value <= MAX_DEPOSIT;
}

type DbError = { message: string } | null;
type DbResult = PromiseLike<{ data: unknown; error: DbError }>;
type QueryBuilder = DbResult & {
  eq: (column: string, value: unknown) => QueryBuilder;
  order: (column: string, options?: { ascending?: boolean }) => QueryBuilder;
  limit: (count: number) => QueryBuilder;
  maybeSingle: () => PromiseLike<{ data: unknown; error: DbError }>;
};

// The generated Supabase types update when Lovable applies docs/lovable-wallet-and-premium.sql.
// Keep the new wallet RPCs/tables behind a narrow cast so the app still compiles before then.
const db = supabase as unknown as {
  from: (table: string) => { select: (columns?: string) => QueryBuilder };
  rpc: (
    fn: string,
    args?: Record<string, unknown>,
  ) => PromiseLike<{ data: unknown; error: DbError }>;
};

function asDeposits(data: unknown): WalletDeposit[] {
  return Array.isArray(data) ? (data as WalletDeposit[]) : [];
}

export async function listMyWalletDeposits(userId: string): Promise<WalletDeposit[]> {
  const { data, error } = await db
    .from("wallet_deposits")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(30);
  if (error) throw new Error(error.message);
  return asDeposits(data);
}

export async function listAllWalletDeposits(): Promise<WalletDeposit[]> {
  const { data, error } = await db
    .from("wallet_deposits")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw new Error(error.message);
  return asDeposits(data);
}

export async function requestWalletDeposit(input: {
  amount: number;
  reference: string;
  note: string;
}): Promise<string | null> {
  const { error } = await db.rpc("request_wallet_deposit", {
    _amount: input.amount,
    _reference: input.reference,
    _note: input.note,
  });
  return error?.message ?? null;
}

export async function reviewWalletDeposit(
  id: string,
  approve: boolean,
): Promise<string | null> {
  const { error } = await db.rpc("review_wallet_deposit", {
    _id: id,
    _approve: approve,
  });
  return error?.message ?? null;
}

export async function becomePremiumUser(): Promise<string | null> {
  const { error } = await db.rpc("become_premium_user");
  return error?.message ?? null;
}

export async function fetchPremiumUser(userId: string): Promise<boolean> {
  const { data, error } = await db
    .from("wallets")
    .select("premium_user")
    .eq("user_id", userId)
    .maybeSingle();
  if (error || !data) return false;
  return Boolean((data as { premium_user?: boolean }).premium_user);
}
