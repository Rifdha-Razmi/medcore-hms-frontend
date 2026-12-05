import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Mail } from "lucide-react";
import { Form } from "@/components/ui/form";
import {
  NumberField,
  SelectField,
  TextareaField,
  TextField,
} from "@/components/shared/form-fields";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { OtpInput } from "@/components/modules/auth/otp-input";
import { Button } from "@/components/ui/button";

type Values = { email: string; weight?: number; notes: string; dept: string };

function Harness({
  onDept,
  onValues,
}: {
  onDept?: (v: string) => void;
  onValues: (v: Values) => void;
}) {
  const form = useForm<Values>({ defaultValues: { email: "", notes: "", dept: "" } });
  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onValues)}>
        <TextField
          control={form.control}
          name="email"
          label="Email"
          required
          icon={<Mail />}
          description="Work email"
        />
        <NumberField control={form.control} name="weight" label="Weight" unit="kg" />
        <TextareaField
          control={form.control}
          name="notes"
          label="Notes"
          placeholder="Anything else"
        />
        <SelectField
          control={form.control}
          name="dept"
          label="Department"
          placeholder="Select department"
          onValueChange={onDept}
          options={[
            { value: "card", label: "Cardiology" },
            { value: "neuro", label: "Neurology" },
          ]}
        />
        <button type="submit">Save</button>
      </form>
    </Form>
  );
}

describe("shared form fields", () => {
  it("collects text, number, textarea and select values", async () => {
    const onValues = vi.fn();
    const onDept = vi.fn();
    render(<Harness onValues={onValues} onDept={onDept} />);
    expect(screen.getByText("Work email")).toBeInTheDocument();
    expect(screen.getByText("kg")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/Email/), "a@b.in");
    await userEvent.type(screen.getByLabelText("Weight"), "72.5");
    await userEvent.type(screen.getByLabelText("Notes"), "Allergic to dust");
    await userEvent.click(screen.getByRole("combobox", { name: "Department" }));
    await userEvent.click(await screen.findByRole("option", { name: "Neurology" }));
    expect(onDept).toHaveBeenCalledWith("neuro");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(onValues).toHaveBeenCalled());
    expect(onValues.mock.calls[0]![0]).toEqual({
      email: "a@b.in",
      weight: 72.5,
      notes: "Allergic to dust",
      dept: "neuro",
    });
  });

  it("clearing a number field leaves it empty, not zero", async () => {
    const onValues = vi.fn();
    render(<Harness onValues={onValues} />);
    const w = screen.getByLabelText("Weight");
    await userEvent.type(w, "5");
    await userEvent.clear(w);
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(onValues).toHaveBeenCalled());
    expect(onValues.mock.calls[0]![0].weight).toBeUndefined();
  });
});

describe("<ConfirmDialog />", () => {
  it("runs the action and closes on confirm", async () => {
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    render(
      <ConfirmDialog
        trigger={<Button>Delete</Button>}
        title="Delete ward?"
        description="This cannot be undone."
        confirmLabel="Delete ward"
        destructive
        onConfirm={onConfirm}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(screen.getByText("This cannot be undone.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Delete ward" }));
    expect(onConfirm).toHaveBeenCalledOnce();
    await waitFor(() => expect(screen.queryByText("Delete ward?")).not.toBeInTheDocument());
  });

  it("stays open when the action fails, and Cancel closes it", async () => {
    const onConfirm = vi.fn().mockRejectedValue(new Error("nope"));
    render(
      <ConfirmDialog
        trigger={<Button>Discharge</Button>}
        title="Discharge patient?"
        onConfirm={onConfirm}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Discharge" }));
    await userEvent.click(screen.getByRole("button", { name: "Confirm" }));
    await waitFor(() => expect(onConfirm).toHaveBeenCalled());
    expect(screen.getByText("Discharge patient?")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByText("Discharge patient?")).not.toBeInTheDocument());
  });
});

function Otp({ onDone }: { onDone?: (v: string) => void }) {
  const [v, setV] = useState("");
  return (
    <>
      <OtpInput
        value={v}
        onChange={(x) => {
          setV(x);
          onDone?.(x);
        }}
      />
      <output data-testid="otp">{v}</output>
    </>
  );
}

describe("<OtpInput />", () => {
  it("moves focus as digits are typed and ignores letters", async () => {
    render(<Otp />);
    await userEvent.click(screen.getByLabelText("Digit 1"));
    await userEvent.keyboard("1a2");
    expect(screen.getByTestId("otp")).toHaveTextContent("12");
    expect(screen.getByLabelText("Digit 3")).toHaveFocus();
  });

  it("accepts a pasted code", async () => {
    render(<Otp />);
    await userEvent.click(screen.getByLabelText("Digit 1"));
    await userEvent.paste("12-34 56");
    expect(screen.getByTestId("otp")).toHaveTextContent("123456");
  });

  it("supports arrow keys and backspace", async () => {
    render(<Otp />);
    await userEvent.click(screen.getByLabelText("Digit 1"));
    await userEvent.keyboard("12");
    await userEvent.keyboard("{ArrowLeft}");
    expect(screen.getByLabelText("Digit 2")).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByLabelText("Digit 3")).toHaveFocus();
    await userEvent.keyboard("{Backspace}");
    expect(screen.getByLabelText("Digit 2")).toHaveFocus();
  });
});
