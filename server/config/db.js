const mongoose = require('mongoose');

/**
 * Initializes and manages connection pools to the MongoDB database using Mongoose.
 * Logs connection hosts on success or terminates execution on failure.
 * @returns {Promise<void>} Resolves when database connection is established
 */
const connectDB = async () => {
  try {
    const connectionInstance = await mongoose.connect(
      process.env.MONGO_URI || 'mongodb://localhost:27017/ai-cyber-vault'
    );
    console.log(
      `DATABASE: MongoDB connection established. Connection host: ${connectionInstance.connection.host}`
    );
  } catch (error) {
    console.error('DATABASE_ERROR: Failed to connect to Mongoose client.');
    console.error(error.message);
    process.exit(1);
  }
};

module.exports = connectDB;
