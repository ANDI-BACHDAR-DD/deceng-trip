"use client";

import { Maximize2, Phone, Volume2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { Sheet } from "@/components/ui/sheet";
import { countryOf, type Language } from "@/data/places";
import { LANGUAGES, PHRASES, TOPICS, type Phrase, type Topic } from "@/data/phrases";
import { speak, useVoice } from "@/hooks/use-voice";
import { useToday } from "@/hooks/use-trip";
import type { Trip, TripEvent } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ofTrip, useTrips } from "@/stores/trips";
import { Converter } from "./converter";

/** Embassies that were checked. Only those are shown, because a wrong number is worse than none. */
const EMBASSIES: Record<string, { name: string; address: string; phone: string; shown: string; source: string; checked: string }> = {
  "ID-CH": { name: "Embassy of Indonesia in Bern", address: "Elfenauweg 51, 3006 Bern", phone: "+41313520983", shown: "+41 31 352 09 83", source: "https://www.eda.admin.ch/countries/indonesia/en/home/living-in/representations-in-switzerland.html", checked: "July 2026" },
};

/** Where somebody sleeps today, or on the first night. It is what an ambulance or a taxi asks for. */
function bed(events: readonly TripEvent[], today: string): TripEvent | null {
  const stays = events.filter((event) => event.kind === "stay" && event.place).sort((a, b) => a.date.localeCompare(b.date));
  return stays.find((stay) => stay.date <= today && (stay.endDate ?? stay.date) >= today) ?? stays.find((stay) => stay.date > today) ?? stays.at(-1) ?? null;
}

function Emergency({ trip }: { trip: Trip }) {
  const country = countryOf(trip.dest);
  const events = useTrips((state) => state.events);
  const today = useToday();
  const stay = bed(ofTrip(events, trip.id), today);
  const embassy = EMBASSIES[`${trip.home.country}-${trip.dest.country}`];
  if (!country) return <section className="glass rounded-3xl p-6"><h2 className="text-[20px] font-extrabold">Emergency numbers</h2><p className="mt-2 text-[15px] leading-relaxed text-muted">This country is not in the app yet. On any mobile phone, 112 connects you to the emergency service of most countries. Look up the local number before you leave.</p></section>;
  const [first, ...others] = [...country.numbers].sort((a, b) => Number(b.first ?? false) - Number(a.first ?? false));
  return (
    <section aria-labelledby="numbers" className="overflow-hidden rounded-3xl border border-rose/50 bg-glass backdrop-blur-2xl">
      <div className="p-6">
        <h2 id="numbers" className="text-[20px] font-extrabold">Emergency in {country.name}</h2>
        <a href={`tel:${first!.number}`} className="mt-4 flex items-center justify-between gap-4 rounded-2xl bg-rose px-5 py-4 text-on active:scale-[0.99]"><span><span className="figures block text-[52px] font-extrabold" style={{ lineHeight: 1 }}>{first!.number}</span><span className="mt-1 block text-[15px] font-bold">{first!.name}</span></span><Phone className="size-9" strokeWidth={2.4} aria-hidden="true" /></a>
        {others.length ? <ul className="mt-3 grid grid-cols-2 gap-2.5">{others.map(({ number, name }) => <li key={number}><a href={`tel:${number}`} className="flex h-full min-h-16 flex-col justify-center rounded-2xl border border-line-strong bg-well px-4 py-2.5 hover:border-rose"><span className="figures text-[23px] leading-tight font-extrabold">{number}</span><span className="text-[13.5px] font-semibold text-muted">{name}</span></a></li>)}</ul> : null}
        <p className="mt-4 text-[13.5px] leading-relaxed text-muted">{country.note ? `${country.note} ` : ""}{country.source ? <>Source: <a href={country.source.url} target="_blank" rel="noreferrer" className="underline decoration-line-strong underline-offset-4 hover:text-ink">{country.source.label}</a>.</> : "Numbers change rarely, but ask your host to confirm them on the first day."}</p>
      </div>
      {stay ? <div className="border-t border-line p-6"><h3 className="text-[15px] font-bold tracking-[-0.01em]">Where you sleep</h3><p className="mt-1.5 text-[20px] leading-snug font-extrabold">{stay.place}</p><p className="mt-0.5 text-[14px] text-muted">{stay.title}. Read this out when they ask where you are staying.</p></div> : null}
      {embassy ? <div className="border-t border-line p-6"><h3 className="text-[15px] font-bold tracking-[-0.01em]">{embassy.name}</h3><p className="mt-1 text-[14.5px] text-muted">{embassy.address}</p><Button asChild size="sm" className="mt-3"><a href={`tel:${embassy.phone}`}><Phone aria-hidden="true" /><span className="figures">{embassy.shown}</span></a></Button><p className="mt-2.5 text-[13px] text-muted">From the <a href={embassy.source} target="_blank" rel="noreferrer" className="underline decoration-line-strong underline-offset-4 hover:text-ink">Swiss foreign ministry</a>, {embassy.checked}.</p></div> : null}
    </section>
  );
}

const ORDER: readonly Language[] = ["de", "en", "id", "ja"];

function Phrasebook({ trip }: { trip: Trip }) {
  const local = countryOf(trip.dest)?.language ?? "en";
  const [language, setLanguage] = useState<Language>(local);
  const [topic, setTopic] = useState<Topic>("help");
  const [large, setLarge] = useState<Phrase | null>(null);
  const voice = useVoice(LANGUAGES[language].voice);
  const swiss = language === "de" && trip.dest.country === "CH";
  // What the traveller reads first: a language that they know, and not the one that they want to say.
  const known: Language = trip.home.country === "ID" && language !== "id" ? "id" : language === "en" ? "id" : "en";
  const list = useMemo(() => PHRASES.filter((phrase) => phrase.topic === topic), [topic]);
  return (
    <section aria-labelledby="phrases">
      <h2 id="phrases" className="text-[20px] font-extrabold">Phrasebook</h2>
      <Segmented label="Language" value={language} onChange={setLanguage} className="mt-4" options={ORDER.map((id) => ({ value: id, label: LANGUAGES[id].name }))} />
      <div role="radiogroup" aria-label="Topic" data-scroll className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] lg:mx-0 lg:flex-wrap lg:px-0">{TOPICS.map(({ id, name }) => <button key={id} type="button" role="radio" aria-checked={topic === id} onClick={() => setTopic(id)} className={cn("h-10 shrink-0 rounded-full border px-4 text-[14px] font-bold", topic === id ? (id === "help" ? "border-rose bg-rose/15 text-rose-ink" : "border-sky bg-sky/15 text-sky-ink") : "border-line-strong text-muted hover:text-ink")}>{name}</button>)}</div>
      <ul className="mt-4 border-y border-line">
        {list.map((phrase) => {
          const [text, hint] = phrase[language];
          return (
            <li key={phrase.en[0]} className="flex items-start gap-2 border-t border-line py-4 first:border-t-0">
              <button type="button" onClick={() => setLarge(phrase)} className="group/line min-w-0 flex-1 text-left" aria-label={`Show large: ${text}`}>
                <span className="block text-[13.5px] font-semibold text-muted">{phrase[known][0]}</span>
                <span lang={language} className="mt-0.5 block text-[19px] leading-snug font-extrabold tracking-[-0.02em]">{text}</span>
                <span className="mt-1 block text-[14px] text-sky-ink">{hint}</span>
                {swiss && phrase.gsw && phrase.gsw !== text ? <span className="mt-1.5 block text-[14px] text-muted">Swiss German: <span lang="gsw" className="font-semibold text-ink">{phrase.gsw}</span></span> : null}
              </button>
              {voice ? <Button size="icon" variant="ghost" aria-label={`Listen: ${text}`} onClick={() => speak(text, voice)}><Volume2 /></Button> : null}<Button size="icon" variant="ghost" aria-label="Show large" onClick={() => setLarge(phrase)}><Maximize2 /></Button>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-[13.5px] leading-relaxed text-muted">{LANGUAGES[language].read}{voice ? "" : " This device has no voice for it, so there is no button to listen."}{swiss ? " Everybody in German-speaking Switzerland understands German." : ""}</p>
      <Sheet open={large !== null} onClose={() => setLarge(null)} title="Show this" wide>{large ? <div className="py-6 text-center"><p lang={language} className="text-[clamp(34px,10vw,64px)] font-extrabold tracking-[-0.03em] text-balance [overflow-wrap:anywhere]" style={{ lineHeight: 1.12 }}>{large[language][0]}</p><p className="mt-6 text-[17px] text-muted">{large.en[0]}</p>{voice ? <Button variant="sky" className="mt-7" onClick={() => speak(large[language][0], voice)}><Volume2 />Say it aloud</Button> : null}</div> : null}</Sheet>
    </section>
  );
}

export function Survival({ trip }: { trip: Trip }) {
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_400px] lg:items-start lg:gap-10">
      <div className="min-w-0 space-y-9"><Emergency trip={trip} /><Phrasebook trip={trip} /></div>
      <Converter trip={trip} />
    </div>
  );
}
