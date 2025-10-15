const express = require('express');
const axios = require('axios');
const db = require('../database');

const router = express.Router();
const OPENWEATHER_API_KEY = process.env.OPENWEATHER_API_KEY || '034862adaa139610ca6feb72284334d0';

// Get weather forecast
router.get('/forecast', async (req, res) => {
  const { location, crop, farmer_id } = req.query;
  
  if (!location) {
    return res.status(400).json({ error: 'Location is required' });
  }
  
  try {
    console.log(`Fetching weather for: ${location}, crop: ${crop}, farmer: ${farmer_id}`);
    
    // Get coordinates from location
    const geoResponse = await axios.get(
      `http://api.openweathermap.org/geo/1.0/direct?q=${location}&limit=1&appid=${OPENWEATHER_API_KEY}`
    );
    
    if (geoResponse.data.length === 0) {
      return res.status(404).json({ error: 'Location not found' });
    }
    
    const { lat, lon } = geoResponse.data[0];
    
    // Get weather forecast
    const weatherResponse = await axios.get(
      `https://api.openweathermap.org/data/2.5/forecast?lat=${lat}&lon=${lon}&appid=${OPENWEATHER_API_KEY}&units=metric`
    );
    
    // Process forecast data
    const forecast = processWeatherData(weatherResponse.data, crop);
    
    // Save search history if farmer_id is provided
    if (farmer_id && farmer_id !== 'undefined') {
      saveSearchHistory(farmer_id, location, crop, forecast);
      
      // Also save as crop preference if crop is provided
      if (crop) {
        saveLocationPreference(farmer_id, location, crop);
      }
    }
    
    res.json(forecast);
  } catch (error) {
    console.error('Weather API error:', error);
    res.status(500).json({ error: 'Failed to fetch weather data' });
  }
});

// Save location preference
router.post('/saved-locations', (req, res) => {
  const { farmer_id, location, crop_name } = req.body;
  
  if (!farmer_id || !location || !crop_name) {
    return res.status(400).json({ error: 'Farmer ID, location, and crop name are required' });
  }
  
  saveLocationPreference(farmer_id, location, crop_name, res);
});

// Helper function to save location preference
function saveLocationPreference(farmer_id, location, crop_name, res = null) {
  // Check if already exists
  db.get(
    'SELECT id FROM crop_preferences WHERE farmer_id = ? AND location = ? AND crop_name = ? AND is_active = 1',
    [farmer_id, location, crop_name],
    (err, row) => {
      if (err) {
        console.error('Database error checking location:', err);
        if (res) return res.status(500).json({ error: 'Database error' });
        return;
      }
      
      if (row) {
        // Already exists, update timestamp
        db.run(
          'UPDATE crop_preferences SET created_at = CURRENT_TIMESTAMP WHERE id = ?',
          [row.id],
          function(err) {
            if (err) {
              console.error('Error updating location:', err);
              if (res) return res.status(500).json({ error: 'Update failed' });
            } else {
              console.log(`Updated location preference for farmer ${farmer_id}`);
              if (res) res.json({ message: 'Location preference updated' });
            }
          }
        );
      } else {
        // Create new entry
        db.run(
          'INSERT INTO crop_preferences (farmer_id, location, crop_name) VALUES (?, ?, ?)',
          [farmer_id, location, crop_name],
          function(err) {
            if (err) {
              console.error('Error saving location:', err);
              if (res) return res.status(500).json({ error: 'Save failed' });
            } else {
              console.log(`Saved new location preference for farmer ${farmer_id}`);
              if (res) res.json({ message: 'Location preference saved', id: this.lastID });
            }
          }
        );
      }
    }
  );
}

// Get saved locations for a farmer
router.get('/saved-locations/:farmerId', (req, res) => {
  const farmerId = req.params.farmerId;
  console.log(`Fetching saved locations for farmer: ${farmerId}`);
  
  db.all(
    `SELECT id, crop_name, location, created_at 
     FROM crop_preferences 
     WHERE farmer_id = ? AND is_active = 1 
     ORDER BY created_at DESC`,
    [farmerId],
    (err, locations) => {
      if (err) {
        console.error('Error fetching saved locations:', err);
        return res.status(500).json({ error: 'Failed to fetch saved locations' });
      }
      console.log(`Found ${locations.length} saved locations for farmer ${farmerId}`);
      res.json({ locations });
    }
  );
});

// Delete saved location
router.delete('/saved-locations/:locationId', (req, res) => {
  const locationId = req.params.locationId;
  console.log(`Deleting saved location: ${locationId}`);
  
  // Soft delete by setting is_active to 0
  db.run('UPDATE crop_preferences SET is_active = 0 WHERE id = ?', [locationId], function(err) {
    if (err) {
      console.error('Error deleting location:', err);
      return res.status(500).json({ error: 'Delete failed' });
    }
    
    if (this.changes === 0) {
      return res.status(404).json({ error: 'Location not found' });
    }
    
    console.log(`Deleted location ${locationId}`);
    res.json({ message: 'Location deleted successfully' });
  });
});

// Get search history for a farmer
router.get('/history/:farmerId', (req, res) => {
  const farmerId = req.params.farmerId;
  console.log(`Fetching search history for farmer: ${farmerId}`);
  
  db.all(
    `SELECT id, location, crop_name, search_date 
     FROM weather_searches 
     WHERE farmer_id = ? 
     ORDER BY search_date DESC 
     LIMIT 20`,
    [farmerId],
    (err, searches) => {
      if (err) {
        console.error('Error fetching search history:', err);
        return res.status(500).json({ error: 'Failed to fetch history' });
      }
      console.log(`Found ${searches.length} search history items for farmer ${farmerId}`);
      res.json({ searches });
    }
  );
});

// Delete search history item
router.delete('/history/:searchId', (req, res) => {
  const searchId = req.params.searchId;
  console.log(`Deleting search history: ${searchId}`);
  
  db.run('DELETE FROM weather_searches WHERE id = ?', [searchId], function(err) {
    if (err) {
      console.error('Error deleting search history:', err);
      return res.status(500).json({ error: 'Delete failed' });
    }
    
    if (this.changes === 0) {
      return res.status(404).json({ error: 'Search history not found' });
    }
    
    console.log(`Deleted search history ${searchId}`);
    res.json({ message: 'Search history deleted successfully' });
  });
});

// Save search history to database
function saveSearchHistory(farmerId, location, crop, weatherData) {
  const weatherDataJSON = JSON.stringify(weatherData);
  
  db.run(
    'INSERT INTO weather_searches (farmer_id, location, crop_name, weather_data) VALUES (?, ?, ?, ?)',
    [farmerId, location, crop, weatherDataJSON],
    function(err) {
      if (err) {
        console.error('Failed to save search history:', err);
      } else {
        console.log(`Search history saved for farmer ${farmerId}, location: ${location}`);
      }
    }
  );
}

// Process weather data and generate farming advice
function processWeatherData(weatherData, crop) {
  const dailyForecast = {};
  
  // Group forecasts by day
  weatherData.list.forEach(item => {
    const date = new Date(item.dt * 1000).toDateString();
    const dateObj = new Date(item.dt * 1000);
    
    if (!dailyForecast[date]) {
      dailyForecast[date] = {
        date: date,
        dateObj: dateObj,
        temp_min: item.main.temp_min,
        temp_max: item.main.temp_max,
        humidity: item.main.humidity,
        description: item.weather[0].description,
        rain: item.rain ? item.rain['3h'] || 0 : 0,
        wind_speed: item.wind.speed,
        icon: item.weather[0].icon
      };
    } else {
      dailyForecast[date].temp_min = Math.min(dailyForecast[date].temp_min, item.main.temp_min);
      dailyForecast[date].temp_max = Math.max(dailyForecast[date].temp_max, item.main.temp_max);
    }
  });
  
  // Convert to array and limit to 7 days
  const forecastArray = Object.values(dailyForecast).slice(0, 7);
  
  // Generate farming advice and irrigation dates
  const { advice, irrigationDates } = generateFarmingAdvice(forecastArray, crop);
  
  return {
    location: weatherData.city.name,
    country: weatherData.city.country,
    forecast: forecastArray,
    advice: advice,
    irrigationDates: irrigationDates
  };
}

// Generate farming advice based on weather and crop
function generateFarmingAdvice(forecast, crop) {
  const advice = [];
  const irrigationDates = [];
  
  // Analyze overall weather conditions
  const avgTemp = forecast.reduce((sum, day) => sum + (day.temp_min + day.temp_max) / 2, 0) / forecast.length;
  const totalRain = forecast.reduce((sum, day) => sum + day.rain, 0);
  
  // Calculate irrigation needs
  let soilMoisture = 50; // Starting soil moisture percentage
  const irrigationThreshold = 30; // When to irrigate
  
  forecast.forEach((day, index) => {
    // Simulate soil moisture changes based on weather
    const evaporation = day.temp_max > 25 ? 10 : 5;
    const rainContribution = day.rain * 2; // Rain adds to soil moisture
    soilMoisture = soilMoisture - evaporation + rainContribution;
    
    // Ensure soil moisture stays within bounds
    soilMoisture = Math.max(0, Math.min(100, soilMoisture));
    
    // Check if irrigation is needed
    if (soilMoisture < irrigationThreshold && index > 0) {
      const irrigationDate = new Date(day.dateObj);
      irrigationDate.setDate(irrigationDate.getDate());
      
      irrigationDates.push({
        date: irrigationDate.toDateString(),
        reason: `Soil moisture low (${Math.round(soilMoisture)}%)`,
        priority: soilMoisture < 20 ? 'high' : 'medium',
        soilMoisture: Math.round(soilMoisture)
      });
      
      // Reset soil moisture after irrigation
      soilMoisture = 80;
    }
    
    // Store soil moisture for display
    day.soilMoisture = Math.round(soilMoisture);
  });
  
  // General advice based on weather
  if (totalRain > 50) {
    advice.push("Heavy rainfall expected. Ensure proper drainage in fields.");
  } else if (totalRain < 10) {
    advice.push("Low rainfall expected. Consider irrigation if necessary.");
  }
  
  if (avgTemp < 10) {
    advice.push("Cold temperatures expected. Protect sensitive crops from frost.");
  } else if (avgTemp > 30) {
    advice.push("High temperatures expected. Ensure adequate water supply for crops.");
  }
  
  // Crop-specific advice
  if (crop) {
    switch(crop.toLowerCase()) {
      case 'wheat':
        if (totalRain > 40) advice.push("For wheat: Monitor for fungal diseases in wet conditions.");
        if (avgTemp > 25) advice.push("For wheat: High temperatures may affect grain filling.");
        break;
      case 'rice':
        if (totalRain < 30) advice.push("For rice: Ensure paddy fields have sufficient water.");
        if (avgTemp < 20) advice.push("For rice: Cold temperatures may slow growth.");
        break;
      case 'corn':
        if (avgTemp < 15) advice.push("For corn: Cold temperatures may slow growth.");
        if (totalRain > 60) advice.push("For corn: Excessive rain may affect pollination.");
        break;
      case 'tomato':
        if (totalRain > 30) advice.push("For tomatoes: Wet conditions may promote blight. Consider protective measures.");
        if (avgTemp > 35) advice.push("For tomatoes: High temperatures may cause flower drop.");
        break;
      case 'potato':
        if (avgTemp > 25) advice.push("For potatoes: High temperatures may reduce tuber formation.");
        if (totalRain > 40) advice.push("For potatoes: Monitor for late blight in wet conditions.");
        break;
      case 'soybean':
        if (avgTemp < 15) advice.push("For soybeans: Cold temperatures may delay germination.");
        if (totalRain > 50) advice.push("For soybeans: Ensure good drainage to prevent root rot.");
        break;
      default:
        advice.push(`Monitor ${crop} for any weather-related stress.`);
    }
  }
  
  // Add irrigation-specific advice
  if (irrigationDates.length > 0) {
    advice.push(`Irrigation recommended on ${irrigationDates.length} day(s) in the coming week.`);
  } else {
    advice.push("No immediate irrigation needed based on current forecast.");
  }
  
  return {
    advice: advice.length > 0 ? advice : ["Weather conditions appear favorable for most farming activities."],
    irrigationDates: irrigationDates
  };
}

module.exports = router;