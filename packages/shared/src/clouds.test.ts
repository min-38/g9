import { describe, expect, it } from "vitest";
import { cloudDay, cloudImageUrl } from "./clouds";

describe("그날 구름 이미지", () => {
  it("어제(UTC) 날짜, 달·해가 바뀌어도", () => {
    expect(cloudDay(new Date("2026-12-15T02:00:00Z"))).toBe("2026-12-14");
    expect(cloudDay(new Date("2027-01-01T00:30:00Z"))).toBe("2026-12-31");
    expect(cloudDay(new Date("2026-03-01T23:59:00Z"), 1)).toBe("2026-02-27");
  });

  it("WMS 주소에 날짜·범위·크기", () => {
    const u = new URL(cloudImageUrl("2026-12-14"));
    expect(u.hostname).toBe("gibs.earthdata.nasa.gov");
    expect(u.searchParams.get("TIME")).toBe("2026-12-14");
    expect(u.searchParams.get("BBOX")).toBe("-180,-90,180,90");
    expect(u.searchParams.get("WIDTH")).toBe("2048");
  });
});
