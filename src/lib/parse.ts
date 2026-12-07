import { compactSlopeNo } from "./copy";
import type { CatalogueSlope, RainReading, RainstormContext, WarningRead } from "./types";

function text(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return "";
}

function num(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) {
    return Number(value);
  }
  return null;
}

export function parseHourlyRainfall(payload: unknown): {
  obsTime: string | null;
  readings: Omit<RainReading, "lng" | "lat" | "distanceM">[];
} {
  const record = payload && typeof payload === "object" ? (payload as Record<string, unknown>) : {};
  const obsTime = text(record.obsTime) || null;
  const rows = Array.isArray(record.hourlyRainfall) ? record.hourlyRainfall : [];
  const readings = rows.flatMap((row) => {
    if (!row || typeof row !== "object") return [];
    const item = row as Record<string, unknown>;
    const id = text(item.automaticWeatherStationID);
    const name = text(item.automaticWeatherStation);
    if (!id && !name) return [];
    const raw = text(item.value);
    const upper = raw.toUpperCase();
    const value = upper === "M" || raw === "" ? null : num(raw);
    return [
      {
        id: id || name,
        name: name || id,
        value,
        raw: raw || "No value",
        unit: text(item.unit) || "mm",
      },
    ];
  });
  return { obsTime, readings };
}

const ACTIVE = new Set(["ISSUE", "REISSUE", "EXTEND", "UPDATE"]);

function warningNode(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function collectContents(node: unknown, found: string[]): void {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) {
    for (const item of node) collectContents(item, found);
    return;
  }
  const record = node as Record<string, unknown>;
  const code = text(record.warningStatementCode || record.code);
  if (code === "WL" && Array.isArray(record.contents)) {
    for (const line of record.contents) {
      if (typeof line === "string" && line.trim()) found.push(line.trim());
    }
  }
  for (const value of Object.values(record)) {
    if (value && typeof value === "object") collectContents(value, found);
  }
}

export function parseWarnings(summaryPayload: unknown, infoPayload: unknown): WarningRead {
  const summary = warningNode(summaryPayload) ?? {};
  const wl = warningNode(summary.WL);
  const actionCode = wl ? text(wl.actionCode) || null : null;
  const inForce = Boolean(wl && actionCode && ACTIVE.has(actionCode));
  const contents: string[] = [];
  collectContents(infoPayload, contents);
  const uniqueContents = [...new Set(contents)].slice(0, 6);

  const rainNode = warningNode(summary.WRAIN);
  let rainstorm: RainstormContext | null = null;
  if (rainNode) {
    const rainAction = text(rainNode.actionCode) || "";
    rainstorm = {
      name: text(rainNode.name) || "Rainstorm Warning",
      code: text(rainNode.code) || "WRAIN",
      actionCode: rainAction,
      issueTime: text(rainNode.issueTime) || null,
      updateTime: text(rainNode.updateTime) || null,
      inForce: ACTIVE.has(rainAction),
    };
  }

  return {
    available: true,
    inForce,
    name: wl ? text(wl.name) || "Landslip Warning" : null,
    code: wl ? text(wl.code) || "WL" : null,
    actionCode,
    issueTime: wl ? text(wl.issueTime) || null : null,
    updateTime: wl ? text(wl.updateTime) || null : null,
    officialContents: inForce ? uniqueContents : [],
    rainstorm,
  };
}

const SLOPE_FIELDS = {
  upper: {
    slopeNo: "SLOPE_NO",
    location: "LOCATION",
    district: "DISTRICT",
    ctl: "CTL_CAT",
    easting: "APPRO_E",
    northing: "APPRO_N",
    height: "OVERALL_HT",
    angle: "OVERALL_AN",
    maint: "MAINT_PART",
    crest: "CREST_FACI",
    toe: "TOE_FACI",
    crestDist: "CREST_DIST",
    toeDist: "TOE_DIST",
  },
  lower: {
    slopeNo: "slope_no",
    location: "location",
    district: "district",
    ctl: "ctl_cat",
    easting: "appro_e",
    northing: "appro_n",
    height: "overall_ht",
    angle: "overall_an",
    maint: "maint_part",
    crest: "crest_faci",
    toe: "toe_faci",
    crestDist: "crest_dist",
    toeDist: "toe_dist",
  },
} as const;

export function slopeFromRecord(
  record: Record<string, unknown>,
  caseStyle: "upper" | "lower",
  fixture = false,
): CatalogueSlope | null {
  const fields = SLOPE_FIELDS[caseStyle];
  const slopeNo = text(record[fields.slopeNo]);
  const easting = num(record[fields.easting]);
  const northing = num(record[fields.northing]);
  if (!slopeNo || easting == null || northing == null) return null;
  const ctl = text(record[fields.ctl]);
  return {
    slopeNo,
    slopeNoCompact: compactSlopeNo(slopeNo),
    location: text(record[fields.location]) || "No location description in the catalogue",
    districtCode: text(record[fields.district]),
    ctlCat: ctl || "Not stated",
    easting,
    northing,
    heightM: num(record[fields.height]),
    angleDeg: num(record[fields.angle]),
    maintPart: text(record[fields.maint]),
    crestFacility: text(record[fields.crest]),
    toeFacility: text(record[fields.toe]),
    crestDistM: num(record[fields.crestDist]),
    toeDistM: num(record[fields.toeDist]),
    fixture,
  };
}

export function parseCsdiSlopes(payload: unknown): {
  slopes: CatalogueSlope[];
  truncated: boolean;
  error: string | null;
} {
  const record = payload && typeof payload === "object" ? (payload as Record<string, unknown>) : {};
  if (record.error) {
    const message =
      typeof record.error === "object" && record.error && "message" in record.error
        ? text((record.error as { message?: unknown }).message)
        : "CSDI query returned an error";
    return { slopes: [], truncated: false, error: message || "CSDI query returned an error" };
  }
  const features = Array.isArray(record.features) ? record.features : [];
  const slopes = features.flatMap((feature) => {
    if (!feature || typeof feature !== "object") return [];
    const attributes = (feature as { attributes?: unknown }).attributes;
    if (!attributes || typeof attributes !== "object") return [];
    const slope = slopeFromRecord(attributes as Record<string, unknown>, "upper");
    return slope ? [slope] : [];
  });
  return {
    slopes,
    truncated: record.exceededTransferLimit === true,
    error: null,
  };
}

export function parseMirrorSlopes(payload: unknown): CatalogueSlope[] {
  if (!Array.isArray(payload)) return [];
  return payload.flatMap((row) => {
    if (!row || typeof row !== "object") return [];
    const slope = slopeFromRecord(row as Record<string, unknown>, "lower");
    return slope ? [slope] : [];
  });
}

export function normalizeStationName(name: string): string {
  return name.replace(/\s+/g, "").replace(/黄/g, "黃");
}

export function parseStationPoints(payload: unknown): Map<string, { lng: number; lat: number; name: string }> {
  const points = new Map<string, { lng: number; lat: number; name: string }>();
  const record = payload && typeof payload === "object" ? (payload as Record<string, unknown>) : {};
  const features = Array.isArray(record.features) ? record.features : [];
  for (const feature of features) {
    if (!feature || typeof feature !== "object") continue;
    const item = feature as {
      attributes?: Record<string, unknown>;
      geometry?: { x?: unknown; y?: unknown };
    };
    const name = text(item.attributes?.automaticWeatherStation_uc);
    const lng = num(item.geometry?.x);
    const lat = num(item.geometry?.y);
    if (!name || lng == null || lat == null) continue;
    points.set(normalizeStationName(name), { lng, lat, name });
  }
  return points;
}

export function locateReadings(
  readings: Omit<RainReading, "lng" | "lat" | "distanceM">[],
  points: Map<string, { lng: number; lat: number; name: string }>,
  distanceOf: (lng: number, lat: number) => number,
): RainReading[] {
  return readings.map((reading) => {
    const point = points.get(normalizeStationName(reading.name));
    if (!point) return { ...reading, lng: null, lat: null, distanceM: null };
    return {
      ...reading,
      lng: point.lng,
      lat: point.lat,
      distanceM: distanceOf(point.lng, point.lat),
    };
  });
}

export function ctlBand(ctl: string): number {
  const trimmed = ctl.trim();
  if (trimmed.startsWith("1")) return 1;
  if (trimmed.startsWith("2")) return 3;
  return 4;
}
