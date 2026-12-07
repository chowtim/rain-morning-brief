import type { WorkKind } from "./copy";

export type TempWorkInput = {
  id: string;
  name: string;
  kind: WorkKind;
  note: string;
  distanceM: number | null;
  enteredAt: string;
};

export type AssembleInput = {
  siteLabel: string;
  lat: number;
  lng: number;
  radiusM: number;
  useFixture: boolean;
  advisoryText: string;
  works: TempWorkInput[];
};

export type CatalogueSlope = {
  slopeNo: string;
  slopeNoCompact: string;
  location: string;
  districtCode: string;
  ctlCat: string;
  easting: number;
  northing: number;
  heightM: number | null;
  angleDeg: number | null;
  maintPart: string;
  crestFacility: string;
  toeFacility: string;
  crestDistM: number | null;
  toeDistM: number | null;
  fixture: boolean;
};

export type LocatedSlope = CatalogueSlope & { distanceM: number | null };

export type RainReading = {
  id: string;
  name: string;
  value: number | null;
  raw: string;
  unit: string;
  lng: number | null;
  lat: number | null;
  distanceM: number | null;
};

export type RainstormContext = {
  name: string;
  code: string;
  actionCode: string;
  issueTime: string | null;
  updateTime: string | null;
  inForce: boolean;
};

export type WarningRead = {
  available: boolean;
  inForce: boolean;
  name: string | null;
  code: string | null;
  actionCode: string | null;
  issueTime: string | null;
  updateTime: string | null;
  officialContents: string[];
  rainstorm: RainstormContext | null;
};

export type TriageItem = {
  id: string;
  rank: number;
  source: "temporary" | "catalogue";
  fixture: boolean;
  title: string;
  subtitle: string;
  distanceM: number | null;
  reasons: string[];
  lookAt: string[];
  catalogue: null | {
    slopeNo: string;
    district: string;
    ctlCat: string;
    heightM: number | null;
    angleDeg: number | null;
    maintPart: string;
    crestFacility: string;
    toeFacility: string;
    easting: number;
    northing: number;
  };
};

export type CheckItem = {
  id: string;
  text: string;
  record: string;
};

export type CheckSection = {
  id: string;
  title: string;
  items: CheckItem[];
};

export type Picture = {
  assembledAt: string;
  assembledAtLabel: string;
  site: {
    label: string;
    lat: number;
    lng: number;
    easting: number;
    northing: number;
    radiusM: number;
    demoPin: boolean;
    demoNote: string;
  };
  rainfall: {
    source: "hko" | "fixture" | "unavailable";
    retrievedAtLabel: string;
    obsTime: string | null;
    obsTimeLabel: string;
    note: string;
    nearest: RainReading[];
    territoryNote: string;
  };
  landslipWarning: {
    source: "hko" | "fixture" | "unavailable";
    retrievedAtLabel: string;
    inForce: boolean;
    summary: string;
    name: string | null;
    actionCode: string | null;
    issueTimeLabel: string | null;
    updateTimeLabel: string | null;
    officialContents: string[];
  };
  rainstorm: {
    summary: string;
  } | null;
  slopes: {
    source: "csdi" | "mirror" | "fixture" | "unavailable";
    retrievedAtLabel: string;
    note: string;
    truncated: boolean;
    countInRadius: number;
    features: LocatedSlope[];
  };
  advisory: {
    pasted: boolean;
    text: string;
    note: string;
    mentionedSlopeNos: string[];
    mentionedDistricts: string[];
  };
  orderNote: string;
  triage: TriageItem[];
  checklistPreface: string[];
  checklist: CheckSection[];
};

export type LoadedParts = {
  rainfall:
    | { ok: true; fixture: boolean; obsTime: string | null; readings: RainReading[] }
    | { ok: false; error: string };
  warnings:
    | { ok: true; fixture: boolean; warning: WarningRead }
    | { ok: false; error: string };
  slopes:
    | {
        ok: true;
        source: "csdi" | "mirror" | "fixture";
        truncated: boolean;
        slopes: CatalogueSlope[];
      }
    | { ok: false; error: string };
};
