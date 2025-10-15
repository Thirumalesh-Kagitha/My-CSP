const express = require('express');
const bcrypt = require('bcrypt');
const db = require('../database');

const router = express.Router();

console.log('Auth routes loaded'); // Debug log

// Farmer registration
router.post('/register', async (req, res) => {
  console.log('Register endpoint hit', req.body); // Debug log
  
  const { name, email, password, location } = req.body;
  
  // Validate input
  if (!name || !email || !password) {
    console.log('Missing required fields');
    return res.status(400).json({ error: 'Name, email, and password are required' });
  }
  
  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    console.log('Password hashed successfully');
    
    db.run(
      'INSERT INTO farmers (name, email, password, location) VALUES (?, ?, ?, ?)',
      [name, email, hashedPassword, location || ''],
      function(err) {
        if (err) {
          console.error('Database error during registration:', err);
          if (err.code === 'SQLITE_CONSTRAINT') {
            return res.status(400).json({ error: 'Email already exists' });
          }
          return res.status(500).json({ error: 'Server error during registration' });
        }
        
        console.log('User registered successfully with ID:', this.lastID);
        res.json({ 
          message: 'Farmer registered successfully', 
          farmerId: this.lastID 
        });
      }
    );
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Farmer login
router.post('/login', async (req, res) => {
  console.log('Login endpoint hit', req.body); // Debug log
  
  const { email, password } = req.body;
  
  // Validate input
  if (!email || !password) {
    console.log('Missing email or password');
    return res.status(400).json({ error: 'Email and password are required' });
  }
  
  db.get('SELECT * FROM farmers WHERE email = ?', [email], async (err, farmer) => {
    if (err) {
      console.error('Database error during login:', err);
      return res.status(500).json({ error: 'Server error' });
    }
    
    if (!farmer) {
      console.log('No farmer found with email:', email);
      return res.status(400).json({ error: 'Invalid credentials' });
    }
    
    console.log('Farmer found:', farmer.id, farmer.email);
    
    try {
      const passwordMatch = await bcrypt.compare(password, farmer.password);
      console.log('Password match:', passwordMatch);
      
      if (passwordMatch) {
        // Return farmer data without password
        const farmerData = {
          id: farmer.id,
          name: farmer.name,
          email: farmer.email,
          location: farmer.location
        };
        
        console.log('Login successful for:', farmer.email);
        res.json({ 
          message: 'Login successful', 
          farmer: farmerData
        });
      } else {
        console.log('Invalid password for:', email);
        res.status(400).json({ error: 'Invalid credentials' });
      }
    } catch (error) {
      console.error('Password comparison error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  });
});

// Get farmer profile
router.get('/profile/:id', (req, res) => {
  const farmerId = req.params.id;
  console.log('Profile request for farmer:', farmerId);
  
  db.get('SELECT id, name, email, location, created_at FROM farmers WHERE id = ?', [farmerId], (err, farmer) => {
    if (err) {
      console.error('Profile fetch error:', err);
      return res.status(500).json({ error: 'Server error' });
    }
    
    if (!farmer) {
      return res.status(404).json({ error: 'Farmer not found' });
    }
    
    res.json({ farmer });
  });
});

// Update farmer profile
router.put('/profile/:id', async (req, res) => {
  const farmerId = req.params.id;
  const { name, email, location } = req.body;
  console.log('Update profile for farmer:', farmerId, req.body);
  
  try {
    db.run(
      'UPDATE farmers SET name = ?, email = ?, location = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [name, email, location, farmerId],
      function(err) {
        if (err) {
          console.error('Profile update error:', err);
          return res.status(400).json({ error: 'Update failed' });
        }
        
        if (this.changes === 0) {
          return res.status(404).json({ error: 'Farmer not found' });
        }
        
        console.log('Profile updated successfully for farmer:', farmerId);
        res.json({ message: 'Profile updated successfully' });
      }
    );
  } catch (error) {
    console.error('Profile update error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Delete farmer account
router.delete('/profile/:id', (req, res) => {
  const farmerId = req.params.id;
  console.log('Delete account request for farmer:', farmerId);
  
  db.run('DELETE FROM farmers WHERE id = ?', [farmerId], function(err) {
    if (err) {
      console.error('Account deletion error:', err);
      return res.status(500).json({ error: 'Delete failed' });
    }
    
    if (this.changes === 0) {
      return res.status(404).json({ error: 'Farmer not found' });
    }
    
    console.log('Account deleted successfully for farmer:', farmerId);
    res.json({ message: 'Account deleted successfully' });
  });
});

module.exports = router;