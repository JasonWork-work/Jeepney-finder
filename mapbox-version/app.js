(function () {
  const statusBox = document.getElementById('status');
  const originInput = document.getElementById('origin');
  const destinationInput = document.getElementById('destination');
  const originSuggestions = document.getElementById('originSuggestions');
  const destinationSuggestions = document.getElementById('destinationSuggestions');
  const routeBtn = document.getElementById('routeBtn');

  const CEBU_CENTER = [123.8854, 10.3157];
  const CEBU_BOUNDS = [[123.25, 9.35], [124.45, 11.35]];
  const CEBU_BBOX = '123.25,9.35,124.45,11.35';

  let map;
  let originPlace = null;
  let destinationPlace = null;
  let originMarker = null;
  let destinationMarker = null;

  function setStatus(message, type = '') {
    statusBox.textContent = message;
    statusBox.className = 'status ' + type;
  }

  window.addEventListener('error', function (event) {
    setStatus('JavaScript error: ' + event.message + '\nFile: ' + event.filename + '\nLine: ' + event.lineno, 'error');
  });

  function token() {
    return String(window.MAPBOX_TOKEN || '').trim();
  }

  function validateSetup() {
    if (typeof mapboxgl === 'undefined') {
      setStatus('Mapbox GL JS did not load. Check your internet connection or browser blocking.', 'error');
      return false;
    }
    if (!token() || token() === 'PASTE_YOUR_MAPBOX_PUBLIC_TOKEN_HERE') {
      setStatus('Token missing. Open mapbox-version/config.js and replace PASTE_YOUR_MAPBOX_PUBLIC_TOKEN_HERE with your real public token.', 'error');
      return false;
    }
    if (!token().startsWith('pk.')) {
      setStatus('Invalid-looking token. Mapbox public tokens usually start with pk.', 'error');
      return false;
    }
    return true;
  }

  function initMap() {
    if (!validateSetup()) return;

    mapboxgl.accessToken = token();
    setStatus('Loading Mapbox map...');

    map = new mapboxgl.Map({
      container: 'map',
      style: 'mapbox://styles/mapbox/streets-v12',
      center: CEBU_CENTER,
      zoom: 10,
      maxBounds: [[122.95, 9.05], [124.75, 11.65]]
    });

    map.addControl(new mapboxgl.NavigationControl(), 'bottom-right');

    map.on('load', function () {
      map.fitBounds(CEBU_BOUNDS, { padding: 40 });
      setStatus('Map loaded. Type origin and destination, then click Find Route.', 'ok');
    });

    map.on('error', function (e) {
      const msg = e && e.error && e.error.message ? e.error.message : 'Unknown Mapbox error.';
      let help = msg;
      if (msg.includes('Unauthorized') || msg.includes('401')) {
        help += '\n\nLikely fix: your token is invalid, deleted, restricted, or does not allow this URL. In Mapbox token URL restrictions, allow http://localhost:8000/* and http://127.0.0.1:8000/*';
      }
      setStatus('Mapbox error: ' + help, 'error');
      console.error(e);
    });
  }

  async function searchPlaces(query) {
    if (!query || query.trim().length < 2 || !validateSetup()) return [];
    const encoded = encodeURIComponent(query + ' Cebu Philippines');
    const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encoded}.json?access_token=${encodeURIComponent(token())}&country=PH&bbox=${CEBU_BBOX}&proximity=${CEBU_CENTER[0]},${CEBU_CENTER[1]}&limit=5`;
    const response = await fetch(url);
    const data = await response.json();
    if (!response.ok) {
      console.error(data);
      throw new Error(data.message || 'Geocoding failed.');
    }
    return data.features || [];
  }

  function showSuggestions(features, box, callback) {
    box.innerHTML = '';
    if (!features.length) { box.style.display = 'none'; return; }
    features.forEach(feature => {
      const div = document.createElement('div');
      div.className = 'suggestion';
      div.innerHTML = `<div class="suggestion-main">${feature.text || feature.place_name}</div><div class="suggestion-sub">${feature.place_name}</div>`;
      div.onclick = () => { callback(feature); box.style.display = 'none'; };
      box.appendChild(div);
    });
    box.style.display = 'block';
  }

  function debounce(fn, ms = 450) {
    let timer;
    return (...args) => { clearTimeout(timer); timer = setTimeout(() => fn(...args), ms); };
  }

  originInput.addEventListener('input', debounce(async () => {
    try {
      originPlace = null;
      const features = await searchPlaces(originInput.value);
      showSuggestions(features, originSuggestions, f => { originPlace = f; originInput.value = f.place_name; });
    } catch (err) { setStatus('Origin search error: ' + err.message, 'error'); }
  }));

  destinationInput.addEventListener('input', debounce(async () => {
    try {
      destinationPlace = null;
      const features = await searchPlaces(destinationInput.value);
      showSuggestions(features, destinationSuggestions, f => { destinationPlace = f; destinationInput.value = f.place_name; });
    } catch (err) { setStatus('Destination search error: ' + err.message, 'error'); }
  }));

  async function resolvePlace(value) {
    const features = await searchPlaces(value);
    return features[0] || null;
  }

  function setMarker(which, lngLat) {
    const color = which === 'origin' ? '#198754' : '#dc3545';
    if (which === 'origin') {
      if (!originMarker) originMarker = new mapboxgl.Marker({ color }).setLngLat(lngLat).addTo(map);
      else originMarker.setLngLat(lngLat);
    } else {
      if (!destinationMarker) destinationMarker = new mapboxgl.Marker({ color }).setLngLat(lngLat).addTo(map);
      else destinationMarker.setLngLat(lngLat);
    }
  }

  async function drawRoute(start, end) {
    const url = `https://api.mapbox.com/directions/v5/mapbox/driving/${start[0]},${start[1]};${end[0]},${end[1]}?geometries=geojson&overview=full&steps=true&access_token=${encodeURIComponent(token())}`;
    const response = await fetch(url);
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || 'Directions failed.');
    if (!data.routes || !data.routes.length) throw new Error('No route found.');

    const route = data.routes[0];
    if (map.getLayer('route-line')) map.removeLayer('route-line');
    if (map.getSource('route')) map.removeSource('route');

    map.addSource('route', { type: 'geojson', data: { type: 'Feature', geometry: route.geometry } });
    map.addLayer({
      id: 'route-line', type: 'line', source: 'route',
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: { 'line-color': '#1f6feb', 'line-width': 6 }
    });

    const bounds = new mapboxgl.LngLatBounds(start, start);
    route.geometry.coordinates.forEach(c => bounds.extend(c));
    bounds.extend(end);
    map.fitBounds(bounds, { padding: 80 });

    setStatus(`Route found: ${(route.distance / 1000).toFixed(2)} km, about ${Math.round(route.duration / 60)} minutes.`, 'ok');
  }

  async function findRoute() {
    try {
      if (!map) { setStatus('Map is not ready yet. Check the message above.', 'error'); return; }
      setStatus('Searching...');
      if (!originPlace) originPlace = await resolvePlace(originInput.value);
      if (!destinationPlace) destinationPlace = await resolvePlace(destinationInput.value);
      if (!originPlace || !destinationPlace) {
        setStatus('Could not find one of the places. Try choosing from the suggestions.', 'error');
        return;
      }
      setMarker('origin', originPlace.center);
      setMarker('destination', destinationPlace.center);
      await drawRoute(originPlace.center, destinationPlace.center);
    } catch (err) {
      setStatus('Route error: ' + err.message, 'error');
      console.error(err);
    }
  }

  routeBtn.addEventListener('click', findRoute);
  originInput.addEventListener('keydown', e => { if (e.key === 'Enter') findRoute(); });
  destinationInput.addEventListener('keydown', e => { if (e.key === 'Enter') findRoute(); });

  document.querySelectorAll('.samples button').forEach(btn => {
    btn.addEventListener('click', () => {
      originInput.value = btn.dataset.origin;
      destinationInput.value = btn.dataset.destination;
      originPlace = null;
      destinationPlace = null;
      findRoute();
    });
  });

  document.addEventListener('click', e => {
    if (!e.target.closest('.field')) {
      originSuggestions.style.display = 'none';
      destinationSuggestions.style.display = 'none';
    }
  });

  initMap();
})();
