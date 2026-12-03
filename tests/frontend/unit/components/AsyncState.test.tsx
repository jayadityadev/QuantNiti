import { useState } from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { AsyncState } from "../../../../src/frontend/components/ui";
import { ApiError, UNREACHABLE_MESSAGE } from "../../../../src/frontend/api/client";

describe("<AsyncState />", () => {
  it("shows a loading line, not its children, while loading", () => {
    render(
      <AsyncState loading error={null}>
        <p>Real data</p>
      </AsyncState>
    );
    expect(screen.getByRole("status")).toHaveTextContent(/loading/i);
    expect(screen.queryByText("Real data")).not.toBeInTheDocument();
  });

  it("shows the offline state with a retry action when the server cannot be reached", () => {
    const onRetry = vi.fn();
    render(
      <AsyncState loading={false} error={new ApiError("unreachable", UNREACHABLE_MESSAGE)} onRetry={onRetry}>
        <p>Real data</p>
      </AsyncState>
    );
    expect(screen.getByText("Can't reach the QuantNiti server")).toBeInTheDocument();
    expect(screen.queryByText("Real data")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /try again/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("shows the API's message for an HTTP error", () => {
    render(<AsyncState loading={false} error={new ApiError("http", "Stock 'XYZ' not found.", 404)} />);
    expect(screen.getByText("Something went wrong")).toBeInTheDocument();
    expect(screen.getByText("Stock 'XYZ' not found.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /try again/i })).not.toBeInTheDocument();
  });

  it("shows an empty state when there is nothing to show", () => {
    render(<AsyncState loading={false} error={null} isEmpty emptyTitle="No reviews yet" emptyMessage="Be the first." />);
    expect(screen.getByText("No reviews yet")).toBeInTheDocument();
    expect(screen.getByText("Be the first.")).toBeInTheDocument();
  });

  it("renders its children once there is data", () => {
    render(
      <AsyncState loading={false} error={null}>
        <p>Real data</p>
      </AsyncState>
    );
    expect(screen.getByText("Real data")).toBeInTheDocument();
  });

  it("announces a failed widget politely, and a failed user action assertively", () => {
    render(
      <>
        <AsyncState loading={false} error={new ApiError("unreachable", UNREACHABLE_MESSAGE)} />
        <AsyncState loading={false} error={new ApiError("http", "Could not generate.", 500)} />
        <AsyncState urgent loading={false} error={new ApiError("http", "Could not save.", 500)} />
      </>
    );
    expect(screen.getAllByRole("status")).toHaveLength(2);
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    expect(screen.getByRole("alert")).toHaveTextContent("Could not save.");
  });

  it("keeps focus inside the widget after Try again replaces the failure with content", async () => {
    function Widget() {
      const [failed, setFailed] = useState(true);
      return (
        <section data-testid="card">
          <AsyncState loading={false} error={failed ? new ApiError("http", "Nope", 500) : null} onRetry={() => setFailed(false)}>
            <p>Real data</p>
          </AsyncState>
        </section>
      );
    }
    render(<Widget />);
    const retry = screen.getByRole("button", { name: /try again/i });
    retry.focus();
    fireEvent.click(retry);

    expect(await screen.findByText("Real data")).toBeInTheDocument();
    await waitFor(() => expect(document.activeElement).toBe(screen.getByTestId("card")));
  });
  it("leaves focus alone when the user moved elsewhere before the retried request finished", async () => {
    function Widget() {
      const [state, setState] = useState<"failed" | "loading" | "done">("failed");
      return (
        <>
          <section data-testid="card">
            <AsyncState
              loading={state === "loading"}
              error={state === "failed" ? new ApiError("http", "Nope", 500) : null}
              onRetry={() => setState("loading")}
            >
              <p>Real data</p>
            </AsyncState>
          </section>
          <button type="button" onClick={() => setState("done")}>Elsewhere</button>
        </>
      );
    }
    render(<Widget />);
    const retry = screen.getByRole("button", { name: /try again/i });
    retry.focus();
    fireEvent.click(retry);
    await screen.findByTestId("async-loading");

    const elsewhere = screen.getByRole("button", { name: "Elsewhere" });
    elsewhere.focus();
    fireEvent.click(elsewhere);

    expect(await screen.findByText("Real data")).toBeInTheDocument();
    expect(document.activeElement).toBe(elsewhere);
  });
});
