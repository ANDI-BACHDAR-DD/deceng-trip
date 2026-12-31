import { readEcb } from "@/lib/rates";

const FILE = "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml";

/** The daily rates of the European Central Bank. They come out once a day, so one look every three hours is enough for everybody. */
export async function GET(): Promise<Response> {
  try {
    const response = await fetch(FILE, { next: { revalidate: 10_800 }, signal: AbortSignal.timeout(6_000) });
    const rates = response.ok ? readEcb(await response.text()) : null;
    if (rates) return Response.json(rates, { headers: { "Cache-Control": "public, max-age=0, s-maxage=10800, stale-while-revalidate=86400" } });
  } catch {
    // The app then goes on with the rates that it has.
  }
  return Response.json({ error: "The rates can't be read at the moment" }, { status: 502, headers: { "Cache-Control": "no-store" } });
}
