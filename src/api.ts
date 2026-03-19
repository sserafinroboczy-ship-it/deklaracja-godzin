// W produkcji API jest na tym samym serwerze, lokalnie na porcie 3002
const API_BASE = import.meta.env.PROD ? '/api' : 'http://localhost:3002/api';

export interface DayEntry {
  day: number;
  hours: string;
  note: string;
}

export interface Declaration {
  id?: number;
  workerName: string;
  workerId: string;
  month: string;
  days: DayEntry[];
  totalHours: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface DeclarationHistory {
  id: number;
  declaration_id: number;
  workerName: string;
  workerId: string;
  month: string;
  days: DayEntry[];
  totalHours: number;
  action: string;
  changedAt: string;
  changedBy?: string;
}

// Token management
let authToken: string | null = localStorage.getItem('adminToken');

export function setAuthToken(token: string | null) {
  authToken = token;
  if (token) {
    localStorage.setItem('adminToken', token);
  } else {
    localStorage.removeItem('adminToken');
  }
}

export function getAuthToken(): string | null {
  return authToken;
}

function getHeaders(): HeadersInit {
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
  };
  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }
  return headers;
}

// Declarations API
export async function submitDeclaration(declaration: Omit<Declaration, 'id' | 'createdAt' | 'updatedAt'>): Promise<{ id: number; message: string }> {
  const response = await fetch(`${API_BASE}/declarations`, {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify(declaration),
  });
  
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Błąd wysyłania deklaracji');
  }
  
  return response.json();
}

export async function getDeclarations(month?: string): Promise<Declaration[]> {
  const url = month ? `${API_BASE}/declarations?month=${month}` : `${API_BASE}/declarations`;
  const response = await fetch(url, {
    headers: getHeaders(),
  });
  
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Błąd pobierania deklaracji');
  }
  
  return response.json();
}

export async function getDeclaration(id: number): Promise<Declaration> {
  const response = await fetch(`${API_BASE}/declarations/${id}`, {
    headers: getHeaders(),
  });
  
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Błąd pobierania deklaracji');
  }
  
  return response.json();
}

export async function updateDeclaration(id: number, declaration: Omit<Declaration, 'id' | 'createdAt' | 'updatedAt'>): Promise<void> {
  const response = await fetch(`${API_BASE}/declarations/${id}`, {
    method: 'PUT',
    headers: getHeaders(),
    body: JSON.stringify(declaration),
  });
  
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Błąd aktualizacji deklaracji');
  }
}

export async function deleteDeclaration(id: number): Promise<void> {
  const response = await fetch(`${API_BASE}/declarations/${id}`, {
    method: 'DELETE',
    headers: getHeaders(),
  });
  
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Błąd usuwania deklaracji');
  }
}

export async function getDeclarationHistory(id: number): Promise<DeclarationHistory[]> {
  const response = await fetch(`${API_BASE}/declarations/${id}/history`, {
    headers: getHeaders(),
  });
  
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Błąd pobierania historii');
  }
  
  return response.json();
}

export async function restoreDeclaration(id: number, historyId: number): Promise<void> {
  const response = await fetch(`${API_BASE}/declarations/${id}/restore/${historyId}`, {
    method: 'POST',
    headers: getHeaders(),
  });
  
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Błąd przywracania deklaracji');
  }
}

// Admin API
export async function adminLogin(pin: string): Promise<{ token: string; expiresAt: string }> {
  const response = await fetch(`${API_BASE}/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pin }),
  });
  
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Błąd logowania');
  }
  
  const data = await response.json();
  setAuthToken(data.token);
  return data;
}

export async function adminLogout(): Promise<void> {
  try {
    await fetch(`${API_BASE}/admin/logout`, {
      method: 'POST',
      headers: getHeaders(),
    });
  } finally {
    setAuthToken(null);
  }
}

export async function verifySession(): Promise<boolean> {
  if (!authToken) return false;
  
  try {
    const response = await fetch(`${API_BASE}/admin/verify`, {
      headers: getHeaders(),
    });
    
    if (!response.ok) {
      setAuthToken(null);
      return false;
    }
    
    const data = await response.json();
    return data.valid;
  } catch {
    return false;
  }
}

export async function changePin(currentPin: string, newPin: string): Promise<void> {
  const response = await fetch(`${API_BASE}/admin/change-pin`, {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify({ currentPin, newPin }),
  });
  
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Błąd zmiany PIN-u');
  }
}

export async function getStats(): Promise<{
  totalDeclarations: number;
  monthDeclarations: number;
  uniqueWorkers: number;
  currentMonth: string;
}> {
  const response = await fetch(`${API_BASE}/admin/stats`, {
    headers: getHeaders(),
  });
  
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Błąd pobierania statystyk');
  }
  
  return response.json();
}

// Export API
export function getExportCsvUrl(month?: string): string {
  return month ? `${API_BASE}/export/csv?month=${month}` : `${API_BASE}/export/csv`;
}

export function getExportJsonUrl(month?: string, includeHistory = false): string {
  const params = new URLSearchParams();
  if (month) params.set('month', month);
  if (includeHistory) params.set('includeHistory', 'true');
  return `${API_BASE}/export/json?${params.toString()}`;
}
