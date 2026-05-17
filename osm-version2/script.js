// Cebu island center
const map = L.map('map').setView([10.3157, 123.8854], 11);

L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '&copy; OpenStreetMap contributors'
}).addTo(map);

let originMarker = null;
let destinationMarker = null;
let routeLine = null;

// This uses Nominatim for place searching and OSRM demo server for road routing.
// Good for school/demo projects, but for production you should use your own paid/hosted service.
async function searchPlace(placeName) {
  const query = encodeURIComponent(placeName + ', Cebu, Philippines');
  const url = `https://nominatim.openstreetmap.org/search?format=json&q=${query}&limit=1`;

  const response = await fetch(url, {
    headers: {
      'Accept': 'application/json'
    }
  });

  const data = await response.json();

  if (!data.length) {
    throw new Error(`Place not found: ${placeName}`);
  }

  return {
    name: data[0].display_name,
    lat: parseFloat(data[0].lat),
    lon: parseFloat(data[0].lon)
  };
}

async function getRoadRoute(origin, destination) {
  const url = `https://router.project-osrm.org/route/v1/driving/${origin.lon},${origin.lat};${destination.lon},${destination.lat}?overview=full&geometries=geojson&steps=true`;

  const response = await fetch(url);
  const data = await response.json();

  if (!data.routes || !data.routes.length) {
    throw new Error('No road route found.');
  }

  return data.routes[0];
}

async function findRoute() {
  const originText = document.getElementById('origin').value.trim();
  const destinationText = document.getElementById('destination').value.trim();
  const result = document.getElementById('result');

  if (!originText || !destinationText) {
    result.innerHTML = 'Please enter both origin and destination.';
    return;
  }

  result.innerHTML = 'Searching places and route...';

  try {
    const origin = await searchPlace(originText);
    const destination = await searchPlace(destinationText);
    const route = await getRoadRoute(origin, destination);

    if (originMarker) map.removeLayer(originMarker);
    if (destinationMarker) map.removeLayer(destinationMarker);
    if (routeLine) map.removeLayer(routeLine);

    originMarker = L.marker([origin.lat, origin.lon]).addTo(map)
      .bindPopup(`<strong>Origin</strong><br>${origin.name}`);

    destinationMarker = L.marker([destination.lat, destination.lon]).addTo(map)
      .bindPopup(`<strong>Destination</strong><br>${destination.name}`);

    const coordinates = route.geometry.coordinates.map(point => [point[1], point[0]]);

    routeLine = L.polyline(coordinates, {
      weight: 6,
      opacity: 0.85
    }).addTo(map);

    map.fitBounds(routeLine.getBounds(), {
      padding: [40, 40]
    });

    const distanceKm = (route.distance / 1000).toFixed(2);
    const durationMin = Math.round(route.duration / 60);

    result.innerHTML = `
      <strong>Route found!</strong><br>
      Distance: ${distanceKm} km<br>
      Estimated travel time: ${durationMin} minutes<br><br>
      <strong>Note:</strong> This shows road navigation only, not jeepney codes.
    `;
  } catch (error) {
    result.innerHTML = error.message;
  }
}
