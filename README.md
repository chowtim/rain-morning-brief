# Rain-morning inspection brief

A draft inspect-first list for one construction site on a rain morning.

The sheet puts these items on one timed page:

- the site pin
- nearby registered man-made slopes from the Catalogue of Slopes
- temporary works you add, because they are not in the catalogue
- Hong Kong Observatory rainfall for the past hour, including `obsTime`
- the Observatory Landslip Warning summary, and any Special Landslip Advisory text you paste

It then drafts an inspect-first order and a post-rainstorm routine-maintenance-style look list. Drainage is always the first section.

The interface is English. Place names, catalogue numbers, and official warning titles are shown as the public feeds publish them.

## What this sheet does not do

- It does not detect, forecast, or issue landslip warnings.
- It does not replace a qualified geotechnical engineer's judgement.
- It does not determine whether a slope meets geotechnical standards.
- It does not say that work may resume, or that a slope is safe.

Official Landslip Warnings and Special Landslip Advisories are only those published by the Hong Kong Observatory and the Geotechnical Engineering Office. The warning summary used here may not carry the advisory text, so the advisory is pasted by the user. This tool does not check, rewrite, or issue it.

This project is not the CSDI Awards desk-study copilot and does not use that name or material.

## Run locally

Node.js 22.

```bash
npm install
npm test
npm run dev
```

Open [http://127.0.0.1:38471](http://127.0.0.1:38471).

The default pin is a **fictional demo**: "Demo site A (fictional)", about 22.2748 N, 114.1824 E. It sits near a public Hong Kong Island hillside so the public catalogue can be queried. It is not a construction-site address, and it is not a Housing Authority site, a private development, or an internal monitoring point. Two fictional temporary works are filled in. Edit or remove them.

**Assemble the picture** queries the public feeds. **Use the built-in example (no network)** does not call the network, and the sheet says those slope names and the rainfall time are not official.

If the network fails, the sheet says the data was not retrieved and does not invent old rainfall. If the CSDI catalogue query fails, the app tries the public open-data.hk mirror and names that source.

Ticks and notes stay in this browser.

## Data sources

Checked on 7 December 2026:

- Past-hour rainfall: `https://data.weather.gov.hk/weatherAPI/opendata/hourlyRainfall.php?lang=tc`  
  The response includes `obsTime` and `hourlyRainfall`. `value` is a string. `M` means no reading. The figures are provisional. `lang=tc` is kept so station names stay as the Observatory publishes them.
- Warning summary and warning information: `dataType=warnsum` and `dataType=warningInfo`. The Landslip Warning code is `WL`.
- Rainfall-station positions: CSDI layer `hko_rcd_1666097185091_14408`, used only for approximate distance. That layer's station IDs are not the same set as the hourly feed, so stations are matched by name.
- Registered man-made slopes: CSDI layer `cedd_rcd_1636517655915_91216` (Geotechnical Engineering Office Catalogue of Slopes). Coordinates are Hong Kong 1980 Grid. Dataset notes: [data.gov.hk](https://data.gov.hk/en-data/dataset/hk-cedd-csu-cedd-man-made-slopes).
- Fallback mirror: `https://pgrst.open-data.hk/slopes` with header `Accept-Profile: csdi_cedd_rcd_1636517655915_91216`. That is not live monitoring by the Geotechnical Engineering Office.

The app does not bundle the catalogue and does not include the ground-investigation location dataset (GI_Location). The catalogue query time is when the rows were fetched, not a monitoring time. There is no 24-hour rainfall total and no GEO raingauge network.

The inspect-first order is only a draft of what to look at first: uncatalogued excavation, crest stockpiles, and temporary drainage, then other temporary works, then catalogue slopes by the published consequence-to-life category and distance. Rainfall does not change that order. A qualified person should change the order to fit the site.

## Licence

This project is licensed under the MIT License. See [LICENSE](LICENSE).
