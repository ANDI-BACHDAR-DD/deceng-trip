import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { APICallError, RetryError } from "ai";
import { askSchema, MAX_IMAGE, MAX_TEXT } from "@/lib/travel-schema";
import { limiter } from "@/server/limit";
import { parseTravel } from "@/server/parse-travel";

export const maxDuration = 45;
// Google retired gemini-2.5-flash on 1 December 2026 and sends its calls to this one.
const MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
const free = limiter(12, 10 * 60_000);
const answer = (error: string, status: number) => Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

/** Whether this site has a key. The app offers the AI only then. */
export function GET(): Response {
  return Response.json({ ready: Boolean(process.env.GEMINI_API_KEY) }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request): Promise<Response> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return answer("This site has no key for the AI", 503);
  // Only pages of this site may spend the key of its owner.
  const origin = request.headers.get("origin");
  if (!origin || new URL(origin).host !== request.headers.get("host")) return answer("Only the app itself can ask", 403);
  if (Number(request.headers.get("content-length") ?? 0) > MAX_IMAGE + MAX_TEXT * 4 + 1_000) return answer("This is too large", 413);
  if (!free(request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown")) return answer("Too many at once. Wait a few minutes", 429);
  const ask = askSchema.safeParse(await request.json().catch(() => null));
  if (!ask.success) return answer("There is nothing readable in this", 400);
  try {
    const found = await parseTravel(createGoogleGenerativeAI({ apiKey })(MODEL), ask.data, AbortSignal.any([request.signal, AbortSignal.timeout(40_000)]));
    return Response.json(found, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const last = RetryError.isInstance(error) ? error.lastError : error;
    if (APICallError.isInstance(last)) {
      // What Google says about the request goes to the log of the owner. The document is not part of it.
      console.error("parse-travel", last.statusCode ?? 0, last.message.slice(0, 300));
      if (last.statusCode === 429) return answer("The free amount of the AI is used up for now. Try again later", 503);
      if (last.statusCode === 401 || last.statusCode === 403 || /api key/i.test(last.message)) return answer("Google does not accept the key of this site", 503);
      return answer("The AI is not available at the moment", 502);
    }
    console.error("parse-travel", last instanceof Error ? last.name : "unknown");
    return answer("The AI could not read this", 502);
  }
}
