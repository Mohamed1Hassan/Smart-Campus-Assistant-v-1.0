import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import dotenv from 'dotenv';
import { createServer } from 'http';
import swaggerUi from 'swagger-ui-express';
import { swaggerSpec } from '../src/config/swagger.js';
import chatRouter from './api/chat.js';
import authRouter from '../src/routes/auth.routes.js';
import userRouter from '../src/routes/user.routes.js';
import courseRouter from '../src/routes/course.routes.ts';
import scheduleRouter from '../src/routes/schedule.routes.js';
import attendanceRouter from '../src/routes/attendance.routes.ts';
import notificationRouter from '../src/routes/notification.routes.js';
import materialRouter from '../src/routes/material.routes.ts';
import { SocketService } from '../src/services/socket.service.js';
import { initializeNotificationController } from '../src/controllers/notification.controller.js';
import { setAttendanceSocketService } from '../src/routes/attendance.routes.ts';
import { envConfig } from '../config/environment.js';
import logger from '../src/utils/logger.js';

// Load environment variables
dotenv.config();

const app = express();
const PORT = envConfig.server.port;

// Create HTTP server for Socket.io
const httpServer = createServer(app);

// Middleware
app.use(helmet()); // Security headers
app.use(cors({
  origin: envConfig.cors.allowedOrigins,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());
app.use(morgan(envConfig.server.nodeEnv === 'production' ? 'combined' : 'dev'));

// Serve static files from uploads directory
app.use('/uploads', express.static('uploads'));

// Security headers
app.use((req, res, next) => {
  res.header('X-Content-Type-Options', 'nosniff');
  res.header('X-Frame-Options', 'DENY');
  res.header('X-XSS-Protection', '1; mode=block');
  res.header('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Initialize Socket.io service
const socketService = new SocketService(httpServer);

// Initialize notification controller with socket service
initializeNotificationController(socketService);

// Initialize attendance routes with socket service for real-time notifications
setAttendanceSocketService(socketService);

// API Documentation
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// Routes
app.use('/api/auth', authRouter);
app.use('/api/users', userRouter);
app.use('/api/courses', courseRouter);
app.use('/api/schedule', scheduleRouter);
app.use('/api/attendance', attendanceRouter);
app.use('/api/notifications', notificationRouter);
app.use('/api/materials', materialRouter);
app.use('/api', chatRouter);

// Temporary debug ping for chat
app.get('/api/chat/ping', (req, res) => res.json({ ok: true }));

// List registered routes for debugging (only if DEBUG_ROUTES=true)
if (process.env.DEBUG_ROUTES === 'true') {
  try {
    const list: string[] = [];
    // @ts-ignore
    app._router?.stack?.forEach((r: any) => r.route && list.push(`${Object.keys(r.route.methods)[0].toUpperCase()} ${r.route.path}`));
    logger.info('📋 Registered Routes:', list);
  } catch { }
}

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    ok: true,
    timestamp: new Date().toISOString(),
    environment: envConfig.server.nodeEnv,
    version: '1.0.0'
  });
});

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    message: 'Smart Campus Assistant API',
    version: '1.0.0',
    endpoints: {
      auth: '/api/auth',
      users: '/api/users',
      courses: '/api/courses',
      schedule: '/api/schedule',
      attendance: '/api/attendance',
      notifications: '/api/notifications',
      chat: '/api',
      health: '/health'
    },
    documentation: 'https://github.com/your-repo/docs'
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    message: 'Endpoint not found',
    path: req.originalUrl,
    method: req.method
  });
});

// Global error handler
app.use((error: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  logger.error('Global error handler:', error);

  res.status(error.status || 500).json({
    success: false,
    message: error.message || 'Internal server error',
    ...(envConfig.server.nodeEnv === 'development' && { stack: error.stack })
  });
});

// Start server
if (process.env.NODE_ENV !== 'test') {
  httpServer.listen(PORT, '0.0.0.0', () => {
    logger.info(`🚀 Smart Campus Assistant API server listening on http://0.0.0.0:${PORT}`);
    logger.info(`📊 Environment: ${envConfig.server.nodeEnv}`);
    logger.info(`🔐 JWT Secret configured: ${envConfig.jwt.secret ? 'Yes' : 'No'}`);
    logger.info(`🌐 CORS Origins: ${envConfig.cors.allowedOrigins.join(', ')}`);
    logger.info(`🔌 Socket.io server initialized`);
    logger.info(`📝 Available endpoints:`);
    logger.info(`   - Authentication: http://localhost:${PORT}/api/auth`);
    logger.info(`   - User Management: http://localhost:${PORT}/api/users`);
    logger.info(`   - Course Management: http://localhost:${PORT}/api/courses`);
    logger.info(`   - Schedule Management: http://localhost:${PORT}/api/schedule`);
    logger.info(`   - Attendance Management: http://localhost:${PORT}/api/attendance`);
    logger.info(`   - Notification Management: http://localhost:${PORT}/api/notifications`);
    logger.info(`   - Chat API: http://localhost:${PORT}/api`);
    logger.info(`   - Health Check: http://localhost:${PORT}/health`);
    logger.info(`🌍 Network access: http://192.168.1.4:${PORT}`);
  });
}

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM received. Shutting down gracefully...');
  socketService.cleanup();
  httpServer.close(() => {
    logger.info('HTTP server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  logger.info('SIGINT received. Shutting down gracefully...');
  socketService.cleanup();
  httpServer.close(() => {
    logger.info('HTTP server closed');
    process.exit(0);
  });
});

export default app;
