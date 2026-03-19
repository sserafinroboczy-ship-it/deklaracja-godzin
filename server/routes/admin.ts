import { Router, Request, Response } from 'express';
import { getDb, hashPin, generateToken } from '../database';

const router = Router();

// Logowanie administratora (PIN)
router.post('/login', (req: Request, res: Response) => {
  try {
    const db = getDb();
    const { pin } = req.body;

    if (!pin) {
      return res.status(400).json({ error: 'PIN jest wymagany' });
    }

    const settings = db.prepare('SELECT * FROM admin_settings WHERE id = 1').get() as any;
    
    if (!settings) {
      return res.status(500).json({ error: 'Brak konfiguracji administratora' });
    }

    const pinHash = hashPin(pin);
    
    if (pinHash !== settings.admin_pin_hash) {
      return res.status(401).json({ error: 'Nieprawidłowy PIN' });
    }

    // Generuj token sesji (ważny 24h)
    const token = generateToken();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    
    db.prepare('INSERT INTO admin_sessions (token, expires_at) VALUES (?, ?)').run(token, expiresAt);

    // Usuń wygasłe sesje
    db.prepare('DELETE FROM admin_sessions WHERE expires_at < datetime("now")').run();

    res.json({ token, expiresAt });
  } catch (error: any) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Błąd logowania' });
  }
});

// Wylogowanie
router.post('/logout', (req: Request, res: Response) => {
  try {
    const db = getDb();
    const token = req.headers.authorization?.replace('Bearer ', '');

    if (token) {
      db.prepare('DELETE FROM admin_sessions WHERE token = ?').run(token);
    }

    res.json({ message: 'Wylogowano' });
  } catch (error: any) {
    console.error('Logout error:', error);
    res.status(500).json({ error: 'Błąd wylogowania' });
  }
});

// Weryfikacja sesji
router.get('/verify', (req: Request, res: Response) => {
  try {
    const db = getDb();
    const token = req.headers.authorization?.replace('Bearer ', '');

    if (!token) {
      return res.status(401).json({ valid: false });
    }

    const session = db.prepare(`
      SELECT * FROM admin_sessions 
      WHERE token = ? AND expires_at > datetime('now')
    `).get(token);

    if (!session) {
      return res.status(401).json({ valid: false });
    }

    res.json({ valid: true });
  } catch (error: any) {
    console.error('Verify error:', error);
    res.status(500).json({ valid: false });
  }
});

// Zmiana PIN-u
router.post('/change-pin', (req: Request, res: Response) => {
  try {
    const db = getDb();
    const token = req.headers.authorization?.replace('Bearer ', '');
    const { currentPin, newPin } = req.body;

    // Weryfikuj sesję
    const session = db.prepare(`
      SELECT * FROM admin_sessions 
      WHERE token = ? AND expires_at > datetime('now')
    `).get(token);

    if (!session) {
      return res.status(401).json({ error: 'Brak autoryzacji' });
    }

    if (!currentPin || !newPin) {
      return res.status(400).json({ error: 'Wymagany obecny i nowy PIN' });
    }

    if (newPin.length < 4) {
      return res.status(400).json({ error: 'PIN musi mieć minimum 4 znaki' });
    }

    const settings = db.prepare('SELECT * FROM admin_settings WHERE id = 1').get() as any;
    
    if (hashPin(currentPin) !== settings.admin_pin_hash) {
      return res.status(401).json({ error: 'Nieprawidłowy obecny PIN' });
    }

    const newPinHash = hashPin(newPin);
    db.prepare('UPDATE admin_settings SET admin_pin_hash = ? WHERE id = 1').run(newPinHash);

    res.json({ message: 'PIN zmieniony pomyślnie' });
  } catch (error: any) {
    console.error('Change PIN error:', error);
    res.status(500).json({ error: 'Błąd zmiany PIN-u' });
  }
});

// Statystyki
router.get('/stats', (req: Request, res: Response) => {
  try {
    const db = getDb();
    const token = req.headers.authorization?.replace('Bearer ', '');

    // Weryfikuj sesję
    const session = db.prepare(`
      SELECT * FROM admin_sessions 
      WHERE token = ? AND expires_at > datetime('now')
    `).get(token);

    if (!session) {
      return res.status(401).json({ error: 'Brak autoryzacji' });
    }

    const totalDeclarations = db.prepare('SELECT COUNT(*) as count FROM declarations WHERE is_deleted = 0').get() as any;
    const thisMonth = new Date().toISOString().slice(0, 7);
    const monthDeclarations = db.prepare('SELECT COUNT(*) as count FROM declarations WHERE is_deleted = 0 AND month = ?').get(thisMonth) as any;
    const uniqueWorkers = db.prepare('SELECT COUNT(DISTINCT worker_id) as count FROM declarations WHERE is_deleted = 0').get() as any;

    res.json({
      totalDeclarations: totalDeclarations.count,
      monthDeclarations: monthDeclarations.count,
      uniqueWorkers: uniqueWorkers.count,
      currentMonth: thisMonth
    });
  } catch (error: any) {
    console.error('Stats error:', error);
    res.status(500).json({ error: 'Błąd pobierania statystyk' });
  }
});

export default router;
