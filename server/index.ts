import express from 'express';
import cors from 'cors';
import path from 'path';
import { initDatabase } from './database';
import declarationsRouter from './routes/declarations';
import adminRouter from './routes/admin';
import exportRouter from './routes/export';

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Initialize database
initDatabase();

// API Routes
app.use('/api/declarations', declarationsRouter);
app.use('/api/admin', adminRouter);
app.use('/api/export', exportRouter);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Serwer uruchomiony na http://localhost:${PORT}`);
  console.log(`📋 Panel admina: http://localhost:3000/admin`);
  console.log(`📱 Formularz pracownika: http://localhost:3000`);
});
