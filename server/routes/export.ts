import { Router, Request, Response } from 'express';
import { getDb } from '../database';

const router = Router();

// Eksport do CSV (kompatybilny z Excel)
router.get('/csv', (req: Request, res: Response) => {
  try {
    const db = getDb();
    const { month } = req.query;

    let declarations: any[];
    if (month) {
      declarations = db.prepare(`
        SELECT * FROM declarations 
        WHERE is_deleted = 0 AND month = ?
        ORDER BY created_at DESC
      `).all(month);
    } else {
      declarations = db.prepare(`
        SELECT * FROM declarations 
        WHERE is_deleted = 0
        ORDER BY created_at DESC
      `).all();
    }

    if (declarations.length === 0) {
      return res.status(404).json({ error: 'Brak deklaracji do eksportu' });
    }

    // Buduj nagłówki CSV
    const maxDays = 31;
    const headers = ['Imię i Nazwisko', 'Numer pracowniczy', 'Miesiąc', 'Suma Godzin', 'Data złożenia'];
    for (let i = 1; i <= maxDays; i++) {
      headers.push(`Dzień ${i} (Godziny)`);
      headers.push(`Dzień ${i} (Uwagi)`);
    }

    // Buduj wiersze
    const rows = declarations.map(dec => {
      const days = typeof dec.days === 'string' ? JSON.parse(dec.days) : dec.days;
      const row = [
        `"${dec.worker_name}"`,
        `"${dec.worker_id}"`,
        `"${dec.month}"`,
        `"${String(dec.total_hours).replace('.', ',')}"`,
        `"${dec.created_at || ''}"`
      ];

      // Mapa dni
      const daysMap = new Map();
      if (Array.isArray(days)) {
        days.forEach((d: any) => {
          daysMap.set(d.day, d);
        });
      }

      for (let i = 1; i <= maxDays; i++) {
        const dayData = daysMap.get(i);
        if (dayData) {
          row.push(`"${dayData.hours || ''}"`);
          row.push(`"${dayData.note || ''}"`);
        } else {
          row.push('""');
          row.push('""');
        }
      }
      return row.join(';');
    });

    const csvContent = [headers.join(';'), ...rows].join('\n');
    
    // BOM dla UTF-8 w Excel
    const bom = '\uFEFF';
    const filename = month ? `deklaracje_${month}.csv` : 'deklaracje_wszystkie.csv';

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(bom + csvContent);
  } catch (error: any) {
    console.error('Export CSV error:', error);
    res.status(500).json({ error: 'Błąd eksportu' });
  }
});

// Eksport do JSON (backup)
router.get('/json', (req: Request, res: Response) => {
  try {
    const db = getDb();
    const { month, includeHistory } = req.query;

    let declarations: any[];
    if (month) {
      declarations = db.prepare(`
        SELECT * FROM declarations 
        WHERE is_deleted = 0 AND month = ?
        ORDER BY created_at DESC
      `).all(month);
    } else {
      declarations = db.prepare(`
        SELECT * FROM declarations 
        WHERE is_deleted = 0
        ORDER BY created_at DESC
      `).all();
    }

    const parsed = declarations.map(dec => ({
      ...dec,
      days: typeof dec.days === 'string' ? JSON.parse(dec.days) : dec.days
    }));

    let history: any[] = [];
    if (includeHistory === 'true') {
      history = db.prepare('SELECT * FROM declaration_history ORDER BY changed_at DESC').all();
      history = history.map(h => ({
        ...h,
        days: typeof h.days === 'string' ? JSON.parse(h.days) : h.days
      }));
    }

    const filename = month ? `backup_${month}.json` : 'backup_wszystkie.json';

    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.json({
      exportDate: new Date().toISOString(),
      declarations: parsed,
      history: includeHistory === 'true' ? history : undefined
    });
  } catch (error: any) {
    console.error('Export JSON error:', error);
    res.status(500).json({ error: 'Błąd eksportu' });
  }
});

export default router;
