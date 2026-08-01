import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import authRoutes from './routes/auth.routes';
import senderRoutes from './routes/sender.routes';
import emailRoutes from './routes/email.routes';

dotenv.config();

const app = express();

// Configure CORS for production & local development
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow non-browser requests (Postman, curl, server-to-server)
      if (!origin) return callback(null, true);

      const clientUrl = process.env.CLIENT_URL;
      if (clientUrl && (clientUrl === '*' || clientUrl === origin)) {
        return callback(null, true);
      }

      if (
        origin.startsWith('http://localhost:') ||
        origin.startsWith('https://localhost:') ||
        origin.endsWith('.onrender.com')
      ) {
        return callback(null, true);
      }

      callback(null, true);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept'],
  })
);

app.options('*', cors());

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Root Endpoint
app.get('/', (req, res) => {
  res.json({
    name: 'ReachInbox Email Scheduling Engine API',
    status: 'ONLINE',
    version: '1.0.0',
    endpoints: {
      health: '/health',
      auth: '/auth',
      senders: '/senders',
      emails: '/emails',
    },
  });
});

// Silence Chrome DevTools internal probes (.well-known/appspecific/...)
app.get('/.well-known/*', (req, res) => {
  res.status(200).json({ ok: true });
});

// Health Check
app.get('/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date() });
});

// API Routes
app.use('/auth', authRoutes);
app.use('/senders', senderRoutes);
app.use('/emails', emailRoutes);

// Catch-all route handler
app.use('*', (req, res) => {
  res.status(404).json({ error: `Route ${req.originalUrl} not found` });
});

export default app;
