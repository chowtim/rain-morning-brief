import { isWorkKind, type WorkKind } from "@/lib/copy";
import { fixtureParts, loadLive } from "@/lib/load";
import { buildPicture } from "@/lib/picture";
import type { AssembleInput, TempWorkInput } from "@/lib/types";

const HK_LAT = { min: 22.14, max: 22.58 };
const HK_LNG = { min: 113.82, max: 114.45 };

export async function POST(request: Request) {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") {
    return Response.json({ error: "Cross-site submission was refused." }, { status: 403 });
  }

  const length = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(length) && length > 100_000) {
    return Response.json({ error: "The submission is too long." }, { status: 413 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "The submission could not be read." }, { status: 400 });
  }

  const parsed = parseBody(body);
  if ("error" in parsed) {
    return Response.json({ error: parsed.error }, { status: 400 });
  }

  try {
    const parts = parsed.useFixture
      ? fixtureParts(parsed.lat, parsed.lng)
      : await loadLive(parsed);
    const picture = buildPicture(parsed, parts, new Date());
    return Response.json(picture, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Assembly failed";
    return Response.json({ error: `The picture could not be assembled: ${message}` }, { status: 502 });
  }
}

function parseBody(body: unknown): AssembleInput | { error: string } {
  if (!body || typeof body !== "object") return { error: "The submission is not an object." };
  const record = body as Record<string, unknown>;
  const siteLabel = typeof record.siteLabel === "string" ? record.siteLabel.trim() : "";
  if (!siteLabel || siteLabel.length > 80) return { error: "Enter a site name of at most 80 characters." };

  const lat = number(record.lat);
  const lng = number(record.lng);
  if (lat == null || lng == null || lat < HK_LAT.min || lat > HK_LAT.max || lng < HK_LNG.min || lng > HK_LNG.max) {
    return { error: "Latitude and longitude must fall inside Hong Kong." };
  }

  const radiusM = number(record.radiusM);
  if (radiusM == null || !Number.isInteger(radiusM) || radiusM < 50 || radiusM > 500) {
    return { error: "The search radius must be a whole number from 50 to 500 metres." };
  }

  const advisoryText = typeof record.advisoryText === "string" ? record.advisoryText.trim() : "";
  if (advisoryText.length > 6000) return { error: "The pasted advisory is too long." };

  if (!Array.isArray(record.works) || record.works.length > 20) {
    return { error: "Add at most 20 temporary works." };
  }

  const works: TempWorkInput[] = [];
  for (const item of record.works) {
    if (!item || typeof item !== "object") return { error: "A temporary work is in the wrong format." };
    const work = item as Record<string, unknown>;
    const name = typeof work.name === "string" ? work.name.trim() : "";
    if (!name) continue;
    if (name.length > 80) return { error: "A temporary-work name is too long." };
    const kind = typeof work.kind === "string" ? work.kind : "";
    if (!isWorkKind(kind)) return { error: "A temporary-work type is not recognised." };
    const note = typeof work.note === "string" ? work.note.trim() : "";
    if (note.length > 280) return { error: "A temporary-work note is too long." };
    let distanceM: number | null = null;
    if (work.distanceM != null && work.distanceM !== "") {
      distanceM = number(work.distanceM);
      if (distanceM == null || distanceM < 0 || distanceM > 2000) {
        return { error: "A temporary-work distance must be from 0 to 2000 metres, or blank." };
      }
    }
    const id = typeof work.id === "string" && work.id.trim() ? work.id.trim().slice(0, 40) : crypto.randomUUID();
    const enteredAt = typeof work.enteredAt === "string" ? work.enteredAt.slice(0, 40) : "";
    works.push({ id, name, kind: kind as WorkKind, note, distanceM, enteredAt });
  }

  return {
    siteLabel,
    lat,
    lng,
    radiusM,
    useFixture: record.useFixture === true,
    advisoryText,
    works,
  };
}

function number(value: unknown): number | null {
  const parsed = typeof value === "number" ? value : typeof value === "string" && value.trim() ? Number(value) : Number.NaN;
  return Number.isFinite(parsed) ? parsed : null;
}
