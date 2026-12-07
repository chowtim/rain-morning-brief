import { DEMO_SITE, formatHk, formatMetres } from "./copy";
import { planDistanceM, wgs84ToHk1980 } from "./hk1980";
import { checklistFor, mentionedInAdvisory, rankTriage } from "./triage";
import type { AssembleInput, LoadedParts, LocatedSlope, Picture, WarningRead } from "./types";

export const ORDER_NOTE =
  "This order only arranges what to look at first this morning. Uncatalogued excavation, crest stockpiles, and temporary drainage come first, then other temporary works, then catalogue slopes by the published consequence-to-life category and distance from the pin. Rainfall does not change the order. Rainfall is shown above. Drainage is always the first checklist section. A qualified person should change the order to fit the site.";

const RAIN_LIMIT =
  "This is only the past hour from Hong Kong Observatory automatic stations. The values are provisional observations. There is no 24-hour total and no Geotechnical Engineering Office raingauge network. Do not use this hour to decide whether a warning should be issued. M means that station has no reading for this hour. Rainfall does not change the inspect-first order.";

const MAX_SLOPES = 40;

export function buildPicture(input: AssembleInput, parts: LoadedParts, now = new Date()): Picture {
  const assembledAt = now.toISOString();
  const assembledAtLabel = formatHk(assembledAt);
  const retrieved = input.useFixture ? "No network query" : assembledAtLabel;
  const sitePlan = wgs84ToHk1980(input.lng, input.lat);
  const demoPin =
    Math.abs(input.lat - DEMO_SITE.lat) < 0.0004 && Math.abs(input.lng - DEMO_SITE.lng) < 0.0004;

  const located = locate(parts, sitePlan, input.radiusM);
  const advisoryText = input.advisoryText.trim();
  const mentions = mentionedInAdvisory(advisoryText, located.features);
  const mentioned = new Set(mentions.slopeNos.map((slopeNo) => slopeNo.replace(/\s+/g, "").toUpperCase()));

  const triage = rankTriage(input.works, located.features, mentioned, input.useFixture);
  const slopesUnavailable = !parts.slopes.ok;
  const warning = warningView(parts, retrieved);
  const checklist = checklistFor(input.works, warning.inForce, advisoryText.length > 0, slopesUnavailable);

  return {
    assembledAt,
    assembledAtLabel,
    site: {
      label: input.siteLabel,
      lat: input.lat,
      lng: input.lng,
      easting: Math.round(sitePlan.easting),
      northing: Math.round(sitePlan.northing),
      radiusM: input.radiusM,
      demoPin,
      demoNote: demoPin
        ? DEMO_SITE.note
        : "The coordinates you enter are used to query the public slope catalogue. Use only a location you can handle in public. Do not enter unpublished Housing Authority, private-site, or internal monitoring data.",
    },
    rainfall: rainfallView(parts, retrieved),
    landslipWarning: warning,
    rainstorm: rainstormView(parts),
    slopes: slopeView(parts, located, retrieved),
    advisory: {
      pasted: advisoryText.length > 0,
      text: advisoryText,
      note: advisoryNote(advisoryText, mentions.districts),
      mentionedSlopeNos: mentions.slopeNos,
      mentionedDistricts: mentions.districts,
    },
    orderNote: ORDER_NOTE,
    triage,
    checklistPreface: checklist.preface,
    checklist: checklist.sections,
  };
}

function locate(
  parts: LoadedParts,
  site: { easting: number; northing: number },
  radiusM: number,
): { features: LocatedSlope[]; overflow: boolean } {
  if (!parts.slopes.ok) return { features: [], overflow: false };
  const inside = parts.slopes.slopes
    .map((slope) => ({ ...slope, distanceM: planDistanceM(site, slope) }))
    .filter((slope) => slope.distanceM <= radiusM)
    .sort((a, b) => a.distanceM - b.distanceM);
  return {
    features: inside.slice(0, MAX_SLOPES),
    overflow: inside.length > MAX_SLOPES,
  };
}

function rainfallView(parts: LoadedParts, retrieved: string): Picture["rainfall"] {
  if (!parts.rainfall.ok) {
    return {
      source: "unavailable",
      retrievedAtLabel: retrieved,
      obsTime: null,
      obsTimeLabel: "No observation time",
      note: `Observatory hourly rainfall was not retrieved (${parts.rainfall.error}). Do not treat this assembly as if this morning's rainfall is known. ${RAIN_LIMIT}`,
      nearest: [],
      territoryNote: "No millimetre values are available.",
    };
  }
  const readings = parts.rainfall.readings;
  const withDistance = readings.filter((item) => item.distanceM != null);
  const nearest = (withDistance.length > 0 ? [...withDistance] : [...readings])
    .sort((a, b) => (a.distanceM ?? Number.POSITIVE_INFINITY) - (b.distanceM ?? Number.POSITIVE_INFINITY))
    .slice(0, 3);
  const distanceNote =
    withDistance.length === 0
      ? "Station coordinates were not available, so the list below is not ordered by distance."
      : "The nearest stations use an approximate Hong Kong 1980 Grid distance. That is for comparison only, not a warning area.";
  const fixtureNote = parts.rainfall.fixture
    ? "Built-in example: the observation time is fake and there is no real millimetre value. This is not this morning's Observatory observation."
    : "";
  return {
    source: parts.rainfall.fixture ? "fixture" : "hko",
    retrievedAtLabel: retrieved,
    obsTime: parts.rainfall.obsTime,
    obsTimeLabel: formatHk(parts.rainfall.obsTime),
    note: [fixtureNote, distanceNote, RAIN_LIMIT].filter(Boolean).join(" "),
    nearest,
    territoryNote: territoryNote(readings),
  };
}

function territoryNote(readings: { value: number | null; name: string }[]): string {
  const numeric = readings.filter((item): item is { value: number; name: string } => item.value != null);
  if (numeric.length === 0) return "No millimetre values are available.";
  const max = Math.max(...numeric.map((item) => item.value));
  if (max === 0) return "Every station with a reading is 0 mm.";
  const names = numeric.filter((item) => item.value === max).map((item) => item.name);
  const place = names.length > 3 ? `${names.slice(0, 3).join(", ")} and ${names.length} stations in all` : names.join(", ");
  return `The highest reading this hour is ${max} mm, at ${place}. That is a comparison of observations, not a forecast.`;
}

function warningView(parts: LoadedParts, retrieved: string): Picture["landslipWarning"] {
  if (!parts.warnings.ok) {
    return {
      source: "unavailable",
      retrievedAtLabel: retrieved,
      inForce: false,
      summary: `The Observatory warning summary was not read (${parts.warnings.error}). Check the Observatory website. Do not treat this failure as the absence of a Landslip Warning.`,
      name: null,
      actionCode: null,
      issueTimeLabel: null,
      updateTimeLabel: null,
      officialContents: [],
    };
  }
  const warning = parts.warnings.warning;
  return {
    source: parts.warnings.fixture ? "fixture" : "hko",
    retrievedAtLabel: retrieved,
    inForce: warning.inForce,
    summary: landslipSummary(warning, parts.warnings.fixture),
    name: warning.name,
    actionCode: warning.actionCode,
    issueTimeLabel: warning.issueTime ? formatHk(warning.issueTime) : null,
    updateTimeLabel: warning.updateTime ? formatHk(warning.updateTime) : null,
    officialContents: warning.officialContents,
  };
}

function landslipSummary(warning: WarningRead, fixture: boolean): string {
  if (fixture) return "The built-in example did not load an Observatory warning summary. This is not this morning's warning status.";
  if (warning.inForce) {
    return `The Observatory warning summary included a Landslip Warning at query time. Official title: ${warning.name ?? "Landslip Warning"}. Action code: ${warning.actionCode ?? "not stated"}. This is a copy of the summary. This tool did not issue that warning and did not recalculate whether one should be issued.`;
  }
  if (warning.actionCode === "CANCEL") {
    return "The Landslip Warning item in the summary has action code CANCEL. Still follow the Observatory's latest publication. CANCEL only describes that code. Keep looking, using this sheet. This tool did not issue a warning.";
  }
  return "The Observatory warning summary had no Landslip Warning in force at query time. That only describes the summary. This tool did not issue a warning. A Special Landslip Advisory may not appear in this summary.";
}

function rainstormView(parts: LoadedParts): Picture["rainstorm"] {
  if (!parts.warnings.ok || parts.warnings.fixture || !parts.warnings.warning.rainstorm) return null;
  const rain = parts.warnings.warning.rainstorm;
  const summary = rain.inForce
    ? `The same Observatory summary includes a Rainstorm Warning. Official title: ${rain.name}. Code: ${rain.code}. Action code: ${rain.actionCode}. This is a copy, not a signal issued by this tool.`
    : `The Rainstorm Warning item in the Observatory summary has action code ${rain.actionCode || "not stated"}. Official title: ${rain.name}.`;
  return { summary };
}

function slopeView(
  parts: LoadedParts,
  located: { features: LocatedSlope[]; overflow: boolean },
  retrieved: string,
): Picture["slopes"] {
  if (!parts.slopes.ok) {
    return {
      source: "unavailable",
      retrievedAtLabel: retrieved,
      note: `The Catalogue of Slopes was not reached (${parts.slopes.error}). The inspect-first list contains only the temporary works you entered. This failure does not mean there are no slopes nearby.`,
      truncated: false,
      countInRadius: 0,
      features: [],
    };
  }
  const truncated = parts.slopes.truncated || located.overflow;
  const count = located.features.length;
  let note = "";
  if (parts.slopes.source === "fixture") {
    note = "Names in the built-in example are not catalogue numbers. Do not go to site using them.";
  } else if (parts.slopes.source === "mirror") {
    note =
      "This query used the public open-data.hk mirror of the Catalogue of Slopes. It is not live monitoring by the Geotechnical Engineering Office. The query time is when the rows were fetched. The catalogue does not include unregistered temporary works or natural hillsides.";
  } else {
    note =
      "Slopes are registered man-made features from the Geotechnical Engineering Office Catalogue of Slopes, queried live from the Common Spatial Data Infrastructure. The query time is when the rows were fetched, not a monitoring time for slope condition. The catalogue does not include unregistered temporary works or natural hillsides.";
  }
  if (count === 0 && parts.slopes.source !== "fixture") {
    note += " This radius returned no registered man-made slopes. That does not mean there is no slope or temporary excavation nearby.";
  }
  if (truncated) {
    note += " The result may omit some slopes inside the radius. Try a smaller radius.";
  }
  note += count === 0 ? " None are listed." : ` ${count} are listed.`;
  if (count > 0) note += ` The nearest is about ${formatMetres(located.features[0]?.distanceM ?? null)}.`;
  return {
    source: parts.slopes.source,
    retrievedAtLabel: retrieved,
    note,
    truncated,
    countInRadius: count,
    features: located.features,
  };
}

function advisoryNote(text: string, districts: string[]): string {
  if (!text) {
    return "You did not paste a Special Landslip Advisory. This tool has no feed for that advisory, and it will not fill one in or issue one.";
  }
  const base = "The text below is what you pasted. This tool has not checked whether it is a current official notice, and it will not turn it into a warning.";
  if (districts.length === 0) return base;
  return `${base} The pasted text shares a district name with some catalogue features: ${districts.join(", ")}. Check the advisory area by hand. This tool does not decide whether the advisory applies.`;
}

export function generatedCopy(picture: Picture): string {
  const rain = picture.rainfall;
  const chunks = [
    picture.site.demoNote,
    rain.note,
    rain.territoryNote,
    rain.obsTimeLabel,
    ...rain.nearest.map((item) => `${item.name} ${item.raw}`),
    picture.landslipWarning.summary,
    picture.rainstorm?.summary ?? "",
    picture.slopes.note,
    picture.advisory.note,
    picture.orderNote,
    ...picture.checklistPreface,
    ...picture.triage.flatMap((item) => [item.title, item.subtitle, ...item.reasons, ...item.lookAt]),
    ...picture.checklist.flatMap((section) => [
      section.title,
      ...section.items.flatMap((item) => [item.text, item.record]),
    ]),
  ];
  return chunks.join("\n");
}

