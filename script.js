const API_KEY = "aa255c2d410345828b191405262909";

const textBoxElem = document.getElementById("data");
const suggestionsElem = document.getElementById("suggestions");
const resultElem = document.getElementById("result");
const statusMsgElem = document.getElementById("statusMsg");
const locBtn = document.getElementById("locBtn");

const POPULAR_CITIES = [
    { name: "Hyderabad", region: "Telangana", country: "India" },
    { name: "Visakhapatnam", region: "Andhra Pradesh", country: "India" },
    { name: "Bengaluru", region: "Karnataka", country: "India" },
    { name: "Mumbai", region: "Maharashtra", country: "India" },
    { name: "Chennai", region: "Tamil Nadu", country: "India" },
    { name: "New Delhi", region: "Delhi", country: "India" },
    { name: "London", region: "City of London", country: "United Kingdom" },
    { name: "New York", region: "New York", country: "USA" },
    { name: "Tokyo", region: "Tokyo", country: "Japan" }
];

let debounceTimer;

// Trigger live suggestions as soon as the user starts typing (1+ character)
textBoxElem.addEventListener("input", () => {
    const query = textBoxElem.value.trim();
    clearTimeout(debounceTimer);

    if (query.length < 1) {
        hideSuggestions();
        return;
    }

    // Fast debounce so suggestions feel instant while searching
    debounceTimer = setTimeout(() => fetchCitySuggestions(query), 150);
});

async function fetchCitySuggestions(query) {
    try {
        const res = await fetch(
            `https://api.weatherapi.com/v1/search.json?key=${API_KEY}&q=${encodeURIComponent(query)}`
        );
        const apiCities = await res.json();
        let cities = Array.isArray(apiCities) ? [...apiCities] : [];

        // Keep API results unique
        const seen = new Set(cities.map((c) => `${c.name.toLowerCase()}|${c.country.toLowerCase()}`));

        // If fewer than 3 matches while searching, add matching cities from POPULAR_CITIES
        if (cities.length < 3) {
            const qLower = query.toLowerCase();
            const matchingPopular = POPULAR_CITIES.filter((c) => {
                const key = `${c.name.toLowerCase()}|${c.country.toLowerCase()}`;
                return (
                    !seen.has(key) &&
                    (c.name.toLowerCase().includes(qLower) || c.region.toLowerCase().includes(qLower))
                );
            });

            for (const city of matchingPopular) {
                if (cities.length >= 3) break;
                cities.push(city);
                seen.add(`${city.name.toLowerCase()}|${city.country.toLowerCase()}`);
            }
        }

        if (cities.length === 0) {
            suggestionsElem.innerHTML = `
                <li class="list-group-item suggestion-item text-secondary text-center py-3">
                    No matching cities found
                </li>`;
            suggestionsElem.classList.remove("d-none");
            return;
        }

        suggestionsElem.innerHTML = cities
            .map(
                (c) => `
                <li class="list-group-item suggestion-item d-flex justify-content-between align-items-center"
                    onclick="selectCity('${c.name.replace(/'/g, "\\'")}, ${c.country.replace(/'/g, "\\'")}')">
                    <span>
                        <i class="bi bi-geo-alt text-info me-2"></i>
                        <strong>${c.name}</strong>${c.region ? `, ${c.region}` : ""}
                    </span>
                    <small class="text-secondary">${c.country}</small>
                </li>`
            )
            .join("");

        suggestionsElem.classList.remove("d-none");
    } catch (err) {
        console.error("Autocomplete error:", err);
        hideSuggestions();
    }
}

function selectCity(fullCityName) {
    textBoxElem.value = fullCityName;
    hideSuggestions();
    getData(fullCityName);
}

function hideSuggestions() {
    suggestionsElem.classList.add("d-none");
    suggestionsElem.innerHTML = "";
}

// Close dropdown when clicking outside
document.addEventListener("click", (e) => {
    if (!e.target.closest(".search-container")) {
        hideSuggestions();
    }
});

// Trigger search on Enter key
textBoxElem.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
        hideSuggestions();
        getData();
    }
});

// Use Geolocation with high accuracy
locBtn.addEventListener("click", () => {
    if (!navigator.geolocation) {
        showStatus("Geolocation is not supported by your browser.", "danger");
        return;
    }

    showLoading("Detecting your exact location...");

    navigator.geolocation.getCurrentPosition(
        (pos) => {
            const { latitude, longitude } = pos.coords;
            const coords = `${latitude.toFixed(4)},${longitude.toFixed(4)}`;
            getData(coords);
        },
        (err) => {
            if (err.code === err.PERMISSION_DENIED) {
                showStatus("Location access denied. Please allow location permission or search manually.", "warning");
            } else if (err.code === err.TIMEOUT) {
                showStatus("Location request timed out. Please try again or search manually.", "warning");
            } else {
                showStatus("Unable to detect location. Please search manually.", "warning");
            }
        },
        {
            enableHighAccuracy: true,
            timeout: 10000,
            maximumAge: 0
        }
    );
});

// Fetch Weather Data
async function getData(cityOverride) {
    const city = (cityOverride || textBoxElem.value).trim();
    if (!city) {
        showStatus("Please enter a city name.", "warning");
        return;
    }

    hideSuggestions();
    showLoading("Fetching weather data...");

    try {
        const api = `https://api.weatherapi.com/v1/forecast.json?key=${API_KEY}&q=${encodeURIComponent(city)}&days=1&aqi=no`;
        const res = await fetch(api);
        const data = await res.json();

        if (!res.ok || data.error) {
            throw new Error(data.error?.message || "City not found.");
        }

        clearStatus();
        display(data);
    } catch (err) {
        console.error(err);
        resultElem.innerHTML = "";
        showStatus(
            `<i class="bi bi-exclamation-triangle-fill me-2"></i>${err.message || "Something went wrong."}`,
            "danger"
        );
    }
}

// Render Weather Card
function display(d) {
    const { location, current, forecast } = d;
    const today = forecast.forecastday[0];
    const rainChance = today.day.daily_chance_of_rain;
    const highTemp = Math.round(today.day.maxtemp_c);
    const lowTemp = Math.round(today.day.mintemp_c);

    // Higher-res weather icon
    const iconUrl = `https:${current.condition.icon.replace("64x64", "128x128")}`;

    const htmlCode = `
        <div class="weather-card">
            <!-- Top Row -->
            <div class="row align-items-center mb-4">
                <div class="col-md-7 text-center text-md-start">
                    <div class="text-info fw-semibold mb-1">
                        <i class="bi bi-geo-alt-fill me-1"></i>${location.region ? `${location.region}, ` : ""}${location.country}
                    </div>
                    <h2 class="fw-bold city-title mb-1">${location.name}</h2>
                    <p class="text-secondary small mb-3">${location.localtime}</p>
                    <div class="d-flex flex-wrap align-items-center justify-content-center justify-content-md-start gap-3">
                        <span class="temp-display fw-bold mb-0">${Math.round(current.temp_c)}°C</span>
                        <div class="text-start">
                            <div class="fs-6 fs-md-5 fw-medium">${current.condition.text}</div>
                            <small class="text-secondary">H: ${highTemp}° • L: ${lowTemp}°</small>
                        </div>
                    </div>
                </div>
                <div class="col-md-5 text-center mt-3 mt-md-0">
                    <img src="${iconUrl}" alt="${current.condition.text}" class="weather-icon">
                </div>
            </div>

            <!-- Stats Grid -->
            <div class="row g-2 g-md-3">
                <div class="col-6 col-md-4">
                    <div class="stat-card text-center">
                        <i class="bi bi-thermometer-half text-warning fs-4"></i>
                        <div class="text-secondary small mt-1">Feels Like</div>
                        <div class="fs-5 fw-bold">${Math.round(current.feelslike_c)}°C</div>
                    </div>
                </div>
                <div class="col-6 col-md-4">
                    <div class="stat-card text-center">
                        <i class="bi bi-cloud-rain-fill text-info fs-4"></i>
                        <div class="text-secondary small mt-1">Chance of Rain</div>
                        <div class="fs-5 fw-bold">${rainChance}%</div>
                    </div>
                </div>
                <div class="col-6 col-md-4">
                    <div class="stat-card text-center">
                        <i class="bi bi-droplet-fill text-primary fs-4"></i>
                        <div class="text-secondary small mt-1">Humidity</div>
                        <div class="fs-5 fw-bold">${current.humidity}%</div>
                    </div>
                </div>
                <div class="col-6 col-md-4">
                    <div class="stat-card text-center">
                        <i class="bi bi-wind text-light fs-4"></i>
                        <div class="text-secondary small mt-1">Wind Speed</div>
                        <div class="fs-5 fw-bold">${current.wind_kph} km/h</div>
                    </div>
                </div>
                <div class="col-6 col-md-4">
                    <div class="stat-card text-center">
                        <i class="bi bi-brightness-high-fill text-warning fs-4"></i>
                        <div class="text-secondary small mt-1">UV Index</div>
                        <div class="fs-5 fw-bold">${current.uv}</div>
                    </div>
                </div>
                <div class="col-6 col-md-4">
                    <div class="stat-card text-center">
                        <i class="bi bi-sunrise-fill fs-4" style="color:#fb923c;"></i>
                        <div class="text-secondary small mt-1">Sunrise / Sunset</div>
                        <div class="small fw-bold mt-1">${today.astro.sunrise} / ${today.astro.sunset}</div>
                    </div>
                </div>
            </div>
        </div>
    `;

    resultElem.innerHTML = htmlCode;
}

// Helper UI Functions
function showLoading(text) {
    resultElem.innerHTML = "";
    statusMsgElem.innerHTML = `
        <div class="spinner-border text-info mb-2" role="status"></div>
        <div class="text-secondary">${text}</div>
    `;
    statusMsgElem.classList.remove("d-none");
}

function showStatus(msg, type = "info") {
    statusMsgElem.innerHTML = `<div class="alert alert-${type} bg-glass border-0 text-white rounded-4">${msg}</div>`;
    statusMsgElem.classList.remove("d-none");
}

function clearStatus() {
    statusMsgElem.classList.add("d-none");
    statusMsgElem.innerHTML = "";
}