# Budget Application

Budget Application to webowa aplikacja do zarządzania budżetem osobistym. Użytkownik rejestruje przychody i wydatki, przypisuje je do kategorii, ustala miesięczne limity budżetowe i cele oszczędnościowe, a aplikacja prezentuje podsumowania i informuje o przekroczeniu limitów. Aplikacja jest wdrożona w GCP w izolowanej architekturze trójwarstwowej (Web / API / Database).

**Tablica projektu:** https://github.com/users/kaminskimarcin/projects/2/views/1

---

## Zespół

| Rola | Imię i nazwisko | Nr studenta |
|---|---|---|
| PM / DevOps / Frontend / Backend / DBA | Marcin Kamiński | 76209 |

---

## Stos technologiczny

| Warstwa | Technologia |
|---|---|
| Frontend | React 19 (Vite), Bootstrap 5; w chmurze pliki statyczne w Cloud Storage za HTTPS Load Balancerem |
| Backend | Java 21, Spring Boot 4 (Spring Web MVC, Spring Data JPA, Bean Validation, Actuator), Flyway |
| Baza danych | PostgreSQL 16 (kontener Docker na VM w podsieci prywatnej) |
| Chmura | Google Cloud Platform (VPC, Cloud Load Balancing + Google-managed SSL, Cloud Run, Cloud Storage, Compute Engine, Cloud NAT, Artifact Registry, Secret Manager, Cloud Logging, Cloud Monitoring, Cloud Billing Budgets) |
| IaC | Terraform |
| CI/CD | GitHub Actions |
| Kontrola wersji | Git + GitHub |

---

## Architektura

Aplikacja działa w izolowanej architekturze trójwarstwowej (3-tier) w VPC `budget-vpc` (region `europe-central2`). Jedynym publicznym wejściem jest globalny HTTPS Load Balancer z certyfikatem SSL zarządzanym przez Google.

| Warstwa | Usługa GCP | Sieć | Dostępność |
|---|---|---|---|
| Web (React) | HTTPS Load Balancer `budget-https-map` + bucket `budget-companions-web` | publiczny adres IP `budget-lb-ip` | HTTPS 443 z Internetu, HTTP 80 tylko przekierowuje na HTTPS |
| API (Spring Boot) | Cloud Run `budget-api` | Direct VPC egress z podsieci `budget-private-api` 10.0.2.0/24, tag `api` | ingress `internal-and-cloud-load-balancing`: tylko przez Load Balancer (`/api/*`) |
| Baza danych (PostgreSQL) | VM `budget-db-1` (10.0.3.10) | podsieć `budget-private-db` 10.0.3.0/24, tag `db` | brak publicznego IP, port 5432 tylko z podsieci API |

### Przepływ danych (end-to-end)

```mermaid
flowchart LR
    U([Użytkownik<br/>przeglądarka])
    LB["HTTPS Load Balancer<br/>budget-lb-ip :443<br/>(:80 → 301 na HTTPS)"]
    B[("Cloud Storage<br/>budget-companions-web<br/>React SPA")]

    subgraph VPC["VPC budget-vpc (europe-central2)"]
        subgraph API["Private Subnet A 10.0.2.0/24"]
            S["Cloud Run budget-api<br/>Spring Boot<br/>Controller → Service → Repository"]
        end
        subgraph DB["Private Subnet B 10.0.3.0/24"]
            P[("budget-db-1<br/>PostgreSQL 16 :5432")]
        end
    end

    SM[[Secret Manager<br/>budget-db-password]]

    U -- "HTTPS /" --> LB
    LB -- "/ , /assets/*" --> B
    LB -- "/api/*" --> S
    S -- "JDBC 10.0.3.10:5432" --> P
    SM -. "hasło bazy przy starcie" .-> S
```

### Sekwencja zapisu (formularz → baza → widok)

```mermaid
sequenceDiagram
    actor U as Użytkownik
    participant UI as React (przeglądarka)
    participant LB as HTTPS Load Balancer
    participant API as Cloud Run (Spring Boot)
    participant DB as PostgreSQL (DB)

    U->>UI: wypełnia formularz i klika „Dodaj”
    UI->>UI: walidacja po stronie klienta
    alt błędy walidacji
        UI-->>U: komunikaty przy polach, brak zapytania
    else dane poprawne
        UI->>LB: POST https://<domena>/api/transactions (JSON)
        LB->>API: POST /api/transactions
        API->>API: Bean Validation + reguły biznesowe
        API->>DB: INSERT INTO transactions
        DB-->>API: nowy wiersz (id)
        API-->>UI: 201 Created + JSON
        UI->>LB: GET /api/transactions
        LB->>API: GET /api/transactions
        API->>DB: SELECT
        API-->>UI: 200 OK + lista
        UI-->>U: toast „Transakcja została dodana”, odświeżona lista
    end
```

Przeglądarka łączy się wyłącznie z Load Balancerem: strona i API są pod tym samym adresem (`/api/...`), więc w chmurze nie jest potrzebny CORS, a adres `*.run.app` usługi Cloud Run nie przyjmuje ruchu z Internetu.

---

## 🔒 Bezpieczeństwo i reguły zaporowe

Zasada najmniejszych uprawnień: żaden zasób nie ma szerszego dostępu do sieci, niż wynika to z jego roli. Reguły firewall VPC są zdefiniowane w Terraform (`terraform/main.tf`), Load Balancer i ustawienia Cloud Run w `deploy/setup-https-gcp.sh` i `.github/workflows/deploy.yml`.

### Inbound (ruch przychodzący)

| Warstwa | Reguła / mechanizm | Protokół i port | Źródło | Cel | Akcja |
|---|---|---|---|---|---|
| Web | `budget-https-rule` (Load Balancer) | TCP 443 (TLS 1.2+, polityka `budget-ssl-policy` MODERN) | 0.0.0.0/0 | `budget-https-proxy` → bucket / Cloud Run | allow |
| Web | `budget-http-rule` + `budget-http-redirect` | TCP 80 | 0.0.0.0/0 | odpowiedź 301 na `https://` | redirect |
| API | ingress Cloud Run `internal-and-cloud-load-balancing` | HTTPS `/api/*`, `/health`, `/actuator/health`, `/actuator/info` | tylko Load Balancer | `budget-api` | allow |
| API | ingress Cloud Run | dowolny | Internet bezpośrednio na `*.run.app` | `budget-api` | deny (404) |
| Web | `budget-vpc-allow-web-http-https` | TCP 80, 443 | tylko Load Balancer Google 130.211.0.0/22, 35.191.0.0/16 | tag `web` (VM w podsieci publicznej) | allow |
| API | `budget-vpc-allow-api-from-web` | TCP 8080 | 10.0.1.0/24 (podsieć Web) | tag `api` (VM w podsieci API) | allow |
| DB | `budget-vpc-allow-db-from-api` | TCP 5432 | 10.0.2.0/24 (podsieć API) | tag `db` | allow |
| Wszystkie | `budget-vpc-allow-ssh-iap` | TCP 22 | 35.235.240.0/20 (tylko Identity-Aware Proxy, wymaga konta Google z rolą IAP) | VM | allow |
| Wszystkie | `budget-vpc-deny-all-ingress` (priorytet 65000, logowanie) | wszystkie | 0.0.0.0/0 | VM | deny |

Brak reguł wpuszczających 0.0.0.0/0 na porty 22 (SSH), 3389 (RDP), 5432 (PostgreSQL), 3306, 27017 i 8080. Maszyna bazy nie ma publicznego adresu IP.

### Outbound (ruch wychodzący)

| Warstwa | Mechanizm | Cel | Port | Akcja |
|---|---|---|---|---|
| Web | Load Balancer → backendy | bucket `budget-companions-web`, serverless NEG `budget-api-neg` | – | allow (wewnętrzna sieć Google) |
| API | Direct VPC egress `private-ranges-only` | adresy prywatne VPC (baza 10.0.3.10) | 5432 | allow |
| API | Cloud Run (poza VPC) | Secret Manager, Google APIs | 443 | allow |
| DB | Cloud NAT `budget-vpc-nat` (bez publicznego IP) | Internet: aktualizacje i obraz Docker | 80/443 | allow, tylko połączenia inicjowane z VM |
| DB | Private Google Access | Secret Manager | 443 | allow |
| Wszystkie | domyślna reguła VPC (implied) | odpowiedzi na dozwolone połączenia (firewall stanowy) | – | allow |

### Pozostałe zabezpieczenia

- HTTPS z certyfikatem Google-managed (`budget-cert`), automatyczne odnawianie, minimalna wersja TLS 1.2.
- Hasło bazy w Secret Manager, dostęp ma tylko konto `budget-api-run`.
- GitHub Actions loguje się do GCP przez OIDC (Workload Identity Federation), bez kluczy JSON; konto `github-deployer` ma tylko potrzebne role.
- CI: Gitleaks, Trivy, CodeQL i Dependabot (Blok 07).

---

## 🔌 API – podsumowanie endpointów

Bazowy adres: lokalnie `http://localhost:8080/api`, w chmurze `https://<APP_DOMAIN>/api`. Format danych: JSON, daty `RRRR-MM-DD`, kwoty jako liczby z maks. 2 miejscami po przecinku.

### Transakcje

| Metoda | Endpoint | Opis | Kody odpowiedzi |
|---|---|---|---|
| GET | `/api/transactions` | lista transakcji (sortowana po dacie) | 200 |
| GET | `/api/transactions/{id}` | jedna transakcja | 200, 400, 404 |
| POST | `/api/transactions` | dodanie transakcji | 201, 400 |
| PUT | `/api/transactions/{id}` | edycja transakcji | 200, 400, 404 |
| DELETE | `/api/transactions/{id}` | usunięcie transakcji | 204, 404 |

Przykładowe body (POST / PUT):

```json
{
  "date": "2026-10-24",
  "description": "Pizza z przyjaciółmi",
  "category": "Jedzenie",
  "amount": -74.90,
  "type": "EXPENSE"
}
```

Odpowiedź `201 Created` (nagłówek `Location: .../api/transactions/11`):

```json
{
  "id": 11,
  "date": "2026-10-24",
  "description": "Pizza z przyjaciółmi",
  "category": "Jedzenie",
  "amount": -74.90,
  "type": "EXPENSE"
}
```

Reguły: `type` = `INCOME` (kwota > 0) lub `EXPENSE` (kwota < 0), opis do 255 znaków, kategoria do 100 znaków.

### Budżety

| Metoda | Endpoint | Opis | Kody odpowiedzi |
|---|---|---|---|
| GET | `/api/budgets` | lista limitów miesięcznych | 200 |
| GET | `/api/budgets/{id}` | jeden budżet | 200, 400, 404 |
| POST | `/api/budgets` | dodanie budżetu dla kategorii | 201, 400 |
| PUT | `/api/budgets/{id}` | zmiana kategorii lub limitu | 200, 400, 404 |
| DELETE | `/api/budgets/{id}` | usunięcie budżetu | 204, 404 |

```json
{ "category": "Zdrowie", "limit": 300.00 }
```

Odpowiedź: `{ "id": 7, "category": "Zdrowie", "limit": 300.00 }`. Kategoria musi być unikalna (bez względu na wielkość liter), limit > 0.

### Cele oszczędnościowe

| Metoda | Endpoint | Opis | Kody odpowiedzi |
|---|---|---|---|
| GET | `/api/goals` | lista celów (sortowana po terminie) | 200 |
| GET | `/api/goals/{id}` | jeden cel | 200, 400, 404 |
| POST | `/api/goals` | dodanie celu | 201, 400 |
| PUT | `/api/goals/{id}` | edycja celu (np. dopłata do odłożonej kwoty) | 200, 400, 404 |
| DELETE | `/api/goals/{id}` | usunięcie celu | 204, 404 |

```json
{
  "name": "Nowy rower",
  "targetAmount": 3500.00,
  "savedAmount": 700.00,
  "deadline": "2027-05-31"
}
```

### Błędy

Każdy błąd ma ten sam format. Przykład `400 Bad Request`:

```json
{
  "timestamp": "2026-10-25T10:39:59.748Z",
  "status": 400,
  "error": "Bad Request",
  "message": "Niepoprawne dane wejściowe",
  "path": "/api/transactions",
  "fieldErrors": {
    "description": "Opis jest wymagany",
    "amount": "Kwota jest wymagana"
  }
}
```

| Kod | Znaczenie |
|---|---|
| 200 OK | poprawny odczyt lub aktualizacja |
| 201 Created | utworzono zasób, nagłówek `Location` wskazuje jego adres |
| 204 No Content | usunięto zasób |
| 400 Bad Request | błąd walidacji, niepoprawny JSON lub typ parametru |
| 404 Not Found | zasób o podanym `id` nie istnieje |
| 405 Method Not Allowed | metoda HTTP nieobsługiwana dla adresu |
| 500 Internal Server Error | nieoczekiwany błąd serwera (np. brak połączenia z bazą) |

Healthcheck: `GET /health` (sprawdza też połączenie z bazą, opis w sekcji Monitoring i FinOps) oraz `GET /actuator/health`.

---

## 📈 Monitoring i FinOps

Cała konfiguracja jest w skrypcie `deploy/setup-monitoring-gcp.sh` (uruchamiany w Cloud Shell, można go puścić ponownie, bo usuwa i odtwarza własne zasoby) oraz w `.github/workflows/deploy.yml` (sondy Cloud Run i healthcheck po wdrożeniu).

### Alert budżetowy (Cloud Billing → Budgets & alerts)

| Parametr | Wartość |
|---|---|
| Nazwa | `Budget Companions - limit miesieczny` |
| Zakres | tylko projekt `budget-companions`, okres: miesiąc kalendarzowy |
| Kwota bazowa | 10 USD (40 PLN, jeśli konto rozliczeniowe jest w złotówkach), zmienna `BUDGET_AMOUNT` |
| Próg 50% | ostrzeżenie informacyjne (faktyczne koszty) |
| Próg 80% | ostrzeżenie krytyczne, przegląd aktywnych zasobów (faktyczne koszty) |
| Próg 100% | alert natychmiastowy (faktyczne koszty) oraz osobny próg 100% dla prognozy na koniec miesiąca |
| Powiadomienia | e-mail do administratorów konta rozliczeniowego oraz kanały e-mail Cloud Monitoring z `ALERT_EMAILS` (PM i członkowie zespołu, adresy rozdzielone przecinkiem) |

Co robimy po alercie 80%: sprawdzamy raport Billing → Reports wg usług, zatrzymujemy VM, których nie używamy (`gcloud compute instances stop ...`), a po prezentacji usuwamy HTTPS Load Balancer, który jest największą pozycją kosztów.

### Endpoint `/health`

`GET https://<APP_DOMAIN>/health` (lokalnie `http://localhost:8080/health`) wykonuje zapytanie `SELECT 1` w PostgreSQL i mierzy czas odpowiedzi bazy. Kod: `HealthController` → `HealthService` (JdbcTemplate) → `HealthResponse` (DTO). Odpowiedź ma nagłówek `Cache-Control: no-store`, a połączenie z bazą ma limit 5 s (`spring.datasource.hikari.connection-timeout`).

| Sytuacja | Kod HTTP | Treść |
|---|---|---|
| aplikacja i baza działają | 200 OK | `{"status":"UP","version":"<sha>","timestamp":"...","database":{"status":"UP","responseTimeMs":3}}` |
| brak połączenia z bazą | 503 Service Unavailable | `{"status":"DOWN",...,"database":{"status":"DOWN","error":"SocketTimeoutException"}}` + wpis ERROR w logach |

Gdzie `/health` jest używany:

| Mechanizm | Konfiguracja |
|---|---|
| Cloud Run startup probe | `httpGet.path=/health`, co 5 s, do 24 prób: nowa rewizja dostaje ruch dopiero, gdy łączy się z bazą |
| Cloud Run liveness probe | `httpGet.path=/health`, co 30 s, restart kontenera po 3 błędach |
| Uptime check `budget-health` | `https://<APP_DOMAIN>/health` co 5 min z 3 regionów (Europa, Iowa, Wirginia), wymaga 200 i `"status":"UP"` |
| Healthcheck w CD | po każdym wdrożeniu `status`, `database.status` = `UP` i `version` = SHA commita |

### Logi (Cloud Logging)

| Źródło | Jak trafia do Cloud Logging | Filtr w Logs Explorer |
|---|---|---|
| Backend (Cloud Run) | stdout kontenera w formacie JSON (`LOGGING_STRUCTURED_FORMAT_CONSOLE=logstash`, pole `level` zmienione na `severity`) | `resource.type="cloud_run_revision" resource.labels.service_name="budget-api"` |
| Żądania HTTP do API | logi żądań Cloud Run (metoda, URL, status, czas) | `resource.type="cloud_run_revision" logName:"run.googleapis.com%2Frequests"` |
| Baza danych (PostgreSQL na VM) | sterownik logów Dockera `gcplogs` (konto VM ma rolę `roles/logging.logWriter`), PostgreSQL loguje połączenia i zapytania dłuższe niż 500 ms | `resource.type="gce_instance" logName:"gcplogs-docker-driver"` |
| Load Balancer | logi żądań HTTPS do backendu API (`--enable-logging` na `budget-api-backend`) | `resource.type="http_load_balancer"` |
| Tylko błędy | | `severity>=ERROR` |

Dzięki temu logi aplikacji i bazy są dostępne w konsoli bez logowania się przez SSH na maszynę. Retencja: domyślne 30 dni w buckecie `_Default`, w ramach darmowego limitu 50 GiB miesięcznie.

### Dashboard (Cloud Monitoring)

Dashboard `Budget Application - monitoring` jest zapisany jako kod w `deploy/monitoring/dashboard.json`:

| Kafelek | Metryka |
|---|---|
| Żądania HTTP do API wg kodu (2xx / 4xx / 5xx) | `run.googleapis.com/request_count` wg `response_code_class` |
| Czas odpowiedzi API (ms), średnia i p95 | `run.googleapis.com/request_latencies` |
| Cloud Run: użycie CPU i RAM | `run.googleapis.com/container/cpu/utilizations`, `container/memory/utilizations` |
| VM bazy: użycie CPU | `compute.googleapis.com/instance/cpu/utilization` dla `budget-db-1` |
| Liczba instancji Cloud Run | `run.googleapis.com/container/instance_count` |
| Load Balancer: żądania wg kodu | `loadbalancing.googleapis.com/https/request_count` |
| Uptime `/health`: dostępność i czas odpowiedzi z każdej lokalizacji | `monitoring.googleapis.com/uptime_check/*` |
| Ostrzeżenia i błędy w logach | panel logów `severity>=WARNING` z Cloud Run i VM |

Polityki alertów (e-mail na te same kanały co budżet):

| Polityka | Warunek |
|---|---|
| `Budget API - /health niedostepny` | uptime check nie przechodzi w więcej niż 1 lokalizacji przez 5 min |
| `Budget API - bledy 5xx` | ponad 5 odpowiedzi 5xx z `budget-api` w ciągu 5 min |

### Koszty i optymalizacja

| Zasób | Ustawienie oszczędnościowe |
|---|---|
| Cloud Run `budget-api` | `min-instances 0`, `max-instances 1`, 1 vCPU / 512 MiB: płacimy tylko za czas obsługi żądań, mieści się w darmowym limicie |
| VM `budget-db-1` | `e2-micro`, dysk 10 GB, brak publicznego IP |
| VM `budget-web-1`, `budget-api-1` | zatrzymane od Bloku 08 (zastąpione przez Cloud Storage i Cloud Run) |
| Artifact Registry | polityka czyszczenia: zostają 3 ostatnie obrazy |
| HTTPS Load Balancer | ok. 18 USD / mies., usuwany po prezentacji projektu (komendy w `docs/blok09`) |
| Cloud Logging / Monitoring | logi i metryki GCP w darmowym limicie, uptime check co 5 min zamiast co 1 min |

---

## 🧪 Testy integracyjne i E2E

Testy uruchamiane z zewnątrz na działającej aplikacji są w katalogu `tests/` (osobny `package.json`, niezależny od frontendu). Adres aplikacji podaje się w zmiennej `LIVE_APP_URL`, więc te same testy działają lokalnie i na produkcji w chmurze.

| Poziom | Narzędzie | Gdzie | Co sprawdza |
|---|---|---|---|
| Unit | Vitest, JUnit + MockMvc | `frontend/src/**/*.test.js`, `backend/src/test` | logika domenowa frontendu, walidacja, kontrolery |
| Integracja API | Vitest + Supertest | `tests/api/*.test.js` | statusy HTTP, nagłówek `Content-Type: application/json`, nagłówek `Location`, struktura i typy pól JSON, walidacja 400, 404, `/health` z bazą |
| E2E UI | Playwright (Chromium, headless) | `tests/e2e/transactions.spec.js` | ścieżka użytkownika: walidacja pustego formularza, dodanie transakcji przez formularz i jej widoczność na liście, usunięcie |

Testy E2E korzystają z atrybutów `data-testid` (`add-transaction`, `transaction-form`, `submit-btn`, `transaction-list`, `transaction-row`) i etykiet pól formularza, a nie z klas CSS, dlatego zmiana wyglądu nie psuje testów. Każdy test sprząta po sobie: rekord utworzony w teście API jest usuwany w `afterAll`, a transakcja dodana w teście E2E jest usuwana w ostatnim kroku scenariusza.

### Uruchomienie lokalne

Wymagania: Node.js 22. Jednorazowo:

```bash
cd tests
npm install
npx playwright install chromium
```

Testy na aplikacji uruchomionej lokalnie (backend `http://localhost:8080`, frontend `npm run dev` na `http://localhost:5173`):

```bash
LIVE_APP_URL=http://localhost:8080 npm run test:api
LIVE_APP_URL=http://localhost:5173 npm run test:e2e
```

Testy na produkcji (PowerShell):

```powershell
$env:LIVE_APP_URL = "https://<APP_DOMAIN>"
npm run test:api
npm run test:e2e
npm run test:e2e:headed
npm run report
```

| Polecenie | Działanie |
|---|---|
| `npm run test:api` | testy REST API (Supertest), raport JUnit w `reports/api-junit.xml` |
| `npm run test:e2e` | testy Playwright w trybie bezgłowym, raport HTML w `playwright-report/`, JUnit w `reports/e2e-junit.xml` |
| `npm run test:e2e:headed` | te same testy z widocznym oknem przeglądarki |
| `npm test` | oba zestawy po kolei |
| `npm run report` | otwiera raport HTML Playwright |

### Testy w CI/CD

Workflow `.github/workflows/e2e.yml` jest wywoływany przez `CD Deploy to GCP` jako ostatni job `E2E`, dopiero po udanym wdrożeniu i healthchecku (`needs: healthcheck`). Można go też uruchomić ręcznie (Actions → E2E Tests → Run workflow) z innym adresem aplikacji.

```
CI → Deploy App → Deploy Web → Live healthcheck → E2E (API + Playwright headless)
```

| Krok | Opis |
|---|---|
| `npm ci` + `npx playwright install --with-deps chromium` | instalacja zależności i przeglądarki na runnerze `ubuntu-latest` |
| `API integration tests (Supertest)` | testy kontraktu REST na `https://<APP_DOMAIN>` |
| `E2E UI tests (Playwright, headless)` | scenariusz użytkownika w Chromium bez interfejsu graficznego, w CI 1 ponowienie przy błędzie |
| `Upload test reports` (`if: always()`) | artefakt `test-reports`: raport HTML Playwright i pliki JUnit z obu zestawów |
| `Upload screenshots and videos` (`if: failure()`) | artefakt `playwright-failures`: zrzut ekranu, nagranie wideo i trace testu, który nie przeszedł |

### Interpretacja wyników

| Wynik | Znaczenie | Co zrobić |
|---|---|---|
| Job `E2E` zielony | API zwraca poprawne statusy i dane, użytkownik może dodać i usunąć transakcję na produkcji | nic, wdrożenie jest kompletne |
| Czerwony krok `API integration tests` | zmienił się kontrakt API (status, pole, typ) albo API lub baza nie działa | w logu kroku jest nazwa testu i różnica oczekiwane/otrzymane, dalej logi `budget-api` w Cloud Logging |
| Czerwony krok `E2E UI tests` przy zielonym API | problem po stronie interfejsu (brak elementu, błąd zapisu w UI) | pobrać artefakt `playwright-failures`, obejrzeć `test-failed-1.png` i `video.webm`, trace otworzyć przez `npx playwright show-trace trace.zip` |
| Test przeszedł dopiero w ponowieniu (`flaky`) | chwilowe opóźnienie, np. zimny start Cloud Run | obserwować, przy powtórzeniach zwiększyć limity czasu |

Uwaga: job `E2E` uruchamia się po wdrożeniu, więc czerwony wynik nie cofa wersji automatycznie. Wtedy poprawka idzie kolejnym PR albo ręcznie przywraca się poprzednią rewizję Cloud Run.

---

## ▶ Uruchomienie lokalne

Wymagania: Java 21, Maven 3.9+, Node.js 22, PostgreSQL 16 lub Docker Desktop.

### 1. Backend (`/backend`)

```bash
cd backend
cp .env.example .env
```

Uzupełnij `.env`:

```
DB_HOST=localhost
DB_PORT=5432
DB_NAME=budget
DB_USER=budget
DB_PASSWORD=<hasło>
CORS_ALLOWED_ORIGINS=http://localhost:5173
```

Wariant A – baza i API w Dockerze:

```bash
docker compose up -d --build
```

Wariant B – własny PostgreSQL (baza `budget` i użytkownik `budget` muszą istnieć):

```bash
mvn spring-boot:run
```

Flyway przy starcie tworzy tabele i dane startowe. Sprawdzenie: `curl http://localhost:8080/api/transactions`. Testy: `mvn test`.

### 2. Frontend (`/frontend`)

```bash
cd ../frontend
cp .env.example .env.local
npm install
npm run dev
```

Aplikacja: http://localhost:5173. Plik `.env.local` zawiera `VITE_API_BASE_URL=http://localhost:8080/api`. Testy walidacji: `npm test`, lint: `npm run lint`, build produkcyjny: `npm run build`.

---

## ☁ Wdrożenie w GCP

Jednorazowo w Cloud Shell (jako właściciel projektu):

```bash
cd backend && bash deploy/deploy-db.sh && cd ..
bash deploy/setup-cd-gcp.sh
bash deploy/setup-https-gcp.sh
ALERT_EMAILS=<adres e-mail> bash deploy/setup-monitoring-gcp.sh
```

`setup-cd-gcp.sh` tworzy konta usługowe, OIDC dla GitHub Actions, Artifact Registry i bucket. `setup-https-gcp.sh` usuwa reguły zapory otwierające porty zarządcze i bazodanowe dla 0.0.0.0/0, tworzy HTTPS Load Balancer z certyfikatem Google, przekierowanie HTTP → HTTPS i ogranicza ruch do Cloud Run tylko do Load Balancera. Na końcu wypisuje domenę do zmiennej `APP_DOMAIN` w GitHub. `setup-monitoring-gcp.sh` tworzy alert budżetowy, kanały e-mail, wysyłanie logów bazy do Cloud Logging, uptime check `/health`, polityki alertów i dashboard.

Kolejne wdrożenia robi workflow `CD Deploy to GCP` po każdym merge do `main`: CI → Cloud Run → Cloud Storage → healthcheck (HTTPS, wersja, przekierowanie, blokada bezpośredniego dostępu do Cloud Run) → testy API i E2E na produkcji.

---

## Struktura repozytorium

```
budget-application/
├── .github/workflows/         # ci.yml (CI + skanery), deploy.yml (CD do GCP), e2e.yml (testy po wdrożeniu), codeql.yml
├── backend/                   # API – Java 21, Spring Boot (opis w backend/README.md)
├── config/                    # Szablony konfiguracji środowisk
├── deploy/                    # Skrypty GCP: OIDC/CD, HTTPS Load Balancer, monitoring (dashboard w deploy/monitoring)
├── docs/                      # Dokumentacja i sprawozdania z bloków
├── frontend/                  # Interfejs użytkownika – React (opis w frontend/README.md)
├── terraform/                 # Sieć VPC, podsieci i firewall w GCP
├── tests/                     # Testy integracyjne API (Supertest) i E2E (Playwright)
└── README.md
```

---

## ⚙ Konfiguracja

- Adresy usług (URL API, adres bazy danych) **nie są wpisane na sztywno w kodzie**, aplikacja odczytuje je ze zmiennych środowiskowych (`VITE_API_BASE_URL`, `DB_HOST`, `DB_*`, `CORS_ALLOWED_ORIGINS`), a domena aplikacji w GitHub Actions ze zmiennej `APP_DOMAIN`.
- Pliki z prawdziwymi wartościami (`.env`, `.env.local`) nie trafiają do repozytorium. W GCP hasło do bazy jest w Secret Manager.

---

## 🔀 Praca z repozytorium i CI/CD

- Praca na gałęziach `feature/<nazwa>`, bez bezpośrednich commitów do `main`.
- Każda zmiana trafia do `main` przez Pull Request podpięty pod Issue z tablicy projektu.
- Workflow `CI` (GitHub Actions) uruchamia się dla każdego PR: Gitleaks, Trivy, frontend (`npm ci`, `lint`, `test`, `build`) oraz backend (`mvn verify`). Zielony status jest warunkiem merge.
- Po merge do `main` workflow `CD Deploy to GCP` ponownie uruchamia CI i dopiero po jego sukcesie wdraża aplikację, a na końcu uruchamia testy API i E2E na produkcji (opis w sekcji Testy integracyjne i E2E).
