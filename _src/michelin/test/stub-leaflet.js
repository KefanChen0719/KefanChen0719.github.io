(() => {
  const log = (window.__L = []);
  const rec = (n, ...a) => log.push([n, ...a]);
  const handlers = {};
  const proj = (ll, z) => { const lat = Array.isArray(ll) ? ll[0] : ll.lat, lng = Array.isArray(ll) ? ll[1] : ll.lng; const s = 256 * Math.pow(2, z), r = lat * Math.PI / 180; return { x: (lng + 180) / 360 * s, y: (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * s }; };
  const map = {
    _z: 2, attributionControl: { setPrefix() {} },
    _zoom(z) { const ch = z !== this._z; this._z = z; if (ch && handlers.zoomend) handlers.zoomend(); },
    setView(ll, z) { rec('setView', ll, z); this._zoom(z); return this; },
    flyTo(ll, z) { rec('flyTo', ll, z); this._zoom(z); return this; },
    on(ev, fn) { handlers[ev] = fn; return this; },
    addLayer() { return this; }, removeLayer() { rec('removeLayer'); return this; },
    options: {}, fitBounds() { rec('fitBounds'); this._zoom(2); return this; },
    invalidateSize() { return this; },
    getZoom() { return this._z; }, getMaxZoom() { return 18; },
    getBoundsZoom() { return 13; },
    project: proj,
    unproject(p, z) { const s = 256 * Math.pow(2, z); const lng = p[0] / s * 360 - 180; const n = Math.PI - 2 * Math.PI * p[1] / s; return { lat: 180 / Math.PI * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n))), lng }; },
    closePopup() { rec('closePopup'); },
    _fire(ev, e) { handlers[ev] && handlers[ev](e); }
  };
  window.__map = map;
  const group = ls => ({ _l: ls || [], addTo() { return this; }, clearLayers() { this._l = []; }, addLayer(m) { this._l.push(m); } });
  window.L = {
    map: id => { rec('map', id); return map; },
    tileLayer: url => { rec('tiles', url); return { addTo() { return this; } }; },
    layerGroup: ls => { const g = group(ls); if (!ls) window.__layer = g; return g; },
    control: { layers: b => ({ addTo() { rec('layersControl', Object.keys(b).join('+')); return this; }, remove() {} }) },
    divIcon: o => o,
    marker: (ll, o) => ({ ll, o, tip: '', bindTooltip(h) { this.tip = h; return this; }, on(ev, fn) { this['on' + ev] = fn; return this; } }),
    circleMarker: (ll, o) => ({ ll, o, tip: '', bindTooltip(h) { this.tip = h; return this; }, on(ev, fn) { this['on' + ev] = fn; return this; } }),
    point: (x, y) => ({ x, y }),
    latLngBounds: pts => ({ pad() { return this; }, getCenter() { return { lat: pts[0][0], lng: pts[0][1] }; } }),
    popup: () => ({ setLatLng(ll) { this.ll = ll; return this; }, setContent(c) { this.c = c; return this; }, openOn() { rec('popup', typeof this.c === 'string' ? this.c : this.c.textContent); return this; } })
  };
})();
