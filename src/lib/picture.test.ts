import assert from "node:assert/strict";
import test from "node:test";
import { affirmativeClaims, HARD_STOP } from "./copy";
import { hk1980ToWgs84, planDistanceM, wgs84ToHk1980 } from "./hk1980";
import {
  locateReadings,
  parseCsdiSlopes,
  parseHourlyRainfall,
  parseStationPoints,
  parseWarnings,
  slopeFromRecord,
} from "./parse";
import { buildPicture, generatedCopy } from "./picture";
import { checklistFor, rankTriage } from "./triage";
import type { CatalogueSlope, LoadedParts, LocatedSlope, TempWorkInput } from "./types";

test("Hong Kong 1980 conversion lands a published catalogue coordinate near its map area", () => {
  const wgs = hk1980ToWgs84(836992, 815024);
  assert.ok(wgs.lat > 22.26 && wgs.lat < 22.29);
  assert.ok(wgs.lng > 114.17 && wgs.lng < 114.2);
  const back = wgs84ToHk1980(wgs.lng, wgs.lat);
  assert.ok(planDistanceM(back, { easting: 836992, northing: 815024 }) < 2);
});

test("hourly rainfall keeps obsTime and treats M as missing", () => {
  const parsed = parseHourlyRainfall({
    obsTime: "2026-12-07T22:30:00+08:00",
    hourlyRainfall: [
      {
        automaticWeatherStation: "流浮山",
        automaticWeatherStationID: "RF001",
        value: "0",
        unit: "mm",
      },
      {
        automaticWeatherStation: "石崗",
        automaticWeatherStationID: "RF003",
        value: "M",
        unit: "mm",
      },
    ],
  });
  assert.equal(parsed.obsTime, "2026-12-07T22:30:00+08:00");
  assert.equal(parsed.readings[0]?.value, 0);
  assert.equal(parsed.readings[1]?.value, null);
  assert.equal(parsed.readings[1]?.raw, "M");
});

test("warning summary distinguishes in force, cancel, and empty", () => {
  const empty = parseWarnings({}, {});
  assert.equal(empty.inForce, false);
  const issued = parseWarnings(
    {
      WL: {
        name: "山泥傾瀉警告",
        code: "WL",
        actionCode: "ISSUE",
        issueTime: "2020-09-24T11:15:00+08:00",
        updateTime: "2020-09-24T11:15:00+08:00",
      },
    },
    {
      details: [
        {
          contents: ["山泥傾瀉警告\n天文台原文"],
          warningStatementCode: "WL",
          updateTime: "2020-09-24T11:15:00+08:00",
        },
      ],
    },
  );
  assert.equal(issued.inForce, true);
  assert.match(issued.officialContents[0] ?? "", /天文台原文/);
  const cancelled = parseWarnings({ WL: { name: "山泥傾瀉警告", code: "WL", actionCode: "CANCEL" } }, {});
  assert.equal(cancelled.inForce, false);
  assert.equal(cancelled.actionCode, "CANCEL");
});

test("rainfall stations match by name because CSDI ids differ from the hourly feed", () => {
  const points = parseStationPoints({
    features: [
      {
        attributes: { automaticWeatherStationID: "RF032", automaticWeatherStation_uc: "跑馬地" },
        geometry: { x: 114.1836, y: 22.2706 },
      },
      {
        attributes: { automaticWeatherStationID: "RF036", automaticWeatherStation_uc: "黄竹坑" },
        geometry: { x: 114.1736, y: 22.2513 },
      },
    ],
  });
  const located = locateReadings(
    [
      { id: "RF027", name: "跑馬地", value: 0, raw: "0", unit: "mm" },
      { id: "H24", name: "黃竹坑", value: 1, raw: "1", unit: "mm" },
    ],
    points,
    (lng, lat) => Math.round((lng + lat) * 1000),
  );
  assert.equal(located[0]?.lat, 22.2706);
  assert.equal(located[1]?.lng, 114.1736);
  assert.notEqual(located[0]?.distanceM, null);
});

test("catalogue attributes keep the published consequence category", () => {
  const parsed = parseCsdiSlopes({
    features: [
      {
        attributes: {
          SLOPE_NO: "11SW-B/C  385",
          LOCATION: "SOUTH OF LEIGHTON ROAD",
          DISTRICT: "WCD",
          CTL_CAT: "1",
          APPRO_E: 837019,
          APPRO_N: 815331,
          OVERALL_HT: 8,
          OVERALL_AN: 50,
          MAINT_PART: "IL8882RP",
          CREST_FACI: "Remote area",
          TOE_FACI: "Residential building",
        },
      },
    ],
  });
  assert.equal(parsed.slopes[0]?.slopeNoCompact, "11SW-B/C385");
  assert.equal(parsed.slopes[0]?.ctlCat, "1");
  const mirror = slopeFromRecord(
    { slope_no: "11SW-B/CR 275", appro_e: 1, appro_n: 2, ctl_cat: "2", district: "WCD" },
    "lower",
  );
  assert.equal(mirror?.ctlCat, "2");
});

test("inspect-first list includes temporary works ahead of catalogue category", () => {
  const works: TempWorkInput[] = [
    { ...work("scaffold", "圍板"), distanceM: 30 },
    { ...work("excavation", "東面開挖"), distanceM: 5 },
    { ...work("temp_drainage", "沙包渠"), distanceM: 8 },
  ];
  const slopes = [located("A", "3", 10), located("B", "1", 180), located("C", "2", 20)];
  const ranked = rankTriage(works, slopes, new Set(), false);
  assert.deepEqual(
    ranked.map((item) => item.title),
    ["東面開挖", "沙包渠", "B", "圍板", "C", "A"],
  );
  assert.equal(ranked[0]?.source, "temporary");
  assert.match(ranked.map((item) => item.title).join(" "), /東面開挖/);
});

test("drainage stays the first checklist section", () => {
  const checklist = checklistFor([work("excavation", "開挖")], true, true, false);
  assert.equal(checklist.sections[0]?.id, "drainage");
  assert.match(checklist.sections[0]?.title ?? "", /Drainage/);
  assert.ok(checklist.sections.some((section) => section.id === "temporary"));
  assert.match(checklist.preface.join(" "), /did not issue a warning/);
});

test("generated brief avoids resume-work and safety-certification language", () => {
  const quiet = buildPicture(input(), quietParts(), new Date("2026-12-07T00:30:00Z"));
  const storm = buildPicture(input(), stormParts(), new Date("2026-12-07T00:30:00Z"));
  const failed = buildPicture(input(), failedParts(), new Date("2026-12-07T00:30:00Z"));
  for (const picture of [quiet, storm, failed]) {
    const claims = affirmativeClaims(generatedCopy(picture));
    assert.deepEqual(claims, [], generatedCopy(picture));
    assert.equal(picture.checklist[0]?.id, "drainage");
    assert.ok(picture.triage.some((item) => item.source === "temporary"));
  }
  assert.ok(quiet.triage.some((item) => item.title === "11SW-B/C385"));
  assert.equal(storm.landslipWarning.inForce, true);
  assert.match(storm.landslipWarning.summary, /did not issue/);
  assert.match(quiet.landslipWarning.summary, /did not issue a warning/);
  assert.match(quiet.rainfall.note, /warning area\. This is only/);
  assert.equal(quiet.rainfall.obsTime, "2026-12-07T08:00:00+08:00");
  assert.equal(failed.slopes.source, "unavailable");
  assert.ok(failed.triage.every((item) => item.source === "temporary"));
  assert.match(HARD_STOP.short, /detect/);
  assert.match(HARD_STOP.short, /forecast/);
  assert.match(HARD_STOP.short, /issue landslip warnings/);
  assert.match(HARD_STOP.short, /professional judgement/);
  assert.match(HARD_STOP.short, /geotechnical standards/);
  assert.match(HARD_STOP.short, /work may resume/);
  assert.match(HARD_STOP.short, /slope is safe/);
  assert.match(HARD_STOP.full, /Police/);
});

function work(kind: TempWorkInput["kind"], name: string): TempWorkInput {
  return { id: name, name, kind, note: "今早自行填報", distanceM: 12, enteredAt: "" };
}

function located(slopeNo: string, ctlCat: string, distanceM: number): LocatedSlope {
  return { ...baseSlope(slopeNo, ctlCat), distanceM, fixture: false };
}

function baseSlope(slopeNo: string, ctlCat: string): CatalogueSlope {
  return {
    slopeNo,
    slopeNoCompact: slopeNo,
    location: "目錄位置",
    districtCode: "WCD",
    ctlCat,
    easting: 836000,
    northing: 815000,
    heightM: 6,
    angleDeg: 40,
    maintPart: "目錄維修方",
    crestFacility: "Road",
    toeFacility: "Footpath",
    crestDistM: 1,
    toeDistM: 2,
    fixture: false,
  };
}

function input() {
  return {
    siteLabel: "示範地盤甲（虛構）",
    lat: 22.2748,
    lng: 114.1824,
    radiusM: 200,
    useFixture: false,
    advisoryText: "",
    works: [work("temp_drainage", "沙包渠")],
  };
}

function quietParts(): LoadedParts {
  return {
    rainfall: {
      ok: true,
      fixture: false,
      obsTime: "2026-12-07T08:00:00+08:00",
      readings: [
        {
          id: "RF001",
          name: "流浮山",
          value: 0,
          raw: "0",
          unit: "mm",
          lng: 113.98,
          lat: 22.47,
          distanceM: 18000,
        },
        {
          id: "H24",
          name: "跑馬地",
          value: null,
          raw: "M",
          unit: "mm",
          lng: 114.18,
          lat: 22.27,
          distanceM: 400,
        },
      ],
    },
    warnings: {
      ok: true,
      fixture: false,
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
      source: "csdi",
      truncated: false,
      slopes: [
        {
          ...baseSlope("11SW-B/C385", "1"),
          easting: wgs84ToHk1980(114.1824, 22.2748).easting + 30,
          northing: wgs84ToHk1980(114.1824, 22.2748).northing + 10,
        },
        { ...baseSlope("遠坡", "2"), easting: 840000, northing: 820000 },
      ],
    },
  };
}

function stormParts(): LoadedParts {
  const parts = quietParts();
  parts.warnings = {
    ok: true,
    fixture: false,
    warning: {
      available: true,
      inForce: true,
      name: "山泥傾瀉警告",
      code: "WL",
      actionCode: "ISSUE",
      issueTime: "2026-12-07T06:15:00+08:00",
      updateTime: "2026-12-07T06:15:00+08:00",
      officialContents: ["山泥傾瀉警告"],
      rainstorm: {
        name: "紅色暴雨警告訊號",
        code: "WRAINR",
        actionCode: "ISSUE",
        issueTime: "2026-12-07T06:00:00+08:00",
        updateTime: "2026-12-07T06:00:00+08:00",
        inForce: true,
      },
    },
  };
  return parts;
}

function failedParts(): LoadedParts {
  return {
    rainfall: { ok: false, error: "HTTP 504" },
    warnings: { ok: false, error: "HTTP 504" },
    slopes: { ok: false, error: "HTTP 504" },
  };
}
