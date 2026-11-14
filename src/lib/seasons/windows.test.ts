import { describe, expect, it, vi } from "vitest";
import { buildSeasonWindow, enumerateDates, warnIfOverlapping, windowsOverlap } from "./windows";

describe("buildSeasonWindow", () => {
  it("builds Season A crossing the calendar year boundary, including Feb 29 in a leap year", () => {
    // Ag-year 2023/24: Season A = Sep 2023 - Feb 2024. 2024 is a leap year.
    const seasonA = buildSeasonWindow("A", 2023);
    expect(seasonA.startDate).toBe("2023-09-01");
    expect(seasonA.endDate).toBe("2024-02-29"); // not 02-28 - leap year handled correctly
    expect(seasonA.agriculturalYear).toBe("2023/24");

    const dates = enumerateDates(seasonA);
    expect(dates).toContain("20240229");
    expect(dates).not.toContain("20240301");
  });

  it("builds Season A correctly in a non-leap year", () => {
    const seasonA = buildSeasonWindow("A", 2024); // Sep 2024 - Feb 2025, 2025 not leap
    expect(seasonA.endDate).toBe("2025-02-28");
  });

  it("builds Season B and Season C per the 2024/25 NISR definition", () => {
    const seasonB = buildSeasonWindow("B", 2024);
    expect(seasonB.startDate).toBe("2025-03-01");
    expect(seasonB.endDate).toBe("2025-06-30");

    const seasonC = buildSeasonWindow("C", 2024);
    expect(seasonC.startDate).toBe("2025-07-01");
    expect(seasonC.endDate).toBe("2025-09-30");
  });
});

describe("windowsOverlap (Season A/C September overlap, by construction)", () => {
  it("correctly identifies that Season C of one ag-year and Season A of the next share September", () => {
    const seasonC_2024_25 = buildSeasonWindow("C", 2024); // Jul-Sep 2025
    const seasonA_2025_26 = buildSeasonWindow("A", 2025); // Sep 2025 - Feb 2026

    expect(windowsOverlap(seasonC_2024_25, seasonA_2025_26)).toBe(true);

    const sharedDay = "2025-09-15";
    expect(seasonC_2024_25.startDate <= sharedDay && sharedDay <= seasonC_2024_25.endDate).toBe(true);
    expect(seasonA_2025_26.startDate <= sharedDay && sharedDay <= seasonA_2025_26.endDate).toBe(true);
  });

  it("logs a warning (non-production) when overlapping windows are checked, rather than failing silently", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const seasonC = buildSeasonWindow("C", 2024);
    const seasonA = buildSeasonWindow("A", 2025);

    warnIfOverlapping(seasonC, seasonA);

    expect(warnSpy).toHaveBeenCalledOnce();
    expect(warnSpy.mock.calls[0][0]).toMatch(/share calendar days/);
    warnSpy.mockRestore();
  });

  it("Season A and Season B of the same ag-year do not overlap", () => {
    const seasonA = buildSeasonWindow("A", 2024);
    const seasonB = buildSeasonWindow("B", 2024);
    expect(windowsOverlap(seasonA, seasonB)).toBe(false);
  });
});

describe("enumerateDates", () => {
  it("produces the correct count and format of POWER-style date strings", () => {
    const seasonB = buildSeasonWindow("B", 2024); // Mar 1 - Jun 30, 2025 = 122 days
    const dates = enumerateDates(seasonB);
    expect(dates).toHaveLength(31 + 30 + 31 + 30);
    expect(dates[0]).toBe("20250301");
    expect(dates.at(-1)).toBe("20250630");
  });
});
