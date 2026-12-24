import { describe, expect, it } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AxiosError, AxiosHeaders } from "axios";
import { parseApiError } from "../utils/errors";
import { renderWithProviders } from "./renderWithProviders";
import { mockAdminUser } from "./handlers";

describe("TestOps Frontend Behaviour", () => {
  it("redirects unauthenticated users to /login and logs in successfully", async () => {
    const user = userEvent.setup();
    renderWithProviders({ route: "/", user: null });

    expect(await screen.findByRole("heading", { name: /sign in to testops/i })).toBeInTheDocument();

    // Test invalid credentials error display
    await user.type(screen.getByLabelText(/email/i), "qa@example.com");
    await user.type(screen.getByLabelText(/password/i), "wrong");
    await user.click(screen.getByRole("button", { name: /sign in/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/invalid credentials/i);

    // Valid login navigates to Dashboard
    await user.clear(screen.getByLabelText(/password/i));
    await user.type(screen.getByLabelText(/password/i), "StrongPassword123!");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    expect(await screen.findByRole("heading", { name: /quality dashboard/i })).toBeInTheDocument();
    expect(await screen.findByText(/80% pass rate/i)).toBeInTheDocument();
  });

  it("allows registration flow and navigates to login", async () => {
    const user = userEvent.setup();
    renderWithProviders({ route: "/register", user: null });

    await user.type(screen.getByLabelText(/first name/i), "Alice");
    await user.type(screen.getByLabelText(/last name/i), "QA");
    await user.type(screen.getByLabelText(/email/i), "alice@example.com");
    await user.type(screen.getByLabelText(/password/i), "StrongPassword123!");
    await user.click(screen.getByRole("button", { name: /create account/i }));

    expect(await screen.findByRole("heading", { name: /sign in to testops/i })).toBeInTheDocument();
  });

  it("allows Admin to create and archive a project with Esc-closable modal", async () => {
    const user = userEvent.setup();
    renderWithProviders({ route: "/projects", user: mockAdminUser });

    expect(await screen.findByText("E-commerce Platform")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /new project/i }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    // Esc closes modal
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    // Open again and submit
    await user.click(screen.getByRole("button", { name: /new project/i }));
    await user.type(screen.getByLabelText(/project name/i), "Billing App");
    await user.type(screen.getByLabelText(/project key/i), "BILL");
    await user.click(screen.getByRole("button", { name: /create project/i }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("allows QA to list and create test cases", async () => {
    const user = userEvent.setup();
    renderWithProviders({ route: "/test-cases" });

    expect(await screen.findByText("TC-ECOM-001")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /new test case/i }));
    await user.type(screen.getByLabelText(/^title$/i), "Verify logout");
    await user.type(screen.getByLabelText(/^module$/i), "Auth");
    await user.type(screen.getByLabelText(/expected result/i), "User redirected to login");
    await user.click(screen.getByRole("button", { name: /create test case/i }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("allows QA to execute a test case and view bugs with lifecycle transitions", async () => {
    const user = userEvent.setup();
    renderWithProviders({ route: "/executions" });

    expect(await screen.findByText("TC-ECOM-001")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^pass$/i }));

    // Navigate to Bugs via Navbar
    await user.click(screen.getByRole("link", { name: /^bugs$/i }));
    expect(await screen.findByText("BUG-ECOM-001")).toBeInTheDocument();

    // Open Bug Detail modal and verify transition + comment
    await user.click(screen.getByText("Login returns 500 error"));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /move to verified/i }));
    await user.type(screen.getByLabelText(/add investigation comment/i), "Verified in staging");
    await user.click(screen.getByRole("button", { name: /^post$/i }));

    expect(
      await screen.findByText(/verified in staging/i, {}, { timeout: 3000 }),
    ).toBeInTheDocument();
  });

  it("supports creating test runs, archiving projects/cases, mobile menu, and 404 route", async () => {
    const user = userEvent.setup();
    renderWithProviders({ route: "/projects", user: mockAdminUser });

    expect(await screen.findByText("E-commerce Platform")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /archive ecom/i }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^archive$/i }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    // Toggle mobile menu and navigate via mobile nav
    await user.click(screen.getByRole("button", { name: /toggle navigation menu/i }));
    const mobileNav = screen.getByRole("navigation", { name: /mobile/i });
    await user.click(within(mobileNav).getByRole("link", { name: /^executions$/i }));
    expect(await screen.findByRole("heading", { name: /test executions/i })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /new test run/i }));
    await user.type(screen.getByLabelText(/run name/i), "Smoke Run");
    await user.click(screen.getByRole("button", { name: /create run/i }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    // 404 route
    renderWithProviders({ route: "/unknown-route" });
    expect(await screen.findByText("404")).toBeInTheDocument();
  });

  it("supports reporting bugs from BugsPage, filtering dashboard, archiving test cases, and logout", async () => {
    const user = userEvent.setup();
    renderWithProviders({ route: "/" });

    // Filter dashboard by project
    expect(await screen.findByRole("heading", { name: /quality dashboard/i })).toBeInTheDocument();
    expect(await screen.findByRole("option", { name: /ECOM/i })).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText(/filter by project/i), "1");
    expect(await screen.findByText(/80% pass rate/i)).toBeInTheDocument();

    // Navigate to Test Cases via Primary nav, filter & archive
    const primaryNav = screen.getByRole("navigation", { name: /primary/i });
    await user.click(within(primaryNav).getByRole("link", { name: /^test cases$/i }));
    expect(await screen.findByText("TC-ECOM-001")).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText(/^priority$/i), "HIGH");
    await user.click(screen.getByRole("button", { name: /archive tc-ecom-001/i }));
    await user.click(screen.getByRole("button", { name: /^archive$/i }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    // Navigate to Bugs, filter & create a new bug
    await user.click(screen.getByRole("link", { name: /^bugs$/i }));
    expect(await screen.findByText("BUG-ECOM-001")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /report bug/i }));
    await user.type(screen.getByLabelText(/bug title/i), "Cart total wrong");
    await user.type(screen.getByLabelText(/steps to reproduce/i), "1. Add item");
    await user.type(screen.getByLabelText(/expected behavior/i), "$10");
    await user.type(screen.getByLabelText(/actual behavior/i), "$20");
    await user.click(screen.getByRole("button", { name: /submit bug/i }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    // Logout
    await user.click(screen.getByRole("button", { name: /logout/i }));
    expect(await screen.findByRole("heading", { name: /sign in to testops/i })).toBeInTheDocument();
  }, 10000);

  it("parses Axios and generic errors cleanly", () => {
    expect(parseApiError(new Error("Boom"))).toBe("Boom");
    const axiosFieldErr = new AxiosError("Bad Request", "400", undefined, undefined, {
      status: 400,
      statusText: "Bad Request",
      headers: {},
      config: { headers: new AxiosHeaders() },
      data: { email: ["Already exists"] },
    });
    expect(parseApiError(axiosFieldErr)).toContain("email: Already exists");
  });
});
