import { describe, it, expect } from "vitest";
import { describeWeatherCode } from "./weatherCodes";

describe("describeWeatherCode", () => {
  it("returns the Russian description for a known code", () => {
    expect(describeWeatherCode(0)).toBe("ясно");
    expect(describeWeatherCode(61)).toBe("небольшой дождь");
  });

  it("falls back to a generic description for unknown codes", () => {
    expect(describeWeatherCode(999)).toBe("облачно");
  });
});
