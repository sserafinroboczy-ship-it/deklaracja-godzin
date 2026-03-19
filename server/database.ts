import Database from 'better-sqlite3';
import path from 'path';
import crypto from 'crypto';

const DB_PATH = path.join(__dirname, '..', 'data', 'declarations.db');

let db: Database.Database;

export function getDb(): Database.Database {
  if (!db) {
    db = new Database(DB_PATH);
    db.pragma('journal_mode = WAL');
  }
  return db;
}

export function initDatabase(): void {
  const database = getDb();

  // Tabela deklaracji
  database.exec(`
    CREATE TABLE IF NOT EXISTS declarations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      worker_name TEXT NOT NULL,
      worker_id TEXT NOT NULL,
      month TEXT NOT NULL,
      days TEXT NOT NULL,
      total_hours REAL NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      is_deleted INTEGER DEFAULT 0
    )
  `);

  // Tabela historii zmian deklaracji
  database.exec(`
    CREATE TABLE IF NOT EXISTS declaration_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      declaration_id INTEGER NOT NULL,
      worker_name TEXT NOT NULL,
      worker_id TEXT NOT NULL,
      month TEXT NOT NULL,
      days TEXT NOT NULL,
      total_hours REAL NOT NULL,
      action TEXT NOT NULL,
      changed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      changed_by TEXT,
      FOREIGN KEY (declaration_id) REFERENCES declarations(id)
    )
  `);

  // Tabela ustawień administratora
  database.exec(`
    CREATE TABLE IF NOT EXISTS admin_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      admin_pin_hash TEXT NOT NULL,
      app_name TEXT DEFAULT 'Deklaracja Godzin Pracy',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Tabela sesji administratora
  database.exec(`
    CREATE TABLE IF NOT EXISTS admin_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      token TEXT UNIQUE NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      expires_at DATETIME NOT NULL
    )
  `);

  // Ustaw domyślny PIN jeśli nie istnieje (domyślnie: 1234)
  const settings = database.prepare('SELECT * FROM admin_settings WHERE id = 1').get();
  if (!settings) {
    const defaultPin = '1234';
    const pinHash = hashPin(defaultPin);
    database.prepare('INSERT INTO admin_settings (id, admin_pin_hash) VALUES (1, ?)').run(pinHash);
    console.log('📌 Domyślny PIN administratora: 1234 (zmień go w panelu admina!)');
  }

  console.log('✅ Baza danych zainicjalizowana');
}

export function hashPin(pin: string): string {
  return crypto.createHash('sha256').update(pin).digest('hex');
}

export function generateToken(): string {
  return crypto.randomBytes(32).toString('hex');
}
