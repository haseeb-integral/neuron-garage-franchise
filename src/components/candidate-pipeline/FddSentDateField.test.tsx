import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FddSentDateField } from "./FddSentDateField";

const mocks = vi.hoisted(() => ({
  sentAt: null as string | null,
  events: [] as { event: string }[],
  status: "queued",
  invoke: vi.fn(),
  copies: [] as Record<string, unknown>[],
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    functions: { invoke: mocks.invoke },
    from: (table: string) => {
      const result = () => ({ error: null, data:
        table === "candidate_compliance" ? { fdd_sent_at: mocks.sentAt, fdd_received_at: null, fdd_file_id: null } :
        table === "fdd_delivery_events" ? mocks.events :
        table === "fdd_email_sends" ? { status: mocks.status, error_message: null } :
        table === "fa_deliveries" ? mocks.copies : [] });
      const chain = {
        select: () => chain, eq: () => chain, neq: () => chain, order: () => chain, limit: () => chain,
        maybeSingle: () => Promise.resolve(result()),
        then: (resolve: (value: ReturnType<typeof result>) => void) => Promise.resolve(result()).then(resolve),
      };
      return chain;
    },
  },
}));

describe("FDD action completion evidence", () => {
  beforeEach(() => {
    mocks.sentAt = null;
    mocks.events = [];
    mocks.status = "queued";
    mocks.copies = [];
    mocks.invoke.mockReset().mockResolvedValue({ data: { success: true }, error: null });
  });
  afterEach(() => { cleanup(); vi.useRealTimers(); });

  it("recognizes a saved staff-recorded send after reopening", async () => {
    mocks.sentAt = "2026-11-16T18:35:00Z";
    const complete = vi.fn();
    render(<FddSentDateField candidateDbId="candidate" onCompletionChange={complete} />);
    await waitFor(() => expect(complete).toHaveBeenCalledWith(true));
    expect(mocks.invoke).not.toHaveBeenCalled();
  });

  it("recognizes an existing emailed delivery event", async () => {
    mocks.events = [{ event: "emailed" }];
    const complete = vi.fn();
    render(<FddSentDateField candidateDbId="candidate" onCompletionChange={complete} />);
    await waitFor(() => expect(complete).toHaveBeenCalledWith(true));
  });

  it("does not count a legacy display date or download as sending proof", async () => {
    mocks.events = [{ event: "downloaded" }];
    const complete = vi.fn();
    render(<FddSentDateField candidateDbId="candidate" fallbackDate="2026-11-16" onCompletionChange={complete} />);
    await waitFor(() => expect(complete).toHaveBeenCalledWith(false));
    expect(complete).not.toHaveBeenCalledWith(true);
  });

  it.each(["queued", "failed"])("does not complete for a %s email", async (status) => {
    mocks.status = status;
    const complete = vi.fn();
    render(<FddSentDateField candidateDbId="candidate" onCompletionChange={complete} />);
    await waitFor(() => expect(complete).toHaveBeenCalledWith(false));
    vi.useFakeTimers();
    fireEvent.click(screen.getByRole("button", { name: "Email FDD" }));
    await act(async () => { await vi.advanceTimersByTimeAsync(31000); });
    expect(mocks.invoke).toHaveBeenCalledTimes(1);
    expect(complete).not.toHaveBeenCalledWith(true);
  });

  it("completes only after sending is confirmed and the saved evidence reloads", async () => {
    const complete = vi.fn();
    render(<FddSentDateField candidateDbId="candidate" onCompletionChange={complete} />);
    await waitFor(() => expect(complete).toHaveBeenCalledWith(false));
    vi.useFakeTimers();
    fireEvent.click(screen.getByRole("button", { name: "Email FDD" }));
    await act(async () => { await vi.advanceTimersByTimeAsync(0); });
    expect(complete).not.toHaveBeenCalledWith(true);
    mocks.status = "sent";
    mocks.sentAt = "2026-11-16T18:35:00Z";
    await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
    expect(complete).toHaveBeenLastCalledWith(true);
  });

  it("builds the finished agreement first and sends it in the same email as the FDD", async () => {
    mocks.invoke.mockImplementation((name: string) => Promise.resolve(name === "fa-staff"
      ? { data: { delivery: { id: "copy-1" } }, error: null } : { data: { success: true }, error: null }));
    render(<FddSentDateField candidateDbId="candidate" />);
    fireEvent.change(await screen.findByLabelText(/Exhibit A Geographic Area/), { target: { value: " Travis County, Texas " } });
    fireEvent.click(screen.getByRole("button", { name: "Email FDD and finished agreement" }));
    await waitFor(() => expect(mocks.invoke).toHaveBeenCalledTimes(2));
    expect(mocks.invoke.mock.calls[0]).toEqual(["fa-staff", { body: { action: "prepare_finished_copy", candidate_id: "candidate", geographic_area: "Travis County, Texas" } }]);
    expect(mocks.invoke.mock.calls[1][0]).toBe("send-transactional-email");
    expect(mocks.invoke.mock.calls[1][1].body.fddRequest.faDeliveryId).toBe("copy-1");
  });

  it("keeps the emailed Exhibit A locked, and emailing the FDD again makes no new agreement copy", async () => {
    mocks.copies = [
      { id: "failed-1", status: "failed", geographic_area: "A later try that was never sent", created_at: "2026-12-07T05:00:00Z" },
      { id: "sent-1", status: "sent", geographic_area: "Telluride, CO", sent_at: "2026-12-07T04:02:53Z", created_at: "2026-12-07T04:02:49Z" },
    ];
    render(<FddSentDateField candidateDbId="candidate" />);
    const box = await screen.findByLabelText(/Exhibit A Geographic Area/);
    await waitFor(() => expect(box).toHaveValue("Telluride, CO"));
    expect(box).toHaveAttribute("readonly");
    fireEvent.click(screen.getByRole("button", { name: "Email FDD" }));
    await waitFor(() => expect(mocks.invoke).toHaveBeenCalledTimes(1));
    expect(mocks.invoke.mock.calls[0][0]).toBe("send-transactional-email");
    expect(mocks.invoke.mock.calls[0][1].body.fddRequest.faDeliveryId).toBeUndefined();
  });

  it("makes a new agreement copy only after staff choose to change the emailed Exhibit A", async () => {
    mocks.copies = [{ id: "sent-1", status: "sent", geographic_area: "Telluride, CO", sent_at: "2026-12-07T04:02:53Z", created_at: "2026-12-07T04:02:49Z" }];
    mocks.invoke.mockImplementation((name: string) => Promise.resolve(name === "fa-staff"
      ? { data: { delivery: { id: "copy-2" } }, error: null } : { data: { success: true }, error: null }));
    render(<FddSentDateField candidateDbId="candidate" />);
    fireEvent.click(await screen.findByRole("button", { name: "Change it" }));
    expect(screen.getByText(/the 7 days start over/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Exhibit A Geographic Area/), { target: { value: "Ouray, CO" } });
    fireEvent.click(screen.getByRole("button", { name: "Email FDD and finished agreement" }));
    await waitFor(() => expect(mocks.invoke).toHaveBeenCalledTimes(2));
    expect(mocks.invoke.mock.calls[0][1].body.geographic_area).toBe("Ouray, CO");
  });

  it("emails nothing when the finished agreement cannot be prepared", async () => {
    mocks.invoke.mockResolvedValue({ data: null, error: { message: "boom" } });
    render(<FddSentDateField candidateDbId="candidate" />);
    fireEvent.change(await screen.findByLabelText(/Exhibit A Geographic Area/), { target: { value: "Travis County, Texas" } });
    fireEvent.click(screen.getByRole("button", { name: "Email FDD and finished agreement" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("not confirmed sent"));
    expect(mocks.invoke).toHaveBeenCalledTimes(1);
    expect(mocks.invoke.mock.calls[0][0]).toBe("fa-staff");
  });
});