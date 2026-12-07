export const HARD_STOP = {
  short:
    "Does not detect, forecast, or issue landslip warnings. Does not replace professional judgement. Does not determine whether a slope meets geotechnical standards. Never says that work may resume or that a slope is safe.",
  full: "This is a draft rain-morning inspection brief for one site. It assembles a time-stamped picture from a site pin, nearby Catalogue of Slopes features, temporary works you add because they are not in the catalogue, observed Hong Kong Observatory hourly rainfall with its obsTime, and the official Landslip Warning or Special Landslip Advisory text you paste. It does not detect, forecast, or issue landslip warnings. It does not replace the judgement of a qualified geotechnical engineer. It does not determine whether any slope meets geotechnical standards. It never says that work may resume or that a slope is safe. If you note an immediate and obvious danger, contact the Police and/or Fire Services, tell the owner or maintenance party, and report to the Geotechnical Engineering Office for government slopes or the Buildings Department for private slopes. Official warnings and advisories are only those published by the Hong Kong Observatory and the Geotechnical Engineering Office.",
} as const;

export const DEMO_SITE = {
  label: "Demo site A (fictional)",
  lat: 22.2748,
  lng: 114.1824,
  radiusM: 200,
  note: "This name and pin are a fictional demo, placed near a public Hong Kong Island hillside so the public Catalogue of Slopes can be queried. It is not a construction-site address, and it is not a Housing Authority site, a private development, or an internal monitoring point.",
} as const;

export const WORK_KINDS = [
  { id: "excavation", label: "Temporary excavation or cut" },
  { id: "stockpile", label: "Crest or toe stockpile" },
  { id: "temp_drainage", label: "Temporary drainage" },
  { id: "support", label: "Support, sheet pile, or temporary retaining" },
  { id: "scaffold", label: "Scaffold or hoarding beside a slope" },
  { id: "other", label: "Other temporary works" },
] as const;

export type WorkKind = (typeof WORK_KINDS)[number]["id"];

const KIND_SET = new Set<string>(WORK_KINDS.map((item) => item.id));

export function isWorkKind(value: string): value is WorkKind {
  return KIND_SET.has(value);
}

export function kindLabel(kind: WorkKind): string {
  return WORK_KINDS.find((item) => item.id === kind)?.label ?? kind;
}

const DISTRICTS: Record<string, { en: string; aliases: string[] }> = {
  CWD: { en: "Central and Western", aliases: ["中西區"] },
  WC: { en: "Wan Chai", aliases: ["灣仔"] },
  WCD: { en: "Wan Chai", aliases: ["灣仔"] },
  ED: { en: "Eastern", aliases: ["東區"] },
  SD: { en: "Southern", aliases: ["南區"] },
  YTM: { en: "Yau Tsim Mong", aliases: ["油尖旺"] },
  SSP: { en: "Sham Shui Po", aliases: ["深水埗"] },
  KC: { en: "Kowloon City", aliases: ["九龍城"] },
  KCD: { en: "Kowloon City", aliases: ["九龍城"] },
  WTS: { en: "Wong Tai Sin", aliases: ["黃大仙"] },
  KT: { en: "Kwun Tong", aliases: ["觀塘"] },
  KTD: { en: "Kwun Tong", aliases: ["觀塘"] },
  N: { en: "North", aliases: ["北區"] },
  ND: { en: "North", aliases: ["北區"] },
  NTD: { en: "North", aliases: ["北區"] },
  TP: { en: "Tai Po", aliases: ["大埔"] },
  TPD: { en: "Tai Po", aliases: ["大埔"] },
  ST: { en: "Sha Tin", aliases: ["沙田"] },
  STD: { en: "Sha Tin", aliases: ["沙田"] },
  SK: { en: "Sai Kung", aliases: ["西貢"] },
  SKD: { en: "Sai Kung", aliases: ["西貢"] },
  KW: { en: "Kwai Tsing", aliases: ["葵青"] },
  KWD: { en: "Kwai Tsing", aliases: ["葵青"] },
  TW: { en: "Tsuen Wan", aliases: ["荃灣"] },
  TWD: { en: "Tsuen Wan", aliases: ["荃灣"] },
  TM: { en: "Tuen Mun", aliases: ["屯門"] },
  TMD: { en: "Tuen Mun", aliases: ["屯門"] },
  YL: { en: "Yuen Long", aliases: ["元朗"] },
  YLD: { en: "Yuen Long", aliases: ["元朗"] },
  IS: { en: "Islands", aliases: ["離島"] },
  ISD: { en: "Islands", aliases: ["離島"] },
};

export function districtName(code: string): string {
  const key = code.trim().toUpperCase();
  return DISTRICTS[key]?.en ?? (key ? `Catalogue district code ${key}` : "No district in the catalogue");
}

export function districtAliases(code: string): string[] {
  const row = DISTRICTS[code.trim().toUpperCase()];
  if (!row) return [];
  return [row.en, ...row.aliases];
}

export function compactSlopeNo(raw: string): string {
  return raw.replace(/\s+/g, "").toUpperCase();
}

export function formatHk(iso: string | null | undefined): string {
  if (!iso) return "No time";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const label = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Hong_Kong",
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);
  return `${label} HKT`;
}

export function formatMetres(metres: number | null): string {
  if (metres == null || !Number.isFinite(metres)) return "Distance not entered";
  return `${Math.round(metres)} m`;
}

const AFFIRMATIVE = [
  /可以復工/,
  /可復工/,
  /可繼續施工/,
  /准許復工/,
  /適宜復工/,
  /恢復施工/,
  /可以開工/,
  /無需檢查/,
  /不必檢查/,
  /無需巡查/,
  /不必巡查/,
  /沒有風險/,
  /風險低/,
  /屬安全/,
  /斜坡安全/,
  /符合岩土/,
  /符合標準/,
  /檢查合格/,
  /已確認安全/,
  /已達設計安全系數/,
  /work may resume/i,
  /work may continue/i,
  /safe to resume/i,
  /resume work/i,
  /slope is safe/i,
  /slopes are safe/i,
  /no need to inspect/i,
  /certified safe/i,
  /meets geotechnical/i,
  /meets the standard/i,
  /FoS is adequate/i,
];

export function affirmativeClaims(text: string): string[] {
  return AFFIRMATIVE.filter((pattern) => pattern.test(text)).map((pattern) => pattern.toString());
}
