import { describe, expect, it } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LoginForm } from "@/components/modules/auth/login-form";
import { renderWithProviders } from "../utils";

describe("<LoginForm />", () => {
  it("shows validation errors when submitted empty", async () => {
    renderWithProviders(<LoginForm />);
    await userEvent.click(screen.getByRole("button", { name: /^sign in$/i }));
    expect(await screen.findByText(/enter a valid email address/i)).toBeInTheDocument();
    expect(screen.getByText(/password is required/i)).toBeInTheDocument();
  });

  it("surfaces API errors for wrong credentials", async () => {
    renderWithProviders(<LoginForm />);
    await userEvent.type(screen.getByLabelText(/email/i), "doctor@citycare.in");
    await userEvent.type(screen.getByLabelText(/^password$/i), "Wrong@123");
    await userEvent.click(screen.getByRole("button", { name: /^sign in$/i }));
    await waitFor(
      () => expect(screen.getByRole("alert")).toHaveTextContent(/incorrect email or password/i),
      { timeout: 8000 },
    );
  });
});
