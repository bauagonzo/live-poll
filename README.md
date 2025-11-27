# Live Polling Application

A real-time polling application with a Node.js backend using SQLite database.

## Features

- ✅ **Admin Interface** - Password-protected admin panel to create and manage polls
- ✅ **Live Updates** - Votes update in real-time (every 3 seconds)
- ✅ **Session-Based Voting** - Each session can vote once per poll
- ✅ **SQLite Database** - All data persists in a local SQLite database
- ✅ **RESTful API** - Clean API architecture

## Project Structure

```
live-polling-app/
├── server.js           # Backend server with API endpoints
├── package.json        # Node.js dependencies
├── polls.db           # SQLite database (created automatically)
└── public/
    └── index.html     # Frontend interface
```

## Installation

### 1. Prerequisites
- Node.js (v14 or higher)
- npm (comes with Node.js)

### 2. Setup

```bash
# Create project directory
mkdir live-polling-app
cd live-polling-app

# Initialize the project
npm init -y

# Install dependencies
npm install express sqlite3 cors body-parser

# Optional: Install nodemon for development
npm install --save-dev nodemon
```

### 3. Create Files

Create the following files in your project directory:

1. **server.js** - Copy the backend server code
2. **package.json** - Copy the package configuration
3. Create a `public` folder and add **index.html** inside it

### 4. Start the Server

```bash
# Production
npm start

# Development (with auto-reload)
npm run dev
```

The server will start on `http://localhost:3000`

## Usage

### Admin Access
1. Click "Admin Panel" button
2. Enter password: `admin123`
3. Create polls with title, description, and multiple options

### Voting
1. View all active polls on the main page
2. Click on your choice to vote immediately
3. Results update in real-time
4. Each session can only vote once per poll

### Managing Polls
- Admin can delete polls from the admin interface
- All data is stored in SQLite database (`polls.db`)

## API Endpoints

### Public Endpoints
- `GET /api/polls` - Get all polls with options and votes
- `GET /api/polls/:pollId/voted/:sessionId` - Check if session has voted
- `POST /api/polls/:pollId/vote` - Submit a vote

### Admin Endpoints (require password)
- `POST /api/admin/login` - Verify admin password
- `POST /api/polls` - Create a new poll
- `DELETE /api/polls/:pollId` - Delete a poll

## Database Schema

### polls
- id (INTEGER PRIMARY KEY)
- title (TEXT)
- description (TEXT)
- created_at (DATETIME)

### options
- id (INTEGER PRIMARY KEY)
- poll_id (INTEGER, FOREIGN KEY)
- text (TEXT)
- votes (INTEGER)

### votes
- id (INTEGER PRIMARY KEY)
- poll_id (INTEGER, FOREIGN KEY)
- session_id (TEXT)
- voted_at (DATETIME)
- UNIQUE constraint on (poll_id, session_id)

## Configuration

### Change Admin Password
Edit `server.js`:
```javascript
const ADMIN_PASSWORD = 'your-secure-password';
```

### Change Port
Edit `server.js`:
```javascript
const PORT = 3000; // Change to your preferred port
```

### Change Update Interval
Edit `public/index.html`:
```javascript
// Line ~380
updateInterval = setInterval(() => {
    loadPolls();
}, 3000); // Change milliseconds (3000 = 3 seconds)
```

## Security Notes

- Change the default admin password in production
- Consider adding HTTPS in production
- The current implementation uses a simple password - consider JWT tokens for production
- Session IDs are stored in browser localStorage

## Troubleshooting

### Port Already in Use
```bash
# Kill process on port 3000
# On Mac/Linux:
lsof -ti:3000 | xargs kill

# On Windows:
netstat -ano | findstr :3000
taskkill /PID <PID> /F
```

### Database Locked
- Make sure only one server instance is running
- Close any DB browser tools that might have the database open

### CORS Issues
- The backend has CORS enabled by default
- If issues persist, check your browser console

## Future Enhancements

- User authentication system
- Poll expiration dates
- Multiple choice voting
- Export results to CSV
- Chart visualizations
- Email notifications
- IP-based voting restrictions

## Docker Deployment

### Using Docker

```bash
# Build the image
docker build -t live-polling-app .

# Run the container
docker run -d \
  -p 3000:3000 \
  -v $(pwd)/data:/app/data \
  --name polling-app \
  live-polling-app

# View logs
docker logs -f polling-app

# Stop container
docker stop polling-app

# Remove container
docker rm polling-app
```

### Using Docker Compose (Recommended)

```bash
# Start the application
docker-compose up -d

# View logs
docker-compose logs -f

# Stop the application
docker-compose down

# Rebuild after code changes
docker-compose up -d --build
```

### Docker Features

- **Persistent Storage**: Database is stored in `./data` folder (mounted as volume)
- **Health Checks**: Automatic health monitoring
- **Auto-restart**: Container restarts automatically on failure
- **Lightweight**: Uses Alpine Linux base image (~150MB)

### Docker Environment Variables

You can customize the application using environment variables:

```yaml
environment:
  - DB_PATH=/app/data/polls.db
  - NODE_ENV=production
```

## License

MIT