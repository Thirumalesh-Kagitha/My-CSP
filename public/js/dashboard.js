// Check if user is logged in
document.addEventListener('DOMContentLoaded', function() {
    const farmer = JSON.parse(localStorage.getItem('farmer'));
    
    if (!farmer) {
        window.location.href = 'login.html';
        return;
    }
    
    console.log('User logged in:', farmer);
    
    // Display user name
    document.getElementById('user-name').textContent = farmer.name;
    
    // Set default location if available
    if (farmer.location) {
        document.getElementById('location').value = farmer.location;
    }
    
    // Handle logout
    document.getElementById('logout-btn').addEventListener('click', function() {
        localStorage.removeItem('farmer');
        window.location.href = 'index.html';
    });
    
    // Handle weather form submission
    document.getElementById('weatherForm').addEventListener('submit', function(e) {
        e.preventDefault();
        getWeatherForecast();
    });
    
    // Load profile management
    loadProfileSection();
    
    // Load saved data from server
    loadSavedLocationsFromServer();
    loadSearchHistory();
});

// Get weather forecast
async function getWeatherForecast() {
    const location = document.getElementById('location').value;
    const crop = document.getElementById('crop').value;
    const farmer = JSON.parse(localStorage.getItem('farmer'));
    
    console.log('Getting weather forecast for:', { location, crop, farmerId: farmer.id });
    
    // Show loading state
    const submitBtn = document.querySelector('#weatherForm button[type="submit"]');
    const originalText = submitBtn.textContent;
    submitBtn.textContent = 'Loading...';
    submitBtn.disabled = true;
    
    try {
        const response = await fetch(`/api/weather/forecast?location=${encodeURIComponent(location)}&crop=${encodeURIComponent(crop)}&farmer_id=${farmer.id}`);
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const data = await response.json();
        console.log('Weather data received:', data);
        
        displayWeatherData(data);
        loadSavedLocationsFromServer(); // Refresh saved locations
        loadSearchHistory(); // Refresh history
        
    } catch (error) {
        console.error('Weather fetch error:', error);
        showNotification('Failed to fetch weather data. Please try again.', 'error');
    } finally {
        // Restore button state
        submitBtn.textContent = originalText;
        submitBtn.disabled = false;
    }
}

// Display weather data - THIS WAS MISSING!
function displayWeatherData(data) {
    const weatherDisplay = document.getElementById('weather-display');
    const locationTitle = document.getElementById('location-title');
    const forecastContainer = document.getElementById('forecast-container');
    const adviceContainer = document.getElementById('advice-container');
    
    // Update location title
    locationTitle.textContent = `🌤️ 7-Day Forecast for ${data.location}, ${data.country}`;
    
    // Clear previous content
    forecastContainer.innerHTML = '';
    adviceContainer.innerHTML = '';
    
    // Calculate summary metrics
    const avgTemp = data.forecast.reduce((sum, day) => sum + (day.temp_min + day.temp_max) / 2, 0) / data.forecast.length;
    const totalRain = data.forecast.reduce((sum, day) => sum + day.rain, 0);
    const currentSoilMoisture = data.forecast[0]?.soilMoisture || 50;
    
    // Create summary cards
    const summaryHTML = `
        <div class="summary-cards">
            <div class="summary-card">
                <div class="summary-icon">🌡️</div>
                <div class="summary-value">${Math.round(avgTemp)}°C</div>
                <div class="summary-label">Average Temperature</div>
            </div>
            <div class="summary-card">
                <div class="summary-icon">🌧️</div>
                <div class="summary-value">${totalRain.toFixed(1)}mm</div>
                <div class="summary-label">Total Rainfall</div>
            </div>
            <div class="summary-card">
                <div class="summary-icon">💧</div>
                <div class="summary-value">${data.irrigationDates.length}</div>
                <div class="summary-label">Irrigation Days</div>
            </div>
            <div class="summary-card">
                <div class="summary-icon">🌱</div>
                <div class="summary-value">${currentSoilMoisture}%</div>
                <div class="summary-label">Soil Moisture</div>
            </div>
        </div>
    `;
    
    forecastContainer.innerHTML = summaryHTML;
    
    // Display forecast cards
    const forecastGrid = document.createElement('div');
    forecastGrid.className = 'forecast-grid';
    forecastGrid.innerHTML = '<h3 style="grid-column: 1 / -1; color: #2e7d32; margin-bottom: 1rem;">Daily Forecast</h3>';
    
    data.forecast.forEach((day, index) => {
        const forecastCard = document.createElement('div');
        forecastCard.className = 'forecast-card';
        
        const weatherIcon = getWeatherIcon(day.icon || day.description);
        const moistureLevel = day.soilMoisture || 50;
        const moistureColor = getMoistureColor(moistureLevel);
        
        // Add today highlight
        if (index === 0) {
            forecastCard.classList.add('today-forecast');
        }
        
        forecastCard.innerHTML = `
            <div class="forecast-header">
                <div class="forecast-date">${formatDate(day.date)}${index === 0 ? ' <span class="today-badge">Today</span>' : ''}</div>
                <div class="weather-icon">${weatherIcon}</div>
            </div>
            <div class="forecast-temp">${Math.round(day.temp_min)}° - ${Math.round(day.temp_max)}°</div>
            <div class="forecast-desc">${capitalizeFirstLetter(day.description)}</div>
            <div class="forecast-details">
                <div class="detail-item">
                    <span class="detail-icon">💧</span>
                    <span>${day.humidity}%</span>
                </div>
                <div class="detail-item">
                    <span class="detail-icon">🌧️</span>
                    <span>${day.rain.toFixed(1)}mm</span>
                </div>
                <div class="detail-item">
                    <span class="detail-icon">💨</span>
                    <span>${day.wind_speed} m/s</span>
                </div>
            </div>
            <div class="soil-moisture-forecast">
                <div class="moisture-label">Soil Moisture</div>
                <div class="moisture-indicator">
                    <div class="moisture-bar">
                        <div class="moisture-level" style="width: ${moistureLevel}%; background: ${moistureColor};"></div>
                    </div>
                    <span class="moisture-text">${moistureLevel}%</span>
                </div>
            </div>
        `;
        
        forecastGrid.appendChild(forecastCard);
    });
    
    forecastContainer.appendChild(forecastGrid);
    
    // Display irrigation dates
    const irrigationSection = document.createElement('section');
    irrigationSection.className = 'irrigation-section';
    
    if (data.irrigationDates.length > 0) {
        irrigationSection.innerHTML = `
            <div class="container">
                <div class="irrigation-header">
                    <div class="irrigation-icon">💧</div>
                    <div>
                        <h3>Recommended Irrigation Schedule</h3>
                        <p>Based on soil moisture levels and weather forecast</p>
                    </div>
                </div>
                <div class="irrigation-dates-grid">
                    ${data.irrigationDates.map((irrigation, index) => {
                        const priorityClass = irrigation.priority === 'high' ? 'high-priority' : 'medium-priority';
                        const priorityText = irrigation.priority === 'high' ? 'Urgent' : 'Recommended';
                        const priorityIcon = irrigation.priority === 'high' ? '🚨' : '💡';
                        
                        return `
                            <div class="irrigation-card ${priorityClass}" style="animation-delay: ${index * 0.1}s">
                                <div class="irrigation-priority priority-${irrigation.priority}">
                                    ${priorityIcon} ${priorityText}
                                </div>
                                <div class="irrigation-date">${formatDate(irrigation.date)}</div>
                                <div class="irrigation-reason">${irrigation.reason}</div>
                                <div class="soil-moisture">
                                    <span class="moisture-text">Soil Moisture Level</span>
                                    <div class="moisture-indicator">
                                        <div class="moisture-bar">
                                            <div class="moisture-level" style="width: ${irrigation.soilMoisture}%"></div>
                                        </div>
                                        <span class="moisture-value">${irrigation.soilMoisture}%</span>
                                    </div>
                                </div>
                                <div class="irrigation-actions">
                                    <button class="btn btn-small btn-primary" onclick="scheduleIrrigation('${irrigation.date}')">
                                        📅 Schedule
                                    </button>
                                    <button class="btn btn-small btn-secondary" onclick="dismissIrrigation('${irrigation.date}')">
                                        Dismiss
                                    </button>
                                </div>
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
        `;
    } else {
        irrigationSection.innerHTML = `
            <div class="container">
                <div class="irrigation-header">
                    <div class="irrigation-icon">💧</div>
                    <div>
                        <h3>Irrigation Status</h3>
                        <p>Based on soil moisture levels and weather forecast</p>
                    </div>
                </div>
                <div class="no-irrigation">
                    <div class="no-irrigation-icon">✅</div>
                    <h4>No Irrigation Needed This Week</h4>
                    <p>Soil moisture levels are adequate based on the current weather forecast.</p>
                </div>
            </div>
        `;
    }
    
    // Display farming advice
    adviceContainer.innerHTML = `
        <div class="advice-container">
            <div class="advice-header">
                <div class="advice-icon">🌱</div>
                <div>
                    <h3>Farming Advice & Recommendations</h3>
                    <p>Personalized suggestions for your ${document.getElementById('crop').value || 'crops'}</p>
                </div>
            </div>
            <ul class="advice-list">
                ${data.advice.map((advice, index) => `
                    <li style="animation-delay: ${index * 0.1}s">
                        <span class="advice-bullet">${index + 1}.</span>
                        <span>${advice}</span>
                    </li>
                `).join('')}
            </ul>
        </div>
    `;
    
    // Insert irrigation section before advice container
    weatherDisplay.insertBefore(irrigationSection, adviceContainer);
    
    // Show weather display with smooth animation
    weatherDisplay.style.display = 'block';
    weatherDisplay.style.animation = 'fadeInUp 0.6s ease';
}

// Load saved locations from server
async function loadSavedLocationsFromServer() {
    const farmer = JSON.parse(localStorage.getItem('farmer'));
    
    try {
        console.log('Loading saved locations for farmer:', farmer.id);
        const response = await fetch(`/api/weather/saved-locations/${farmer.id}`);
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const data = await response.json();
        console.log('Saved locations received:', data);
        displaySavedLocations(data.locations || []);
        
    } catch (error) {
        console.error('Failed to load saved locations:', error);
        showNotification('Could not load saved locations', 'error');
        displaySavedLocations([]);
    }
}

// Display saved locations with delete options
function displaySavedLocations(locations) {
    const savedList = document.getElementById('saved-list');
    const savedLocationsSection = document.getElementById('saved-locations');
    
    if (!savedList || !savedLocationsSection) {
        console.error('Saved locations HTML elements not found');
        return;
    }
    
    if (locations && locations.length > 0) {
        savedList.innerHTML = '';
        
        locations.forEach((location, index) => {
            const savedItem = document.createElement('div');
            savedItem.className = 'saved-item';
            savedItem.style.animationDelay = `${index * 0.1}s`;
            
            savedItem.innerHTML = `
                <div class="saved-info">
                    <strong>${location.location}</strong> 
                    <span class="saved-crop">- ${capitalizeFirstLetter(location.crop_name)}</span>
                    <div class="saved-time">Saved on ${formatDate(location.created_at)}</div>
                </div>
                <div class="saved-actions">
                    <button class="btn btn-primary" onclick="loadSavedPreference('${location.location.replace(/'/g, "\\'")}', '${location.crop_name.replace(/'/g, "\\'")}')">
                        Use
                    </button>
                    <button class="btn btn-danger" onclick="deleteSavedLocation(${location.id})">
                        Delete
                    </button>
                </div>
            `;
            
            savedList.appendChild(savedItem);
        });
        
        savedLocationsSection.style.display = 'block';
        console.log(`Displayed ${locations.length} saved locations`);
    } else {
        savedLocationsSection.innerHTML = `
            <h2>💾 Your Saved Locations & Crops</h2>
            <div class="no-data-message">
                <p>No saved locations yet. Search for weather to save locations.</p>
            </div>
        `;
        savedLocationsSection.style.display = 'block';
        console.log('No saved locations to display');
    }
}

// Delete saved location from server
async function deleteSavedLocation(locationId) {
    if (!confirm('Are you sure you want to delete this saved location?')) {
        return;
    }
    
    try {
        const response = await fetch(`/api/weather/saved-locations/${locationId}`, {
            method: 'DELETE'
        });
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const data = await response.json();
        showNotification('Location deleted successfully', 'success');
        loadSavedLocationsFromServer();
        
    } catch (error) {
        console.error('Delete location error:', error);
        showNotification('Failed to delete location', 'error');
    }
}

// Load search history from server
async function loadSearchHistory() {
    const farmer = JSON.parse(localStorage.getItem('farmer'));
    
    try {
        console.log('Loading search history for farmer:', farmer.id);
        const response = await fetch(`/api/weather/history/${farmer.id}`);
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const data = await response.json();
        console.log('Search history received:', data);
        displaySearchHistory(data.searches || []);
        
    } catch (error) {
        console.error('Failed to load search history:', error);
        showNotification('Could not load search history', 'error');
        displaySearchHistory([]);
    }
}

// Display search history with delete options
function displaySearchHistory(searches) {
    let historySection = document.getElementById('search-history');
    let historyList = document.getElementById('history-list');
    
    // Create section if it doesn't exist
    if (!historySection) {
        historySection = document.createElement('section');
        historySection.id = 'search-history';
        historySection.className = 'search-history';
        historySection.innerHTML = `
            <div class="container">
                <h2>📊 Your Search History</h2>
                <div id="history-list" class="history-list"></div>
            </div>
        `;
        
        // Insert before saved locations section
        const savedLocations = document.getElementById('saved-locations');
        if (savedLocations) {
            savedLocations.parentNode.insertBefore(historySection, savedLocations);
        }
        
        historyList = document.getElementById('history-list');
    }
    
    if (searches && searches.length > 0) {
        historyList.innerHTML = '';
        
        searches.forEach((search, index) => {
            const historyItem = document.createElement('div');
            historyItem.className = 'history-item';
            historyItem.style.animationDelay = `${index * 0.1}s`;
            
            historyItem.innerHTML = `
                <div class="history-info">
                    <strong>${search.location}</strong>
                    ${search.crop_name ? `<span class="history-crop">- ${capitalizeFirstLetter(search.crop_name)}</span>` : ''}
                    <div class="history-time">Searched on ${formatDateTime(search.search_date)}</div>
                </div>
                <div class="history-actions">
                    <button class="btn btn-primary" onclick="loadSavedPreference('${search.location.replace(/'/g, "\\'")}', '${(search.crop_name || '').replace(/'/g, "\\'")}')">
                        Use Again
                    </button>
                    <button class="btn btn-danger" onclick="deleteSearchHistory(${search.id})">
                        Delete
                    </button>
                </div>
            `;
            
            historyList.appendChild(historyItem);
        });
        
        historySection.style.display = 'block';
        console.log(`Displayed ${searches.length} search history items`);
    } else {
        historyList.innerHTML = `
            <div class="no-data-message">
                <p>No search history yet. Your weather searches will appear here.</p>
            </div>
        `;
        historySection.style.display = 'block';
        console.log('No search history to display');
    }
}

// Delete search history item
async function deleteSearchHistory(searchId) {
    if (!confirm('Are you sure you want to delete this search history?')) {
        return;
    }
    
    try {
        const response = await fetch(`/api/weather/history/${searchId}`, {
            method: 'DELETE'
        });
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const data = await response.json();
        showNotification('Search history deleted successfully', 'success');
        loadSearchHistory();
        
    } catch (error) {
        console.error('Delete search history error:', error);
        showNotification('Failed to delete search history', 'error');
    }
}

// Load profile management section
function loadProfileSection() {
    const farmer = JSON.parse(localStorage.getItem('farmer'));
    
    // Create profile section if it doesn't exist
    let profileSection = document.getElementById('profile-section');
    if (!profileSection) {
        profileSection = document.createElement('section');
        profileSection.id = 'profile-section';
        profileSection.className = 'profile-section';
        profileSection.innerHTML = `
            <div class="container">
                <h2>👤 Your Profile</h2>
                <div class="profile-card">
                    <div class="profile-info">
                        <div class="profile-field">
                            <label>Name:</label>
                            <span id="profile-name">${farmer.name}</span>
                        </div>
                        <div class="profile-field">
                            <label>Email:</label>
                            <span id="profile-email">${farmer.email}</span>
                        </div>
                        <div class="profile-field">
                            <label>Location:</label>
                            <span id="profile-location">${farmer.location || 'Not set'}</span>
                        </div>
                    </div>
                    <div class="profile-actions">
                        <button class="btn btn-primary" onclick="editProfile()">Edit Profile</button>
                        <button class="btn btn-danger" onclick="deleteAccount()">Delete Account</button>
                    </div>
                </div>
            </div>
        `;
        
        // Insert after weather input section
        const weatherInput = document.querySelector('.weather-input');
        if (weatherInput) {
            weatherInput.parentNode.insertBefore(profileSection, weatherInput.nextSibling);
        }
    }
}

// Edit profile
async function editProfile() {
    const farmer = JSON.parse(localStorage.getItem('farmer'));
    
    const newName = prompt('Enter your name:', farmer.name);
    const newEmail = prompt('Enter your email:', farmer.email);
    const newLocation = prompt('Enter your location:', farmer.location || '');
    
    if (newName && newEmail) {
        try {
            const response = await fetch(`/api/auth/profile/${farmer.id}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    name: newName,
                    email: newEmail,
                    location: newLocation
                })
            });
            
            const data = await response.json();
            
            if (response.ok) {
                // Update local storage and UI
                farmer.name = newName;
                farmer.email = newEmail;
                farmer.location = newLocation;
                localStorage.setItem('farmer', JSON.stringify(farmer));
                
                document.getElementById('user-name').textContent = newName;
                document.getElementById('profile-name').textContent = newName;
                document.getElementById('profile-email').textContent = newEmail;
                document.getElementById('profile-location').textContent = newLocation || 'Not set';
                
                showNotification('Profile updated successfully', 'success');
            } else {
                showNotification('Error: ' + data.error, 'error');
            }
        } catch (error) {
            showNotification('Failed to update profile', 'error');
        }
    }
}

// Delete account
async function deleteAccount() {
    if (!confirm('⚠️ WARNING: This will permanently delete your account and all your data. This action cannot be undone. Are you sure?')) {
        return;
    }
    
    const farmer = JSON.parse(localStorage.getItem('farmer'));
    
    try {
        const response = await fetch(`/api/auth/profile/${farmer.id}`, {
            method: 'DELETE'
        });
        
        const data = await response.json();
        
        if (response.ok) {
            showNotification('Account deleted successfully', 'success');
            // Clear local storage and redirect
            localStorage.clear();
            setTimeout(() => {
                window.location.href = 'index.html';
            }, 2000);
        } else {
            showNotification('Error: ' + data.error, 'error');
        }
    } catch (error) {
        showNotification('Failed to delete account', 'error');
    }
}

// ============ UTILITY FUNCTIONS ============

// Get weather icon based on description or icon code
function getWeatherIcon(iconCode) {
    const iconMap = {
        '01d': '☀️', '01n': '🌙',
        '02d': '⛅', '02n': '⛅',
        '03d': '☁️', '03n': '☁️',
        '04d': '☁️', '04n': '☁️',
        '09d': '🌧️', '09n': '🌧️',
        '10d': '🌦️', '10n': '🌦️',
        '11d': '⛈️', '11n': '⛈️',
        '13d': '❄️', '13n': '❄️',
        '50d': '🌫️', '50n': '🌫️'
    };
    
    if (iconCode && iconMap[iconCode]) {
        return iconMap[iconCode];
    }
    
    // Fallback to description-based icons
    const desc = iconCode.toLowerCase();
    if (desc.includes('clear')) return '☀️';
    if (desc.includes('cloud')) return '☁️';
    if (desc.includes('rain')) return '🌧️';
    if (desc.includes('drizzle')) return '🌦️';
    if (desc.includes('thunderstorm')) return '⛈️';
    if (desc.includes('snow')) return '❄️';
    if (desc.includes('mist') || desc.includes('fog')) return '🌫️';
    
    return '🌈';
}

// Get color for moisture level
function getMoistureColor(level) {
    if (level < 20) return '#f44336'; // Red for very dry
    if (level < 40) return '#ff9800'; // Orange for dry
    if (level < 60) return '#4caf50'; // Green for optimal
    if (level < 80) return '#2196f3'; // Blue for moist
    return '#9c27b0'; // Purple for very wet
}

// Format date for display
function formatDate(dateString) {
    try {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', { 
            weekday: 'short', 
            month: 'short', 
            day: 'numeric' 
        });
    } catch (error) {
        return dateString;
    }
}

// Format date-time for display
function formatDateTime(dateTimeString) {
    try {
        const date = new Date(dateTimeString);
        return date.toLocaleDateString('en-US', { 
            weekday: 'short', 
            month: 'short', 
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    } catch (error) {
        return dateTimeString;
    }
}

// Capitalize first letter of string
function capitalizeFirstLetter(string) {
    if (!string) return '';
    return string.charAt(0).toUpperCase() + string.slice(1);
}

// Load saved preference into form
function loadSavedPreference(location, crop) {
    document.getElementById('location').value = location;
    if (crop && crop !== 'undefined' && crop !== 'null') {
        document.getElementById('crop').value = crop;
    }
    showNotification(`Loaded ${location} ${crop ? '- ' + crop : ''}`, 'success');
}

// Schedule irrigation (mock function)
function scheduleIrrigation(date) {
    showNotification(`✅ Irrigation scheduled for ${formatDate(date)}`, 'success');
}

// Dismiss irrigation recommendation
function dismissIrrigation(date) {
    showNotification(`Irrigation recommendation for ${formatDate(date)} dismissed`, 'info');
}

// Show notification
function showNotification(message, type = 'info') {
    // Remove existing notification
    const existingNotification = document.querySelector('.notification');
    if (existingNotification) {
        existingNotification.remove();
    }
    
    // Create new notification
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.textContent = message;
    
    // Add to page
    document.body.appendChild(notification);
    
    // Show with animation
    setTimeout(() => {
        notification.classList.add('show');
    }, 10);
    
    // Auto-remove after 5 seconds
    setTimeout(() => {
        notification.classList.remove('show');
        setTimeout(() => {
            if (notification.parentNode) {
                notification.remove();
            }
        }, 300);
    }, 5000);
}

// Inject additional CSS styles if needed
function injectAdditionalStyles() {
    if (!document.querySelector('#dashboard-additional-styles')) {
        const styleSheet = document.createElement('style');
        styleSheet.id = 'dashboard-additional-styles';
        styleSheet.textContent = `
            .notification {
                position: fixed;
                top: 20px;
                right: 20px;
                padding: 1rem 1.5rem;
                border-radius: 8px;
                color: white;
                z-index: 1000;
                transform: translateX(100%);
                transition: transform 0.3s ease;
                max-width: 300px;
            }
            
            .notification.show {
                transform: translateX(0);
            }
            
            .notification-success {
                background: #4caf50;
            }
            
            .notification-error {
                background: #f44336;
            }
            
            .notification-info {
                background: #2196f3;
            }
            
            @keyframes fadeInUp {
                from {
                    opacity: 0;
                    transform: translateY(20px);
                }
                to {
                    opacity: 1;
                    transform: translateY(0);
                }
            }
            
            .forecast-grid {
                display: grid;
                grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
                gap: 1rem;
                margin-top: 2rem;
            }
        `;
        document.head.appendChild(styleSheet);
    }
}

// Initialize additional styles when DOM is loaded
document.addEventListener('DOMContentLoaded', injectAdditionalStyles);