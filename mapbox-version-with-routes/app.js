(function () {
  const statusBox = document.getElementById('status');
  const originInput = document.getElementById('origin');
  const destinationInput = document.getElementById('destination');
  const originSuggestions = document.getElementById('originSuggestions');
  const destinationSuggestions = document.getElementById('destinationSuggestions');
  const routeBtn = document.getElementById('routeBtn');
  const jeepneyResult = document.getElementById('jeepneyResult');
  const passengerTypeSelect = document.getElementById('passengerType');
  const myLocationBtn = document.getElementById("myLocationBtn");


  const CEBU_CENTER = [123.8854, 10.3157];
  const CEBU_BOUNDS = [[123.25, 9.35], [124.45, 11.35]];
  const CEBU_BBOX = '123.25,9.35,124.45,11.35';

  let map;
  let originPlace = null;
  let destinationPlace = null;
  let originMarker = null;
  let destinationMarker = null;
  let jeepneyRoutesGeoJSON = null;
  let fareData = [];


  const curatedLocations = {
  "SM City Cebu": [123.9055, 10.3113],
  "Ayala Center Cebu": [123.9180, 10.3176],
  "IT Park": [123.9058, 10.3295],
  "Colon Street Cebu": [123.8997, 10.2955],
  "USC Main": [123.8990, 10.3007],
  "Pardo Church": [123.8725, 10.2814]
  };


  const curatedRoutes = [
  {
    code: "04L",
    name: "SM City Cebu - Ayala",
    origin: "SM City Cebu",
    destination: "Ayala Center Cebu"
  },
  {
    code: "17B",
    name: "IT Park - Ayala",
    origin: "IT Park",
    destination: "Ayala Center Cebu"
  },
  {
    code: "12L",
    name: "Pardo - Colon",
    origin: "Pardo Church",
    destination: "Colon Street Cebu"
  },
  {
    code: "01K",
    name: "USC Main - Colon",
    origin: "USC Main",
    destination: "Colon Street Cebu"
  },
  {
    code: "13C",
    name: "Ayala - Colon",
    origin: "Ayala Center Cebu",
    destination: "Colon Street Cebu"
  },
  {
    code: "62B",
    name: "Pardo - Ayala",
    origin: "Pardo Church",
    destination: "Ayala Center Cebu"
  }
];

  function setStatus(message, type = '') {
    statusBox.textContent = message;
    statusBox.className = 'status ' + type;
  }

  function setJeepneyResult(html) {
    if (jeepneyResult) jeepneyResult.innerHTML = html;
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

  async function loadJeepneyRoutes() {
    const response = await fetch('data/cebu_routes.geojson');
    if (!response.ok) throw new Error('Could not load data/cebu_routes.geojson. Use a local server, not direct file opening.');
    jeepneyRoutesGeoJSON = await response.json();

    map.addSource('cebu-jeepney-routes', {
      type: 'geojson',
      data: jeepneyRoutesGeoJSON
    });

    /* map.addLayer({
      id: 'cebu-jeepney-routes-line',
      type: 'line',
      source: 'cebu-jeepney-routes',
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': '#777777',
        'line-opacity': 0.35,
        'line-width': 2
      }
    }); */
  }

  async function loadFareData() {

  const response = await fetch('data/fares.json');

  if (!response.ok) {
    throw new Error('Could not load fares.json');
  }

  fareData = await response.json();

}

  function initMap() {
    if (!validateSetup()) return;

    mapboxgl.accessToken = token();
    setStatus('Loading Mapbox map...');

    map = new mapboxgl.Map({
      container: 'map',
      style: 'mapbox://styles/mapbox/streets-v12',
      center: [123.8854, 10.3157],

      zoom: 11,

      maxBounds: [
      [123.70, 10.18],
      [124.05, 10.45]]
    });

    map.addControl(new mapboxgl.NavigationControl(), 'bottom-right');

    map.on('load', async function () {
      try {
        await loadJeepneyRoutes();
        await loadFareData();
        map.fitBounds(CEBU_BOUNDS, { padding: 40 });
        setStatus('Map loaded successfully. Type origin and destination, then click Find Route.', 'ok');      } catch (err) {
        setStatus('Map loaded, but jeepney JSON failed: ' + err.message, 'error');
      }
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

  function getCuratedLocation(name) {
  if (!name || typeof name !== 'string') return null;
  const exact = curatedLocations[name];
  if (exact) return exact;
  const lower = name.trim().toLowerCase();
  const fuzzyKey = Object.keys(curatedLocations).find(key => lower.includes(key.toLowerCase()));
  return fuzzyKey ? curatedLocations[fuzzyKey] : null;
}

function getCuratedRoute(origin, destination) {
  if (!origin || !destination) return null;
  const lowerOrigin = origin.toLowerCase();
  const lowerDestination = destination.toLowerCase();
  return curatedRoutes.find(route =>
    lowerOrigin.includes(route.origin.toLowerCase()) &&
    lowerDestination.includes(route.destination.toLowerCase())
  );
}

function findRouteByAlias(input) {

  const lowerInput = input.toLowerCase();

  return curatedRoutes.find(route =>

    route.aliases &&
    route.aliases.some(alias =>
      lowerInput.includes(alias.toLowerCase())
    )

  );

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

  function distanceMeters(a, b) {
    const R = 6371000;
    const lat1 = a[1] * Math.PI / 180;
    const lat2 = b[1] * Math.PI / 180;
    const dLat = (b[1] - a[1]) * Math.PI / 180;
    const dLng = (b[0] - a[0]) * Math.PI / 180;
    const x = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
  }

  function nearestPointDistance(point, coordinates) {
    let best = Infinity;
    coordinates.forEach(coord => {
      const d = distanceMeters(point, coord);
      if (d < best) best = d;
    });
    return best;
  }

  function recommendJeepneyRoute(start, end) {
  if (!jeepneyRoutesGeoJSON || !jeepneyRoutesGeoJSON.features) return null;

  let best = null;

  jeepneyRoutesGeoJSON.features.forEach(feature => {
    const coords = feature.geometry.coordinates || [];

    const originDistance = nearestPointDistance(start, coords);
    const destinationDistance = nearestPointDistance(end, coords);

    // HARD FILTER
    if (originDistance > 10000 || destinationDistance > 10000) {
      return;
    }

    const totalScore = originDistance + destinationDistance;

    if (!best || totalScore < best.totalScore) {
      best = {
        feature,
        originDistance,
        destinationDistance,
        totalScore
      };
    }
  });

  return best;
}

  function drawRecommendedJeepneyRoute(match) {
    if (!match) return;

    if (map.getLayer('recommended-jeepney-line')) map.removeLayer('recommended-jeepney-line');
    if (map.getSource('recommended-jeepney')) map.removeSource('recommended-jeepney');

    map.addSource('recommended-jeepney', {
      type: 'geojson',
      data: match.feature
    });

    map.addLayer({
      id: 'recommended-jeepney-line',
      type: 'line',
      source: 'recommended-jeepney',
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': '#ff8c00',
        'line-width': 6,
        'line-opacity': 0.95
      }
    });
  }


  // ===================================
// CEBU PUJ FARE ESTIMATION
// ===================================

function calculateFare(distanceMeters, passengerType = "regular") {

  const distanceKm = Math.ceil(distanceMeters / 1000);

  const matchedFare = fareData.find(
    fare => fare.distance === distanceKm
  );

  let fare;

  if (matchedFare) {
    fare = parseFloat(matchedFare.regular);
  } else {
    // fallback if beyond JSON table
    fare = 13 + ((distanceKm - 4) * 1.5);
  }

  // Apply 20% discount
  if (
    passengerType === "student" ||
    passengerType === "senior" ||
    passengerType === "pwd"
  ) {
    fare *= 0.80;
  }

  return fare.toFixed(2);
}
  async function drawRoute(start, end) {
    const url = `https://api.mapbox.com/directions/v5/mapbox/driving/${start[0]},${start[1]};${end[0]},${end[1]}?geometries=geojson&overview=full&steps=true&access_token=${encodeURIComponent(token())}`;
    const response = await fetch(url);
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || 'Directions failed.');
    if (!data.routes || !data.routes.length) throw new Error('No route found.');

    const route = data.routes[0];

const passengerType =
  passengerTypeSelect
    ? passengerTypeSelect.value
    : "regular";

const passengerLabel =
  passengerTypeSelect
    ? passengerTypeSelect.options[
        passengerTypeSelect.selectedIndex
      ].text
    : "Regular Passenger";

const estimatedFare = calculateFare(
  route.distance,
  passengerType
); 
    if (map.getLayer('route-line')) map.removeLayer('route-line');
    if (map.getSource('route')) map.removeSource('route');

    map.addSource('route', { type: 'geojson', data: { type: 'Feature', geometry: route.geometry } });
    map.addLayer({
      id: 'route-line', type: 'line', source: 'route',
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: { 'line-color': '#1f6feb', 'line-width': 5 }
    });

    const originName = originInput.value.trim().toLowerCase();
const destinationName = destinationInput.value.trim().toLowerCase();

const curatedRoute = curatedRoutes.find(route =>
  originName.includes(route.origin.toLowerCase()) &&
  destinationName.includes(route.destination.toLowerCase())
);

let jeepneyMatch = null;

// PRIORITIZE CURATED ROUTES
if (curatedRoute) {

  jeepneyMatch = {
    feature: {
      type: "Feature",
      geometry: {
        type: "LineString",
        coordinates: [
          curatedLocations[curatedRoute.origin],
          curatedLocations[curatedRoute.destination]
        ]
      },
      properties: {
        code: curatedRoute.code,
        name: curatedRoute.name
      }
    }
  };

} else {

  jeepneyMatch = recommendJeepneyRoute(
    start,
    end,
    originInput.value,
    destinationInput.value
  );
}

// drawRecommendedJeepneyRoute(jeepneyMatch);

    const bounds = new mapboxgl.LngLatBounds(start, start);
    route.geometry.coordinates.forEach(c => bounds.extend(c));
    if (jeepneyMatch) jeepneyMatch.feature.geometry.coordinates.forEach(c => bounds.extend(c));
    bounds.extend(end);
    map.fitBounds(bounds, { padding: 80, maxZoom:14 });

if (curatedRoute) {

  /* drawRecommendedJeepneyRoute({
    feature: {
      type: "Feature",
      geometry: {
        type: "LineString",
        coordinates: [
          curatedLocations[curatedRoute.origin],
          curatedLocations[curatedRoute.destination]
        ]
      }
    }
  }); */

 setJeepneyResult(`
  <b>Recommended jeepney route:</b><br>
  ${curatedRoute.code} - ${curatedRoute.name}<br>
  <b>Passenger Type:</b> ${passengerLabel}<br>
  <b>Estimated Fare:</b> ₱${estimatedFare}
`);
}
else if (jeepneyMatch) {
  const p = jeepneyMatch.feature.properties;

  setJeepneyResult(`
  <b>Suggested route:</b><br>
  ${p.code || 'Unknown'} - ${p.name || 'Name missing'}<br>
 <b>Passenger Type:</b> ${passengerLabel}<br>
  <b>Estimated Fare:</b> ₱${estimatedFare}
`);
}
else {
  setJeepneyResult(`
  <b>No jeepney route available.</b><br>
  <b>Passenger Type:</b> ${passengerLabel}<br>
  <b>Estimated Fare:</b> ₱${estimatedFare}
`);
}

setStatus(`Route found: ${(route.distance / 1000).toFixed(2)} km, about ${Math.round(route.duration / 60)} minutes.`, 'ok');}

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
      const aliasOriginRoute = findRouteByAlias(originInput.value);
      const aliasDestinationRoute = findRouteByAlias(destinationInput.value);

      const curatedOrigin = getCuratedLocation(originInput.value) || (aliasOriginRoute ? curatedLocations[aliasOriginRoute.origin] : null);

      const curatedDestination = getCuratedLocation(destinationInput.value) || (aliasDestinationRoute ? curatedLocations[aliasDestinationRoute.destination]: null);

      const start = curatedOrigin || originPlace.center;
      const end = curatedDestination || destinationPlace.center;

setMarker('origin', start);
setMarker('destination', end);

await drawRoute(start, end);
    } catch (err) {
      setStatus('Route error: ' + err.message, 'error');
      console.error(err);
    }
  }

  routeBtn.addEventListener('click', findRoute);
  originInput.addEventListener('keydown', e => { if (e.key === 'Enter') findRoute(); });
  destinationInput.addEventListener('keydown', e => { if (e.key === 'Enter') findRoute(); });

  myLocationBtn.addEventListener("click", () => {

  if (!navigator.geolocation) {
    alert("Geolocation is not supported by your browser.");
    return;
  }

  navigator.geolocation.getCurrentPosition(

    (position) => {

      const lng = position.coords.longitude;
      const lat = position.coords.latitude;

      originPlace = {
        center: [lng, lat],
        place_name: "My Current Location"
      };

      originInput.value = "My Current Location";

      setMarker("origin", [lng, lat]);

      map.flyTo({
        center: [lng, lat],
        zoom: 15
      });

    },

    (error) => {
      alert("Unable to retrieve location.");
      console.error(error);
    }

  );

  });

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
