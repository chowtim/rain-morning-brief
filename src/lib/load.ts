import { wgs84ToHk1980 } from "./hk1980";
import {
  locateReadings,
  parseCsdiSlopes,
  parseHourlyRainfall,
  parseMirrorSlopes,
  parseStationPoints,
  parseWarnings,
} from "./parse";
import type { AssembleInput, CatalogueSlope, LoadedParts } from "./types";
import { planDistanceM, type PlanPoint } from "./hk1980";

const HKO_RAIN = "https://data.weather.gov.hk/weatherAPI/opendata/hourlyRainfall.php?lang=tc";
const HKO_SUM = "https://data.weather.gov.hk/weatherAPI/opendata/weather.php?dataType=warnsum&lang=tc";
const HKO_INFO = "https://data.weather.gov.hk/weatherAPI/opendata/weather.php?dataType=warningInfo&lang=tc";
const CSDI_SLOPES =
  "https://portal.csdi.gov.hk/server/rest/services/common/cedd_rcd_1636517655915_91216/FeatureServer/0/query";
const CSDI_STATIONS =
  "https://portal.csdi.gov.hk/server/rest/services/common/hko_rcd_1666097185091_14408/FeatureServer/0/query?f=json&where=1%3D1&outFields=automaticWeatherStationID,automaticWeatherStation_uc&returnGeometry=true&outSR=4326&resultRecordCount=300";
const MIRROR = "https://pgrst.open-data.hk/slopes";
const MIRROR_PROFILE = "csdi_cedd_rcd_1636517655915_91216";

const SLOPE_FIELDS =
  "SLOPE_NO,LOCATION,DISTRICT,CTL_CAT,APPRO_E,APPRO_N,OVERALL_HT,OVERALL_AN,MAINT_PART,CREST_FACI,TOE_FACI,CREST_DIST,TOE_DIST";

async function getJson(url: string, headers?: HeadersInit): Promise<unknown> {
  const response = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(12_000),
    headers: {
      Accept: "application/json",
      "User-Agent": "rain-morning-brief/0.1 (public inspection triage)",
      ...headers,
    },
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

export function slopeQueryUrl(site: PlanPoint, radiusM: number): string {
  const geometry = {
    xmin: site.easting - radiusM,
    ymin: site.northing - radiusM,
    xmax: site.easting + radiusM,
    ymax: site.northing + radiusM,
    spatialReference: { wkid: 2326 },
  };
  const params = new URLSearchParams({
    f: "json",
    where: "1=1",
    outFields: SLOPE_FIELDS,
    returnGeometry: "false",
    spatialRel: "esriSpatialRelIntersects",
    geometry: JSON.stringify(geometry),
    geometryType: "esriGeometryEnvelope",
    inSR: "2326",
    resultRecordCount: "200",
  });
  return `${CSDI_SLOPES}?${params.toString()}`;
}

function mirrorUrl(site: PlanPoint, radiusM: number): string {
  const minE = Math.floor(site.easting - radiusM);
  const maxE = Math.ceil(site.easting + radiusM);
  const minN = Math.floor(site.northing - radiusM);
  const maxN = Math.ceil(site.northing + radiusM);
  const select =
    "slope_no,location,district,ctl_cat,appro_e,appro_n,overall_ht,overall_an,maint_part,crest_faci,toe_faci,crest_dist,toe_dist";
  return `${MIRROR}?select=${select}&appro_e=gte.${minE}&appro_e=lte.${maxE}&appro_n=gte.${minN}&appro_n=lte.${maxN}&limit=200`;
}

export function fixtureParts(lat: number, lng: number): LoadedParts {
  const site = wgs84ToHk1980(lng, lat);
  const sample = (slopeNo: string, ctlCat: string, east: number, north: number): CatalogueSlope => ({
    slopeNo,
    slopeNoCompact: slopeNo,
    location: "Example location, not a catalogue record",
    districtCode: "WCD",
    ctlCat,
    easting: site.easting + east,
    northing: site.northing + north,
    heightM: null,
    angleDeg: null,
    maintPart: "Example",
    crestFacility: "Example",
    toeFacility: "Example",
    crestDistM: null,
    toeDistM: null,
    fixture: true,
  });
  return {
    rainfall: {
      ok: true,
      fixture: true,
      obsTime: "1999-01-01T00:00:00+08:00",
      readings: [
        {
          id: "FIXTURE",
          name: "Example station (not an observation)",
          value: null,
          raw: "No real millimetre value",
          unit: "mm",
          lng,
          lat,
          distanceM: 0,
        },
      ],
    },
    warnings: {
      ok: true,
      fixture: true,
      warning: {
        available: true,
        inForce: false,
        name: null,
        code: null,
        actionCode: null,
        issueTime: null,
        updateTime: null,
        officialContents: [],
        rainstorm: null,
      },
    },
    slopes: {
      ok: true,
      source: "fixture",
      truncated: false,
      slopes: [sample("Example A", "1", 40, 25), sample("Example B", "3", -55, 80)],
    },
  };
}

export async function loadLive(input: AssembleInput): Promise<LoadedParts> {
  const site = wgs84ToHk1980(input.lng, input.lat);
  const [rainResult, sumResult, infoResult, stationResult, slopeResult] = await Promise.allSettled([
    getJson(HKO_RAIN),
    getJson(HKO_SUM),
    getJson(HKO_INFO),
    getJson(CSDI_STATIONS),
    getJson(slopeQueryUrl(site, input.radiusM)),
  ]);

  let rainfall: LoadedParts["rainfall"];
  if (rainResult.status === "fulfilled") {
    const parsed = parseHourlyRainfall(rainResult.value);
    const points =
      stationResult.status === "fulfilled" ? parseStationPoints(stationResult.value) : new Map();
    rainfall = {
      ok: true,
      fixture: false,
      obsTime: parsed.obsTime,
      readings: locateReadings(parsed.readings, points, (lng, lat) =>
        planDistanceM(site, wgs84ToHk1980(lng, lat)),
      ),
    };
  } else {
    rainfall = { ok: false, error: rainResult.reason instanceof Error ? rainResult.reason.message : "Rainfall query failed" };
  }

  let warnings: LoadedParts["warnings"];
  if (sumResult.status === "fulfilled") {
    const info = infoResult.status === "fulfilled" ? infoResult.value : {};
    warnings = { ok: true, fixture: false, warning: parseWarnings(sumResult.value, info) };
  } else {
    warnings = {
      ok: false,
      error: sumResult.reason instanceof Error ? sumResult.reason.message : "Warning summary query failed",
    };
  }

  let slopes: LoadedParts["slopes"];
  if (slopeResult.status === "fulfilled") {
    const parsed = parseCsdiSlopes(slopeResult.value);
    if (parsed.error) {
      slopes = await mirrorOrFail(site, input.radiusM, parsed.error);
    } else {
      slopes = { ok: true, source: "csdi", truncated: parsed.truncated, slopes: parsed.slopes };
    }
  } else {
    const message = slopeResult.reason instanceof Error ? slopeResult.reason.message : "Catalogue query failed";
    slopes = await mirrorOrFail(site, input.radiusM, message);
  }

  return { rainfall, warnings, slopes };
}

async function mirrorOrFail(site: PlanPoint, radiusM: number, reason: string): Promise<LoadedParts["slopes"]> {
  try {
    const payload = await getJson(mirrorUrl(site, radiusM), {
      "Accept-Profile": MIRROR_PROFILE,
    });
    const slopes = parseMirrorSlopes(payload);
    return {
      ok: true,
      source: "mirror",
      truncated: slopes.length >= 200,
      slopes,
    };
  } catch (error) {
    const mirrorMessage = error instanceof Error ? error.message : "Mirror query failed";
    return { ok: false, error: `${reason}; the public mirror also failed (${mirrorMessage})` };
  }
}
