const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const connectDB = require('./config/db');
const app = require('./app');

const PORT = process.env.PORT || 5000;

const socketManager = require('./socket/socketManager');

// Connect to MongoDB database first
connectDB()
  .then(() => {
    // Start listener after database resolves
    const server = app.listen(PORT, () => {
      console.log(
        `SERVER: Active operations executing on port ${PORT} in ${process.env.NODE_ENV} mode.`
      );
    });

    // Initialize Socket.IO engine
    socketManager.init(server);

    // Capture unhandled promise rejections inside active server sessions
    process.on('unhandledRejection', (err) => {
      console.error(
        'CRITICAL_ALERT: Unhandled Promise Rejection detected. Terminating listener sessions...'
      );
      console.error(err.name, err.message);
      
      server.close(() => {
        process.exit(1);
      });
    });
  })
  .catch((err) => {
    console.error('SERVER_ERROR: Critical backend initiation error.');
    console.error(err.message);
    process.exit(1);
  });

// Handle uncaught exceptions
process.on('uncaughtException', (err) => {
  console.error('CRITICAL_ALERT: Uncaught Exception detected. Terminating processes...');
  console.error(err.name, err.message);
  process.exit(1);
});
