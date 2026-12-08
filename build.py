"""Inline Leaflet 1.9.4 and Esri Leaflet 3.0.12 into src/app.html -> index.html (one self-contained file)."""
s=open('src/app.html').read()
js=lambda p:open(p).read().replace('</script','<\\/script')
out=s.replace('/*LEAFLET_CSS*/',open('vendor/leaflet.css').read()).replace('/*LEAFLET_JS*/',js('vendor/leaflet.js')).replace('/*ESRI_JS*/',js('vendor/esri-leaflet.js'))
open('index.html','w').write(out)
