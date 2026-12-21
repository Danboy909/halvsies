#!/bin/sh
# Downloads the open data behind the maps into ./data (about 500 MB). Needs curl. Then run make-maps.mjs.
set -eu
mkdir -p data/pop data/pts; cd data
get() { curl -sfL --retry 2 -o "$2" "$1" || { echo "Failed: $1" >&2; exit 1; }; }
get https://geodata-eu-central-1-kontur-public.s3.amazonaws.com/kontur_datasets/kontur_population_20231101_r4.gpkg.gz pts/kontur.gpkg.gz; gunzip -kf pts/kontur.gpkg.gz
get https://davidmegginson.github.io/ourairports-data/airports.csv pts/airports.csv
get https://www.spc.noaa.gov/wcm/data/1950-2024_actual_tornadoes.csv pts/tornadoes.csv
get https://raw.githubusercontent.com/wri/global-power-plant-database/master/output_database/global_power_plant_database.csv pts/power.csv
get 'https://api.worldbank.org/v2/country/all/indicator/NY.GDP.MKTP.CD?date=2024&format=json&per_page=300' pts/gdp.json
get https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_populated_places_simple.geojson pts/places.geojson
for i in 1 2 3 4 5 6 7 8 9; do get "https://www.ngdc.noaa.gov/hazel/hazard-service/api/v1/volcanolocs?itemsPerPage=200&page=$i" pts/volc$i.json; done
for y in 1976 1981 1986 1991 1996 2001 2006 2011 2016 2021; do
  get "https://earthquake.usgs.gov/fdsnws/event/1/query?format=csv&starttime=$y-01-01&endtime=$((y + 5))-01-01&minmagnitude=5" pts/quake$y.csv; done
curl -sf -G https://query.wikidata.org/sparql -H 'Accept: text/csv' -A 'map-data-script/1.0' -o pts/heritage.csv --data-urlencode \
  'query=SELECT ?id (SAMPLE(?c) AS ?where) WHERE { ?s wdt:P757 ?id; wdt:P625 ?c. FILTER(REGEX(?id,"^[0-9]+(bis|ter|quater|quinquies)?$")) } GROUP BY ?id'
for c in ita fra esp prt deu pol gbr irl isl nor swe fin grc tur egy ken nga zaf mdg tha vnm jpn kor idn aus nzl can usa mex cub col per bra chl arg \
  nld bel che aut cze hun rou bgr hrv dnk bgd phl mys lka mng kaz khm sau irn irq eth gha tza uga sen dza tun cod ago zwe ecu bol ury cri dom jam pry ind chn; do
  C=$(echo $c | tr a-z A-Z); get "https://data.worldpop.org/GIS/Population/Global_2000_2020_1km_UNadj/2020/$C/${c}_ppp_2020_1km_Aggregated_UNadj.tif" pop/$c.tif; done
