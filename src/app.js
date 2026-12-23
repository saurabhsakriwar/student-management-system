const path = require('path');
const express = require('express');
const cors = require('cors');
const authRoutes = require('./routes/authRoutes');
const studentRoutes = require('./routes/studentRoutes');
const { errorHandler, notFound } = require('./middleware/errorHandler');

const app = express();

// Middleware
app.use(cors());
app.use(express.json()); // parse JSON request bodies
app.use(express.urlencoded({ extended: true }));

// JSON status endpoints (used by uptime checks and quick API checks)
app.get('/api/status', (req, res) => {
  res.json({ success: true, message: 'Student Management System API is running' });
});

app.get('/health', (req, res) => {
  res.json({ status: 'ok', uptime: process.uptime() });
});

// Web UI: plain HTML, CSS and JavaScript served from /public (no build step)
app.use(express.static(path.join(__dirname, '..', 'public')));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/students', studentRoutes);

// 404 + central error handling (must be last)
app.use(notFound);
app.use(errorHandler);

module.exports = app;
