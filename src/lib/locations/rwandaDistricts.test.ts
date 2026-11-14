import { describe, expect, it } from "vitest";
import { findDistrict, resolveLocation, RWANDA_DISTRICTS } from "./rwandaDistricts";

describe("RWANDA_DISTRICTS", () => {
  it("has exactly 30 entries, matching Rwanda's actual district count", () => {
    expect(RWANDA_DISTRICTS).toHaveLength(30);
  });

  it("has no duplicate names and every entry has finite coordinates", () => {
    const names = RWANDA_DISTRICTS.map((d) => d.name);
    expect(new Set(names).size).toBe(names.length);
    for (const d of RWANDA_DISTRICTS) {
      expect(Number.isFinite(d.lat)).toBe(true);
      expect(Number.isFinite(d.lon)).toBe(true);
    }
  });
});

describe("findDistrict", () => {
  it("finds a district case-insensitively", () => {
    expect(findDistrict("kayonza")).toEqual(expect.objectContaining({ name: "Kayonza" }));
    expect(findDistrict("NYAGATARE")).toEqual(expect.objectContaining({ name: "Nyagatare" }));
  });

  it("returns undefined for an unknown name rather than guessing", () => {
    expect(findDistrict("Not A Real District")).toBeUndefined();
  });
});

describe("resolveLocation", () => {
  it("prefers an exact farmer-entered coordinate over a district name", () => {
    const result = resolveLocation({ latitude: -2.1, longitude: 29.9, districtName: "Kayonza" });
    expect(result).toEqual({ lat: -2.1, lon: 29.9, label: "-2.1000, 29.9000", isExact: true });
  });

  it("resolves a known district name when no exact coordinate is given", () => {
    const result = resolveLocation({ districtName: "Musanze" });
    expect(result.isExact).toBe(false);
    expect(result.lat).toBe(-1.5);
    expect(result.label).toContain("Musanze");
  });

  it("falls back to the Kayonza default when nothing is given", () => {
    const result = resolveLocation({});
    expect(result.label).toContain("default pilot site");
  });

  it("falls back to the Kayonza default for an unrecognized district name, rather than fabricating coordinates", () => {
    const result = resolveLocation({ districtName: "Atlantis" });
    expect(result.label).toContain("default pilot site");
  });
});
