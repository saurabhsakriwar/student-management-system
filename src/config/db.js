const mongoose = require('mongoose');

// Build the connection string.
// MONGO_URI wins when it is set; otherwise the parts are used, which lets a
// host inject the password as its own secret variable.
const buildUri = () => {
  if (process.env.MONGO_URI) return process.env.MONGO_URI;

  const { MONGO_USERNAME, MONGO_PASSWORD, MONGO_HOST, MONGO_DB } = process.env;
  if (!MONGO_USERNAME || !MONGO_PASSWORD || !MONGO_HOST) return undefined;

  const db = MONGO_DB || 'student_management';
  const user = encodeURIComponent(MONGO_USERNAME);
  const pass = encodeURIComponent(MONGO_PASSWORD);
  return `mongodb+srv://${user}:${pass}@${MONGO_HOST}/${db}?retryWrites=true&w=majority`;
};

const connectDB = async () => {
  const uri = buildUri();

  if (!uri) {
    console.error('MongoDB connection error: set MONGO_URI, or MONGO_USERNAME + MONGO_PASSWORD + MONGO_HOST');
    process.exit(1);
  }

  try {
    const conn = await mongoose.connect(uri);
    console.log(`MongoDB connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`MongoDB connection error: ${error.message}`);
    process.exit(1);
  }
};

module.exports = connectDB;
