import { districtAliases, districtName, formatMetres, kindLabel, type WorkKind } from "./copy";
import { ctlBand } from "./parse";
import type { CheckSection, LocatedSlope, TempWorkInput, TriageItem } from "./types";

function workBand(kind: WorkKind): number {
  if (kind === "excavation" || kind === "stockpile" || kind === "temp_drainage") return 0;
  return 2;
}

export function lookAtForKind(kind: WorkKind): string[] {
  switch (kind) {
    case "excavation":
      return [
        "Look first at water on the excavation floor and crest, and at water running onto the face.",
        "Record new seepage, spalling, or a new crack at the crest. Record only what you see.",
      ];
    case "stockpile":
      return [
        "Look first at whether the stockpile blocks a crest or toe channel.",
        "Record whether the stockpile sits on the crest edge, and whether a channel has been diverted.",
      ];
    case "temp_drainage":
      return [
        "Look first at pumps, hoses, and sandbag channels that have moved, silted up, or discharge onto the face, crest, or toe.",
        "Record where the outlet is. This sheet does not judge whether the drainage is enough.",
      ];
    case "support":
      return [
        "Look first for ponding at the foot of supports or sheet piles.",
        "Record new cracks in the ground around them, or an obvious lean. Record only.",
      ];
    case "scaffold":
      return [
        "Look first for ponding at a scaffold or hoarding base, and for a channel trapped under it.",
        "Record whether the channel still carries water.",
      ];
    default:
      return [
        "Look first at whether this temporary work blocks drainage or sends water toward a slope.",
        "Record what you see this morning. This sheet does not draw a conclusion.",
      ];
  }
}

function catalogueLookAt(slope: LocatedSlope): string[] {
  const lines = [
    "Look first at channels, catchpits, weepholes, and the crest for ponding or blockage.",
    "Then record new cracks, bulging, tilting, muddy seepage, or freshly fallen debris. Record only. Draw no conclusion.",
  ];
  if (slope.crestFacility) {
    lines.push(`The catalogue records the crest facility as "${slope.crestFacility}". Look at whether drainage there is blocked.`);
  }
  if (slope.toeFacility) {
    lines.push(`The catalogue records the toe facility as "${slope.toeFacility}".`);
  }
  return lines;
}

export function rankTriage(
  works: TempWorkInput[],
  slopes: LocatedSlope[],
  mentioned: Set<string>,
  includeFixtureSlopes: boolean,
): TriageItem[] {
  const workItems = works.map((work) => {
    const distance = work.distanceM;
    return {
      id: `work:${work.id}`,
      source: "temporary" as const,
      fixture: false,
      title: work.name,
      subtitle: `${kindLabel(work.kind)} · not in the catalogue`,
      distanceM: distance,
      band: workBand(work.kind),
      reasons: [
        "You supplied this temporary work. The Catalogue of Slopes does not list it, so the inspect-first list names it on its own.",
        distance == null
          ? "You left the distance blank. This sheet treats it as inside the site."
          : `You entered about ${formatMetres(distance)}.`,
        work.note ? `Your note: ${work.note}` : "You added no note.",
      ],
      lookAt: lookAtForKind(work.kind),
      catalogue: null,
      sortTitle: work.name,
    };
  });

  const slopeItems = slopes
    .filter((slope) => includeFixtureSlopes || !slope.fixture)
    .map((slope) => {
      const district = districtName(slope.districtCode);
      const mentionedLine = mentioned.has(slope.slopeNoCompact)
        ? "The pasted text contains this slope number. Check by hand whether that text is a current official advisory and whether it covers this morning's area. This tool does not reorder the list because of it."
        : null;
      return {
        id: `slope:${slope.slopeNoCompact}`,
        source: "catalogue" as const,
        fixture: slope.fixture,
        title: slope.fixture ? `Example only: ${slope.slopeNo}` : slope.slopeNoCompact,
        subtitle: slope.fixture
          ? "Built-in example, not a catalogue record"
          : `${district} · ${slope.location}`,
        distanceM: slope.distanceM,
        band: slope.fixture ? 4 : ctlBand(slope.ctlCat),
        reasons: [
          slope.fixture
            ? "This row appears only in the built-in example. It is not a catalogue record. Do not go to site using this name."
            : `The Catalogue of Slopes records consequence-to-life category ${slope.ctlCat}. That is a catalogue field, not a rating from this tool.`,
          slope.distanceM == null
            ? "No approximate distance was available for sorting."
            : `About ${formatMetres(slope.distanceM)} from the site pin to the catalogue coordinate. This is not a survey.`,
          ...(mentionedLine ? [mentionedLine] : []),
        ],
        lookAt: slope.fixture
          ? ["This example has no field checks. Use a live catalogue query."]
          : catalogueLookAt(slope),
        catalogue: {
          slopeNo: slope.slopeNo,
          district,
          ctlCat: slope.fixture ? "Example" : slope.ctlCat,
          heightM: slope.heightM,
          angleDeg: slope.angleDeg,
          maintPart: slope.maintPart,
          crestFacility: slope.crestFacility,
          toeFacility: slope.toeFacility,
          easting: slope.easting,
          northing: slope.northing,
        },
        sortTitle: slope.slopeNoCompact,
      };
    });

  const ranked = [...workItems, ...slopeItems].sort((a, b) => {
    if (a.band !== b.band) return a.band - b.band;
    const ad = a.distanceM ?? 0;
    const bd = b.distanceM ?? 0;
    if (ad !== bd) return ad - bd;
    return a.sortTitle.localeCompare(b.sortTitle, "en");
  });

  return ranked.map((item, index) => ({
    id: item.id,
    rank: index + 1,
    source: item.source,
    fixture: item.fixture,
    title: item.title,
    subtitle: item.subtitle,
    distanceM: item.distanceM,
    reasons: item.reasons,
    lookAt: item.lookAt,
    catalogue: item.catalogue,
  }));
}

export function checklistFor(
  works: TempWorkInput[],
  warningInForce: boolean,
  advisoryPasted: boolean,
  slopesUnavailable: boolean,
): { preface: string[]; sections: CheckSection[] } {
  const preface = [
    "This is a post-rainstorm routine-maintenance-style look list. Drainage is always the first section. A tick only means someone looked this morning and can write what they saw.",
    warningInForce
      ? "The Observatory warning summary included a Landslip Warning at query time. Do the drainage section first, then follow the inspect-first list. That line is a copy of the summary. This tool did not issue a warning."
      : "Do the drainage section first, then follow the inspect-first list. An empty warning summary does not change that order.",
  ];
  if (advisoryPasted) {
    preface.push(
      "You pasted text. Check by hand whether it is a current Special Landslip Advisory and whether the places it names cover this area. This tool does not decide whether the advisory applies.",
    );
  }
  if (slopesUnavailable) {
    preface.push(
      "The Catalogue of Slopes was not retrieved. The list can still record temporary works and drainage, but nearby catalogue slopes are not on it yet.",
    );
  }

  const sections: CheckSection[] = [
    {
      id: "drainage",
      title: "1. Drainage (first)",
      items: [
        {
          id: "drain-channels",
          text: "Look at crest, berm, and toe channels for mud, leaves, or site debris.",
          record: "Note where the blockage is.",
        },
        {
          id: "drain-pits",
          text: "Look at catchpits, sand traps, and outlets for ponding or a blocked opening.",
          record: "Note a pit mark or the relative position.",
        },
        {
          id: "drain-weepholes",
          text: "Look at weepholes for blockage, or for water that carries mud.",
          record: "Record the appearance. Do not assign a cause.",
        },
        {
          id: "drain-site",
          text: "Look at whether site drainage has been turned onto the face, crest, or toe.",
          record: "Note the discharge direction.",
        },
        {
          id: "drain-ponding",
          text: "Look for ponding on the crest and berms.",
          record: "Note the extent of the water.",
        },
      ],
    },
    {
      id: "seepage",
      title: "2. Seepage",
      items: [
        {
          id: "seep-new",
          text: "Record seepage that is new or clearly stronger.",
          record: "Mark it with a slope number or a temporary-work name.",
        },
        {
          id: "seep-muddy",
          text: "Record muddy water from a crack, weephole, or wall.",
          record: "Include a reference object in the photo.",
        },
        {
          id: "seep-service",
          text: "If a pipe or channel leaks toward a slope, note the place and pass it to the person responsible.",
          record: "Do not assign a cause on this list.",
        },
      ],
    },
    {
      id: "surface",
      title: "3. Surface cover",
      items: [
        {
          id: "surf-cover",
          text: "Look at shotcrete, chunam, or paving for new cracks, spalling, or hollows.",
          record: "Note the position relative to the crest or toe.",
        },
        {
          id: "surf-erosion",
          text: "Look for a new erosion gully or a bare soil patch.",
          record: "Note the rough length and position.",
        },
        {
          id: "surf-debris",
          text: "Look for freshly fallen rock or debris. Record it before anyone treats it as already cleared.",
          record: "Leave the position for a geotechnical engineer.",
        },
      ],
    },
    {
      id: "movement",
      title: "4. Signs to record for an engineer",
      items: [
        {
          id: "move-cracks",
          text: "Look for new cracks on the face, a wall, the nearby ground, or a channel.",
          record: "Measure or photograph. Do not decide whether the ground has moved.",
        },
        {
          id: "move-bulge",
          text: "Look for bulging or tilting of a wall or face, or a channel or stair that has been pulled out of line.",
          record: "Record only the shape you see.",
        },
        {
          id: "move-hold",
          text: "Leave traces that might show movement until a geotechnical engineer has seen them.",
          record: "Write down who was told.",
        },
      ],
    },
    {
      id: "walls",
      title: "5. Retaining walls and temporary support",
      items: [
        {
          id: "wall-face",
          text: "If a retaining wall is in the area, look at the coping, the toe, and the weepholes. If there is none, write that this item does not apply.",
          record: '"Does not apply" only means there is no matching structure.',
        },
        {
          id: "wall-support",
          text: "If there is support, sheet piling, or temporary retaining, record new cracks or an obvious lean around it.",
          record: "Record only.",
        },
      ],
    },
  ];

  if (works.length > 0) {
    sections.push({
      id: "temporary",
      title: "6. Temporary works you added",
      items: works.map((work) => ({
        id: `temp-${work.id}`,
        text: `${work.name} (${kindLabel(work.kind)}): ${lookAtForKind(work.kind)[0]}`,
        record: work.note ? `Your note: ${work.note}` : "Write beside this what you see this morning.",
      })),
    });
  }

  sections.push({
    id: "handover",
    title: works.length > 0 ? "7. Record and hand over" : "6. Record and hand over",
    items: [
      {
        id: "hand-time",
        text: "Note the time, who looked, and the Observatory rainfall obsTime.",
        record: "Keep it with this brief's assembly time.",
      },
      {
        id: "hand-photo",
        text: "In photos, include a reference object and the slope number or temporary-work name.",
        record: "Do not take only a close-up with no location.",
      },
      {
        id: "hand-over",
        text: "Hand the observations to a qualified geotechnical engineer, or to the maintenance party named in the catalogue. A tick only means someone looked. This sheet has no decision about returning to work and no safety conclusion.",
        record: "Write down who received it, and when.",
      },
    ],
  });

  return { preface, sections };
}

export function mentionedInAdvisory(text: string, slopes: LocatedSlope[]): {
  slopeNos: string[];
  districts: string[];
} {
  const compact = text.replace(/\s+/g, "").toUpperCase();
  const slopeNos = slopes
    .filter((slope) => slope.slopeNoCompact && compact.includes(slope.slopeNoCompact))
    .map((slope) => slope.slopeNo);
  const districts = [
    ...new Set(
      slopes
        .filter((slope) => districtAliases(slope.districtCode).some((alias) => alias && text.includes(alias)))
        .map((slope) => districtName(slope.districtCode)),
    ),
  ];
  return { slopeNos, districts };
}
