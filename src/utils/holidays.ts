import { format, isWeekend, parseISO } from 'date-fns';

// Meeus/Jones/Butcher algorithm for Easter
function getEasterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

export function getPolishHolidays(year: number): Record<string, string> {
  const holidays: Record<string, string> = {};

  // Fixed holidays
  holidays[`${year}-01-01`] = 'Nowy Rok';
  holidays[`${year}-01-06`] = 'Trzech Króli';
  holidays[`${year}-05-01`] = 'Święto Pracy';
  holidays[`${year}-05-03`] = 'Święto Konstytucji 3 Maja';
  holidays[`${year}-08-15`] = 'Wniebowzięcie NMP';
  holidays[`${year}-11-01`] = 'Wszystkich Świętych';
  holidays[`${year}-11-11`] = 'Święto Niepodległości';
  holidays[`${year}-12-25`] = 'Boże Narodzenie (pierwszy dzień)';
  holidays[`${year}-12-26`] = 'Boże Narodzenie (drugi dzień)';

  // Movable holidays
  const easterSunday = getEasterSunday(year);
  
  // Poniedziałek Wielkanocny (Easter Monday)
  const easterMonday = new Date(easterSunday);
  easterMonday.setDate(easterSunday.getDate() + 1);
  holidays[format(easterMonday, 'yyyy-MM-dd')] = 'Poniedziałek Wielkanocny';

  // Zielone Świątki (Pentecost Sunday) - 49 days after Easter
  const pentecost = new Date(easterSunday);
  pentecost.setDate(easterSunday.getDate() + 49);
  holidays[format(pentecost, 'yyyy-MM-dd')] = 'Zielone Świątki';

  // Boże Ciało (Corpus Christi) - 60 days after Easter
  const corpusChristi = new Date(easterSunday);
  corpusChristi.setDate(easterSunday.getDate() + 60);
  holidays[format(corpusChristi, 'yyyy-MM-dd')] = 'Boże Ciało';

  return holidays;
}

export function isHolidayOrWeekend(date: Date): { isOff: boolean; name?: string } {
  const dateString = format(date, 'yyyy-MM-dd');
  const holidays = getPolishHolidays(date.getFullYear());
  
  if (holidays[dateString]) {
    return { isOff: true, name: holidays[dateString] };
  }
  
  if (isWeekend(date)) {
    return { isOff: true, name: 'Weekend' };
  }
  
  return { isOff: false };
}
