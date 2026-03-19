import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.join(__dirname, '..', 'data');
const DATA_FILE = path.join(DATA_DIR, 'data.json');

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

interface Declaration {
  id: number;
  workerName: string;
  workerNumber: string;
  month: string;
  days: string;
  totalHours: number;
  createdAt: string;
  updatedAt: string;
  isDeleted: boolean;
}

interface HistoryEntry {
  id: number;
  declarationId: number;
  workerName: string;
  workerNumber: string;
  month: string;
  days: string;
  totalHours: number;
  action: string;
  changedAt: string;
}

interface Session {
  token: string;
  expiresAt: string;
}

interface DataStore {
  declarations: Declaration[];
  history: HistoryEntry[];
  sessions: Session[];
  adminPinHash: string;
  nextDeclarationId: number;
  nextHistoryId: number;
}

const DEFAULT_PIN = '1234';

function hashPin(pin: string): string {
  return crypto.createHash('sha256').update(pin).digest('hex');
}

function generateToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

function loadData(): DataStore {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf-8');
      return JSON.parse(raw);
    }
  } catch (e) {
    console.error('Error loading data:', e);
  }
  
  // Default data
  const defaultData: DataStore = {
    declarations: [],
    history: [],
    sessions: [],
    adminPinHash: hashPin(DEFAULT_PIN),
    nextDeclarationId: 1,
    nextHistoryId: 1
  };
  saveData(defaultData);
  console.log('📌 Domyślny PIN administratora: 1234');
  return defaultData;
}

function saveData(data: DataStore): void {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

// Initialize
let store = loadData();

// Declarations
export function getAllDeclarations(month?: string): Declaration[] {
  let declarations = store.declarations.filter(d => !d.isDeleted);
  if (month) {
    declarations = declarations.filter(d => d.month === month);
  }
  return declarations.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export function addDeclaration(data: { workerName: string; workerNumber: string; month: string; days: any[]; totalHours: number }): Declaration {
  const now = new Date().toISOString();
  const declaration: Declaration = {
    id: store.nextDeclarationId++,
    workerName: data.workerName,
    workerNumber: data.workerNumber,
    month: data.month,
    days: JSON.stringify(data.days),
    totalHours: data.totalHours,
    createdAt: now,
    updatedAt: now,
    isDeleted: false
  };
  
  store.declarations.push(declaration);
  
  // Add to history
  addHistory(declaration, 'create');
  
  saveData(store);
  return declaration;
}

export function deleteDeclaration(id: number): boolean {
  const declaration = store.declarations.find(d => d.id === id);
  if (!declaration) return false;
  
  addHistory(declaration, 'delete');
  declaration.isDeleted = true;
  declaration.updatedAt = new Date().toISOString();
  
  saveData(store);
  return true;
}

export function restoreDeclaration(historyId: number): Declaration | null {
  const historyEntry = store.history.find(h => h.id === historyId);
  if (!historyEntry) return null;
  
  const now = new Date().toISOString();
  const declaration: Declaration = {
    id: store.nextDeclarationId++,
    workerName: historyEntry.workerName,
    workerNumber: historyEntry.workerNumber,
    month: historyEntry.month,
    days: historyEntry.days,
    totalHours: historyEntry.totalHours,
    createdAt: now,
    updatedAt: now,
    isDeleted: false
  };
  
  store.declarations.push(declaration);
  addHistory(declaration, 'restore');
  
  saveData(store);
  return declaration;
}

function addHistory(declaration: Declaration, action: string): void {
  const entry: HistoryEntry = {
    id: store.nextHistoryId++,
    declarationId: declaration.id,
    workerName: declaration.workerName,
    workerNumber: declaration.workerNumber,
    month: declaration.month,
    days: declaration.days,
    totalHours: declaration.totalHours,
    action,
    changedAt: new Date().toISOString()
  };
  store.history.push(entry);
}

export function getDeclarationHistory(declarationId: number): HistoryEntry[] {
  return store.history
    .filter(h => h.declarationId === declarationId)
    .sort((a, b) => new Date(b.changedAt).getTime() - new Date(a.changedAt).getTime());
}

export function getAllHistory(): HistoryEntry[] {
  return store.history.sort((a, b) => new Date(b.changedAt).getTime() - new Date(a.changedAt).getTime());
}

// Admin
export function verifyPin(pin: string): string | null {
  if (hashPin(pin) !== store.adminPinHash) {
    return null;
  }
  
  const token = generateToken();
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  
  store.sessions.push({ token, expiresAt });
  
  // Clean expired sessions
  const now = new Date().toISOString();
  store.sessions = store.sessions.filter(s => s.expiresAt > now);
  
  saveData(store);
  return token;
}

export function verifyToken(token: string): boolean {
  const now = new Date().toISOString();
  return store.sessions.some(s => s.token === token && s.expiresAt > now);
}

export function removeToken(token: string): void {
  store.sessions = store.sessions.filter(s => s.token !== token);
  saveData(store);
}

export function changePin(currentPin: string, newPin: string): boolean {
  if (hashPin(currentPin) !== store.adminPinHash) {
    return false;
  }
  store.adminPinHash = hashPin(newPin);
  saveData(store);
  return true;
}

export function getStats(): { total: number; thisMonth: number; lastMonth: number } {
  const now = new Date();
  const thisMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const lastMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const lastMonth = `${lastMonthDate.getFullYear()}-${String(lastMonthDate.getMonth() + 1).padStart(2, '0')}`;
  
  const active = store.declarations.filter(d => !d.isDeleted);
  
  return {
    total: active.length,
    thisMonth: active.filter(d => d.month === thisMonth).length,
    lastMonth: active.filter(d => d.month === lastMonth).length
  };
}

// Export
export function getExportData(month?: string): Declaration[] {
  return getAllDeclarations(month);
}
