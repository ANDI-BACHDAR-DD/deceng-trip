# Deceng Trip

Itinerary, tickets, baggage weights and shared costs for a trip, in one app that works in airplane mode: **[deceng-trip.vercel.app](https://deceng-trip.vercel.app)**. No account, no upload. Sister app of [Deceng PDF](https://deceng-pdf.vercel.app), [Deceng Media](https://deceng-media.vercel.app), [Deceng Link & QR](https://deceng-link-qr.vercel.app) and [Deceng Kompas](https://deceng-kompas.vercel.app).

It opens with two sample trips: seven days in Zurich for a new doctoral student, and four runners on their way to the Rinjani 100. Places and rules in them are real. Flights, codes, prices and times are invented, and every booking code says so.

| Part | What it does |
|---|---|
| Trip hub | Each trip as a boarding pass with countdown, packing progress, the heaviest bag and the money spent. Two clocks, and the next tasks |
| Itinerary | Days with times in the zone where they happen, Google Maps links, and a wallet for boarding passes with PDF and photo. Reads a pasted confirmation mail |
| Packing | Ready-made lists for a trail race, a study move and a weekend. A scale for cabin bag, checked bag and running vest that warns above 85% and says what to move when a bag is too heavy |
| Expenses | Any number of expenses in IDR, CHF, EUR, USD, SGD and JPY, split evenly, by amount or by item. The fewest transfers that settle everything, as a message for WhatsApp, a PDF or a table |
| Survival | Emergency numbers, the address where you sleep, 27 phrases in German, Swiss German, English, Indonesian and Japanese, and a converter with large keys |

## How it stays useful without a connection

```mermaid
flowchart LR
  subgraph device[On the device]
    SW[Service worker<br/>one page for every address] --> APP[App]
    APP <--> DB[(IndexedDB<br/>trips, days, bags, expenses)]
    APP <--> V[(Tickets<br/>AES-256-GCM)]
    MAIL[Pasted mail] --> READ[Reader with fixed rules] --> CHECK[You check it] --> DB
    DB --> PDF[PDF, table,<br/>WhatsApp text]
  end
  APP -. only when asked .-> AI[/api/ai/parse-travel<br/>Gemini/]
  APP -. only when asked .-> RATES[/api/rates<br/>European Central Bank/]
  DB -. only with an account .-> CLOUD[(Supabase)]
```

- **Every address is the same page.** The server can't know trips that live on a phone. The service worker answers each address with one stored page, and the app reads the trip from the address. That also works when a deep link is opened in airplane mode.
- **The stored copy comes first, also with a connection.** The WiFi of an airport that waits for a sign-in can't stand between somebody and a ticket.
- **"Offline ready" is a check.** It appears after the browser has confirmed every file as stored.
- **Tickets are encrypted** with a key that is made on the device and can't be read out again. That protects a copied database. It does not protect against somebody who holds the unlocked phone.
- **PDFs are drawn by the app,** because phones show a PDF inside a page badly, and never offline.

## Who owes whom

```mermaid
flowchart LR
  E[Expense in its own currency] --> S[Shares by weight<br/>largest remainder] --> B[Into the base currency<br/>at the rate of that day] --> N[Net balance per person<br/>always adds up to zero]
  N --> D{Up to 15 people?}
  D -- yes --> X[Try every set of people<br/>whose balances cancel out] --> T[Fewest transfers]
  D -- no --> G[Largest debt pays<br/>largest claim] --> T
```

- **No cent gets lost.** Amounts are whole numbers in the smallest unit. What rounding leaves over goes to those who lost most by it, so the parts always add up.
- **The fewest transfers, and not only few.** Matching the largest debt with the largest claim sometimes needs one transfer too many. A group of people whose balances cancel out among themselves saves one transfer, so the app looks for as many such groups as possible (`O(2ⁿ · n)`, a few milliseconds for 15 people). A test compares the result with a search through every possible way to pay.
- **Tax and service follow the food.** With a split by item, the difference between the items and the total goes to each person in proportion to what they had.
- **A rate stays as it was.** Each expense keeps the rate of its day. A later update does not change old debts.

## Reading a booking

The reader works on the device with fixed rules: about 60 airlines, 140 airports with their time zones, KAI and SBB trains, and hotels, in English, Indonesian and German. It says what it did not find instead of guessing. If the site has a key for Gemini, the app also offers to send the text or a screenshot. Nothing is sent without that tap, and the answer has to fit a fixed schema.

## Run it

```bash
npm install
npm run dev
npm run typecheck && npm run lint && npm test && npm run build
```

Everything below is optional. The app is complete without it.

| Variable | What it adds |
|---|---|
| `GEMINI_API_KEY` | Reads booking mails, screenshots and photos of receipts with Gemini. Free at [Google AI Studio](https://aistudio.google.com/apikey) |
| `GEMINI_MODEL` | Another model than `gemini-3.5-flash-lite`. Google retired `gemini-2.5-flash` on 1 December 2026 |
| `NEXT_PUBLIC_SUPABASE_URL` | Together with the next one: sign in, and the same trips on several devices |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | The anon or publishable key of the project |

After a change on Vercel, deploy again, because the two public values become part of the app when it is built.

**For the sync:** run [`supabase/migrations/0001_trips.sql`](supabase/migrations/0001_trips.sql) in the SQL editor, and add the address of the site under Authentication, URL Configuration. To sign in with a code instead of the link, put `{{ .Token }}` into the template of the mail. Row level security lets each person see only their own rows, and tests check that in a real Postgres. Ticket files are never synced.

**About the AI key:** the address `/api/ai/parse-travel` answers only pages of this site and slows down who asks too often. Each server counts for itself, so set a budget for the key at Google as well.

## Before you fly

1. Open the app at home and wait for "Offline ready".
2. Install it. Android: "Install app" at the bottom of the first page. iPhone: Share, then Add to Home Screen.
3. Add the PDF of your boarding pass to its ticket.
4. Switch to airplane mode and open the ticket once. Then you know that it works.
5. Save a copy of your trips. A browser can lose its storage when a phone is full.

## Sources

- **Exchange rates:** [European Central Bank](https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html). The app comes with those of 30 December 2026.
- **Emergency numbers:** [ch.ch](https://www.ch.ch/en/safety-and-justice/emergencies-and-danger) for Switzerland and [indonesiabaik.id](https://indonesiabaik.id/infografis/nomor-telepon-darurat-saat-kondisi-gawat) for Indonesia. Those of 18 other countries are from general knowledge, and the app asks travellers to confirm them. The embassy of Indonesia in Bern is from the [Swiss foreign ministry](https://www.eda.admin.ch/countries/indonesia/en/home/living-in/representations-in-switzerland.html).
- **Race gear:** [rules of the Rinjani 100](https://fonesport.id/rinjani100/rules-regulations). They change from year to year.
- **Visa:** [Swiss embassy in Jakarta](https://www.eda.admin.ch/countries/indonesia/en/home/visa/entry-ch/more-90-days/documents-national.html). **Jet lag:** [CDC Yellow Book, 2026](https://www.cdc.gov/yellow-book/hcp/travel-air-sea/jet-lag-disorder.html). **Power banks:** [IATA](https://www.iata.org/contentassets/90f8038b0eea42069554b2f4530f49ea/guidance-to-operators---power-banks.pdf).
- The weights in the lists are those of common products. The phrases, above all those in Swiss German, have not been checked by a native speaker.

## Made by

[Andi Bachdar Dachlan Daimina](https://andi-bachdar-dd.vercel.app) ([LinkedIn](https://www.linkedin.com/in/andi-bachdar-dd-62084a380)).
