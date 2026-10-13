import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import authRoutes from './routes/auth.routes.js';
import memberRoutes from './routes/members.routes.js';
import planRoutes from './routes/plans.routes.js';
import paymentRoutes from './routes/payments.routes.js';
import checkinRoutes from './routes/checkins.routes.js';
import dashboardRoutes from './routes/dashboard.routes.js';
import notificationRoutes from './routes/notifications.routes.js';
import reportRoutes from './routes/reports.routes.js';
import userRoutes from './routes/users.routes.js';
import expenseRoutes from './routes/expenses.routes.js';
import accountingRoutes from './routes/accounting.routes.js';
import settingsRoutes from './routes/settings.routes.js';
import productsRoutes from './routes/products.routes.js';
import fixedCostsRoutes from './routes/fixed-costs.routes.js';

import { createServer } from 'http';
import { Server } from 'socket.io';

dotenv.config();

const app = express();
const httpServer = createServer(app);

// Allowed origins are configured via env. In development, localhost is allowed.
const allowedOrigins = (process.env.FRONTEND_URL || process.env.CORS_ORIGINS || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

const isOriginAllowed = (origin) => {
  if (!origin) return true; // same-origin / server-to-server / non-browser
  if (allowedOrigins.includes(origin)) return true;
  if (process.env.NODE_ENV !== 'production') {
    return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
  }
  return false;
};

const io = new Server(httpServer, {
  cors: {
    origin: (origin, callback) => {
      if (isOriginAllowed(origin)) return callback(null, true);
      return callback(new Error('Origin not allowed'));
    },
    methods: ['GET', 'POST']
  }
});

const PORT = process.env.PORT || 3001;

// Socket.io Logic
io.on('connection', (socket) => {
  console.log('📱 Dispositivo conectado:', socket.id);

  socket.on('join-scanner-room', (roomId) => {
    if (!roomId || typeof roomId !== 'string') return;
    socket.join(roomId);
    console.log(`🏠 Dispositivo ${socket.id} entrou numa sala`);
  });

  socket.on('barcode-scanned', ({ roomId, code } = {}) => {
    if (!roomId || typeof code !== 'string') return;
    // Never log the full code — only a short, non-reversible hint.
    console.log(`🔒 Código lido na sala ${String(roomId).slice(0, 8)}…`);
    // Broadcast to desktop in the same room. This only transports the code;
    // it never authorizes a check-in on its own.
    socket.to(roomId).emit('remote-barcode', code);
  });

  socket.on('disconnect', () => {
    console.log('❌ Dispositivo desconectado:', socket.id);
  });
});

// Middleware
app.use(cors({
  origin: function(origin, callback) {
    if (isOriginAllowed(origin)) return callback(null, true);
    return callback(new Error('Not allowed by CORS'));
  },
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Cache-Control'],
  credentials: true
}));

// Special middleware for PDF endpoints - ensure headers are set FIRST
app.use('/api/payments/:id/receipt', (req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  res.setHeader('X-Frame-Options', 'ALLOWALL');
  next();
});

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Middleware to set CORS headers for uploads
app.use('/uploads', (req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  if (req.method === 'OPTIONS') {
    res.sendStatus(200);
  } else {
    next();
  }
});

app.use('/uploads', express.static('uploads'));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/members', memberRoutes);
app.use('/api/plans', planRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/checkins', checkinRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/users', userRoutes);
app.use('/api/expenses', expenseRoutes);
app.use('/api/accounting', accountingRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/products', productsRoutes);
app.use('/api/fixed-costs', fixedCostsRoutes);

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', message: 'CrossFit Gym API is running' });
});

// Error handler
app.use((err, req, res, next) => {
  const isErrorObject = err instanceof Error;
  const message = isErrorObject ? err.message : String(err);
  const stack = isErrorObject ? err.stack : undefined;
  
  console.error(`GLOBAL ERROR [${req.method} ${req.url}]:`, isErrorObject ? stack : err);
  
  res.status(500).json({ 
    error: 'Internal Server Error',
    message: message,
    stack: process.env.NODE_ENV === 'development' ? stack : undefined
  });
});

// Export for Vercel
export default app;

if (!process.env.VERCEL) {
  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 Server running on http://0.0.0.0:${PORT}`);
  });
}
