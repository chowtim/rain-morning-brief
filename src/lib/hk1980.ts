import proj4 from "proj4";

const HK1980 =
  "+proj=tmerc +lat_0=22.31213333333334 +lon_0=114.1785555555556 +k=1 +x_0=836694.05 +y_0=819069.8 +ellps=intl +towgs84=-162.619,-276.959,-161.764,0.067753,-2.243649,-1.158828,-1.094246 +units=m +no_defs";

proj4.defs("EPSG:4326", "+proj=longlat +datum=WGS84 +no_defs");
proj4.defs("EPSG:2326", HK1980);

export type PlanPoint = { easting: number; northing: number };

export function wgs84ToHk1980(lng: number, lat: number): PlanPoint {
  const [easting, northing] = proj4("EPSG:4326", "EPSG:2326", [lng, lat]);
  return { easting, northing };
}

export function hk1980ToWgs84(easting: number, northing: number): {
  lng: number;
  lat: number;
} {
  const [lng, lat] = proj4("EPSG:2326", "EPSG:4326", [easting, northing]);
  return { lng, lat };
}

export function planDistanceM(a: PlanPoint, b: PlanPoint): number {
  return Math.hypot(a.easting - b.easting, a.northing - b.northing);
}
