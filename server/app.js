const express = require('express');
const path = require('path');
const authRoutes = require('./routes/auth');
const weatherRoutes = require('./routes/weather');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware - CRITICAL for parsing request bodies
app.use(express.json()); // Parse JSON bodies
app.use(express.urlencoded({ extended: true })); // Parse URL-encoded bodies
app.use(express.static(path.join(__dirname, '../public')));

// Debug middleware to log all requests
app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`);
    if (req.method === 'POST' || req.method === 'PUT') {
        console.log('Request body:', req.body);
    }
    next();
});

// CORS middleware (in case you need it for cross-origin requests)
app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    if (req.method === 'OPTIONS') {
        return res.sendStatus(200);
    }
    next();
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/weather', weatherRoutes);

// Serve frontend pages
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/index.html'));
});

app.get('/login.html', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/login.html'));
});

app.get('/dashboard', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/dashboard.html'));
});

// Debug routes for testing
app.get('/debug/auth', (req, res) => {
    res.json({ 
        message: 'Auth routes are accessible',
        timestamp: new Date().toISOString(),
        status: 'OK'
    });
});

app.get('/debug/routes', (req, res) => {
    const routes = [];
    
    function extractRoutes(layer, prefix = '') {
        if (layer.route) {
            const path = prefix + layer.route.path;
            const methods = Object.keys(layer.route.methods).map(method => method.toUpperCase());
            routes.push({ path, methods });
        } else if (layer.name === 'router' && layer.handle.stack) {
            const routerPrefix = layer.regexp.toString().split('\\')[1] || '';
            layer.handle.stack.forEach(sublayer => {
                extractRoutes(sublayer, prefix + routerPrefix);
            });
        }
    }
    
    app._router.stack.forEach(layer => {
        extractRoutes(layer);
    });
    
    res.json({ 
        message: 'Registered routes',
        routes: routes,
        count: routes.length
    });
});

// Test database connection
app.get('/admin/test-db', (req, res) => {
    const db = require('./database');
    
    db.all("SELECT name FROM sqlite_master WHERE type='table'", (err, tables) => {
        if (err) {
            console.error('Database connection error:', err);
            return res.status(500).json({ 
                error: 'Database connection failed',
                details: err.message 
            });
        }
        
        let results = {
            tables: tables,
            farmers: [],
            crop_preferences: [],
            weather_searches: [],
            database_path: path.join(__dirname, 'climaterra.db')
        };
        
        // Check each table
        const checkTable = (tableName, callback) => {
            db.all(`SELECT * FROM ${tableName}`, (err, rows) => {
                if (err) {
                    console.error(`Error reading table ${tableName}:`, err);
                    results[tableName] = { 
                        error: err.message,
                        exists: false
                    };
                } else {
                    results[tableName] = {
                        data: rows,
                        count: rows.length,
                        exists: true
                    };
                }
                callback();
            });
        };
        
        let tablesChecked = 0;
        const tablesToCheck = ['farmers', 'crop_preferences', 'weather_searches'];
        
        if (tablesToCheck.length === 0) {
            return res.json(results);
        }
        
        tablesToCheck.forEach(table => {
            checkTable(table, () => {
                tablesChecked++;
                if (tablesChecked === tablesToCheck.length) {
                    res.json(results);
                }
            });
        });
    });
});

// Admin route to view database (for development only)
app.get('/admin/view-data', (req, res) => {
    const db = require('./database');
    
    db.all("SELECT name FROM sqlite_master WHERE type='table'", (err, tables) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        
        let html = `
            <!DOCTYPE html>
            <html>
            <head>
                <title>Climaterra - Database Viewer</title>
                <style>
                    body { font-family: Arial, sans-serif; margin: 20px; background: #f5f5f5; }
                    .container { max-width: 1200px; margin: 0 auto; }
                    .header { background: #2e7d32; color: white; padding: 20px; border-radius: 8px; margin-bottom: 20px; }
                    .table-section { background: white; padding: 20px; border-radius: 8px; margin-bottom: 30px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
                    table { border-collapse: collapse; width: 100%; margin: 20px 0; }
                    th, td { border: 1px solid #ddd; padding: 12px; text-align: left; }
                    th { background-color: #f2f2f2; font-weight: bold; }
                    .count { color: #4CAF50; font-weight: bold; }
                    .error { color: #f44336; background: #ffebee; padding: 10px; border-radius: 4px; }
                    .success { color: #4CAF50; background: #e8f5e9; padding: 10px; border-radius: 4px; }
                    .nav { margin-bottom: 20px; }
                    .nav a { color: #2e7d32; text-decoration: none; margin-right: 15px; }
                    .nav a:hover { text-decoration: underline; }
                </style>
            </head>
            <body>
                <div class="container">
                    <div class="header">
                        <h1>🌾 Climaterra Database Admin</h1>
                        <p>Database contents and status</p>
                    </div>
                    <div class="nav">
                        <a href="/">Home</a>
                        <a href="/dashboard">Dashboard</a>
                        <a href="/admin/test-db">Test DB</a>
                        <a href="/debug/routes">View Routes</a>
                    </div>
        `;
        
        // Function to fetch and display table data
        const fetchTableData = (tableName, callback) => {
            db.all(`SELECT * FROM ${tableName}`, (err, rows) => {
                if (err) {
                    html += `<div class="table-section">
                                <h2>${tableName}</h2>
                                <div class="error">Error: ${err.message}</div>
                            </div>`;
                } else {
                    html += `<div class="table-section">
                                <h2>${tableName} <span class="count">(${rows.length} records)</span></h2>`;
                    
                    if (rows.length > 0) {
                        html += `<table>
                                    <thead>
                                        <tr>`;
                        // Create table headers
                        Object.keys(rows[0]).forEach(key => {
                            html += `<th>${key}</th>`;
                        });
                        html += `</tr>
                                </thead>
                                <tbody>`;
                        
                        // Create table rows
                        rows.forEach(row => {
                            html += '<tr>';
                            Object.values(row).forEach(value => {
                                // Hide password values for security
                                const displayValue = (key === 'password' && value) ? '••••••••' : (value || '');
                                html += `<td>${displayValue}</td>`;
                            });
                            html += '</tr>';
                        });
                        
                        html += `</tbody>
                                </table>`;
                    } else {
                        html += '<div class="success">No data found in this table</div>';
                    }
                    
                    html += '</div>';
                }
                
                callback();
            });
        };
        
        // Process tables sequentially
        let index = 0;
        const processNextTable = () => {
            if (index < tables.length) {
                fetchTableData(tables[index].name, processNextTable);
                index++;
            } else {
                html += `
                    </div>
                    </body>
                    </html>
                `;
                res.send(html);
            }
        };
        
        processNextTable();
    });
});

// Health check endpoint
app.get('/health', (req, res) => {
    res.json({
        status: 'OK',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        memory: process.memoryUsage(),
        environment: process.env.NODE_ENV || 'development'
    });
});

// API status endpoint
app.get('/api/status', (req, res) => {
    const db = require('./database');
    
    db.get("SELECT COUNT(*) as farmer_count FROM farmers", (err, farmerRow) => {
        db.get("SELECT COUNT(*) as search_count FROM weather_searches", (err, searchRow) => {
            db.get("SELECT COUNT(*) as location_count FROM crop_preferences WHERE is_active = 1", (err, locationRow) => {
                res.json({
                    status: 'operational',
                    database: 'connected',
                    statistics: {
                        total_farmers: farmerRow.farmer_count,
                        total_searches: searchRow.search_count,
                        saved_locations: locationRow.location_count
                    },
                    server_time: new Date().toISOString(),
                    version: '1.0.0'
                });
            });
        });
    });
});

// Handle undefined routes - API
app.use('/api/*', (req, res) => {
    res.status(404).json({
        error: 'API endpoint not found',
        path: req.originalUrl,
        method: req.method,
        available_endpoints: [
            'GET /api/auth/profile/:id',
            'PUT /api/auth/profile/:id',
            'DELETE /api/auth/profile/:id',
            'POST /api/auth/register',
            'POST /api/auth/login',
            'GET /api/weather/forecast',
            'GET /api/weather/history/:farmerId',
            'GET /api/weather/saved-locations/:farmerId',
            'POST /api/weather/saved-locations',
            'DELETE /api/weather/saved-locations/:locationId',
            'DELETE /api/weather/history/:searchId'
        ]
    });
});

// Handle undefined routes - Frontend
app.get('*', (req, res) => {
    if (req.url.startsWith('/api/')) {
        return res.status(404).json({ error: 'API endpoint not found' });
    }
    
    // For non-API routes, try to serve the file or show 404
    const requestedPath = path.join(__dirname, '../public', req.url);
    if (require('fs').existsSync(requestedPath)) {
        res.sendFile(requestedPath);
    } else {
        res.status(404).send(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>Page Not Found - Climaterra</title>
                <style>
                    body { font-family: Arial, sans-serif; text-align: center; padding: 50px; background: #f5f5f5; }
                    .container { max-width: 500px; margin: 0 auto; background: white; padding: 40px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
                    h1 { color: #2e7d32; }
                    a { color: #2e7d32; text-decoration: none; }
                    a:hover { text-decoration: underline; }
                </style>
            </head>
            <body>
                <div class="container">
                    <h1>🌾 404 - Page Not Found</h1>
                    <p>The page you are looking for does not exist.</p>
                    <p><a href="/">Return to Homepage</a></p>
                    <p><a href="/dashboard">Go to Dashboard</a></p>
                </div>
            </body>
            </html>
        `);
    }
});

// Global error handler
app.use((err, req, res, next) => {
    console.error('Global error handler:', err);
    
    if (res.headersSent) {
        return next(err);
    }
    
    res.status(500).json({
        error: 'Internal server error',
        message: process.env.NODE_ENV === 'development' ? err.message : 'Something went wrong',
        ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
    });
});

// Start server
app.listen(PORT, () => {
    console.log(`🌾 Climaterra Server Started Successfully!`);
    console.log(`📍 Server running on port: ${PORT}`);
    console.log(`🌐 Access the application at: http://localhost:${PORT}`);
    console.log(`🔧 Environment: ${process.env.NODE_ENV || 'development'}`);
    console.log(`📊 Admin dashboard: http://localhost:${PORT}/admin/view-data`);
    console.log(`❤️  Health check: http://localhost:${PORT}/health`);
    console.log(`🛠️  API status: http://localhost:${PORT}/api/status`);
    console.log('=' .repeat(50));
    
    // Test database connection on startup
    const db = require('./database');
    db.get("SELECT name FROM sqlite_master WHERE type='table'", (err, row) => {
        if (err) {
            console.error('❌ Database connection failed:', err.message);
        } else {
            console.log('✅ Database connected successfully');
        }
    });
});

module.exports = app;