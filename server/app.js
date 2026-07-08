const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const morgan = require('morgan');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const authRoutes = require('./routes/authRoutes');
const healthRoutes = require('./routes/healthRoutes');
const folderRoutes = require('./routes/folderRoutes');
const fileRoutes = require('./routes/fileRoutes');
const scanRoutes = require('./routes/scanRoutes');
const shareRoutes = require('./routes/shareRoutes');
const activityRoutes = require('./routes/activityRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');
const adminRoutes = require('./routes/adminRoutes');
const settingsRoutes = require('./routes/settingsRoutes');
const exportRoutes = require('./routes/exportRoutes');
const errorHandler = require('./middleware/errorMiddleware');

// Instantiate express framework app
const app = express();

// Load logger in development environment
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

// Security Middlewares setup
app.use(helmet());

// Configure Cors rules matching Vite development client ports
app.use(
  cors({
    origin: 'http://localhost:5173',
    credentials: true, // Permit transfer of authentication cookies ciphers
  })
);

// Payload size limitations and parsing
app.use(express.json({ limit: '15kb' }));
app.use(express.urlencoded({ extended: true, limit: '15kb' }));

// Cookie Parser wrapper middleware
app.use(cookieParser(process.env.COOKIE_SECRET));

// Security Rate Limiting configuration to prevent brute-force scans
const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes window
  max: 100, // Limit each IP address to 100 requests per windowMs
  message: {
    success: false,
    message: 'Too many auth requests dispatched from this IP. Sandbox sweep lockdown active for 15 minutes.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});


// Welcome and Status root routes
app.get('/api/v1', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Welcome to the AI Cyber Vault Cryptographic Gateway API.',
    version: '1.0.0',
    status: 'ACTIVE',
  });
});

app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'AI Cyber Vault Server Node is active.',
    apiRoot: '/api/v1',
  });
});

// Map routes prefixes
app.use('/api/v1/auth', authRateLimiter, authRoutes);
app.use('/api/v1/health', healthRoutes);
app.use('/api/v1/folders', folderRoutes);
app.use('/api/v1/files', fileRoutes);
app.use('/api/v1/scan', scanRoutes);
app.use('/api/v1/share', shareRoutes);
app.use('/api/v1/activity', activityRoutes);
app.use('/api/v1/notifications', notificationRoutes);
app.use('/api/v1/analytics', analyticsRoutes);
app.use('/api/v1/admin', adminRoutes);
app.use('/api/v1/settings', settingsRoutes);
app.use('/api/v1/export', exportRoutes);

// Catch-all route mapping for unconfigured endpoints
app.use((req, res, next) => {
  res.status(404).json({
    success: false,
    message: `Resource path coordinates [${req.originalUrl}] not mapped inside system routers.`,
  });
});

// Register Global Error Catcher handler middleware
app.use(errorHandler);

module.exports = app;
