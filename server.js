const express = require('express');
const http = require('http');
const path = require('path');
const session = require('express-session');
const { Server } = require('socket.io');

const authRoutes = require('./routes/auth');
const dockerRoutes = require('./routes/docker');
const statsRoutes = require('./routes/stats');
const { requireAuth, requireAuthApi } = require('./middleware/auth');
const setupTerminalSocket = require('./sockets/terminal');
const setupDockerLogsSocket = require('./sockets/dockerLogs');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;
const SESSION_SECRET = process.env.SESSION_SECRET || 'dev-secret-change-in-prod';

// Session middleware shared between Express and Socket.io
const sessionMiddleware = session({
  secret: SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 8 * 60 * 60 * 1000, // 8 hours
  },
});

app.use(sessionMiddleware);
app.use(express.urlencoded({ extended: false }));
app.use(express.json());

// Propagate sessions to Socket.io
io.engine.use(sessionMiddleware);

// Public routes
app.use('/', authRoutes);

// Health check (no auth required for Render)
app.get('/health', (req, res) => res.json({ status: 'ok' }));

// Protected static pages
app.get('/', requireAuth, (req, res) =>
  res.sendFile(path.join(__dirname, 'public', 'dashboard.html'))
);
app.get('/terminal', requireAuth, (req, res) =>
  res.sendFile(path.join(__dirname, 'public', 'terminal.html'))
);
app.get('/containers', requireAuth, (req, res) =>
  res.sendFile(path.join(__dirname, 'public', 'containers.html'))
);
app.get('/stats', requireAuth, (req, res) =>
  res.sendFile(path.join(__dirname, 'public', 'stats.html'))
);

// Protected API routes
app.use('/api/docker', requireAuthApi, dockerRoutes);
app.use('/api/stats', requireAuthApi, statsRoutes);

// Static assets (CSS, client JS) — no auth needed for assets
app.use('/public', express.static(path.join(__dirname, 'public')));

// Socket.io namespaces
setupTerminalSocket(io);
setupDockerLogsSocket(io);

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
