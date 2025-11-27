// server.js
const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');

const app = express();
const PORT = 3000;
const ADMIN_PASSWORD = 'admin123';

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(express.static('public'));

// Initialize SQLite Database
const dbPath = process.env.DB_PATH || './polls.db';
const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('Error opening database:', err);
    } else {
        console.log(`Connected to SQLite database at ${dbPath}`);
        initDatabase();
    }
});

// Create tables
function initDatabase() {
    db.serialize(() => {
        // Polls table
        db.run(`CREATE TABLE IF NOT EXISTS polls (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            description TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`);
        
        // Options table
        db.run(`CREATE TABLE IF NOT EXISTS options (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            poll_id INTEGER NOT NULL,
            text TEXT NOT NULL,
            votes INTEGER DEFAULT 0,
            FOREIGN KEY (poll_id) REFERENCES polls(id) ON DELETE CASCADE
        )`);
        
        // Votes tracking (by session)
        db.run(`CREATE TABLE IF NOT EXISTS votes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            poll_id INTEGER NOT NULL,
            session_id TEXT NOT NULL,
            voted_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(poll_id, session_id),
            FOREIGN KEY (poll_id) REFERENCES polls(id) ON DELETE CASCADE
        )`);
    });
}

// API Routes

// Admin login
app.post('/api/admin/login', (req, res) => {
    const { password } = req.body;
    if (password === ADMIN_PASSWORD) {
        res.json({ success: true });
    } else {
        res.status(401).json({ success: false, error: 'Invalid password' });
    }
});

// Create poll (admin only)
app.post('/api/polls', (req, res) => {
    const { password, title, description, options } = req.body;
    
    if (password !== ADMIN_PASSWORD) {
        return res.status(401).json({ error: 'Unauthorized' });
    }
    
    if (!title || !options || options.length < 2) {
        return res.status(400).json({ error: 'Invalid poll data' });
    }
    
    db.run('INSERT INTO polls (title, description) VALUES (?, ?)', 
        [title, description || ''], 
        function(err) {
            if (err) {
                return res.status(500).json({ error: err.message });
            }
            
            const pollId = this.lastID;
            const stmt = db.prepare('INSERT INTO options (poll_id, text) VALUES (?, ?)');
            
            options.forEach(optionText => {
                stmt.run(pollId, optionText);
            });
            
            stmt.finalize();
            
            res.json({ success: true, pollId });
        }
    );
});

// Get all polls with options and vote counts
app.get('/api/polls', (req, res) => {
    const query = `
        SELECT 
            p.id, p.title, p.description, p.created_at,
            o.id as option_id, o.text as option_text, o.votes
        FROM polls p
        LEFT JOIN options o ON p.id = o.poll_id
        ORDER BY p.created_at DESC, o.id ASC
    `;
    
    db.all(query, [], (err, rows) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        
        // Group options by poll
        const polls = {};
        rows.forEach(row => {
            if (!polls[row.id]) {
                polls[row.id] = {
                    id: row.id,
                    title: row.title,
                    description: row.description,
                    created_at: row.created_at,
                    options: []
                };
            }
            if (row.option_id) {
                polls[row.id].options.push({
                    id: row.option_id,
                    text: row.option_text,
                    votes: row.votes
                });
            }
        });
        
        res.json(Object.values(polls));
    });
});

// Check if session has voted
app.get('/api/polls/:pollId/voted/:sessionId', (req, res) => {
    const { pollId, sessionId } = req.params;
    
    db.get('SELECT id FROM votes WHERE poll_id = ? AND session_id = ?',
        [pollId, sessionId],
        (err, row) => {
            if (err) {
                return res.status(500).json({ error: err.message });
            }
            res.json({ voted: !!row });
        }
    );
});

// Submit vote
app.post('/api/polls/:pollId/vote', (req, res) => {
    const { pollId } = req.params;
    const { optionId, sessionId } = req.body;
    
    if (!sessionId) {
        return res.status(400).json({ error: 'Session ID required' });
    }
    
    // Check if already voted
    db.get('SELECT id FROM votes WHERE poll_id = ? AND session_id = ?',
        [pollId, sessionId],
        (err, row) => {
            if (err) {
                return res.status(500).json({ error: err.message });
            }
            
            if (row) {
                return res.status(400).json({ error: 'Already voted' });
            }
            
            // Record vote
            db.run('INSERT INTO votes (poll_id, session_id) VALUES (?, ?)',
                [pollId, sessionId],
                (err) => {
                    if (err) {
                        return res.status(500).json({ error: err.message });
                    }
                    
                    // Increment vote count
                    db.run('UPDATE options SET votes = votes + 1 WHERE id = ?',
                        [optionId],
                        (err) => {
                            if (err) {
                                return res.status(500).json({ error: err.message });
                            }
                            res.json({ success: true });
                        }
                    );
                }
            );
        }
    );
});

// Delete poll (admin only)
app.delete('/api/polls/:pollId', (req, res) => {
    const { pollId } = req.params;
    const { password } = req.body;
    
    if (password !== ADMIN_PASSWORD) {
        return res.status(401).json({ error: 'Unauthorized' });
    }
    
    db.run('DELETE FROM polls WHERE id = ?', [pollId], function(err) {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.json({ success: true });
    });
});

// Serve frontend
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start server
app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});

// Graceful shutdown
process.on('SIGINT', () => {
    db.close((err) => {
        if (err) {
            console.error(err.message);
        }
        console.log('Database connection closed');
        process.exit(0);
    });
});