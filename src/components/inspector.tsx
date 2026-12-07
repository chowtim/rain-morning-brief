"use client";

import { useState, useSyncExternalStore } from "react";
import { BriefView } from "@/components/brief-view";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DEMO_SITE, HARD_STOP, WORK_KINDS, isWorkKind, type WorkKind } from "@/lib/copy";
import type { Picture, TempWorkInput } from "@/lib/types";

const STORAGE_KEY = "rain-morning-brief-v2";

const DEMO_WORKS: TempWorkInput[] = [
  {
    id: "demo-cut",
    name: "East temporary cut (fictional demo)",
    kind: "excavation",
    note: "Demo note: assume water on the excavation floor. Not a real site record.",
    distanceM: 15,
    enteredAt: "",
  },
  {
    id: "demo-drain",
    name: "Crest sandbag channel (fictional demo)",
    kind: "temp_drainage",
    note: "Demo note: assume the sandbags send water onto the face. Not a real site record.",
    distanceM: 8,
    enteredAt: "",
  },
];

type Draft = {
  siteLabel: string;
  lat: string;
  lng: string;
  radiusM: string;
  advisoryText: string;
  works: TempWorkInput[];
  notes: string;
  checked: Record<string, boolean>;
  restored: boolean;
};

function freshDemo(): Draft {
  return {
    siteLabel: DEMO_SITE.label,
    lat: String(DEMO_SITE.lat),
    lng: String(DEMO_SITE.lng),
    radiusM: String(DEMO_SITE.radiusM),
    advisoryText: "",
    works: DEMO_WORKS.map((work) => ({ ...work })),
    notes: "",
    checked: {},
    restored: false,
  };
}

const SERVER_DRAFT = freshDemo();
let memory: Draft | null = null;
const listeners = new Set<() => void>();

function readDraft(): Draft {
  if (memory) return memory;
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    memory = SERVER_DRAFT;
    return memory;
  }
  try {
    const parsed = JSON.parse(raw) as Partial<Draft>;
    memory = {
      siteLabel: typeof parsed.siteLabel === "string" ? parsed.siteLabel : SERVER_DRAFT.siteLabel,
      lat: typeof parsed.lat === "string" ? parsed.lat : SERVER_DRAFT.lat,
      lng: typeof parsed.lng === "string" ? parsed.lng : SERVER_DRAFT.lng,
      radiusM: typeof parsed.radiusM === "string" ? parsed.radiusM : SERVER_DRAFT.radiusM,
      advisoryText: typeof parsed.advisoryText === "string" ? parsed.advisoryText : "",
      works: Array.isArray(parsed.works) ? parsed.works.filter(isWork) : SERVER_DRAFT.works,
      notes: typeof parsed.notes === "string" ? parsed.notes : "",
      checked: parsed.checked && typeof parsed.checked === "object" ? parsed.checked : {},
      restored: true,
    };
  } catch {
    memory = SERVER_DRAFT;
  }
  return memory;
}

function writeDraft(next: Draft) {
  memory = next;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function Inspector() {
  const draft = useSyncExternalStore(subscribe, readDraft, () => SERVER_DRAFT);
  const { siteLabel, lat, lng, radiusM, advisoryText, works, notes, checked, restored } = draft;
  const [draftName, setDraftName] = useState("");
  const [draftKind, setDraftKind] = useState<WorkKind>("excavation");
  const [draftDistance, setDraftDistance] = useState("");
  const [draftNote, setDraftNote] = useState("");
  const [picture, setPicture] = useState<Picture | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState<"live" | "fixture" | null>(null);

  function patch(partial: Partial<Draft>) {
    writeDraft({ ...readDraft(), ...partial, restored: readDraft().restored });
  }

  async function assemble(useFixture: boolean) {
    setLoading(useFixture ? "fixture" : "live");
    setError("");
    try {
      const response = await fetch("/api/picture", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          siteLabel,
          lat: Number(lat),
          lng: Number(lng),
          radiusM: Number(radiusM),
          useFixture,
          advisoryText,
          works,
        }),
      });
      const payload = (await response.json()) as Picture | { error?: string };
      if (!response.ok || !("triage" in payload)) {
        setError("error" in payload && payload.error ? payload.error : "Assembly failed.");
        return;
      }
      setPicture(payload);
    } catch {
      setError("The local assembly service could not be reached.");
    } finally {
      setLoading(null);
    }
  }

  function addWork() {
    const name = draftName.trim();
    if (!name) {
      setError("Enter a name for the temporary work.");
      return;
    }
    const distance = draftDistance.trim();
    const distanceM = distance === "" ? null : Number(distance);
    if (distanceM != null && (!Number.isFinite(distanceM) || distanceM < 0 || distanceM > 2000)) {
      setError("Distance must be from 0 to 2000 metres, or blank.");
      return;
    }
    patch({
      works: [
        ...readDraft().works,
        {
          id: crypto.randomUUID(),
          name,
          kind: draftKind,
          note: draftNote.trim(),
          distanceM,
          enteredAt: new Date().toISOString(),
        },
      ],
    });
    setDraftName("");
    setDraftNote("");
    setDraftDistance("");
    setError("");
  }

  function resetDemo() {
    localStorage.removeItem(STORAGE_KEY);
    memory = null;
    writeDraft(freshDemo());
    setPicture(null);
    setError("");
  }

  return (
    <>
      <div className="no-print sticky top-0 z-20 border-b border-[#7f1d1d]/30 bg-[#fff7f5]/95 px-4 py-2 backdrop-blur">
        <p className="text-sm font-medium text-[#7f1d1d]">{HARD_STOP.short}</p>
      </div>
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6">
        <header className="max-w-3xl">
          <p className="text-sm text-muted-foreground">One site, one rain morning</p>
          <h1 className="text-3xl font-medium tracking-tight">Rain-morning inspection brief</h1>
          <p className="mt-2 text-sm sm:text-base">
            Put the pin, the Catalogue of Slopes, the temporary works you add, Observatory hourly rainfall, and the official warning on one timed sheet, then draft what to look at first.
          </p>
        </header>

        <div className="grid items-start gap-6 lg:grid-cols-[22rem_minmax(0,1fr)]">
          <form
            className="no-print sheet flex flex-col gap-4 rounded-lg p-4"
            onSubmit={(event) => {
              event.preventDefault();
              void assemble(false);
            }}
          >
            <div>
              <h2 className="font-medium">{"This morning's site"}</h2>
            </div>
            <p className="text-sm">{DEMO_SITE.note}</p>
            {restored ? <p className="text-xs text-muted-foreground">Restored the draft saved on this computer.</p> : null}

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="site-label">Site name</Label>
              <Input id="site-label" value={siteLabel} onChange={(event) => patch({ siteLabel: event.target.value })} maxLength={80} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="lat">Latitude</Label>
                <Input id="lat" inputMode="decimal" value={lat} onChange={(event) => patch({ lat: event.target.value })} />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="lng">Longitude</Label>
                <Input id="lng" inputMode="decimal" value={lng} onChange={(event) => patch({ lng: event.target.value })} />
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="radius">Search radius (metres)</Label>
              <select
                id="radius"
                value={radiusM}
                onChange={(event) => patch({ radiusM: event.target.value })}
                className="h-10 rounded-lg border border-input bg-background px-2.5 text-sm"
              >
                {[100, 150, 200, 300, 400, 500].map((value) => (
                  <option key={value} value={value}>
                    {value} m
                  </option>
                ))}
              </select>
            </div>
            <Button type="button" variant="outline" onClick={resetDemo}>
              Reset fictional demo pin
            </Button>

            <div className="border-t border-border pt-4">
              <h2 className="font-medium">Temporary works</h2>
              <p className="mt-1 text-sm">Cuts, stockpiles, temporary drainage, and support that are not in the catalogue appear on the inspect-first list only if you add them.</p>
            </div>
            <ul className="flex flex-col gap-2">
              {works.length === 0 ? <li className="text-sm text-muted-foreground">No temporary works yet.</li> : null}
              {works.map((work) => (
                <li key={work.id} className="rounded-lg border border-border p-2 text-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-medium">{work.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {WORK_KINDS.find((item) => item.id === work.kind)?.label} ·{" "}
                        {work.distanceM == null ? "Distance not entered" : `${work.distanceM} m`}
                      </p>
                      {work.note ? <p className="mt-1">{work.note}</p> : null}
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => patch({ works: readDraft().works.filter((item) => item.id !== work.id) })}
                    >
                      Remove
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
            <div className="flex flex-col gap-2">
              <Label htmlFor="work-name">Add one</Label>
              <Input
                id="work-name"
                value={draftName}
                placeholder="For example: north sheet pile"
                onChange={(event) => setDraftName(event.target.value)}
              />
              <select
                aria-label="Temporary work type"
                value={draftKind}
                onChange={(event) => {
                  if (isWorkKind(event.target.value)) setDraftKind(event.target.value);
                }}
                className="h-10 rounded-lg border border-input bg-background px-2.5 text-sm"
              >
                {WORK_KINDS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
              <Input
                aria-label="Approximate distance in metres"
                inputMode="decimal"
                placeholder="Metres from the pin, or leave blank"
                value={draftDistance}
                onChange={(event) => setDraftDistance(event.target.value)}
              />
              <Textarea
                aria-label="Note from this morning"
                placeholder="What you see this morning. A note only."
                value={draftNote}
                onChange={(event) => setDraftNote(event.target.value)}
                rows={2}
              />
              <Button type="button" variant="secondary" onClick={addWork}>
                Add to inspect-first list
              </Button>
            </div>

            <div className="flex flex-col gap-1.5 border-t border-border pt-4">
              <Label htmlFor="advisory">Special Landslip Advisory (optional paste)</Label>
              <p className="text-xs text-muted-foreground">
                The Geotechnical Engineering Office and the Observatory publish that advisory. The warning summary may not carry the full text. This tool does not check it, rewrite it, or issue one.
              </p>
              <Textarea
                id="advisory"
                value={advisoryText}
                onChange={(event) => patch({ advisoryText: event.target.value })}
                rows={5}
                placeholder="If you have the official advisory, paste the text here."
              />
            </div>

            {error ? (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            ) : null}
            <Button type="submit" className="h-11" disabled={loading !== null}>
              {loading === "live" ? "Querying the Observatory and the catalogue..." : "Assemble the picture"}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-11"
              disabled={loading !== null}
              onClick={() => void assemble(true)}
            >
              {loading === "fixture" ? "Building the example..." : "Use the built-in example (no network)"}
            </Button>
            <p className="text-xs text-muted-foreground">
              Live queries use public data only. If the network fails, the sheet says so and does not fill in old rainfall. The built-in example appears only when you press the second button, and it is labelled.
            </p>
          </form>

          <div className="flex flex-col gap-4">
            {picture ? (
              <>
                <div className="no-print flex flex-wrap items-center justify-between gap-2">
                  <a href="#triage" className="text-sm underline">
                    Skip to inspect-first list
                  </a>
                  <Button type="button" variant="outline" onClick={() => window.print()}>
                    Print this brief
                  </Button>
                </div>
                <BriefView
                  picture={picture}
                  checked={checked}
                  notes={notes}
                  onToggle={(id, value) => patch({ checked: { ...readDraft().checked, [id]: value } })}
                  onNotes={(value) => patch({ notes: value })}
                />
              </>
            ) : (
              <section className="sheet rounded-lg p-5">
                <Badge variant="outline">Not assembled yet</Badge>
                <h2 className="mt-3 text-xl font-medium">The sheet will hold these four things</h2>
                <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm">
                  <li>The site pin and the assembly time. The demo pin is fictional.</li>
                  <li>Registered man-made slopes inside the radius, and temporary works you add because they are not in the catalogue.</li>
                  <li>Observatory rainfall for the past hour, with obsTime. That is not a forecast.</li>
                  <li>The Observatory Landslip Warning summary. Paste a Special Landslip Advisory yourself if you have one.</li>
                </ol>
                <p className="stamp mt-4 rounded-md px-3 py-2 text-sm">{HARD_STOP.full}</p>
              </section>
            )}
          </div>
        </div>
      </main>
    </>
  );
}

function isWork(value: unknown): value is TempWorkInput {
  if (!value || typeof value !== "object") return false;
  const work = value as Partial<TempWorkInput>;
  return typeof work.id === "string" && typeof work.name === "string" && typeof work.kind === "string" && isWorkKind(work.kind);
}
