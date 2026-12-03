import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, it, expect } from "vitest";
import { REGIME_FIT_BANDS, regimeFit, STRATEGY_COMPARISON_HEADING } from "../../../../src/frontend/utils/signalWording";

describe("regimeFit wording", () => {
  it("describes the strength of the model's signal with the backend's cut-offs", () => {
    expect(regimeFit(98)).toEqual({ band: "high", label: "High regime fit" });
    expect(regimeFit(75)).toEqual({ band: "high", label: "High regime fit" });
    expect(regimeFit(74.9)).toEqual({ band: "moderate", label: "Moderate regime fit" });
    expect(regimeFit(50)).toEqual({ band: "moderate", label: "Moderate regime fit" });
    expect(regimeFit(49.9)).toEqual({ band: "low", label: "Low regime fit" });
    expect(regimeFit(Number.NaN).band).toBe("low");
  });

  it("never reads as an instruction", () => {
    const words = [...REGIME_FIT_BANDS.map((b) => b.label), STRATEGY_COMPARISON_HEADING].join(" ");
    expect(words).not.toMatch(/\b(buy|sell|hold|accumulate|avoid)\b/i);
    expect(words).not.toMatch(/recommend/i);
  });
});

/** The glossary says buy/sell signals and tips are to be avoided (CONTEXT.md); no screen, test or landing copy uses them. */
const FORBIDDEN = /strong (buy|sell)|buy signal|sell signal|hot tip|recommended trading stance|stance recommender/i;
const SKIP = new Set(["signalWording.ts", "signalWording.test.ts"]);

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.(tsx?|css)$/.test(name) && !SKIP.has(name) ? [path] : [];
  });
}

describe("product wording", () => {
  it("has no buy or sell instruction wording in the app, the landing copy or the tests", () => {
    const offenders = [...sources("src/frontend"), ...sources("tests/frontend")].filter((file) =>
      FORBIDDEN.test(readFileSync(file, "utf8"))
    );
    expect(offenders).toEqual([]);
  });
});
