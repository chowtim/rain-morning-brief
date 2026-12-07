import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Schematic } from "@/components/schematic";
import { HARD_STOP, formatMetres } from "@/lib/copy";
import type { Picture } from "@/lib/types";

const SOURCE: Record<string, string> = {
  hko: "Hong Kong Observatory open data",
  csdi: "CSDI Catalogue of Slopes",
  mirror: "Public mirror fallback",
  fixture: "Built-in example",
  unavailable: "Not retrieved",
};

export function BriefView({
  picture,
  checked,
  notes,
  onToggle,
  onNotes,
}: {
  picture: Picture;
  checked: Record<string, boolean>;
  notes: string;
  onToggle: (id: string, value: boolean) => void;
  onNotes: (value: string) => void;
}) {
  const works = picture.triage.filter((item) => item.source === "temporary");
  const slopes = picture.slopes.features.map((slope) => ({
    id: slope.slopeNoCompact,
    rank: picture.triage.find((item) => item.catalogue?.slopeNo === slope.slopeNo)?.rank ?? null,
    easting: slope.easting,
    northing: slope.northing,
    fixture: slope.fixture,
  }));

  return (
    <article className="sheet rounded-lg p-4 sm:p-6" aria-live="polite">
      <header className="border-b border-border pb-4">
        <p className="text-xs tracking-wide text-muted-foreground">Common operating picture</p>
        <h2 className="mt-1 text-2xl font-medium">{picture.site.label}</h2>
        <p className="mt-1 text-sm">Assembled {picture.assembledAtLabel}</p>
        {picture.site.demoPin || picture.slopes.source === "fixture" || picture.rainfall.source === "fixture" ? (
          <p className="stamp mt-3 rounded-md px-3 py-2 text-sm">{picture.site.demoNote}</p>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">{picture.site.demoNote}</p>
        )}
        {picture.rainfall.source === "fixture" || picture.slopes.source === "fixture" ? (
          <p className="stamp mt-3 rounded-md px-3 py-2 text-sm">
            {"Built-in example. The rainfall and slopes are not this morning's official data."}
          </p>
        ) : null}
      </header>

      <section className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
        <p>
          <span className="block text-xs text-muted-foreground">Latitude, longitude</span>
          {picture.site.lat.toFixed(5)}, {picture.site.lng.toFixed(5)}
        </p>
        <p>
          <span className="block text-xs text-muted-foreground">Approximate Hong Kong 1980 Grid</span>
          {picture.site.easting} E, {picture.site.northing} N
        </p>
        <p>
          <span className="block text-xs text-muted-foreground">Search radius</span>
          {picture.site.radiusM} m
        </p>
        <p>
          <a
            className="underline decoration-border underline-offset-4"
            href={`https://www.openstreetmap.org/?mlat=${picture.site.lat}&mlon=${picture.site.lng}#map=17/${picture.site.lat}/${picture.site.lng}`}
            target="_blank"
            rel="noreferrer"
          >
            Open the pin on a public map
          </a>
        </p>
      </section>

      <section className="mt-6">
        <SectionTitle kicker="Official summary" title="Landslip Warning" source={SOURCE[picture.landslipWarning.source] ?? ""} />
        <p className="text-xs text-muted-foreground">Summary fetched {picture.landslipWarning.retrievedAtLabel}</p>
        <p className={`mt-2 rounded-md px-3 py-2 text-sm ${picture.landslipWarning.inForce ? "stamp" : "bg-muted"}`}>
          {picture.landslipWarning.summary}
        </p>
        {picture.landslipWarning.issueTimeLabel ? (
          <p className="mt-2 text-sm">Issued {picture.landslipWarning.issueTimeLabel}</p>
        ) : null}
        {picture.landslipWarning.updateTimeLabel ? (
          <p className="text-sm">Updated {picture.landslipWarning.updateTimeLabel}</p>
        ) : null}
        {picture.landslipWarning.officialContents.length > 0 ? (
          <pre className="mt-3 overflow-x-auto whitespace-pre-wrap rounded-md border border-border bg-background p-3 text-sm">
            {picture.landslipWarning.officialContents.join("\n\n")}
          </pre>
        ) : null}
        {picture.rainstorm ? <p className="mt-3 text-sm">{picture.rainstorm.summary}</p> : null}
      </section>

      <section className="mt-6">
        <SectionTitle kicker="Observed, not a forecast" title="Past-hour rainfall" source={SOURCE[picture.rainfall.source] ?? ""} />
        <p className="text-sm">
          Observation time <strong>{picture.rainfall.obsTimeLabel}</strong>
          {picture.rainfall.obsTime ? <span className="text-muted-foreground"> · obsTime {picture.rainfall.obsTime}</span> : null}
        </p>
        <p className="mt-2 text-sm text-muted-foreground">{picture.rainfall.note}</p>
        {picture.rainfall.nearest.length > 0 ? (
          <ul className="mt-3 divide-y divide-border border-y border-border text-sm">
            {picture.rainfall.nearest.map((station) => (
              <li key={station.id} className="flex flex-wrap items-baseline justify-between gap-2 py-2">
                <span>{station.name}</span>
                <span>
                  {station.value == null ? `No reading (${station.raw})` : `${station.value} ${station.unit}`}
                  <span className="ml-2 text-muted-foreground">
                    {station.distanceM == null ? "No distance" : formatMetres(station.distanceM)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm">No rainfall stations to list.</p>
        )}
        <p className="mt-2 text-sm">{picture.rainfall.territoryNote}</p>
      </section>

      <section className="mt-6">
        <SectionTitle kicker="Pasted by you" title="Special Landslip Advisory" source={picture.advisory.pasted ? "Pasted text" : "Not pasted"} />
        <p className="text-sm text-muted-foreground">{picture.advisory.note}</p>
        {picture.advisory.pasted ? (
          <blockquote className="mt-3 whitespace-pre-wrap border-l-2 border-[#1e4d6b] pl-3 text-sm">{picture.advisory.text}</blockquote>
        ) : null}
        {picture.advisory.mentionedSlopeNos.length > 0 ? (
          <p className="mt-2 text-sm">
            The pasted text contains these slope numbers. Check them by hand before you change the order: {picture.advisory.mentionedSlopeNos.join(", ")}.
          </p>
        ) : null}
      </section>

      <section className="mt-6">
        <SectionTitle
          kicker="Catalogue of Slopes"
          title="Nearby registered man-made slopes"
          source={`${SOURCE[picture.slopes.source] ?? ""} · ${picture.slopes.countInRadius}`}
        />
        <p className="text-xs text-muted-foreground">Catalogue fetched {picture.slopes.retrievedAtLabel}</p>
        <p className="mt-2 text-sm">{picture.slopes.note}</p>
      </section>

      <div className="mt-4">
        <Schematic
          radiusM={picture.site.radiusM}
          originEasting={picture.site.easting}
          originNorthing={picture.site.northing}
          slopes={slopes}
          works={works.map((item) => ({ id: item.id, rank: item.rank, distanceM: item.distanceM }))}
        />
      </div>

      <section className="mt-6" id="triage">
        <SectionTitle kicker="Draft order" title="Inspect first" source={`${picture.triage.length}`} />
        <p className="text-sm">{picture.orderNote}</p>
        {picture.triage.length === 0 ? (
          <p className="mt-3 text-sm">The list is empty. Add a temporary work, or widen the radius and assemble again.</p>
        ) : (
          <ol className="mt-4 flex flex-col gap-3">
            {picture.triage.map((item) => (
              <li key={item.id} className="rounded-lg border border-border p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-lg font-medium tabular-nums">{item.rank}</span>
                  <Badge variant={item.source === "temporary" ? "secondary" : "outline"}>
                    {item.fixture ? "Built-in example" : item.source === "temporary" ? "Temporary work" : "Catalogue slope"}
                  </Badge>
                  <span className="text-xs text-muted-foreground">{formatMetres(item.distanceM)}</span>
                </div>
                <h3 className="mt-1 font-medium">{item.title}</h3>
                <p className="text-sm text-muted-foreground">{item.subtitle}</p>
                <ul className="mt-2 list-disc pl-5 text-sm">
                  {item.reasons.map((reason) => (
                    <li key={reason}>{reason}</li>
                  ))}
                </ul>
                <p className="mt-2 text-xs text-muted-foreground">When you look</p>
                <ul className="list-disc pl-5 text-sm">
                  {item.lookAt.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
                {item.catalogue && !item.fixture ? (
                  <dl className="mt-2 grid gap-1 text-xs text-muted-foreground sm:grid-cols-2">
                    <div>Consequence-to-life (catalogue) {item.catalogue.ctlCat}</div>
                    <div>District {item.catalogue.district}</div>
                    <div>Overall height {formatCatalogueNumber(item.catalogue.heightM, "m")}</div>
                    <div>Overall angle {formatCatalogueNumber(item.catalogue.angleDeg, "°", 0)}</div>
                    <div className="sm:col-span-2">Maintenance party (catalogue text) {item.catalogue.maintPart || "Not in the catalogue"}</div>
                  </dl>
                ) : null}
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className="mt-6">
        <SectionTitle kicker="Routine maintenance inspection" title="Post-rainstorm look list" source="Drainage first" />
        {picture.checklistPreface.map((line) => (
          <p key={line} className="mt-2 text-sm">
            {line}
          </p>
        ))}
        <div className="mt-4 flex flex-col gap-5">
          {picture.checklist.map((section) => (
            <div key={section.id}>
              <h3 className="font-medium">{section.title}</h3>
              <ul className="mt-2 flex flex-col gap-3">
                {section.items.map((item) => (
                  <li key={item.id} className="flex gap-3 text-sm">
                    <Checkbox
                      checked={checked[item.id] === true}
                      onCheckedChange={(value) => onToggle(item.id, value)}
                      aria-label={item.text}
                      className="mt-1"
                    />
                    <div>
                      <p>{item.text}</p>
                      <p className="text-xs text-muted-foreground">{item.record}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <label className="mt-5 block text-sm" htmlFor="morning-notes">
          Notes from this morning
          <span className="mt-1 block text-xs text-muted-foreground">Stored only on this computer, and included when you print.</span>
          <textarea
            id="morning-notes"
            value={notes}
            onChange={(event) => onNotes(event.target.value)}
            rows={4}
            className="mt-2 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
          />
        </label>
      </section>

      <footer className="mt-6 border-t border-border pt-4 text-xs leading-5 text-muted-foreground">
        <p>{HARD_STOP.full}</p>
        <ul className="mt-3 list-disc pl-4">
          <li>
            Rainfall and warning summary:{" "}
            <a className="underline" href="https://data.weather.gov.hk/weatherAPI/opendata/hourlyRainfall.php?lang=tc" target="_blank" rel="noreferrer">
              Observatory past-hour rainfall
            </a>
            ,{" "}
            <a className="underline" href="https://www.hko.gov.hk/textonly/warning/eh.htm" target="_blank" rel="noreferrer">
              Landslip Warning status
            </a>
          </li>
          <li>
            Catalogue of Slopes:{" "}
            <a className="underline" href="https://data.gov.hk/en-data/dataset/hk-cedd-csu-cedd-man-made-slopes" target="_blank" rel="noreferrer">
              Registered man-made slopes (CEDD)
            </a>
          </li>
          <li>
            How the warning system works:{" "}
            <a className="underline" href="https://hkss.cedd.gov.hk/hkss/en/protection-against-landslide-emergency/landslip-warning-system/index.html" target="_blank" rel="noreferrer">
              GEO Landslip Warning System
            </a>
          </li>
        </ul>
        <p className="mt-2">Assembly time {picture.assembledAt}. Ticks and notes stay in this browser.</p>
      </footer>
    </article>
  );
}

function formatCatalogueNumber(value: number | null, unit: string, digits = 1): string {
  if (value == null || !Number.isFinite(value)) return "Not in the catalogue";
  const rounded = Number(value.toFixed(digits));
  return `${rounded} ${unit}`;
}

function SectionTitle({ kicker, title, source }: { kicker: string; title: string; source: string }) {
  return (
    <div className="mb-2 flex flex-wrap items-end justify-between gap-2">
      <h2 className="text-lg font-medium">
        {title}
        <span className="ml-2 text-xs font-normal text-muted-foreground">{kicker}</span>
      </h2>
      {source ? <span className="text-xs text-muted-foreground">{source}</span> : null}
    </div>
  );
}
