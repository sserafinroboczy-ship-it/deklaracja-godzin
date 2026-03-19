import { Router, Request, Response } from 'express';
import { getDb } from '../database';

const router = Router();

interface DayEntry {
  day: number;
  hours: string;
  note: string;
}

interface DeclarationBody {
  workerName: string;
  workerId: string;
  month: string;
  days: DayEntry[];
  totalHours: number;
}

// Pobierz wszystkie deklaracje (dla admina)
router.get('/', (req: Request, res: Response) => {
  try {
    const db = getDb();
    const { month } = req.query;
    
    let stmt;
    if (month) {
      stmt = db.prepare(`
        SELECT * FROM declarations 
        WHERE is_deleted = 0 AND month = ?
        ORDER BY created_at DESC
      `);
      const declarations = stmt.all(month);
      res.json(declarations.map(parseDeclaration));
    } else {
      stmt = db.prepare(`
        SELECT * FROM declarations 
        WHERE is_deleted = 0
        ORDER BY created_at DESC
      `);
      const declarations = stmt.all();
      res.json(declarations.map(parseDeclaration));
    }
  } catch (error: any) {
    console.error('Error fetching declarations:', error);
    res.status(500).json({ error: 'Błąd pobierania deklaracji' });
  }
});

// Pobierz pojedynczą deklarację
router.get('/:id', (req: Request, res: Response) => {
  try {
    const db = getDb();
    const stmt = db.prepare('SELECT * FROM declarations WHERE id = ? AND is_deleted = 0');
    const declaration = stmt.get(req.params.id);
    
    if (!declaration) {
      return res.status(404).json({ error: 'Deklaracja nie znaleziona' });
    }
    
    res.json(parseDeclaration(declaration));
  } catch (error: any) {
    console.error('Error fetching declaration:', error);
    res.status(500).json({ error: 'Błąd pobierania deklaracji' });
  }
});

// Dodaj nową deklarację (dla pracownika)
router.post('/', (req: Request, res: Response) => {
  try {
    const db = getDb();
    const { workerName, workerId, month, days, totalHours }: DeclarationBody = req.body;

    // Walidacja
    if (!workerName?.trim() || !workerId?.trim() || !month || !days || totalHours === undefined) {
      return res.status(400).json({ error: 'Brakujące wymagane pola' });
    }

    const daysJson = JSON.stringify(days);
    
    const stmt = db.prepare(`
      INSERT INTO declarations (worker_name, worker_id, month, days, total_hours)
      VALUES (?, ?, ?, ?, ?)
    `);
    
    const result = stmt.run(workerName.trim(), workerId.trim(), month, daysJson, totalHours);
    
    // Zapisz w historii
    const historyStmt = db.prepare(`
      INSERT INTO declaration_history (declaration_id, worker_name, worker_id, month, days, total_hours, action)
      VALUES (?, ?, ?, ?, ?, ?, 'CREATE')
    `);
    historyStmt.run(result.lastInsertRowid, workerName.trim(), workerId.trim(), month, daysJson, totalHours);

    res.status(201).json({ 
      id: result.lastInsertRowid,
      message: 'Deklaracja zapisana pomyślnie' 
    });
  } catch (error: any) {
    console.error('Error creating declaration:', error);
    res.status(500).json({ error: 'Błąd zapisywania deklaracji' });
  }
});

// Aktualizuj deklarację (dla admina)
router.put('/:id', (req: Request, res: Response) => {
  try {
    const db = getDb();
    const { workerName, workerId, month, days, totalHours }: DeclarationBody = req.body;
    const { id } = req.params;

    const daysJson = JSON.stringify(days);
    
    const stmt = db.prepare(`
      UPDATE declarations 
      SET worker_name = ?, worker_id = ?, month = ?, days = ?, total_hours = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ? AND is_deleted = 0
    `);
    
    const result = stmt.run(workerName.trim(), workerId.trim(), month, daysJson, totalHours, id);
    
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Deklaracja nie znaleziona' });
    }

    // Zapisz w historii
    const historyStmt = db.prepare(`
      INSERT INTO declaration_history (declaration_id, worker_name, worker_id, month, days, total_hours, action, changed_by)
      VALUES (?, ?, ?, ?, ?, ?, 'UPDATE', 'admin')
    `);
    historyStmt.run(id, workerName.trim(), workerId.trim(), month, daysJson, totalHours);

    res.json({ message: 'Deklaracja zaktualizowana' });
  } catch (error: any) {
    console.error('Error updating declaration:', error);
    res.status(500).json({ error: 'Błąd aktualizacji deklaracji' });
  }
});

// Usuń deklarację (soft delete)
router.delete('/:id', (req: Request, res: Response) => {
  try {
    const db = getDb();
    const { id } = req.params;

    // Pobierz dane przed usunięciem dla historii
    const existing = db.prepare('SELECT * FROM declarations WHERE id = ?').get(id) as any;
    
    if (!existing) {
      return res.status(404).json({ error: 'Deklaracja nie znaleziona' });
    }

    const stmt = db.prepare('UPDATE declarations SET is_deleted = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?');
    stmt.run(id);

    // Zapisz w historii
    const historyStmt = db.prepare(`
      INSERT INTO declaration_history (declaration_id, worker_name, worker_id, month, days, total_hours, action, changed_by)
      VALUES (?, ?, ?, ?, ?, ?, 'DELETE', 'admin')
    `);
    historyStmt.run(id, existing.worker_name, existing.worker_id, existing.month, existing.days, existing.total_hours);

    res.json({ message: 'Deklaracja usunięta' });
  } catch (error: any) {
    console.error('Error deleting declaration:', error);
    res.status(500).json({ error: 'Błąd usuwania deklaracji' });
  }
});

// Pobierz historię zmian deklaracji
router.get('/:id/history', (req: Request, res: Response) => {
  try {
    const db = getDb();
    const stmt = db.prepare(`
      SELECT * FROM declaration_history 
      WHERE declaration_id = ?
      ORDER BY changed_at DESC
    `);
    const history = stmt.all(req.params.id);
    res.json(history.map(parseDeclaration));
  } catch (error: any) {
    console.error('Error fetching history:', error);
    res.status(500).json({ error: 'Błąd pobierania historii' });
  }
});

// Przywróć wersję z historii
router.post('/:id/restore/:historyId', (req: Request, res: Response) => {
  try {
    const db = getDb();
    const { id, historyId } = req.params;

    const historyEntry = db.prepare('SELECT * FROM declaration_history WHERE id = ?').get(historyId) as any;
    
    if (!historyEntry || historyEntry.declaration_id !== parseInt(id)) {
      return res.status(404).json({ error: 'Wpis historii nie znaleziony' });
    }

    const stmt = db.prepare(`
      UPDATE declarations 
      SET worker_name = ?, worker_id = ?, month = ?, days = ?, total_hours = ?, updated_at = CURRENT_TIMESTAMP, is_deleted = 0
      WHERE id = ?
    `);
    
    stmt.run(historyEntry.worker_name, historyEntry.worker_id, historyEntry.month, historyEntry.days, historyEntry.total_hours, id);

    // Zapisz w historii
    const newHistoryStmt = db.prepare(`
      INSERT INTO declaration_history (declaration_id, worker_name, worker_id, month, days, total_hours, action, changed_by)
      VALUES (?, ?, ?, ?, ?, ?, 'RESTORE', 'admin')
    `);
    newHistoryStmt.run(id, historyEntry.worker_name, historyEntry.worker_id, historyEntry.month, historyEntry.days, historyEntry.total_hours);

    res.json({ message: 'Deklaracja przywrócona' });
  } catch (error: any) {
    console.error('Error restoring declaration:', error);
    res.status(500).json({ error: 'Błąd przywracania deklaracji' });
  }
});

function parseDeclaration(row: any) {
  return {
    ...row,
    days: typeof row.days === 'string' ? JSON.parse(row.days) : row.days,
    workerName: row.worker_name,
    workerId: row.worker_id,
    totalHours: row.total_hours,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    changedAt: row.changed_at,
    changedBy: row.changed_by,
    isDeleted: row.is_deleted
  };
}

export default router;
