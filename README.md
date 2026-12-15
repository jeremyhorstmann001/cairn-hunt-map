# Cairn hunt map

A phone-friendly hunting map prototype: public land by agency, private parcels with owners (MT, CO, TX, NC, WA, WI), hunt units by state and species (CA, CO, ID, MT, NV, OR, UT, WA, WY), motorized roads and trails (Forest Service Motor Vehicle Use Maps and BLM designated routes), weather radar, forecasts and past weather, and current and historic wildfires.

- Edit `src/app.html`, then run `python3 build.py` to produce `index.html`.
- All data comes from free public services (BLM, US Forest Service, USGS, Esri, NIFC, NWS, Open-Meteo, Iowa Environmental Mesonet, state wildlife and GIS agencies). Always confirm boundaries and regulations with the state agency.

## Offline use (no cell signal)

Cairn is an installable web app. Open it from its https address (GitHub Pages), add it to the home screen, then use the download button to save areas ahead of time.

- `sw.js` (service worker) keeps the app on the phone, serves saved map tiles first, and falls back to the last saved answers from map services when there is no signal.
- Saving an area stores base map tiles (zoom 6 up to the chosen detail), public land tiles, and the hunt unit and property line shapes inside the area. With no signal, tapping the map answers hunt unit and owner from those saved shapes.
- GPS comes from the phone's own receiver, so it works with no signal. The first fix can take longer without signal, so the app keeps waiting instead of giving up.
- `manifest.webmanifest` and `icons/` make it installable.
