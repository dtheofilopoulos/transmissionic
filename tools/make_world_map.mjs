// Builds public/assets/world.json: one SVG path per country (ISO alpha-2),
// for the peers map. Run once; the output is committed.
//   npm i --no-save world-atlas@2 topojson-client@3 d3-geo@3 i18n-iso-countries@7
//   node tools/make_world_map.mjs
// Map data: Natural Earth (public domain) via world-atlas (ISC).
import { createRequire } from "module";
import { writeFileSync } from "fs";
const require = createRequire(import.meta.url);
const topo = require("world-atlas/countries-110m.json");
const { feature } = require("topojson-client");
const { geoPath, geoEqualEarth } = require("d3-geo");
const iso = require("i18n-iso-countries");

const W = 720, H = 350;
const world = feature(topo, topo.objects.countries);
// Antarctica only takes space
world.features = world.features.filter((f) => f.id !== "010");
const projection = geoEqualEarth().fitSize([W, H], world);
const path = geoPath(projection).digits(1);
const out = { width: W, height: H, countries: {} };
for (const f of world.features) {
  const code = iso.numericToAlpha2(f.id) || (f.properties.name === "Kosovo" ? "XK" : null);
  const d = path(f);
  if (!d) continue;
  out.countries[code || "_" + f.properties.name] = d;
}
writeFileSync(process.argv[2] || "public/assets/world.json", JSON.stringify(out));
console.log(Object.keys(out.countries).length, "countries");
