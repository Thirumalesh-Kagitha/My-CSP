// Climaterra - Main Application JavaScript
// Handles general app functionality, initialization, and common utilities

class ClimaterraApp {
    constructor() {
        this.currentUser = null;
        this.init();
    }

    init() {
        // Check authentication status on page load
        this.checkAuthStatus();
        
        // Initialize common event listeners
        this.initEventListeners();
        
        // Initialize common UI components
        this.initUIComponents();
    }

    // Check if user is logged in
    checkAuthStatus() {
        const farmerData = localStorage.getItem('farmer');
        
        if (farmerData) {
            this.currentUser = JSON.parse(farmerData);
            this.updateUIForLoggedInUser();
        } else {
            this.updateUIForGuest();
        }
    }

    // Update UI for logged-in users
    updateUIForLoggedInUser() {
        // Update navigation to show user info and logout option
        const userElements = document.querySelectorAll('.user-info, .user-name');
        userElements.forEach(element => {
            if (element.classList.contains('user-name')) {
                element.textContent = this.currentUser.name;
            }
        });

        // Show/hide auth-related elements
        const authElements = document.querySelectorAll('.auth-required');
        authElements.forEach(element => {
            element.style.display = 'block';
        });

        const guestElements = document.querySelectorAll('.guest-only');
        guestElements.forEach(element => {
            element.style.display = 'none';
        });
    }

    // Update UI for guests
    updateUIForGuest() {
        const authElements = document.querySelectorAll('.auth-required');
        authElements.forEach(element => {
            element.style.display = 'none';
        });

        const guestElements = document.querySelectorAll('.guest-only');
        guestElements.forEach(element => {
            element.style.display = 'block';
        });
    }

    // Initialize common event listeners
    initEventListeners() {
        // Global logout handler
        document.addEventListener('click', (e) => {
            if (e.target.matches('.logout-btn, [data-action="logout"]')) {
                e.preventDefault();
                this.logout();
            }
        });

        // Navigation active state
        document.addEventListener('DOMContentLoaded', () => {
            this.setActiveNavigation();
        });

        // Handle API errors globally
        window.addEventListener('unhandledrejection', (event) => {
            if (event.reason && event.reason.status === 401) {
                this.handleUnauthorized();
            }
        });
    }

    // Initialize UI components
    initUIComponents() {
        // Initialize tooltips if any
        this.initTooltips();
        
        // Initialize loading indicators
        this.initLoadingIndicators();
    }

    // Set active navigation based on current page
    setActiveNavigation() {
        const currentPath = window.location.pathname;
        const navLinks = document.querySelectorAll('nav a, .nav-link');
        
        navLinks.forEach(link => {
            if (link.getAttribute('href') === currentPath) {
                link.classList.add('active');
            } else {
                link.classList.remove('active');
            }
        });
    }

    // Logout user
    logout() {
        localStorage.removeItem('farmer');
        localStorage.removeItem('savedLocations');
        this.currentUser = null;
        
        // Redirect to home page
        window.location.href = 'index.html';
    }

    // Handle unauthorized access (token expired, etc.)
    handleUnauthorized() {
        this.logout();
        
        // Show message if on a page that requires auth
        if (window.location.pathname.includes('dashboard')) {
            this.showMessage('Your session has expired. Please login again.', 'error');
        }
    }

    // Show message to user
    showMessage(message, type = 'info') {
        // Create message element
        const messageDiv = document.createElement('div');
        messageDiv.className = `global-message message ${type}`;
        messageDiv.textContent = message;
        
        // Add to page
        const existingMessage = document.querySelector('.global-message');
        if (existingMessage) {
            existingMessage.remove();
        }
        
        document.body.prepend(messageDiv);
        
        // Auto-remove after 5 seconds
        setTimeout(() => {
            messageDiv.remove();
        }, 5000);
    }

    // Initialize tooltips
    initTooltips() {
        const tooltipElements = document.querySelectorAll('[data-tooltip]');
        
        tooltipElements.forEach(element => {
            element.addEventListener('mouseenter', this.showTooltip);
            element.addEventListener('mouseleave', this.hideTooltip);
        });
    }

    // Show tooltip
    showTooltip(e) {
        const tooltipText = this.getAttribute('data-tooltip');
        const tooltip = document.createElement('div');
        tooltip.className = 'tooltip';
        tooltip.textContent = tooltipText;
        
        document.body.appendChild(tooltip);
        
        const rect = this.getBoundingClientRect();
        tooltip.style.left = rect.left + 'px';
        tooltip.style.top = (rect.top - tooltip.offsetHeight - 5) + 'px';
        
        this.currentTooltip = tooltip;
    }

    // Hide tooltip
    hideTooltip() {
        if (this.currentTooltip) {
            this.currentTooltip.remove();
            this.currentTooltip = null;
        }
    }

    // Initialize loading indicators
    initLoadingIndicators() {
        // This would set up loading states for buttons and forms
    }

    // Utility function for API calls
    async apiCall(url, options = {}) {
        const defaultOptions = {
            headers: {
                'Content-Type': 'application/json',
            },
        };

        const mergedOptions = { ...defaultOptions, ...options };
        
        try {
            const response = await fetch(url, mergedOptions);
            
            if (response.status === 401) {
                this.handleUnauthorized();
                throw new Error('Unauthorized');
            }
            
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            
            return await response.json();
        } catch (error) {
            console.error('API call failed:', error);
            throw error;
        }
    }

    // Format date utility
    formatDate(date, format = 'short') {
        const options = {
            short: { weekday: 'short', month: 'short', day: 'numeric' },
            long: { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }
        };
        
        return new Date(date).toLocaleDateString('en-US', options[format]);
    }

    // Capitalize first letter utility
    capitalizeFirstLetter(string) {
        return string.charAt(0).toUpperCase() + string.slice(1);
    }

    // Validate email format
    isValidEmail(email) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    }

    // Debounce function for search inputs
    debounce(func, wait) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    }

    // Get user location if permitted
    getUserLocation() {
        return new Promise((resolve, reject) => {
            if (!navigator.geolocation) {
                reject(new Error('Geolocation is not supported by this browser.'));
                return;
            }

            navigator.geolocation.getCurrentPosition(
                (position) => {
                    resolve({
                        latitude: position.coords.latitude,
                        longitude: position.coords.longitude
                    });
                },
                (error) => {
                    reject(error);
                },
                {
                    enableHighAccuracy: true,
                    timeout: 10000,
                    maximumAge: 60000
                }
            );
        });
    }

    // Reverse geocoding to get location name from coordinates
    async getLocationName(lat, lon) {
        try {
            // Using OpenWeatherMap geocoding API
            const response = await this.apiCall(
                `http://api.openweathermap.org/geo/1.0/reverse?lat=${lat}&lon=${lon}&limit=1&appid=${OPENWEATHER_API_KEY}`
            );
            
            if (response && response.length > 0) {
                const location = response[0];
                return `${location.name}, ${location.country}`;
            }
            
            return null;
        } catch (error) {
            console.error('Reverse geocoding failed:', error);
            return null;
        }
    }

    // Auto-detect user location
    async autoDetectLocation() {
        try {
            const position = await this.getUserLocation();
            const locationName = await this.getLocationName(
                position.latitude, 
                position.longitude
            );
            
            return locationName;
        } catch (error) {
            console.error('Location detection failed:', error);
            this.showMessage('Unable to detect your location. Please enter it manually.', 'error');
            return null;
        }
    }
}

// Additional utility functions outside the class

// Format temperature with units
function formatTemperature(temp, unit = 'C') {
    if (unit === 'F') {
        return `${Math.round((temp * 9/5) + 32)}°F`;
    }
    return `${Math.round(temp)}°C`;
}

// Get weather icon based on description
function getWeatherIcon(description) {
    const icons = {
        'clear': '☀️',
        'clouds': '☁️',
        'rain': '🌧️',
        'drizzle': '🌦️',
        'thunderstorm': '⛈️',
        'snow': '❄️',
        'mist': '🌫️',
        'fog': '🌫️'
    };

    const desc = description.toLowerCase();
    
    for (const [key, icon] of Object.entries(icons)) {
        if (desc.includes(key)) {
            return icon;
        }
    }
    
    return '🌈';
}

// Calculate growing degree days (simplified)
function calculateGDD(baseTemp, minTemp, maxTemp) {
    const avgTemp = (minTemp + maxTemp) / 2;
    return Math.max(0, avgTemp - baseTemp);
}

// Initialize the app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.climaterraApp = new ClimaterraApp();
});

// Export for use in other modules (if using modules)
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { ClimaterraApp, formatTemperature, getWeatherIcon, calculateGDD };
}