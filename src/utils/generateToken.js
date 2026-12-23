const jwt = require('jsonwebtoken');

// Create a signed JWT that carries the user's id.
// The secret lives in .env, so nobody can forge a token without it.
const generateToken = (userId) => {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
};

module.exports = generateToken;
