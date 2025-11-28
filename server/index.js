import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import path from 'path';
import chatRouter from './api/chat.js';
import userRouter from '../src/routes/user.routes.js';
import chatbotRouter from '../src/routes/chatbot.routes.js';
import authRouter from '../src/routes/auth.routes.js';
import attendanceRouter from '../src/routes/attendance.routes.ts';
import courseRouter from '../src/routes/course.routes.js';
import notificationRouter from '../src/routes/notification.routes.js';
import scheduleRouter from '../src/routes/schedule.routes.js';
import healthRouter from './health.js';
import { getAvailablePort, getCorsOrigins, logServerStart, handlePortError } from '../config/port-config.js';

const app = express();

// Get available port using configuration helper
const PORT = getAvailablePort(3001);

// CORS configuration with dynamic port support
const corsOptions = {
  origin: function (origin, callback) {
    // Allow requests with no origin (like mobile apps or curl requests)
    if (!origin) return callback(null, true);
    
    const allowedOrigins = getCorsOrigins(PORT);
    
    if (allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      console.warn(`CORS: Origin ${origin} not allowed`);
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
};

app.use(cors(corsOptions));
app.use(express.json());
app.use(morgan('dev'));

// Serve static files from uploads directory
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

// Health check routes
app.use('/health', healthRouter);

// API routes
app.use('/api', chatRouter);
// Temporary debug ping for chat
app.get('/api/chat/ping', (req, res) => res.json({ ok: true }));

// Temporary: list registered routes for debugging
try {
  const list = [];
  app._router?.stack?.forEach(r => r.route && list.push((Object.keys(r.route.methods)[0] || '').toUpperCase() + ' ' + r.route.path));
  console.log('Routes:', list);
} catch {}
app.use('/api/users', userRouter);
app.use('/api/chatbot', chatbotRouter);
app.use('/api/auth', authRouter);
app.use('/api/attendance', attendanceRouter);
app.use('/api/courses', courseRouter);
app.use('/api/notifications', notificationRouter);
app.use('/api/schedule', scheduleRouter);

// Start server with error handling
const server = app.listen(PORT, () => {
  logServerStart(PORT);
  console.log('');
  console.log('📋 Available endpoints:');
  console.log('  POST /api/chatbot/message - Send message and get AI response');
  console.log('  GET  /api/chatbot/sessions - Get user chat sessions');
  console.log('  GET  /api/chatbot/history/:sessionId - Get chat history');
  console.log('  GET  /api/chatbot/suggestions - Get quick suggestions');
  console.log('  GET  /api/chatbot/faq - Get FAQ items');
  console.log('  POST /api/chatbot/feedback - Track user feedback');
  console.log('  GET  /api/chatbot/stats - Get chatbot statistics (Admin)');
  console.log('  GET  /api/chatbot/metrics - Get chatbot metrics (Admin)');
});

// Handle server errors
server.on('error', (error) => {
  handlePortError(error, PORT);
  process.exit(1);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('🛑 SIGTERM received, shutting down gracefully');
  server.close(() => {
    console.log('✅ Server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('🛑 SIGINT received, shutting down gracefully');
  server.close(() => {
    console.log('✅ Server closed');
    process.exit(0);
  });
});


