import { describe, it, expect } from "vitest";
import {
  numberToIndianWords,
  formatRupees,
  formatCompactRupees,
  formatIndianNumber,
  formatPercent,
  formatSignedPercent,
  formatDateTime,
  NOT_AVAILABLE,
} from "../../../../src/frontend/utils/formatters";

describe("Rupee Formatters Seam", () => {
  describe("formatRupees", () => {
    it("formats amounts in Indian comma notation with Rupee symbol", () => {
      expect(formatRupees(50000)).toBe("₹50,000");
      expect(formatRupees(100000)).toBe("₹1,00,000");
      expect(formatRupees(1250000)).toBe("₹12,50,000");
      expect(formatRupees(0)).toBe("₹0");
    });
  });

  describe("rupees with decimals", () => {
    it("keeps the requested decimals and groups in lakh and crore", () => {
      expect(formatRupees(1234.567, 2)).toBe("₹1,234.57");
      expect(formatRupees(1234.5)).toBe("₹1,235");
      expect(formatRupees(123456789)).toBe("₹12,34,56,789");
      expect(formatIndianNumber(250000)).toBe("2,50,000");
    });

    it("shows zero rupees for a value that is not a number", () => {
      expect(formatRupees(Number.NaN)).toBe("₹0");
    });
  });

  describe("percentages", () => {
    it("formats percent units with fixed decimals", () => {
      expect(formatPercent(12.345, 1)).toBe("12.3%");
      expect(formatPercent(-4.5, 2)).toBe("-4.50%");
      expect(formatPercent(60, 0)).toBe("60%");
    });

    it("marks gains with a plus and leaves zero and losses as they are", () => {
      expect(formatSignedPercent(3.14159, 1)).toBe("+3.1%");
      expect(formatSignedPercent(0, 1)).toBe("0.0%");
      expect(formatSignedPercent(-2, 1)).toBe("-2.0%");
    });
  });

  describe("formatDateTime and NOT_AVAILABLE", () => {
    it("returns the original text when a timestamp cannot be parsed", () => {
      expect(formatDateTime("yesterday-ish")).toBe("yesterday-ish");
    });

    it("renders a valid timestamp as local date and time", () => {
      const out = formatDateTime("2026-03-04T10:30:00Z");
      expect(out).toMatch(/2026/);
      expect(out).not.toBe("2026-03-04T10:30:00Z");
    });

    it("uses one neutral label for missing figures", () => {
      expect(NOT_AVAILABLE).toBe("Not available");
    });
  });

  describe("formatCompactRupees", () => {
    it("formats compact quick-pick labels", () => {
      expect(formatCompactRupees(10000)).toBe("₹10k");
      expect(formatCompactRupees(25000)).toBe("₹25k");
      expect(formatCompactRupees(50000)).toBe("₹50k");
      expect(formatCompactRupees(100000)).toBe("₹1L");
      expect(formatCompactRupees(500000)).toBe("₹5L");
    });
  });

  describe("numberToIndianWords", () => {
    it("converts numbers to Indian English words with 'Only' suffix", () => {
      expect(numberToIndianWords(10000)).toBe("Ten Thousand Only");
      expect(numberToIndianWords(25000)).toBe("Twenty Five Thousand Only");
      expect(numberToIndianWords(50000)).toBe("Fifty Thousand Only");
      expect(numberToIndianWords(75000)).toBe("Seventy Five Thousand Only");
      expect(numberToIndianWords(100000)).toBe("One Lakh Only");
      expect(numberToIndianWords(500000)).toBe("Five Lakhs Only");
      expect(numberToIndianWords(1000000)).toBe("Ten Lakhs Only");
    });

    it("handles zero gracefully", () => {
      expect(numberToIndianWords(0)).toBe("Zero Only");
    });
  });
});
