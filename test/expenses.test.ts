import { describe, expect, it } from "vitest";
import { rinjani, zurich } from "@/data/samples";
import { readReceipt } from "@/lib/receipt";
import { PHRASES, TOPICS } from "@/data/phrases";
import { dossier, latin } from "@/lib/dossier";
import { csv, slug, whatsapp, whatsappLink } from "@/lib/summary";

const { trips, expenses } = rinjani("2026-12-31", 1);
const trip = trips[0]!;

describe("a receipt as text", () => {
  it("from a warung", () => {
    const found = readReceipt(`Warung Taliwang Irama
Meja 4   31 Des 2026
Ayam taliwang      85.000
2x Plecing @15.000   30.000
Sate rembiga  70.000
Subtotal 185.000
Service 5% 9.250
PB1 10% 19.425
TOTAL Rp 213.675
Tunai 250.000
Kembali 36.325`, "CHF", "2027-01-16")!;
    expect(found).toEqual({ title: "Warung Taliwang Irama", date: "2026-12-31", currency: "IDR", total: 213_675, items: [{ name: "Ayam taliwang", amount: 85_000 }, { name: "2x Plecing", amount: 30_000 }, { name: "Sate rembiga", amount: 70_000 }] });
  });
  it("from Switzerland", () => {
    const found = readReceipt(`Zeughauskeller\n18.01.2027\nZürcher Geschnetzeltes 34.50\nRösti 12.00\nMineral 5dl 5.80\nMwSt 8.1% 3.92\nTotal CHF 52.30\nVisa 52.30`, "EUR", "2027-01-16")!;
    expect(found).toMatchObject({ title: "Zeughauskeller", date: "2027-01-18", currency: "CHF", total: 5_230 });
    expect(found.items.map(({ amount }) => amount)).toEqual([3_450, 1_200, 580]);
  });
  it("in rupiah, although francs were chosen", () => {
    expect(readReceipt("Ayam taliwang 85.000\nPlecing 30.000\nTotal 120.750", "CHF", "2027-01-16")).toMatchObject({ currency: "IDR", total: 120_750 });
    expect(readReceipt("Fondue 28.50\nWine 1.200", "CHF", "2027-01-16")).toMatchObject({ currency: "CHF" });
  });
  it("or something else entirely", () => {
    expect(readReceipt("hello\nsee you tomorrow", "IDR", "2027-01-16")).toBeNull();
    expect(readReceipt("Nasi goreng 25rb\nEs teh 5rb", "IDR", "2027-01-16")).toMatchObject({ total: 30_000, items: { length: 2 } });
  });
});

describe("the message for the group", () => {
  it("names every transfer, and can be opened in WhatsApp", () => {
    const text = whatsapp(trip, expenses, "id");
    expect(text).toMatch(/^\*Rinjani 100K Ultra Trail Expedition\*\n6\s?–\s?9 Mei 2027, 4 orang\nTotal pengeluaran: \*Rp 12\.\d{3}\.\d{3}\*/);
    expect(text.match(/→/g)).toHaveLength(3);
    expect(text).toContain("Kurs: 1 SGD = Rp 14.206");
    expect(decodeURIComponent(whatsappLink(text).split("text=")[1]!)).toBe(text);
    expect(whatsapp({ ...trip, members: trip.members.map((member) => ({ ...member, name: `*${member.name}_` })) }, expenses, "en")).toContain("Budi → Andi");
  });
  it("says when nothing is open", () => expect(whatsapp(trip, [], "en")).toContain("Everything is settled ✅"));
});

describe("the table", () => {
  it("adds up, and lets no name become a formula", () => {
    const swiss = zurich("2026-12-31", 1);
    const [head, ...rows] = csv(swiss.trips[0]!, [...swiss.expenses, { ...swiss.expenses[0]!, id: "x", title: '=HYPERLINK("http://evil")' }]).split("\r\n");
    expect(head).toBe("Date,Type,What,Category,Paid by,Currency,Amount,Rate to CHF,Amount in CHF,Andi (own currency),Citra (own currency),Yusuf (own currency)");
    expect(rows).toHaveLength(5);
    expect(rows.join("\n")).toContain(`"'=HYPERLINK(""http://evil"")"`);
    const guest = rows.find((row) => row.includes("Guesthouse"))!.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/);
    expect(Number(guest[6])).toBe(840);
    expect(guest.slice(9).map(Number).reduce((a, b) => a + b, 0)).toBeCloseTo(840, 6);
  });
  it("gets a name that every system accepts", () => expect([slug("ETH Zürich: Expedition & more/less"), slug("///")]).toEqual(["eth-zurich-expedition-moreless", "trip"]));
});

describe("the dossier", () => {
  it("is a PDF with the whole trip in it", async () => {
    const swiss = zurich("2026-12-31", 1);
    const { pdf, name } = await dossier(swiss.trips[0]!, swiss, Date.UTC(2026, 11, 31));
    const file = pdf.output();
    expect(name).toBe("eth-zurich-doctoral-orientation-swiss-rail-expedition.pdf".slice(0, 50).replace(/-$/, "") + ".pdf");
    expect(file.startsWith("%PDF-")).toBe(true);
    expect(pdf.getNumberOfPages()).toBeGreaterThan(2);
  });
  it("replaces letters that a PDF font does not have", () => expect(latin("Zürich → “Łódź” 東京 – é")).toBe('Zürich to "?ódz" ?? - é'));
});

describe("the phrases", () => {
  it("exist in every language, with a hint for each", () => {
    for (const phrase of PHRASES) for (const language of ["en", "id", "de", "ja"] as const) for (const part of phrase[language]) expect(part.trim().length).toBeGreaterThan(1);
    for (const { id } of TOPICS) expect(PHRASES.filter(({ topic }) => topic === id).length).toBeGreaterThan(2);
  });
});
