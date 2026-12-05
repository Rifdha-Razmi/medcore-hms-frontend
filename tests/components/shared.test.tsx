import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { DataTable } from "@/components/shared/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { ErrorState } from "@/components/shared/states";
import { RoleGuard } from "@/components/shared/role-guard";
import { OtpInput } from "@/components/modules/auth/otp-input";
import { PasswordStrength } from "@/components/modules/auth/password-input";
import { APPOINTMENT_STATUS } from "@/constants/status";
import { ApiError } from "@/lib/api-client";
import { useAuthStore } from "@/store/auth-store";
import { Role, type AuthUser } from "@/types";

describe("<StatusBadge />", () => {
  it("renders the mapped label", () => {
    render(<StatusBadge map={APPOINTMENT_STATUS} status="IN_PROGRESS" />);
    expect(screen.getByText("In progress")).toBeInTheDocument();
  });
});

describe("<DataTable />", () => {
  const columns = [{ key: "n", header: "Name", cell: (r: { id: string; n: string }) => r.n }];
  it("shows an empty state", () => {
    render(
      <DataTable
        columns={columns}
        rows={[]}
        rowKey={(r) => r.id}
        empty={{ title: "Nothing here" }}
      />,
    );
    expect(screen.getByText("Nothing here")).toBeInTheDocument();
  });
  it("renders rows and handles pagination", async () => {
    const onPage = vi.fn();
    render(
      <DataTable
        columns={columns}
        rows={[{ id: "1", n: "Arjun" }]}
        rowKey={(r) => r.id}
        meta={{ page: 1, limit: 1, total: 3, totalPages: 3 }}
        onPageChange={onPage}
      />,
    );
    expect(screen.getByText("Arjun")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /next page/i }));
    expect(onPage).toHaveBeenCalledWith(2);
  });
  it("shows the API error message with retry", async () => {
    const retry = vi.fn();
    render(<ErrorState error={new ApiError(500, "X", "Database unavailable")} onRetry={retry} />);
    expect(screen.getByText("Database unavailable")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /try again/i }));
    expect(retry).toHaveBeenCalled();
  });
});

describe("<RoleGuard />", () => {
  const user = (role: Role, permissions: AuthUser["permissions"] = []) =>
    ({
      id: "u",
      role,
      permissions,
      firstName: "A",
      lastName: "B",
      email: "a@b",
      phone: "",
      hospitalId: "h",
      status: "ACTIVE",
      isEmailVerified: true,
      isPhoneVerified: true,
      createdAt: "",
    }) as AuthUser;

  it("renders children for an allowed role", () => {
    useAuthStore.setState({ user: user(Role.DOCTOR), status: "authenticated" });
    render(<RoleGuard roles={[Role.DOCTOR]}>secret</RoleGuard>);
    expect(screen.getByText("secret")).toBeInTheDocument();
  });

  it("blocks other roles and checks permissions", () => {
    useAuthStore.setState({ user: user(Role.NURSE, ["vitals:write"]), status: "authenticated" });
    render(<RoleGuard roles={[Role.DOCTOR]}>secret</RoleGuard>);
    expect(screen.queryByText("secret")).not.toBeInTheDocument();
    expect(screen.getByText(/access restricted/i)).toBeInTheDocument();
  });
});

describe("<OtpInput />", () => {
  function Harness() {
    const [v, setV] = useState("");
    return (
      <>
        <OtpInput value={v} onChange={setV} />
        <output>{v}</output>
      </>
    );
  }
  it("accepts digits only and advances focus", async () => {
    render(<Harness />);
    const first = screen.getByLabelText("Digit 1");
    await userEvent.type(first, "1a2");
    expect(screen.getByRole("status", { hidden: true }) ?? screen.getByText("12")).toBeTruthy();
    expect(screen.getByText("12")).toBeInTheDocument();
    expect(screen.getByLabelText("Digit 3")).toHaveFocus();
  });
});

describe("<PasswordStrength />", () => {
  it("rates a strong password", () => {
    render(<PasswordStrength value="Demo@1234" />);
    expect(screen.getByText("Strong")).toBeInTheDocument();
  });
});
