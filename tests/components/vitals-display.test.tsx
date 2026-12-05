import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { VitalsDisplay } from "@/components/modules/emr/vitals-display";
import { LabResultTable } from "@/components/modules/lab/lab-result-table";

describe("<VitalsDisplay />", () => {
  it("renders values and highlights critical SpO2", () => {
    render(<VitalsDisplay vitals={{ bpSystolic: 120, bpDiastolic: 80, spo2: 86, bmi: 22.9 }} />);
    expect(screen.getByText("120/80")).toBeInTheDocument();
    expect(screen.getByText("86").className).toMatch(/text-critical/);
    expect(screen.getByText("Normal")).toBeInTheDocument();
  });
});

describe("<LabResultTable />", () => {
  it("flags out-of-range values in red", () => {
    render(
      <LabResultTable
        results={[
          {
            testId: "t",
            testName: "Lipid Profile",
            values: [
              {
                key: "ldl",
                name: "LDL cholesterol",
                value: "162",
                unit: "mg/dL",
                refHigh: 100,
                flag: "HIGH",
              },
              {
                key: "hdl",
                name: "HDL cholesterol",
                value: "48",
                unit: "mg/dL",
                refLow: 40,
                flag: "NORMAL",
              },
            ],
          },
        ]}
      />,
    );
    expect(screen.getByText("High")).toBeInTheDocument();
    expect(screen.getByText("162").className).toMatch(/text-critical/);
  });
});
