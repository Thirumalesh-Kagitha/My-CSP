const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'climaterra.db');
const db = new sqlite3.Database(dbPath);

// Initialize database tables with better error handling
db.serialize(() => {
  console.log('Initializing database tables...');
  
  // Farmers table
  db.run(`CREATE TABLE IF NOT EXISTS farmers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    location TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`, function(err) {
    if (err) {
      console.error('Error creating farmers table:', err);
    } else {
      console.log('Farmers table ready');
    }
  });

  // Crop preferences table
  db.run(`CREATE TABLE IF NOT EXISTS crop_preferences (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    farmer_id INTEGER NOT NULL,
    crop_name TEXT NOT NULL,
    location TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    is_active BOOLEAN DEFAULT 1,
    FOREIGN KEY(farmer_id) REFERENCES farmers(id)
  )`, function(err) {
    if (err) {
      console.error('Error creating crop_preferences table:', err);
    } else {
      console.log('Crop preferences table ready');
    }
  });

  // Weather search history table
  db.run(`CREATE TABLE IF NOT EXISTS weather_searches (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    farmer_id INTEGER NOT NULL,
    location TEXT NOT NULL,
    crop_name TEXT,
    search_date DATETIME DEFAULT CURRENT_TIMESTAMP,
    weather_data TEXT,
    FOREIGN KEY(farmer_id) REFERENCES farmers(id)
  )`, function(err) {
    if (err) {
      console.error('Error creating weather_searches table:', err);
    } else {
      console.log('Weather searches table ready');
    }
  });
});

// Test the connection and tables
db.get("SELECT name FROM sqlite_master WHERE type='table'", (err, row) => {
  if (err) {
    console.error('Database connection error:', err);
  } else {
    console.log('Database connected successfully');
  }
});

module.exports = db;