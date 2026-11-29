# Planer ładowania

Aplikacja dla kierowcy auta elektrycznego w Wielkiej Brytanii. Pokazuje:

- jak „zielony” będzie miks energii dziś, jutro i pojutrze,
- kiedy w ciągu najbliższych 48 godzin najczyściej naładować auto,
- jak zarezerwować ładowarkę na wybrany termin i zarządzać rezerwacjami.

- Aplikacja: https://ev-charging-planner-mu.vercel.app
- API: https://ev-charging-planner-api-beta.vercel.app (dokumentacja: `/docs`)

![Strona z miksem energii](docs/energy.png)

## Uruchomienie lokalnie

Potrzebne są Node 24+, pnpm 11 i Docker (lokalna baza i testy integracyjne).

```bash
pnpm install:all           # zależności w katalogu głównym, apps/api i apps/web
pnpm db:up                 # Postgres 17 w Dockerze, port 5442
cp apps/api/.env.example apps/api/.env
pnpm db:init               # schemat i 4 przykładowe ładowarki (można uruchamiać wielokrotnie)
pnpm dev:api               # API na http://localhost:3000, dokumentacja na /docs
pnpm dev:web               # aplikacja na http://localhost:5173
```

Zamiast lokalnej bazy można wpisać w `apps/api/.env` adres bazy w chmurze (np. Neon).

Testy i pozostałe sprawdzenia:

```bash
pnpm check                 # typy, lint i testy obu aplikacji
pnpm --dir apps/api test:unit   # testy API bez Dockera
pnpm format:check
```

## Jak to jest zbudowane

Monorepo z dwiema niezależnymi aplikacjami. Każda ma własne zależności, lockfile, konfigurację i wdrożenie, nie dzielą kodu.

```
apps/api   Node 24, TypeScript, Fastify, zod, PostgreSQL (pg, czysty SQL)
apps/web   React 19, TypeScript, Vite, TanStack Query, Tailwind, FullCalendar
```

Backend ma trzy warstwy:

- trasy HTTP (`*.routes.ts`) walidują wejście schematami zod i z tych samych schematów powstaje dokumentacja OpenAPI;
- serwisy (`*.service.ts`) łączą reguły z danymi;
- czyste funkcje (`best-window.ts`, `daily-mix.ts`, `reservation-rules.ts`) liczą wszystko, co da się policzyć bez sieci i bazy, a repozytoria (`*.repo.ts`) trzymają SQL.

`createApp({ db, carbon, now })` dostaje bazę, klienta API i zegar z zewnątrz, więc testy mogą podstawić własne.

Frontend dzieli się na `features/energy` i `features/reservations`. Dane z API pobiera i przechowuje TanStack Query, a stan formularza zostaje w komponentach.

## API

| Metoda i ścieżka                         | Co zwraca                                                                                           |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `GET /api/energy/daily-mix`              | średni udział każdego źródła i udział czystej energii dla dziś, jutra i pojutrza; najczystszy dzień |
| `GET /api/energy/timeline`               | udział czystej energii w każdej półgodzinie tych trzech dni                                         |
| `GET /api/energy/best-window?hours=1..6` | najczystsze okno: początek, koniec, udział czystej energii i średnia dla porównania                 |
| `GET /api/chargers`                      | ładowarki: kod, nazwa, lokalizacja, moc                                                             |
| `GET /api/reservations?from&to`          | aktywne rezerwacje wszystkich ładowarek w zakresie, z polem `mine` (do kalendarza)                  |
| `GET /api/reservations/mine`             | moje rezerwacje ze statusem                                                                         |
| `POST /api/reservations`                 | nowa rezerwacja `{ chargerId, start, hours }`                                                       |
| `DELETE /api/reservations/:id`           | anulowanie mojej rezerwacji przed jej początkiem                                                    |

Czasy są w ISO 8601 (UTC). Błędy mają jeden kształt: `{ "error": { "code", "message", "details" } }`. Kody to m.in.:

- `VALIDATION_ERROR` (400),
- `START_IN_PAST` i `START_NOT_ON_GRID` (400),
- `NO_WINDOW` (404, w prognozie nie ma tylu godzin ciągłych danych),
- `SLOT_TAKEN` (409, w `details` jest kolidujący termin, najbliższy wolny start i wolne w tym czasie ładowarki),
- `ALREADY_STARTED` (409),
- `UPSTREAM_UNAVAILABLE` (502),
- `DATABASE_UNAVAILABLE` (503, serwer nie łączy się z bazą; zwykły błąd zapytania zostaje 500).

## Najważniejsze decyzje

- **Czas brytyjski.** Sieć i ładowarki są w Wielkiej Brytanii, więc „dziś”, „jutro” i godziny w aplikacji to czas Europe/London, zawsze z dopiskiem „czas UK”. Granice dni liczę ze strefą: dzień zmiany czasu ma 46 albo 50 półgodzin, nie 48.
- **„Dwa kolejne dni” dla okna ładowania** to najbliższe 48 godzin od teraz, od pierwszej pełnej półgodziny. Tyle mniej więcej sięga prognoza API. Tak wchodzi też dzisiejsza noc, kiedy zwykle ładuje się auto.
- **Algorytm okna.** Okno przesuwa się po półgodzinach, a suma liczy się w jednym przejściu, O(n). Luka w danych przerywa ciąg, więc okno nigdy jej nie obejmuje. Przy remisie wygrywa wcześniejsze okno, z tolerancją na błąd zaokrągleń.
- **Niepełne dane.** API zwraca też półgodzinę sprzed północy, którą odfiltrowuję. „Pojutrze” jest zwykle niepełne, bo prognoza się kończy. Każdy dzień ma `slots: { available, expected }` i czas końca danych. Dzień z mniej niż 90% półgodzin nie bierze udziału w wyborze najczystszego, bo jego średnia byłaby np. z samej nocy. Zepsuty wpis z API odrzucam pojedynczo, reszta prognozy zostaje.
- **Gdy API nie odpowiada.** Prognoza jest w pamięci przez 10 minut, a odpowiedzi mają `Cache-Control` dla CDN. Wywołanie ma limit 8 s i jedno ponowienie. Gdy API padnie, oddaję ostatnią prognozę z `stale: true` (UI pokazuje baner), a bez niej odpowiadam 502.
- **Nakładanie się rezerwacji blokuje baza:** `EXCLUDE USING gist (charger_id WITH =, tstzrange(starts_at, ends_at) WITH &&) WHERE (cancelled_at IS NULL)`. Sprawdzenie w kodzie przed zapisem przepuściłoby dwa równoczesne żądania, a constraint nie przepuści (jest na to test). Przedziały są półotwarte, więc 10–11 i 11–12 się nie kłócą. Długość od 1 do 6 pełnych godzin pilnuje `CHECK`.
- **Rezerwacje zaczynają się o pełnej godzinie albo wpół do**, tak jak dane o energii. Dzięki temu formularz może od razu pokazać prognozę czystej energii dla wybranego terminu.
- **„Moje rezerwacje” bez logowania.** Przeglądarka losuje identyfikator i wysyła go w nagłówku `X-Client-Id`. Anulować może tylko właściciel. Kalendarz pokazuje zajętość wszystkich, lista tylko Twoje. W prawdziwej aplikacji byłoby tu logowanie.
- **Anulowanie nie kasuje wiersza**, tylko ustawia `cancelled_at`. Historia zostaje, a constraint pomija anulowane.
- **Czysty SQL zamiast ORM.** Schemat to jeden skrypt `apps/api/db/init.sql`, który można uruchamiać wielokrotnie. Przy tak małym schemacie widać w nim wszystko naraz. W większym projekcie dodałbym migracje.
- **Wdrożenie: Vercel i Neon (Frankfurt).** API i frontend to dwa osobne projekty Vercel. Frontend przekierowuje `/api/*` do wdrożenia API, więc przeglądarka rozmawia z jedną domeną i nie trzeba CORS. Lokalnie robi to proxy Vite.

## Testy

Testuję przede wszystkim miejsca, w których łatwo o cichy błąd, i to, co chroni dane.

- **Obliczenia (API, unit):** okno przez północ, remisy, luki, za mało danych, 1 h = 2 półgodziny, pomijanie przeszłości; średnie dnia, odfiltrowana półgodzina sprzed północy, niepełny i pusty dzień, dni zmiany czasu. Błąd przesunięty o jedną półgodzinę nie wywali aplikacji, tylko po cichu da zły wynik, dlatego tu jest najwięcej przypadków.
- **Klient API i trasy energii:** odrzucanie złych danych, ponowienie i timeout, cache i odpowiedź `stale`, kody 400, 404 i 502.
- **Rezerwacje (API, integracyjne):** na prawdziwym Postgresie z Testcontainers, bo to baza pilnuje nakładania się terminów. Testy obejmują:
  - kolizję z podpowiedziami,
  - rezerwacje styk w styk,
  - inną ładowarkę o tej samej porze,
  - anulowanie i cudzą rezerwację,
  - cztery równoczesne żądania, z których przechodzi dokładnie jedno.
- **Frontend (Testing Library, MSW):** przepływy, które widzi użytkownik, a nie wygląd. Testy obejmują:
  - wynik okna i ponowne zapytanie po zmianie czasu,
  - wyróżnienie najczystszego dnia i plakietkę niepełnych danych,
  - komunikat o zajętym terminie z przyciskami „najbliższy wolny” i „wolna ładowarka”,
  - anulowanie z potwierdzeniem,
  - eksport i formatowanie czasu UK.

CI w GitHub Actions uruchamia typy, lint, testy (z Postgresem w Dockerze), build i sprawdzenie formatowania.

## Dodatki

- Tryb jasny, ciemny i systemowy, bez mignięcia przy starcie.
- Wersja polska i angielska.
- Układ od 360 px. Na telefonie kalendarz otwiera się w widoku dnia.
- Wykres udziału czystej energii: słupek na każdą półgodzinę, wybrane okno na zielono, minione półgodziny przygaszone. Wartość pokazuje się po najechaniu, a strzałki na klawiaturze przechodzą między półgodzinami. Wykres to zwykłe elementy HTML, bez biblioteki do wykresów.
- Przycisk „Zarezerwuj ładowarkę na ten czas” przenosi najlepsze okno do formularza. Zaznaczenie przedziału w kalendarzu też wypełnia formularz.
- Przy zajętym terminie: najbliższy wolny start tej ładowarki i lista ładowarek wolnych w tym czasie, każde jednym kliknięciem.
- Prognoza czystej energii dla terminu wybranego w formularzu.
- Eksport moich rezerwacji do pliku .ics (kalendarz) i CSV.
- Dokumentacja API (OpenAPI) pod `/docs`.
- Kolory źródeł sprawdzone pod kątem daltonizmu. Dane z wykresów są też w tabeli.
- Kalendarz ładuje się dopiero na stronie rezerwacji.

## Co bym zrobił dalej

- Logowanie zamiast identyfikatora przeglądarki.
- Migracje bazy.
- Limit zapytań do API.
- Test E2E w Playwright na całym przepływie.
