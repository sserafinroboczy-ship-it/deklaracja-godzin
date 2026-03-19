import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import * as storage from './storage.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3002;

// Middleware
app.use(cors());
app.use(express.json());

// Serve static files in production
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(__dirname, '..', 'dist')));
}

// ============ DECLARATIONS API ============

app.get('/api/declarations', (req, res) => {
  try {
    const month = req.query.month as string | undefined;
    const declarations = storage.getAllDeclarations(month);
    res.json(declarations);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/declarations', (req, res) => {
  try {
    const { workerName, workerNumber, month, days, totalHours } = req.body;
    if (!workerName || !workerNumber || !month || !days) {
      return res.status(400).json({ error: 'Brakujące dane' });
    }
    const declaration = storage.addDeclaration({ workerName, workerNumber, month, days, totalHours });
    res.status(201).json(declaration);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/declarations/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const success = storage.deleteDeclaration(id);
    if (!success) {
      return res.status(404).json({ error: 'Nie znaleziono deklaracji' });
    }
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/declarations/:id/history', (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const history = storage.getDeclarationHistory(id);
    res.json(history);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/declarations/restore/:historyId', (req, res) => {
  try {
    const historyId = parseInt(req.params.historyId);
    const declaration = storage.restoreDeclaration(historyId);
    if (!declaration) {
      return res.status(404).json({ error: 'Nie znaleziono wpisu historii' });
    }
    res.json(declaration);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// ============ ADMIN API ============

app.post('/api/admin/login', (req, res) => {
  try {
    const { pin } = req.body;
    if (!pin) {
      return res.status(400).json({ error: 'PIN jest wymagany' });
    }
    const token = storage.verifyPin(pin);
    if (!token) {
      return res.status(401).json({ error: 'Nieprawidłowy PIN' });
    }
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    res.json({ token, expiresAt });
  } catch (error: any) {
    res.status(500).json({ error: 'Błąd logowania' });
  }
});

app.post('/api/admin/logout', (req, res) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');
    if (token) {
      storage.removeToken(token);
    }
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/admin/verify', (req, res) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');
    if (!token) {
      return res.status(401).json({ valid: false });
    }
    const valid = storage.verifyToken(token);
    res.json({ valid });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/admin/change-pin', (req, res) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');
    if (!token || !storage.verifyToken(token)) {
      return res.status(401).json({ error: 'Brak autoryzacji' });
    }
    const { currentPin, newPin } = req.body;
    if (!currentPin || !newPin || newPin.length < 4) {
      return res.status(400).json({ error: 'Nowy PIN musi mieć minimum 4 znaki' });
    }
    const success = storage.changePin(currentPin, newPin);
    if (!success) {
      return res.status(401).json({ error: 'Nieprawidłowy obecny PIN' });
    }
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/admin/stats', (req, res) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');
    if (!token || !storage.verifyToken(token)) {
      return res.status(401).json({ error: 'Brak autoryzacji' });
    }
    const stats = storage.getStats();
    res.json(stats);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// ============ EXPORT API ============

app.get('/api/export/csv', (req, res) => {
  try {
    const month = req.query.month as string | undefined;
    const declarations = storage.getExportData(month);
    
    // BOM for Excel UTF-8
    const BOM = '\uFEFF';
    const headers = ['ID', 'Imię i nazwisko', 'Numer pracownika', 'Miesiąc', 'Suma godzin', 'Data utworzenia', 'Dni'];
    
    const rows = declarations.map(d => {
      const days = JSON.parse(d.days);
      const daysStr = days.map((day: any) => `${day.day}:${day.hours}h`).join('; ');
      return [
        d.id,
        `"${d.workerName}"`,
        `"${d.workerNumber}"`,
        d.month,
        d.totalHours,
        d.createdAt.split('T')[0],
        `"${daysStr}"`
      ].join(';');
    });
    
    const csv = BOM + headers.join(';') + '\n' + rows.join('\n');
    
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="deklaracje_${month || 'wszystkie'}.csv"`);
    res.send(csv);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// SPA fallback for production
if (process.env.NODE_ENV === 'production') {
  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'dist', 'index.html'));
  });
}

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Serwer uruchomiony na porcie ${PORT}`);
});
