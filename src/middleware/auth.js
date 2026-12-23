const jwt = require('jsonwebtoken');
const User = require('../models/User');

// protect: only logged-in users (valid JWT in the Authorization header)
// can reach the route. On success, req.user holds the logged-in user.
const protect = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res
      .status(401)
      .json({ success: false, message: 'Not authorized, no token provided' });
  }

  try {
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    req.user = await User.findById(decoded.id).select('-password');
    if (!req.user) {
      return res
        .status(401)
        .json({ success: false, message: 'Not authorized, user not found' });
    }

    next();
  } catch (error) {
    return res
      .status(401)
      .json({ success: false, message: 'Not authorized, token invalid or expired' });
  }
};

// authorize: role-based access. Usage: authorize('admin')
// Runs after protect, so req.user is already set.
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Role '${req.user.role}' is not allowed to perform this action`,
      });
    }
    next();
  };
};

module.exports = { protect, authorize };
