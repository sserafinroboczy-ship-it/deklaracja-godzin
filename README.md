# Deklaracja Godzin Pracy

Aplikacja do zbierania deklaracji godzinowych od pracowników za pomocą kodu QR.

## Funkcje

- 📱 **Formularz dla pracowników** - skanowanie QR i wypełnianie deklaracji z telefonu
- 👨‍💼 **Panel administratora** - przeglądanie, eksport do Excel, historia zmian
- 🔐 **Proste logowanie PIN** - bez konieczności konfiguracji zewnętrznych usług
- 📊 **Eksport CSV** - kompatybilny z Excel
- 🔄 **Historia zmian** - możliwość przywracania poprzednich wersji
- 💾 **Lokalna baza SQLite** - wszystkie dane na Twoim komputerze

## Wymagania

- Node.js 18+
- npm

## Instalacja i uruchomienie

```bash
# 1. Zainstaluj zależności
npm install

# 2. Uruchom aplikację (serwer + frontend)
npm run dev
```

Aplikacja uruchomi się na:
- **Frontend (formularz):** http://localhost:3000
- **Panel admina:** http://localhost:3000/admin
- **API:** http://localhost:3001

## Domyślne dane logowania

- **PIN administratora:** `1234`
- ⚠️ **Zmień PIN po pierwszym logowaniu!**

## Struktura projektu

```
├── server/              # Backend Express + SQLite
│   ├── index.ts         # Główny plik serwera
│   ├── database.ts      # Konfiguracja bazy danych
│   └── routes/          # Endpointy API
├── src/                 # Frontend React
│   ├── components/      # Komponenty UI
│   ├── api.ts           # Klient API
│   └── utils/           # Pomocnicze funkcje
├── data/                # Baza danych SQLite (gitignore)
└── package.json
```

## Jak używać

1. **Administrator** loguje się do panelu `/admin` i drukuje kod QR
2. **Pracownicy** skanują QR telefonem i wypełniają formularz
3. **Administrator** pobiera dane jako Excel (CSV)

## Bezpieczeństwo

- Dane przechowywane lokalnie (SQLite)
- PIN hashowany SHA-256
- Sesje z tokenami (24h ważności)
- Brak zewnętrznych zależności chmurowych

## Historia zmian (Git)

Aby śledzić historię zmian kodu:

```bash
git init
git add .
git commit -m "Initial commit"
```

Każda zmiana w kodzie może być zapisana jako commit.
