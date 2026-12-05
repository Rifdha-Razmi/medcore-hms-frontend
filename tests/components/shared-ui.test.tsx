import { describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { Activity } from "lucide-react";
import { FilterTabs } from "@/components/shared/filter-tabs";
import { KeyValue, KeyValueGrid } from "@/components/shared/key-value";
import { PageHeader } from "@/components/shared/page-header";
import { PersonCell } from "@/components/shared/person-cell";
import { SearchInput } from "@/components/shared/search-input";
import { SectionCard } from "@/components/shared/section-card";
import { StatCard } from "@/components/shared/stat-card";
import { EmptyState, ListSkeleton, PageSkeleton } from "@/components/shared/states";
import { TagInput } from "@/components/shared/tag-input";
import { DateNav } from "@/components/shared/date-nav";
import { MiniCalendar } from "@/components/shared/mini-calendar";

describe("layout primitives", () => {
  it("renders header, section, key-values, person and stat", () => {
    render(
      <>
        <PageHeader
          title="Patients"
          description="Index"
          actions={<button>Add</button>}
          eyebrow="Today"
        />
        <SectionCard title="Card" description="desc" actions={<span>act</span>}>
          <KeyValueGrid>
            <KeyValue label="MRN" value="CC-1" />
          </KeyValueGrid>
        </SectionCard>
        <PersonCell name="Dr. Rohan Mehta" sub="Cardiology" />
        <StatCard
          label="Revenue"
          value="₹1,000"
          icon={Activity}
          delta={-5}
          hint="vs yesterday"
          tone="critical"
        />
        <EmptyState title="Empty" description="none" />
        <ListSkeleton rows={2} />
        <PageSkeleton />
      </>,
    );
    expect(screen.getByRole("heading", { name: "Patients" })).toBeInTheDocument();
    expect(screen.getByText("CC-1")).toBeInTheDocument();
    expect(screen.getByText("RM")).toBeInTheDocument();
    expect(screen.getByText("5%")).toBeInTheDocument();
  });
});

describe("<FilterTabs />", () => {
  it("selects options", async () => {
    const onChange = vi.fn();
    render(
      <FilterTabs
        value="a"
        onChange={onChange}
        options={[
          { value: "a", label: "All", count: 3 },
          { value: "b", label: "Open" },
        ]}
      />,
    );
    expect(screen.getByRole("tab", { name: /all/i })).toHaveAttribute("aria-selected", "true");
    await userEvent.click(screen.getByRole("tab", { name: "Open" }));
    expect(onChange).toHaveBeenCalledWith("b");
  });
});

describe("<SearchInput />", () => {
  it("debounces changes and clears", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const onChange = vi.fn();
    render(<SearchInput value="" onChange={onChange} placeholder="Search" />);
    await userEvent.type(screen.getByLabelText("Search"), "arj");
    expect(onChange).not.toHaveBeenCalled();
    await act(async () => {
      vi.advanceTimersByTime(350);
    });
    expect(onChange).toHaveBeenLastCalledWith("arj");
    await userEvent.click(screen.getByLabelText("Clear search"));
    expect(screen.getByLabelText("Search")).toHaveValue("");
    vi.useRealTimers();
  });
});

describe("<TagInput />", () => {
  function Harness() {
    const [v, setV] = useState<string[]>(["fever"]);
    return <TagInput value={v} onChange={setV} id="tags" />;
  }
  it("adds and removes tags", async () => {
    render(<Harness />);
    const input = screen.getByRole("textbox");
    await userEvent.type(input, "cough{Enter}");
    expect(screen.getByText("cough")).toBeInTheDocument();
    await userEvent.click(screen.getByLabelText("Remove fever"));
    expect(screen.queryByText("fever")).not.toBeInTheDocument();
    await userEvent.type(input, "{Backspace}");
    expect(screen.queryByText("cough")).not.toBeInTheDocument();
  });
});

describe("date controls", () => {
  it("DateNav shifts days", async () => {
    const onChange = vi.fn();
    render(<DateNav value="2030-01-07" onChange={onChange} />);
    await userEvent.click(screen.getByLabelText("Next day"));
    expect(onChange).toHaveBeenCalledWith("2030-01-08");
    await userEvent.click(screen.getByLabelText("Previous day"));
    expect(onChange).toHaveBeenCalledWith("2030-01-06");
  });

  it("MiniCalendar selects a date and navigates months", async () => {
    const onSelect = vi.fn();
    render(
      <MiniCalendar
        selected={new Date(2030, 0, 7)}
        onSelect={onSelect}
        events={[{ date: "2030-01-09", tone: "critical" }]}
      />,
    );
    expect(screen.getByText("January 2030")).toBeInTheDocument();
    await userEvent.click(screen.getByLabelText("Wednesday, 9 January 2030"));
    expect(onSelect).toHaveBeenCalled();
    await userEvent.click(screen.getByLabelText("Next month"));
    expect(screen.getByText("February 2030")).toBeInTheDocument();
  });
});
