const jwt = require('jsonwebtoken');
const redis = require('../config/redis');
const prisma = require('../config/database');

// ── Distributed user session cache (60s TTL) ──
// Eliminates a DB roundtrip on every authenticated request while supporting horizontal scaling
const TTL_SECONDS = 60;

/**
 * Invalidate a user's cached session (call on logout, role change, deactivation)
 */
const invalidateUserCache = async (userId) => {
  await redis.del(`user:${userId}`);
};

const validateTokenAndFetchUser = async (token) => {
  const decoded = jwt.verify(token, process.env.JWT_SECRET);

  // --- Cached User Lookup ---
  const cacheKey = `user:${decoded.userId}`;
  const cachedData = await redis.get(cacheKey);
  let user;
  
  if (cachedData) {
    try {
      user = JSON.parse(cachedData);
    } catch (e) {
      user = null;
    }
  }

  if (!user) {
    // Cache miss — fetch from DB and cache for 60s
    user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      include: {
        teacher: { select: { id: true } },
        student: { select: { id: true } },
        staff: { select: { id: true } }
      }
    });

    if (user) {
      await redis.set(cacheKey, JSON.stringify(user), 'EX', TTL_SECONDS);
    }
  }

  if (!user) {
    throw new Error('User no longer exists');
  }

  if (user.isActive === false) {
    await invalidateUserCache(user.id);
    const error = new Error('Institutional account is currently deactivated');
    error.statusCode = 403;
    throw error;
  }

  return {
    ...user,
    userId: user.id,
    teacherId: user.teacher?.id,
    studentId: user.student?.id,
    staffId: user.staff?.id
  };
};

const authMiddleware = async (req, res, next) => {
  try {
    // Check both cookie and Authorization header
    let token = null;

    // 1. Try Cookie (Primary)
    if (req.cookies && req.cookies.auth_token) {
      token = req.cookies.auth_token;
    } 
    // 2. Try Authorization Header (Fallback for migration/legacy)
    else {
      const authHeader = req.header('Authorization');
      if (authHeader && authHeader.startsWith('Bearer ')) {
        token = authHeader.replace('Bearer ', '');
      }
    }

    if (!token) {
      return res.status(401).json({ error: 'Auth token required' });
    }

    const user = await validateTokenAndFetchUser(token);
    req.user = user;
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token expired' });
    }

    // --- Critical: Handle Database Connectivity Errors ---
    // Avoid masking DB failures as "Invalid token" (401)
    if (error.code && (error.code.startsWith('P1') || error.code.startsWith('P2'))) {
      console.error('[AUTH_SERVICE_ERROR]: Database connection failed.');
      return res.status(500).json({ 
        success: false, 
        error: 'Database connection failed. Please ensure your database is active and reachable.' 
      });
    }

    if (error.statusCode === 403) {
      return res.status(403).json({ error: error.message });
    }

    return res.status(401).json({ error: error.message || 'Invalid token' });
  }
};

const requireRole = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    // Check both primary role and roles array for multi-role support
    const userRoles = req.user.roles || [req.user.role];
    const hasPermission = userRoles.some(role => allowedRoles.includes(role));

    if (!hasPermission) {
      return res.status(403).json({
        error: 'Insufficient permissions',
      });
    }

    next();
  };
};

module.exports = { authMiddleware, requireRole, invalidateUserCache, validateTokenAndFetchUser };
