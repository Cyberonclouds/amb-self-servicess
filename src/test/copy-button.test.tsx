import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { CopyButton } from "@/components/copy-button";

const notifications = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast: notifications }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("Copy actions", () => {
  it.each(["287082", "AMB-TEST", "sample-user", "sample-password"])("copies the selected value %s and confirms success", async (value) => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    render(<CopyButton value={value} label="Selected value" />);
    fireEvent.click(screen.getByRole("button"));
    await waitFor(() => expect(notifications.success).toHaveBeenCalledOnce());
    expect(writeText).toHaveBeenCalledWith(value);
    expect(notifications.error).not.toHaveBeenCalled();
  });
  it("reports a clipboard failure without confirming success", async () => {
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: vi.fn().mockRejectedValue(new Error("Denied")) } });
    render(<CopyButton value="287082" label="Authenticator code" />);
    fireEvent.click(screen.getByRole("button"));
    await waitFor(() => expect(notifications.error).toHaveBeenCalledOnce());
    expect(notifications.success).not.toHaveBeenCalled();
  });
  it("does not copy an expired authenticator code", () => {
    const writeText = vi.fn();
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    render(<CopyButton value="287082" label="Authenticator code" canCopy={() => false} />);
    fireEvent.click(screen.getByRole("button"));
    expect(writeText).not.toHaveBeenCalled();
    expect(notifications.success).not.toHaveBeenCalled();
  });
});