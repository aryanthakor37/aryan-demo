const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const Notification = require('../models/Notification');
const User = require('../models/User');

class SocketManager {
  constructor() {
    this.io = null;
    this.userSockets = new Map(); // Map userId -> Set(socketIds)
  }

  /**
   * Initializes the Socket.IO server on top of the HTTP server.
   */
  init(server) {
    this.io = new Server(server, {
      cors: {
        origin: process.env.FRONTEND_URL || 'http://localhost:5173',
        methods: ['GET', 'POST'],
        credentials: true
      }
    });

    // Authenticate sockets via handshake query token or cookie
    this.io.use((socket, next) => {
      try {
        // Simple auth check. In a real app, you might parse cookies or headers.
        const token = socket.handshake.auth.token;
        if (!token) return next(new Error('Authentication error'));
        
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        socket.userId = decoded._id || decoded.id;
        socket.userRole = decoded.role;
        next();
      } catch (err) {
        next(new Error('Authentication error'));
      }
    });

    this.io.on('connection', (socket) => {
      const userId = socket.userId;

      if (!this.userSockets.has(userId)) {
        this.userSockets.set(userId, new Set());
      }
      this.userSockets.get(userId).add(socket.id);

      // Join admin sockets to 'admins' room for live logs streaming
      if (socket.userRole === 'admin') {
        socket.join('admins');
      }

      // Every authenticated user joins their own user room
      socket.join(`user:${userId}`);

      // Emit current online count to all
      this.io.emit('online_count', this.userSockets.size);

      socket.on('disconnect', () => {
        const userSet = this.userSockets.get(userId);
        if (userSet) {
          userSet.delete(socket.id);
          if (userSet.size === 0) {
            this.userSockets.delete(userId);
          }
        }
        this.io.emit('online_count', this.userSockets.size);
      });
    });
  }

  /**
   * Broadcasts a live audit log entry to ALL connected users (live feed panel)
   * and separately to admin-only server_log room.
   */
  logServerAction(action, details, severity = 'info') {
    try {
      const logEntry = {
        id: Date.now() + Math.random().toString(36).substring(2, 7),
        timestamp: new Date().toLocaleTimeString(),
        isoTime: new Date().toISOString(),
        action,
        details,
        severity
      };

      if (this.io) {
        // Admin-only detailed logs
        this.io.to('admins').emit('server_log', logEntry);
        // All-users live feed
        this.io.emit('live_feed', logEntry);
      }

      // Also write to standard console
      console.log(`[AUDIT_LOG] [${severity.toUpperCase()}] ${action}: ${details}`);
    } catch (err) {
      console.error('SocketManager: Failed to broadcast server action log', err.message);
    }
  }

  /**
   * Pushes a real-time notification to a specific user and saves it to DB.
   */
  async notifyUser(userId, title, message, type, link = null) {
    try {
      // 1. Save to DB
      const notification = await Notification.create({
        userId,
        title,
        message,
        type,
        link
      });

      // 2. Emit if online
      if (this.io && this.userSockets.has(userId.toString())) {
        const sockets = this.userSockets.get(userId.toString());
        for (let socketId of sockets) {
          this.io.to(socketId).emit('new_notification', notification);
        }
      }
    } catch (err) {
      console.error('SocketManager: Failed to emit notification', err.message);
    }
  }

  /**
   * Pushes an alert to all admins.
   */
  async notifyAdmins(title, message, type, link = null) {
    try {
      const admins = await User.find({ role: 'admin' }).select('_id');
      for (const admin of admins) {
        await this.notifyUser(admin._id, title, message, type, link);
      }
    } catch (err) {
      console.error('SocketManager: Failed to notify admins', err.message);
    }
  }
}

// Export a singleton instance
module.exports = new SocketManager();
