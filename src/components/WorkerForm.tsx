import React, { useState, useEffect, useMemo } from 'react';
import { format, getDaysInMonth, isWeekend } from 'date-fns';
import { pl } from 'date-fns/locale';
import { getPolishHolidays } from '../utils/holidays';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import { submitDeclaration, DayEntry } from '../api';


export default function WorkerForm() {
  const [workerName, setWorkerName] = useState('');
  const [workerId, setWorkerId] = useState('');
  
  // Default to current month/year
  const today = new Date();
  const [selectedMonth, setSelectedMonth] = useState(format(today, 'yyyy-MM'));
  
  const [days, setDays] = useState<DayEntry[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');

  // Calculate days in month and initialize the form
  useEffect(() => {
    const [yearStr, monthStr] = selectedMonth.split('-');
    const year = parseInt(yearStr, 10);
    const month = parseInt(monthStr, 10) - 1; // 0-indexed
    
    const daysInMonth = getDaysInMonth(new Date(year, month));
    
    const newDays: DayEntry[] = [];
    for (let i = 1; i <= daysInMonth; i++) {
      newDays.push({ day: i, hours: '', note: '' });
    }
    setDays(newDays);
  }, [selectedMonth]);

  const handleHoursChange = (index: number, value: string) => {
    const newDays = [...days];
    newDays[index].hours = value;
    setDays(newDays);
  };

  const handleNoteChange = (index: number, value: string) => {
    const newDays = [...days];
    newDays[index].note = value;
    setDays(newDays);
  };

  const totalHours = useMemo(() => {
    return days.reduce((sum, entry) => {
      const val = parseFloat(entry.hours.replace(',', '.'));
      if (!isNaN(val)) {
        return sum + val;
      }
      return sum;
    }, 0);
  }, [days]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!workerName.trim() || !workerId.trim()) {
      setErrorMessage('Proszę podać imię, nazwisko oraz numer pracowniczy.');
      setSubmitStatus('error');
      return;
    }

    setIsSubmitting(true);
    setSubmitStatus('idle');
    setErrorMessage('');

    try {
      await submitDeclaration({
        workerName: workerName.trim(),
        workerId: workerId.trim(),
        month: selectedMonth,
        days: days,
        totalHours: totalHours,
      });
      
      setSubmitStatus('success');
      // Reset form
      setWorkerName('');
      setWorkerId('');
      const [yearStr, monthStr] = selectedMonth.split('-');
      const daysInMonth = getDaysInMonth(new Date(parseInt(yearStr), parseInt(monthStr) - 1));
      setDays(Array.from({ length: daysInMonth }, (_, i) => ({ day: i + 1, hours: '', note: '' })));
      
    } catch (error: any) {
      console.error('Error submitting form:', error);
      setErrorMessage(error.message || 'Wystąpił błąd podczas wysyłania formularza.');
      setSubmitStatus('error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const [yearStr, monthStr] = selectedMonth.split('-');
  const year = parseInt(yearStr, 10);
  const month = parseInt(monthStr, 10) - 1;
  const holidays = getPolishHolidays(year);

  // Format month name for header
  const monthName = format(new Date(year, month), 'LLLL yyyy', { locale: pl }).toUpperCase();

  if (submitStatus === 'success') {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white p-8 rounded-xl shadow-lg max-w-md w-full text-center">
          <CheckCircle2 className="w-16 h-16 text-green-500 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Deklaracja wysłana!</h2>
          <p className="text-gray-600 mb-6">Dziękujemy, Twoja deklaracja godzinowa została pomyślnie zapisana w systemie.</p>
          <button 
            onClick={() => setSubmitStatus('idle')}
            className="w-full bg-blue-600 text-white font-semibold py-3 px-4 rounded-lg hover:bg-blue-700 transition-colors"
          >
            Wypełnij kolejną deklarację
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto bg-white shadow-xl rounded-lg overflow-hidden">
        
        {/* Header */}
        <div className="bg-blue-600 px-6 py-4">
          <h1 className="text-xl font-bold text-white text-center">
            Deklaracja Godzinowa - {monthName}
          </h1>
        </div>

        <form onSubmit={handleSubmit} className="p-6">
          
          {/* Top Inputs */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Miesiąc</label>
              <input 
                type="month" 
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 p-2 border"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Imię i Nazwisko</label>
              <input 
                type="text" 
                value={workerName}
                onChange={(e) => setWorkerName(e.target.value)}
                placeholder="Jan Kowalski"
                className="w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 p-2 border"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Numer pracowniczy</label>
              <input 
                type="text" 
                value={workerId}
                onChange={(e) => setWorkerId(e.target.value)}
                placeholder="np. 12345"
                className="w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 p-2 border"
                required
              />
            </div>
          </div>

          {/* Error Message */}
          {submitStatus === 'error' && (
            <div className="mb-6 bg-red-50 border-l-4 border-red-500 p-4 flex items-start">
              <AlertCircle className="w-5 h-5 text-red-500 mr-3 mt-0.5" />
              <p className="text-red-700">{errorMessage}</p>
            </div>
          )}

          {/* Table */}
          <div className="overflow-x-auto border border-gray-300 rounded-lg mb-6">
            <table className="min-w-full divide-y divide-gray-300">
              <thead className="bg-gray-50">
                <tr>
                  <th scope="col" className="px-3 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider w-16 border-r border-gray-300">
                    DATA
                  </th>
                  <th scope="col" className="px-3 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider border-r border-gray-300">
                    Zadeklarowana obecność
                  </th>
                  <th scope="col" className="px-3 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Uwagi
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {days.map((entry, index) => {
                  const date = new Date(year, month, entry.day);
                  const dateString = format(date, 'yyyy-MM-dd');
                  const isWknd = isWeekend(date);
                  const holidayName = holidays[dateString];
                  const isOff = isWknd || !!holidayName;
                  
                  return (
                    <tr key={entry.day} className={isOff ? 'bg-gray-200' : 'hover:bg-gray-50'}>
                      <td className="px-3 py-2 whitespace-nowrap text-sm font-medium text-gray-900 text-center border-r border-gray-300">
                        {entry.day}
                      </td>
                      <td className="px-0 py-0 whitespace-nowrap text-sm text-gray-500 border-r border-gray-300">
                        <input
                          type="text"
                          value={entry.hours}
                          onChange={(e) => handleHoursChange(index, e.target.value)}
                          className={`w-full h-full px-3 py-2 text-center focus:ring-2 focus:ring-blue-500 focus:outline-none ${isOff ? 'bg-gray-200' : 'bg-transparent'}`}
                          placeholder={isOff ? (holidayName || 'Weekend') : ''}
                        />
                      </td>
                      <td className="px-0 py-0 whitespace-nowrap text-sm text-gray-500">
                        <input
                          type="text"
                          value={entry.note}
                          onChange={(e) => handleNoteChange(index, e.target.value)}
                          className={`w-full h-full px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:outline-none ${isOff ? 'bg-gray-200' : 'bg-transparent'}`}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Footer Info */}
          <div className="bg-gray-50 border border-gray-300 rounded-lg p-4 mb-6">
            <p className="text-sm text-gray-700 mb-2">
              Obecny w pracy proszę wpisać (<strong>OB i liczbę godzin</strong>). Wolne dni wpisujemy (<strong>UW</strong> - urlop wypoczynkowy, <strong>L4</strong> - zwolnienie, itp.)
            </p>
            <div className="flex justify-between items-center border-t border-gray-300 pt-3 mt-3">
              <span className="font-medium text-gray-700">Proszę wpisać zadeklarowaną sumę godzin:</span>
              <div className="flex items-center">
                <span className="font-bold text-lg mr-2">SUMA -</span>
                <span className="text-xl font-bold text-blue-600 bg-blue-50 px-3 py-1 rounded border border-blue-200">
                  {totalHours}
                </span>
              </div>
            </div>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={isSubmitting}
            className={`w-full flex justify-center py-3 px-4 border border-transparent rounded-md shadow-sm text-lg font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 ${isSubmitting ? 'opacity-70 cursor-not-allowed' : ''}`}
          >
            {isSubmitting ? 'Wysyłanie...' : 'Wyślij deklarację'}
          </button>

        </form>
      </div>
    </div>
  );
}
