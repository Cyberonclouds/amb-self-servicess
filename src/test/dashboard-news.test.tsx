import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { DashboardNews } from "@/components/dashboard-news";

const db = vi.hoisted(() => {
  const insert = vi.fn().mockResolvedValue({ error: null });
  const eq = vi.fn().mockResolvedValue({ data: [], error: null });
  const order = vi.fn(() => ({ eq, then: (resolve: (data: unknown) => void) => resolve({ data: [], error: null }) }));
  return { insert, eq, order };
});
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => ({ select: () => ({ order: db.order }), insert: db.insert }) } }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });
function mount(manage: boolean) {
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><DashboardNews manage={manage} /></QueryClientProvider>);
}
async function fill() {
  fireEvent.click(screen.getByRole("button", { name: "Add news post" }));
  fireEvent.change(screen.getByLabelText("News title"), { target: { value: "Service update" } });
  fireEvent.change(screen.getByLabelText("News message"), { target: { value: "CAC portal is available." } });
}
describe("Dashboard news publishing", () => {
  it("customers request published posts only", async () => {
    mount(false);
    await waitFor(() => expect(db.eq).toHaveBeenCalledWith("published", true));
  });
  it("staff publish the entered news to the customer feed", async () => {
    mount(true); await fill();
    fireEvent.click(screen.getByRole("button", { name: "Publish news" }));
    await waitFor(() => expect(db.insert).toHaveBeenCalledWith(expect.objectContaining({ title: "Service update", body: "CAC portal is available.", published: true })));
  });
  it("drafts remain unpublished", async () => {
    mount(true); await fill();
    fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
    await waitFor(() => expect(db.insert).toHaveBeenCalledWith(expect.objectContaining({ published: false })));
  });
});