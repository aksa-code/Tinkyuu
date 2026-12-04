import { describe, expect, it } from "vitest";
import { parseMoneyToken, parseReceiptText } from "../receipt";

describe("parseMoneyToken", () => {
  it("reads Indonesian thousands and decimal separators", () => {
    expect(parseMoneyToken("25.000")).toBe(25_000);
    expect(parseMoneyToken("1.250.000")).toBe(1_250_000);
    expect(parseMoneyToken("47.300,00")).toBe(47_300);
    expect(parseMoneyToken("25,000.50")).toBe(25_001);
  });
});

describe("parseReceiptText", () => {
  it("reads merchant, total, and date from a shopping receipt", () => {
    const result = parseReceiptText(`
      WARUNG KOPI
      Jl. Melati 12
      Tanggal 04/12/2026
      Kopi Susu 25.000
      Roti Bakar 18.000
      Subtotal 43.000
      PPN 4.300
      TOTAL 47.300
      TUNAI 50.000
      KEMBALI 2.700
    `);

    expect(result.merchant).toBe("WARUNG KOPI");
    expect(result.amount).toBe(47_300);
    expect(result.date).toBe("2026-12-04");
    expect(result.note).toBe("Struk: WARUNG KOPI");
  });

  it("prefers a grand total over cash paid", () => {
    const result = parseReceiptText(`
      TOKO BERSAMA
      GRAND TOTAL Rp 1.250.000
      TUNAI Rp 1.300.000
      KEMBALI Rp 50.000
    `);

    expect(result.amount).toBe(1_250_000);
  });

  it("uses the largest number when no total label is readable", () => {
    const result = parseReceiptText(`
      INDOMARET
      04/12/2026
      Sabun 12.500
      Minyak 20.000
    `);

    expect(result.amount).toBe(20_000);
  });

  it("does not use the year as the amount", () => {
    const result = parseReceiptText(`
      TOKO MAJU
      Tanggal 04/12/2026
      Belanja 18.000
    `);

    expect(result.amount).toBe(18_000);
  });

  it("does not treat subtotal as the final total", () => {
    const result = parseReceiptText(`
      RESTO KITA
      SUBTOTAL 90.000
      PPN 9.000
      TOTAL BAYAR 99.000
    `);

    expect(result.amount).toBe(99_000);
  });

  it("returns a note even when the amount is not readable", () => {
    const result = parseReceiptText("TOKO KECIL\nTerima kasih");

    expect(result.merchant).toBe("TOKO KECIL");
    expect(result.amount).toBeUndefined();
    expect(result.note).toBe("Struk: TOKO KECIL");
  });
});
