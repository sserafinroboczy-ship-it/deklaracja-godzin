import React, { useState, useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { format } from 'date-fns';
import { Download, LogOut, LogIn, QrCode, Printer, History, Trash2, RefreshCw, Settings, BarChart3 } from 'lucide-react';
import { 
  getDeclarations, 
  adminLogin, 
  adminLogout, 
  verifySession, 
  getExportCsvUrl,
  getStats,
  deleteDeclaration,
  getDeclarationHistory,
  restoreDeclaration,
  changePin,
  Declaration,
  DeclarationHistory
} from '../api';

export default function AdminPanel() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [declarations, setDeclarations] = useState<Declaration[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedMonth, setSelectedMonth] = useState(format(new Date(), 'yyyy-MM'));
  const [error, setError] = useState('');
  const [pin, setPin] = useState('');
  const [stats, setStats] = useState<any>(null);
  const [showHistory, setShowHistory] = useState<number | null>(null);
  const [history, setHistory] = useState<DeclarationHistory[]>([]);
  const [showSettings, setShowSettings] = useState(false);
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [pinChangeMessage, setPinChangeMessage] = useState('');

  // URL dla QR - można ustawić własny publiczny URL
  const [customUrl, setCustomUrl] = useState(() => localStorage.getItem('qrPublicUrl') || '');
  
  const getAppUrl = () => {
    if (customUrl.trim()) {
      return customUrl.trim();
    }
    const host = window.location.hostname;
    const port = window.location.port;
    return `http://${host}${port ? ':' + port : ''}`;
  };
  
  const saveCustomUrl = (url: string) => {
    setCustomUrl(url);
    localStorage.setItem('qrPublicUrl', url);
  };

  useEffect(() => {
    checkSession();
  }, []);

  const checkSession = async () => {
    setLoading(true);
    const valid = await verifySession();
    setIsLoggedIn(valid);
    setLoading(false);
  };

  useEffect(() => {
    if (!isLoggedIn) return;
    fetchDeclarations();
    fetchStats();
  }, [isLoggedIn, selectedMonth]);

  const fetchDeclarations = async () => {
    try {
      const data = await getDeclarations(selectedMonth);
      setDeclarations(data);
      setError('');
    } catch (err: any) {
      console.error("Error fetching declarations:", err);
      setError(err.message || "Błąd pobierania danych");
    }
  };

  const fetchStats = async () => {
    try {
      const data = await getStats();
      setStats(data);
    } catch (err) {
      console.error("Error fetching stats:", err);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await adminLogin(pin);
      setIsLoggedIn(true);
      setPin('');
    } catch (err: any) {
      console.error("Login error:", err);
      setError(err.message || "Błąd logowania");
    }
  };

  const handleLogout = async () => {
    try {
      await adminLogout();
      setIsLoggedIn(false);
      setDeclarations([]);
      setStats(null);
      setError('');
    } catch (err) {
      console.error("Logout error:", err);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Czy na pewno chcesz usunąć tę deklarację?')) return;
    try {
      await deleteDeclaration(id);
      fetchDeclarations();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleShowHistory = async (id: number) => {
    if (showHistory === id) {
      setShowHistory(null);
      return;
    }
    try {
      const data = await getDeclarationHistory(id);
      setHistory(data);
      setShowHistory(id);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleRestore = async (declarationId: number, historyId: number) => {
    try {
      await restoreDeclaration(declarationId, historyId);
      fetchDeclarations();
      setShowHistory(null);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleChangePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinChangeMessage('');
    try {
      await changePin(currentPin, newPin);
      setPinChangeMessage('PIN zmieniony pomyślnie!');
      setCurrentPin('');
      setNewPin('');
    } catch (err: any) {
      setPinChangeMessage(err.message);
    }
  };

  const downloadCSV = () => {
    window.open(getExportCsvUrl(selectedMonth), '_blank');
  };

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center">Ładowanie...</div>;
  }

  if (!isLoggedIn) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white p-8 rounded-xl shadow-lg max-w-md w-full text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-6">Panel Administratora</h2>
          {error && <p className="text-red-500 mb-4">{error}</p>}
          <form onSubmit={handleLogin}>
            <input
              type="password"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="Wprowadź PIN"
              className="w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 p-3 border mb-4 text-center text-2xl tracking-widest"
              autoFocus
            />
            <button 
              type="submit"
              className="w-full flex items-center justify-center bg-blue-600 text-white font-semibold py-3 px-4 rounded-lg hover:bg-blue-700 transition-colors"
            >
              <LogIn className="w-5 h-5 mr-2" />
              Zaloguj się
            </button>
          </form>
          <p className="text-sm text-gray-500 mt-4">
            Wprowadź PIN administratora
          </p>
        </div>
      </div>
    );
  }

  const appUrl = getAppUrl();

  return (
    <div className="min-h-screen bg-gray-100 p-4 sm:p-6 lg:p-8">
      <div className="max-w-6xl mx-auto space-y-6">
        
        {/* Header */}
        <div className="bg-white rounded-xl shadow-sm p-6 flex flex-col sm:flex-row justify-between items-center gap-4 print:hidden">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Panel Administratora</h1>
            {stats && (
              <p className="text-gray-500 flex items-center gap-4 mt-1">
                <span className="flex items-center"><BarChart3 className="w-4 h-4 mr-1" /> {stats.totalDeclarations} deklaracji</span>
                <span>|</span>
                <span>{stats.uniqueWorkers} pracowników</span>
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button 
              onClick={() => setShowSettings(!showSettings)}
              className="flex items-center text-gray-600 hover:text-blue-600 transition-colors p-2"
              title="Ustawienia"
            >
              <Settings className="w-5 h-5" />
            </button>
            <button 
              onClick={handleLogout}
              className="flex items-center text-gray-600 hover:text-red-600 transition-colors"
            >
              <LogOut className="w-5 h-5 mr-2" />
              Wyloguj
            </button>
          </div>
        </div>

        {/* Settings Panel */}
        {showSettings && (
          <div className="bg-white rounded-xl shadow-sm p-6 print:hidden space-y-6">
            <div>
              <h3 className="text-lg font-bold mb-4">Publiczny URL dla kodu QR</h3>
              <p className="text-sm text-gray-500 mb-3">
                Aby pracownicy spoza sieci firmowej mogli skanować kod QR, użyj tunelu (np. Cloudflare Tunnel) i wklej tutaj publiczny URL.
              </p>
              <div className="flex flex-col sm:flex-row gap-4">
                <input
                  type="url"
                  value={customUrl}
                  onChange={(e) => setCustomUrl(e.target.value)}
                  placeholder="https://twoja-nazwa.trycloudflare.com"
                  className="flex-1 border-gray-300 rounded-md shadow-sm p-2 border"
                />
                <button 
                  onClick={() => saveCustomUrl(customUrl)}
                  className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700"
                >
                  Zapisz URL
                </button>
                <button 
                  onClick={() => saveCustomUrl('')}
                  className="bg-gray-500 text-white px-4 py-2 rounded-lg hover:bg-gray-600"
                >
                  Resetuj
                </button>
              </div>
              <p className="text-xs text-gray-400 mt-2">
                Uruchom w terminalu: <code className="bg-gray-100 px-1 rounded">cloudflared tunnel --url http://localhost:3000</code>
              </p>
            </div>
            
            <div className="border-t pt-6">
              <h3 className="text-lg font-bold mb-4">Zmień PIN</h3>
              <form onSubmit={handleChangePin} className="flex flex-col sm:flex-row gap-4">
                <input
                  type="password"
                  value={currentPin}
                  onChange={(e) => setCurrentPin(e.target.value)}
                  placeholder="Obecny PIN"
                  className="border-gray-300 rounded-md shadow-sm p-2 border"
                />
                <input
                  type="password"
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value)}
                  placeholder="Nowy PIN (min. 4 znaki)"
                  className="border-gray-300 rounded-md shadow-sm p-2 border"
                />
                <button type="submit" className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700">
                  Zmień PIN
                </button>
              </form>
              {pinChangeMessage && (
                <p className={`mt-2 ${pinChangeMessage.includes('pomyślnie') ? 'text-green-600' : 'text-red-600'}`}>
                  {pinChangeMessage}
                </p>
              )}
            </div>
          </div>
        )}

        {error && (
          <div className="bg-red-50 border-l-4 border-red-500 p-4 text-red-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Main Content - Table */}
          <div className="lg:col-span-2 bg-white rounded-xl shadow-sm p-6 print:hidden">
            <div className="flex flex-col sm:flex-row justify-between items-center mb-6 gap-4">
              <div className="flex items-center gap-4">
                <label className="font-medium text-gray-700">Wybierz miesiąc:</label>
                <input 
                  type="month" 
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 p-2 border"
                />
                <button onClick={fetchDeclarations} className="p-2 text-gray-500 hover:text-blue-600" title="Odśwież">
                  <RefreshCw className="w-5 h-5" />
                </button>
              </div>
              <button 
                onClick={downloadCSV}
                disabled={declarations.length === 0}
                className="flex items-center bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Download className="w-5 h-5 mr-2" />
                Pobierz Excel (CSV)
              </button>
            </div>

            <div className="overflow-x-auto border border-gray-200 rounded-lg">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Pracownik</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Nr</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Godziny</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Data</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Akcje</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {declarations.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-6 py-8 text-center text-gray-500">
                        Brak deklaracji w wybranym miesiącu.
                      </td>
                    </tr>
                  ) : (
                    declarations.map((dec) => (
                      <React.Fragment key={dec.id}>
                        <tr className="hover:bg-gray-50">
                          <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-gray-900">{dec.workerName}</td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500">{dec.workerId}</td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900 font-semibold">{dec.totalHours}</td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500">
                            {dec.createdAt ? format(new Date(dec.createdAt), 'yyyy-MM-dd HH:mm') : '-'}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm flex gap-2">
                            <button 
                              onClick={() => handleShowHistory(dec.id!)}
                              className="text-blue-600 hover:text-blue-800"
                              title="Historia zmian"
                            >
                              <History className="w-4 h-4" />
                            </button>
                            <button 
                              onClick={() => handleDelete(dec.id!)}
                              className="text-red-600 hover:text-red-800"
                              title="Usuń"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                        {showHistory === dec.id && history.length > 0 && (
                          <tr>
                            <td colSpan={5} className="px-4 py-2 bg-gray-50">
                              <div className="text-sm">
                                <p className="font-medium mb-2">Historia zmian:</p>
                                {history.map((h) => (
                                  <div key={h.id} className="flex justify-between items-center py-1 border-b border-gray-200">
                                    <span>
                                      {h.action} - {h.changedAt ? format(new Date(h.changedAt), 'yyyy-MM-dd HH:mm') : '-'}
                                      {h.changedBy && ` (${h.changedBy})`}
                                    </span>
                                    <button
                                      onClick={() => handleRestore(dec.id!, h.id)}
                                      className="text-green-600 hover:text-green-800 text-xs flex items-center"
                                    >
                                      <RefreshCw className="w-3 h-3 mr-1" /> Przywróć
                                    </button>
                                  </div>
                                ))}
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Sidebar - QR Code */}
          <div className="bg-white rounded-xl shadow-sm p-6 flex flex-col items-center text-center h-fit print:w-full print:h-screen print:justify-center print:shadow-none">
            <div className="bg-blue-50 p-3 rounded-full mb-4 print:hidden">
              <QrCode className="w-8 h-8 text-blue-600" />
            </div>
            <h2 className="text-lg font-bold text-gray-900 mb-2 print:text-3xl">Kod QR Formularza</h2>
            <p className="text-sm text-gray-500 mb-6 print:hidden">
              Wydrukuj ten kod i powieś na hali. Pracownicy mogą go zeskanować, aby wypełnić deklarację.
            </p>
            
            <div className="bg-white p-4 border-2 border-dashed border-gray-300 rounded-xl mb-4">
              <QRCodeSVG value={appUrl} size={250} />
            </div>
            
            <p className="text-xs text-gray-400 break-all mb-6 print:text-lg">
              {appUrl}
            </p>

            <button 
              onClick={() => window.print()}
              className="flex items-center bg-gray-800 text-white px-4 py-2 rounded-lg hover:bg-gray-900 transition-colors print:hidden"
            >
              <Printer className="w-5 h-5 mr-2" />
              Wydrukuj kod
            </button>
          </div>

        </div>
      </div>
    </div>
  );
}
