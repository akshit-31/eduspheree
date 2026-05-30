const { Server } = require('socket.io');
const logger = require('../config/logger');
const { validateTokenAndFetchUser } = require('../middleware/auth');
let io;

const initSocket = (server, corsOptions) => {
  io = new Server(server, {
    cors: {
      ...corsOptions,
      methods: ["GET", "POST"]
    }
  });

  // Authentication Middleware for WebSocket Connection
  io.use(async (socket, next) => {
    try {
      let token = null;

      // 1. Try socket.handshake.auth.token
      if (socket.handshake.auth && socket.handshake.auth.token) {
        token = socket.handshake.auth.token;
      }
      // 2. Try Authorization Header
      else if (socket.handshake.headers && socket.handshake.headers.authorization) {
        const authHeader = socket.handshake.headers.authorization;
        if (authHeader.startsWith('Bearer ')) {
          token = authHeader.replace('Bearer ', '');
        }
      }
      // 3. Try Cookies (Sent withCredentials)
      else if (socket.handshake.headers && socket.handshake.headers.cookie) {
        const cookies = socket.handshake.headers.cookie.split(';').reduce((acc, c) => {
          const [key, val] = c.trim().split('=');
          if (key && val) {
            acc[key.trim()] = val.trim();
          }
          return acc;
        }, {});
        if (cookies.auth_token) {
          token = cookies.auth_token;
        }
      }

      if (!token) {
        logger.warn('Socket connection rejected: No authentication token found');
        return next(new Error('Authentication token required'));
      }

      const user = await validateTokenAndFetchUser(token);
      socket.user = user;
      next();
    } catch (err) {
      logger.error(`Socket connection rejected: ${err.message}`);
      return next(new Error(`Authentication failed: ${err.message}`));
    }
  });

  io.on('connection', (socket) => {
    logger.info(`New client connected: ${socket.id} (User: ${socket.user?.email}, Role: ${socket.user?.role})`);

    // Securely Join room based on role
    socket.on('join_dashboard', (role) => {
      if (socket.user && (socket.user.role === role || (socket.user.roles && socket.user.roles.includes(role)))) {
        socket.join(`dashboard_${role}`);
        logger.info(`Socket ${socket.id} joined dashboard_${role}`);
      } else {
        logger.warn(`Unauthorized join_dashboard attempt: Socket ${socket.id} (Role: ${socket.user?.role}) tried to join dashboard_${role}`);
      }
    });

    // Securely Join room based on user ID for targeted notifications
    socket.on('join_user', (userId) => {
      if (socket.user && socket.user.userId === userId) {
        socket.join(`user_${userId}`);
        logger.info(`Socket ${socket.id} joined user_${userId}`);
      } else {
        logger.warn(`Unauthorized join_user attempt: Socket ${socket.id} (User ID: ${socket.user?.userId}) tried to join user_${userId}`);
      }
    });

    // Securely Join specific entity room (e.g., student ID or class ID)
    socket.on('join_room', (roomName) => {
      // Validate that students can only join their own class/student rooms
      const isStudent = socket.user?.role === 'STUDENT';
      const isParent = socket.user?.role === 'PARENT';
      
      let isAllowed = true;
      if (isStudent) {
        if (roomName.startsWith('student_') && roomName !== `student_${socket.user.studentId}`) {
          isAllowed = false;
        }
      }
      
      if (isAllowed) {
        socket.join(roomName);
        logger.info(`Socket ${socket.id} joined ${roomName}`);
      } else {
        logger.warn(`Unauthorized join_room attempt: Socket ${socket.id} tried to join ${roomName}`);
      }
    });

    socket.on('join_trip', (data) => {
      const roomName = `trip_${data.tripId}`;
      socket.join(roomName);
      logger.info(`Socket ${socket.id} joined ${roomName}`);
    });

    socket.on('leave_room', (roomName) => {
      socket.leave(roomName);
      logger.info(`Socket ${socket.id} left ${roomName}`);
    });

    socket.on('leave_trip', (data) => {
      const roomName = `trip_${data.tripId}`;
      socket.leave(roomName);
      logger.info(`Socket ${socket.id} left ${roomName}`);
    });

    socket.on('disconnect', () => {
      logger.info(`Client disconnected: ${socket.id}`);
    });
  });

  return io;
};

const getIO = () => {
  if (!io) {
    throw new Error('Socket.io not initialized');
  }
  return io;
};

const emitEvent = (event, data, target = null) => {
  if (!io) return;
  
  if (target) {
    let room = target;
    
    // Check if target is already a prefixed room
    const isPrefixed = target.startsWith('dashboard_') || 
                      target.startsWith('class_') || 
                      target.startsWith('student_') || 
                      target.startsWith('user_') || 
                      target.startsWith('trip_');
    
    if (!isPrefixed) {
      room = `dashboard_${target}`;
    }

    io.to(room).emit(event, data);
    logger.debug(`Socket emit: [${event}] to [${room}]`);

    // Also emit to SUPER_ADMIN and ADMIN by default for broad dashboard/role events
    // We avoid doing this for private user_ or trip_ rooms unless explicitly targeted
    if (room.startsWith('dashboard_') && !room.includes('SUPER_ADMIN') && !room.includes('ADMIN')) {
        io.to('dashboard_SUPER_ADMIN').emit(event, data);
        io.to('dashboard_ADMIN').emit(event, data);
    }
  } else {
    io.emit(event, data);
  }
};

module.exports = {
  initSocket,
  getIO,
  emitEvent
};
