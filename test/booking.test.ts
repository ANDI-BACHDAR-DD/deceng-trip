import { describe, expect, it } from "vitest";
import { AIRPORTS } from "@/data/carriers";
import { findDates, findRef, findTimes, readBooking } from "@/lib/booking";
import { isZone, moment } from "@/lib/time";

const swiss = { start: "2027-01-14", home: "Asia/Jakarta", dest: "Europe/Zurich" };
const lombok = { start: "2027-05-06", home: "Asia/Jakarta", dest: "Asia/Makassar" };

describe("dates and times in a text", () => {
  it("are read in three languages", () => {
    const read = (text: string) => findDates(text, swiss).map(({ value }) => value);
    expect(["Thu, 14 Jan 2027", "January 14, 2027", "14 Januari 2027", "14. Januar 2027", "2027-01-14", "14/01/2027", "14 Jan", "Jan 14th, 2027", "14 JAN 27", "14-Jan-2027"].map((text) => read(text)[0])).toEqual(Array(10).fill("2027-01-14"));
    expect(read("28 Dec")).toEqual(["2026-12-28"]);
    expect([read("5 Mei 2027")[0], read("17 Agustus 2027")[0], read("3 Des 2026")[0], read("1. März 2027")[0]]).toEqual(["2027-05-05", "2027-08-17", "2026-12-03", "2027-03-01"]);
    expect(read("Room 14, maybe 3 beds, 31 Feb 2027, version 1.2.3")).toEqual([]);
  });
  it("are not mixed up with prices", () => {
    const read = (text: string) => findTimes(text).map(({ value }) => value);
    expect(read("18:40, 6:40 PM, 12:05 am, 07.15 WIB, pukul 09.30, 08.00 - 16.45")).toEqual(["18:40", "18:40", "00:05", "07:15", "09:30", "08:00", "16:45"]);
    expect(read("Rp 1.250.000, CHF 12.50, IDR 850.000, 25:00, 1.5 kg")).toEqual([]);
  });
});

describe("booking codes", () => {
  it("are found behind their many names", () => {
    expect(["Booking code: X7KQ2P", "PNR: ABCDEF", "Kode Booking\nZX12QW9", "Booking reference (PNR) : LK3J9Q", "Confirmation number: 4521.887.310", "Nomor Pesanan: 1187723401", "Buchungsnummer 88ZTR1", "Your confirmation code is HMABC12345"].map(findRef)).toEqual(["X7KQ2P", "ABCDEF", "ZX12QW9", "LK3J9Q", "4521.887.310", "1187723401", "88ZTR1", "HMABC12345"]);
    expect(findRef("Booking details\nThank you for your booking.")).toBe("");
  });
});

describe("a mail about flights", () => {
  it("with a connection becomes two flights, each in its own time zones", () => {
    const found = readBooking(
      `Thank you for booking with us!
Booking reference: Q7XK2M
Passenger name: Mr Andi Pratama

Thu, 14 Jan 2027
QR 955
Jakarta (CGK) Terminal 3 - Doha (DOH)
Departure 18:40   Arrival 23:35
Seat 31K  Economy

Fri, 15 Jan 2027
QR 93
Doha (DOH) - Zurich (ZRH)
Departure 02:10   Arrival 06:45
Seat 28K

Total paid IDR 12.450.000`,
      swiss,
    );
    expect(found).toHaveLength(2);
    expect(found[0]).toMatchObject({ kind: "flight", date: "2027-01-14", time: "18:40", zone: "Asia/Jakarta", endDate: "2027-01-14", endTime: "23:35", endZone: "Asia/Qatar", from: { code: "CGK" }, to: { code: "DOH" }, missing: [], pass: { ref: "Q7XK2M", carrier: "Qatar Airways", number: "QR 955", seat: "31K", terminal: "3", holder: "Andi Pratama" } });
    expect(found[1]).toMatchObject({ date: "2027-01-15", time: "02:10", endDate: "2027-01-15", endTime: "06:45", to: { code: "ZRH", name: "Zurich" }, endZone: "Europe/Zurich", pass: { number: "QR 93", seat: "28K" } });
  });
  it("in Indonesian, with the route above the number", () => {
    const [found] = readBooking(
      `E-tiket Anda telah terbit
Kode Booking (PNR): RT5W8N
Kamis, 6 Mei 2027
Yogyakarta (YIA) → Lombok (LOP)
Citilink QG 1160
08.20 - 11.05
Penumpang: Tn. Budi Santoso
Kursi: 9C
Bagasi 20 kg`,
      lombok,
    );
    expect(found).toMatchObject({ date: "2027-05-06", time: "08:20", endTime: "11:05", zone: "Asia/Jakarta", endZone: "Asia/Makassar", from: { code: "YIA" }, to: { code: "LOP" }, missing: [], pass: { ref: "RT5W8N", carrier: "Citilink", number: "QG 1160", seat: "9C", holder: "Budi Santoso" } });
  });
  it("that arrives on the next day", () => {
    const night = (extra: string) => readBooking(`SQ 346 on 14 January 2027\nSIN 01:25 -> ZRH 08:10${extra}\nPNR 9KLM2X`, swiss)[0]!;
    expect(night("")).toMatchObject({ endDate: "2027-01-14" });
    expect(readBooking(`GA 88 14 Jan 2027 CGK 21:50 AMS 07:20 +1 PNR 9KLM2X`, swiss)[0]).toMatchObject({ date: "2027-01-14", endDate: "2027-01-15" });
    expect(readBooking(`GA 88 14 Jan 2027 CGK 21:50 AMS 07:20 PNR 9KLM2X`, swiss)[0]).toMatchObject({ endDate: "2027-01-15" });
    const [out] = readBooking(`QF 12 on 3 Feb 2027 from LAX 22:30 to SYD 08:30 (+2)`, swiss);
    expect(out).toMatchObject({ endDate: "2027-02-05", missing: ["booking code"] });
  });
  it("ignores the time of boarding", () => {
    expect(readBooking(`Boarding pass\nLX 177 14 Jan 2027\nBoarding 22:35\nGate B12\nSIN 23:05 ZRH 06:10\nSeat 14A`, swiss)[0]).toMatchObject({ time: "23:05", endTime: "06:10", endDate: "2027-01-15", pass: { gate: "B12", seat: "14A" } });
  });
});

describe("a mail about a train", () => {
  it("of KAI", () => {
    const [found] = readBooking(
      `Kereta Api Indonesia
Kode Booking: K8R4T2Y
Nama Kereta: TAKSAKA 67
Yogyakarta (YK) - Gambir (GMR)
Kamis, 14 Januari 2027
Berangkat 08.50 WIB  Tiba 15.12 WIB
Gerbong/Kursi: EKS-3 / 7A`,
      swiss,
    );
    expect(found).toMatchObject({ kind: "train", date: "2027-01-14", time: "08:50", endTime: "15:12", zone: "Asia/Jakarta", from: { code: "YK", name: "Yogyakarta" }, to: { code: "GMR", name: "Gambir" }, missing: [], pass: { ref: "K8R4T2Y", number: "TAKSAKA 67", seat: "EKS-3 / 7A" } });
  });
  it("in Switzerland", () => {
    const [found] = readBooking(`SBB CFF FFS\nTicket from: Zürich HB\nto: Luzern\n18.01.2027, 09:10 - 09:51, IR 75\nReservation number: 77A81Z`, swiss);
    expect(found).toMatchObject({ kind: "train", date: "2027-01-18", time: "09:10", endTime: "09:51", zone: "Europe/Zurich", from: { name: "Zürich HB" }, to: { name: "Luzern" }, pass: { carrier: "SBB", number: "IR 75", ref: "77A81Z" } });
  });
});

describe("a mail about a hotel", () => {
  it("in English", () => {
    const [found] = readBooking(
      `Your booking at Limmat Guesthouse is confirmed!
Confirmation number: 4521.887.310
Check-in: Friday, 15 January 2027 (from 15:00)
Check-out: Wednesday, 20 January 2027 (until 10:00)
Address: Limmatquai 82, 8001 Zürich, Switzerland
Room type: Twin room
Guest name: Citra Lestari`,
      swiss,
    );
    expect(found).toMatchObject({ kind: "stay", title: "Limmat Guesthouse", date: "2027-01-15", time: "15:00", endDate: "2027-01-20", endTime: "10:00", place: "Limmatquai 82, 8001 Zürich, Switzerland", missing: [], pass: { ref: "4521.887.310", cabin: "Twin room", holder: "Citra Lestari" } });
  });
  it("in Indonesian, with nights instead of a second date", () => {
    expect(readBooking(`Akomodasi: Homestay Sembalun\nNomor Pesanan: 1187723401\nCheck-in: 6 Mei 2027, 14.00 WITA\n3 malam\nAlamat: Jl. Wisata Gunung Rinjani, Sembalun`, lombok)[0]).toMatchObject({ title: "Homestay Sembalun", date: "2027-05-06", time: "14:00", endDate: "2027-05-09", zone: "Asia/Makassar" });
  });
});

describe("other texts", () => {
  it("give nothing, and break nothing", () => {
    for (const text of ["", "Hi, see you on 14 January at 9:00!", "Invoice ID 4432, total USD 55.00", "A".repeat(60_000), "<script>alert(1)</script>", "Seat 8B 12 is free", "(((((((((" + "\n".repeat(5_000)]) expect(readBooking(text, swiss)).toEqual([]);
  });
  it("are read quickly, also when somebody pastes a whole page", () => {
    const page = `Check-in Hotel Yogyakarta (YK Seat 9 from Zürich `.repeat(800);
    const started = performance.now();
    readBooking(page, swiss);
    expect(performance.now() - started).toBeLessThan(400);
  });
});

it("knows the zone of each airport", () => {
  for (const [code, spot] of AIRPORTS) expect([code, isZone(spot.zone), moment("2027-01-14", "12:00", spot.zone) > 0]).toEqual([code, true, true]);
  expect(AIRPORTS.size).toBeGreaterThan(120);
});
