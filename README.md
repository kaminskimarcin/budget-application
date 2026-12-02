# Budget Application

[![CD Deploy to GCP](https://github.com/kaminskimarcin/budget-application/actions/workflows/deploy.yml/badge.svg?branch=main)](https://github.com/kaminskimarcin/budget-application/actions/workflows/deploy.yml)
[![CI & Security Scan](https://github.com/kaminskimarcin/budget-application/actions/workflows/ci.yml/badge.svg?event=pull_request)](https://github.com/kaminskimarcin/budget-application/actions/workflows/ci.yml)
[![CodeQL](https://github.com/kaminskimarcin/budget-application/actions/workflows/codeql.yml/badge.svg)](https://github.com/kaminskimarcin/budget-application/actions/workflows/codeql.yml)
[![Release](https://img.shields.io/github/v/release/kaminskimarcin/budget-application?include_prereleases&label=release)](https://github.com/kaminskimarcin/budget-application/releases)
[![Live](https://img.shields.io/badge/live-34--149--16--125.nip.io-success?logo=googlecloud&logoColor=white)](https://34-149-16-125.nip.io)

![Java](https://img.shields.io/badge/Java-21-orange?logo=openjdk)
![Spring Boot](https://img.shields.io/badge/Spring%20Boot-4-6DB33F?logo=springboot&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)
![Google Cloud](https://img.shields.io/badge/Google%20Cloud-europe--central2-4285F4?logo=googlecloud&logoColor=white)
![Terraform](https://img.shields.io/badge/Terraform-IaC-7B42BC?logo=terraform&logoColor=white)

| | |
|---|---|
| **Wersja produkcyjna (Live URL)** | **https://34-149-16-125.nip.io** |
| Healthcheck | https://34-149-16-125.nip.io/health |
| Aktualne wydanie | [v1.0.0-rc1](https://github.com/kaminskimarcin/budget-application/releases/tag/v1.0.0-rc1) (Release Candidate) |
| Tablica projektu | https://github.com/users/kaminskimarcin/projects/2/views/1 |
| Status | wdrożona w GCP, wdrożenia automatyczne po każdym merge do `main` |

## Spis treści

1. [Opis projektu](#opis-projektu)
2. [Stos technologiczny](#stos-technologiczny)
3. [Architektura systemu](#architektura-systemu)
4. [Specyfikacja REST API](#specyfikacja-rest-api)
5. [Quick Start](#quick-start)
6. [CI/CD](#cicd)
7. [Bezpieczeństwo i reguły zaporowe](#-bezpieczeństwo-i-reguły-zaporowe)
8. [Monitoring i FinOps](#-monitoring-i-finops)
9. [Testy integracyjne i E2E](#-testy-integracyjne-i-e2e)
10. [Wdrożenie w GCP](#wdrożenie-w-gcp)
11. [Struktura repozytorium i konfiguracja](#struktura-repozytorium)

---

## Opis projektu

Budget Application to webowa aplikacja do zarządzania budżetem osobistym.

**Cel biznesowy:** pomóc użytkownikowi kontrolować domowe finanse w jednym miejscu. Użytkownik zapisuje przychody i wydatki w kategoriach, ustala miesięczne limity budżetowe i cele oszczędnościowe, a aplikacja na bieżąco pokazuje podsumowanie miesiąca, wykresy, przekroczone limity i postęp celów. Dzięki temu widać, na co faktycznie idą pieniądze i ile trzeba odkładać co miesiąc, żeby zdążyć z celem.

| Moduł | Funkcje |
|---|---|
| Pulpit | KPI miesiąca z porównaniem do poprzedniego, wykres przychodów i wydatków z 6 miesięcy, struktura wydatków, budżety blisko limitu, postęp celów |
| Transakcje | dodawanie, edycja, usuwanie, wyszukiwanie, filtry (typ, kategoria, zakres dat), sortowanie, eksport CSV |
| Budżety | miesięczne limity w kategoriach ze statusem W normie / Blisko limitu / Przekroczony |
| Cele | cele oszczędnościowe z postępem, liczbą dni do terminu i kwotą potrzebną miesięcznie |

### Autorzy i role

Grupa **Budget Companions**, przedmiot Projekt zespołowy (aplikacja w chmurze publicznej), WSB Merito Wrocław.

| Imię i nazwisko | Nr studenta | Rola | Zakres odpowiedzialności |
|---|---|---|---|
| Marcin Kamiński | 76209 | **Project Manager**, DevOps, Frontend, Backend, DBA | jako PM: plan iteracji, tablica Kanban i Issues, przegląd i scalanie Pull Requestów, decyzje o zakresie wydania (Code Freeze v1.0.0); technicznie: infrastruktura GCP i Terraform, pipeline CI/CD, React, Spring Boot, PostgreSQL, dokumentacja |

Projekt jest realizowany jednoosobowo, dlatego wszystkie role w zespole pełni jedna osoba.

---

## Stos technologiczny

| Warstwa | Technologia |
|---|---|
| Frontend | React 19 (Vite 8), Bootstrap 5, Vitest; w chmurze pliki statyczne w Cloud Storage za HTTPS Load Balancerem |
| Backend | Java 21, Spring Boot 4 (Spring Web MVC, Spring Data JPA, Bean Validation, Actuator), Flyway, JUnit 5 + MockMvc |
| Baza danych | PostgreSQL 16 (kontener Docker na VM `e2-micro` w podsieci prywatnej) |
| Chmura | Google Cloud Platform, region `europe-central2` (Warszawa): VPC, Cloud Load Balancing + certyfikat Google-managed, Cloud Run, Cloud Storage, Compute Engine, Cloud NAT, Artifact Registry, Secret Manager, Cloud Logging, Cloud Monitoring, Cloud Billing Budgets |
| IaC | Terraform (sieć, podsieci, reguły firewall), skrypty `gcloud` w `deploy/` |
| CI/CD | GitHub Actions (CI, CD, E2E), uwierzytelnianie do GCP przez OIDC (Workload Identity Federation) |
| Bezpieczeństwo kodu | Gitleaks, Trivy, CodeQL, Dependabot |
| Testy | Vitest, JUnit + MockMvc, Supertest (API), Playwright (E2E) |
| Kontrola wersji | Git + GitHub (gałęzie `feature/*`, `fix/*`, `release/*`, Pull Requesty, tagi wydań) |

---

## Architektura systemu

Aplikacja działa w izolowanej architekturze trójwarstwowej (Web / API / Database) w VPC `budget-vpc`. Jedynym publicznym wejściem jest globalny HTTPS Load Balancer z certyfikatem SSL zarządzanym przez Google. Przeglądarka łączy się tylko z Load Balancerem: strona i API są pod tym samym adresem (`/api/...`), dlatego w chmurze nie jest potrzebny CORS, a adres `*.run.app` usługi Cloud Run nie przyjmuje ruchu z Internetu.

```mermaid
graph TD
    Client["Użytkownik / Przeglądarka"] -->|"HTTPS / 443"| LB["HTTPS Load Balancer<br/>budget-lb-ip, cert Google-managed<br/>HTTP 80 → 301 HTTPS"]

    LB -->|"/ , /assets/*"| Web[("Cloud Storage<br/>budget-companions-web<br/>React SPA")]
    LB -->|"/api/*, /health"| App["Cloud Run budget-api<br/>Spring Boot, Java 21"]

    subgraph VPC["VPC budget-vpc, europe-central2"]
        subgraph SubA["Private Subnet A 10.0.2.0/24"]
            Egress["Direct VPC egress, tag api"]
        end
        subgraph SubB["Private Subnet B 10.0.3.0/24"]
            DB[("budget-db-1<br/>PostgreSQL 16, 10.0.3.10")]
        end
    end

    App --> Egress
    Egress -->|"Port 5432"| DB
    App -.->|"hasło bazy"| SM[["Secret Manager"]]
    App -->|"Logs"| Log["Cloud Logging + Monitoring<br/>dashboard, uptime /health, alerty"]
    DB -->|"Logs"| Log

    GH["GitHub Actions CI/CD"] -->|"OIDC, obraz"| AR["Artifact Registry"]
    AR --> App
    GH -->|"build frontendu"| Web

    subgraph Security["Security"]
        direction LR
        SG1["FW Web: 80/443 tylko z LB Google"]
        SG2["Ingress App: tylko Load Balancer"]
        SG3["FW DB: 5432 tylko z 10.0.2.0/24"]
        SG4["SSH tylko IAP, deny-all-ingress"]
    end
```

| Warstwa | Usługa GCP | Sieć | Dostępność |
|---|---|---|---|
| Web / Entry | HTTPS Load Balancer `budget-https-map` + bucket `budget-companions-web` | publiczny adres IP `budget-lb-ip` | HTTPS 443 z Internetu, HTTP 80 tylko przekierowuje na HTTPS |
| App Server | Cloud Run `budget-api` | Direct VPC egress z podsieci `budget-private-api` 10.0.2.0/24, tag `api` | ingress `internal-and-cloud-load-balancing`: tylko przez Load Balancer |
| Dane | VM `budget-db-1` (10.0.3.10) | podsieć `budget-private-db` 10.0.3.0/24, tag `db` | brak publicznego IP, port 5432 tylko z podsieci API |
| Logi i metryki | Cloud Logging, Cloud Monitoring | usługi zarządzane | dashboard, uptime check `/health`, alerty e-mail |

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
        UI->>LB: POST https://34-149-16-125.nip.io/api/transactions (JSON)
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

---

## Specyfikacja REST API

Bazowy adres: produkcja `https://34-149-16-125.nip.io/api`, lokalnie `http://localhost:8080/api`. Format danych: JSON (UTF-8), daty `RRRR-MM-DD`, kwoty jako liczby z maks. 2 miejscami po przecinku.

### Autoryzacja i wymagane parametry HTTP

| Element | Opis |
|---|---|
| Uwierzytelnianie użytkownika | brak: wersja v1.0.0 to aplikacja jednoużytkownikowa, endpointy nie wymagają tokenu ani nagłówka `Authorization`. Logowanie i osobne konta są zaplanowane w backlogu v2.0 |
| Kontrola dostępu na poziomie sieci | API jest dostępne wyłącznie przez HTTPS Load Balancer (TLS 1.2+). Bezpośrednie wywołanie adresu `*.run.app` zwraca 404 (ingress `internal-and-cloud-load-balancing`) |
| CORS | dozwolone tylko źródło z `CORS_ALLOWED_ORIGINS` (produkcja: `https://34-149-16-125.nip.io`, lokalnie `http://localhost:5173`), metody `GET, POST, PUT, DELETE, OPTIONS` |
| Dostęp do bazy i sekretów | hasło bazy w Secret Manager (tylko konto `budget-api-run`), GitHub Actions loguje się do GCP przez OIDC bez kluczy JSON |
| Nagłówki żądania | `Content-Type: application/json` wymagany dla `POST` i `PUT`, zalecany `Accept: application/json` |
| Parametry ścieżki | `{id}`: liczba całkowita (`Long`), inna wartość zwraca `400` |
| Nagłówki odpowiedzi | `Content-Type: application/json`, przy `201` nagłówek `Location` z adresem nowego zasobu, `/health` zwraca `Cache-Control: no-store` |

### Punkty końcowe

| Metoda | Endpoint | Opis | Body żądania | Statusy | Autoryzacja |
|---|---|---|---|---|---|
| GET | `/health` | stan backendu i połączenia z bazą (`SELECT 1`) | – | 200 OK, 503 Service Unavailable | publiczny |
| GET | `/actuator/health` | stan aplikacji Spring Boot | – | 200 OK | publiczny |
| GET | `/actuator/info` | nazwa i wersja (SHA commita) | – | 200 OK | publiczny |
| GET | `/api/transactions` | lista transakcji (sortowana po dacie) | – | 200 OK | brak (publiczny przez LB) |
| GET | `/api/transactions/{id}` | jedna transakcja | – | 200 OK, 400, 404 | brak (publiczny przez LB) |
| POST | `/api/transactions` | dodanie transakcji | `TransactionRequest` | 201 Created, 400 | brak (publiczny przez LB) |
| PUT | `/api/transactions/{id}` | edycja transakcji | `TransactionRequest` | 200 OK, 400, 404 | brak (publiczny przez LB) |
| DELETE | `/api/transactions/{id}` | usunięcie transakcji | – | 204 No Content, 404 | brak (publiczny przez LB) |
| GET | `/api/budgets` | lista limitów miesięcznych | – | 200 OK | brak (publiczny przez LB) |
| GET | `/api/budgets/{id}` | jeden budżet | – | 200 OK, 400, 404 | brak (publiczny przez LB) |
| POST | `/api/budgets` | dodanie budżetu dla kategorii | `BudgetRequest` | 201 Created, 400 | brak (publiczny przez LB) |
| PUT | `/api/budgets/{id}` | zmiana kategorii lub limitu | `BudgetRequest` | 200 OK, 400, 404 | brak (publiczny przez LB) |
| DELETE | `/api/budgets/{id}` | usunięcie budżetu | – | 204 No Content, 404 | brak (publiczny przez LB) |
| GET | `/api/goals` | lista celów (sortowana po terminie) | – | 200 OK | brak (publiczny przez LB) |
| GET | `/api/goals/{id}` | jeden cel | – | 200 OK, 400, 404 | brak (publiczny przez LB) |
| POST | `/api/goals` | dodanie celu | `GoalRequest` | 201 Created, 400 | brak (publiczny przez LB) |
| PUT | `/api/goals/{id}` | edycja celu (np. dopłata do odłożonej kwoty) | `GoalRequest` | 200 OK, 400, 404 | brak (publiczny przez LB) |
| DELETE | `/api/goals/{id}` | usunięcie celu | – | 204 No Content, 404 | brak (publiczny przez LB) |

### Modele danych (body żądania)

| Model | Pola i reguły walidacji |
|---|---|
| `TransactionRequest` | `date` (wymagana, `RRRR-MM-DD`), `description` (wymagany, do 255 znaków), `category` (wymagana, do 100 znaków), `amount` (wymagana, maks. 2 miejsca po przecinku), `type` (`INCOME` dla kwoty > 0, `EXPENSE` dla kwoty < 0) |
| `BudgetRequest` | `category` (wymagana, unikalna bez względu na wielkość liter), `limit` (wymagany, > 0) |
| `GoalRequest` | `name` (wymagana, do 150 znaków), `targetAmount` (> 0), `savedAmount` (≥ 0), `deadline` (wymagany, `RRRR-MM-DD`) |

Przykład:

```bash
curl -i -X POST https://34-149-16-125.nip.io/api/transactions \
  -H "Content-Type: application/json" \
  -d '{"date":"2026-10-24","description":"Pizza z przyjaciółmi","category":"Jedzenie","amount":-74.90,"type":"EXPENSE"}'
```

Odpowiedź `201 Created` z nagłówkiem `Location: https://34-149-16-125.nip.io/api/transactions/11`:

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

Budżet: `{ "category": "Zdrowie", "limit": 300.00 }`, cel: `{ "name": "Nowy rower", "targetAmount": 3500.00, "savedAmount": 700.00, "deadline": "2027-05-31" }`.

### Kody odpowiedzi i format błędów

| Kod | Znaczenie |
|---|---|
| 200 OK | poprawny odczyt lub aktualizacja |
| 201 Created | utworzono zasób, nagłówek `Location` wskazuje jego adres |
| 204 No Content | usunięto zasób |
| 400 Bad Request | błąd walidacji, niepoprawny JSON lub typ parametru |
| 404 Not Found | zasób o podanym `id` nie istnieje |
| 405 Method Not Allowed | metoda HTTP nieobsługiwana dla adresu |
| 500 Internal Server Error | nieoczekiwany błąd serwera (np. brak połączenia z bazą) |
| 503 Service Unavailable | tylko `/health`: baza danych nie odpowiada |

Każdy błąd ma ten sam format:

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

---

## Quick Start

Uruchomienie lokalne w mniej niż 5 minut. Wymagania: Git, Docker Desktop, Node.js 22 (do frontendu). Java 21 i Maven 3.9+ są potrzebne tylko przy uruchamianiu backendu bez Dockera.

```bash
# 1. Klonowanie i przejście do katalogu
git clone https://github.com/kaminskimarcin/budget-application.git
cd budget-application

# 2. Konfiguracja zmiennych środowiskowych
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local

# 3. Baza danych i API (Docker)
cd backend
docker compose up -d --build
curl http://localhost:8080/health

# 4. Frontend
cd ../frontend
npm install
npm run dev
```

Aplikacja: http://localhost:5173, API: http://localhost:8080/api. Na Windows w PowerShell zamiast `cp` można użyć `Copy-Item`. Flyway przy pierwszym starcie tworzy tabele i dane przykładowe.

### Zmienne środowiskowe

Wartości w plikach `.env.example` działają lokalnie bez zmian. Prawdziwe pliki `.env` i `.env.local` są w `.gitignore` i nigdy nie trafiają do repozytorium.

| Plik | Zmienna | Opis |
|---|---|---|
| `backend/.env.example` | `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER` | adres i dane logowania PostgreSQL (w Docker Compose `DB_HOST` jest nadpisywany na `db`) |
| | `DB_PASSWORD` | hasło bazy; lokalnie dowolne, w GCP pobierane z Secret Manager |
| | `CORS_ALLOWED_ORIGINS` | adres frontendu, z którego API przyjmuje zapytania |
| `frontend/.env.example` | `VITE_API_BASE_URL` | adres API; lokalnie `http://localhost:8080/api`, w chmurze `/api` (ten sam adres co strona) |
| zmienna systemowa | `LIVE_APP_URL` | adres aplikacji dla testów z katalogu `tests/` |
| GitHub → Settings → Variables | `APP_DOMAIN`, `GCP_PROJECT_ID` | domena produkcyjna i projekt GCP dla workflow CD |

### Przydatne polecenia

| Polecenie | Katalog | Działanie |
|---|---|---|
| `mvn spring-boot:run` | `backend` | API bez Dockera (wymaga własnego PostgreSQL z bazą i użytkownikiem `budget`) |
| `mvn test` | `backend` | testy jednostkowe backendu |
| `npm test`, `npm run lint`, `npm run build` | `frontend` | testy Vitest, lint (oxlint), build produkcyjny |
| `npm run test:api`, `npm run test:e2e` | `tests` | testy API i E2E na działającej aplikacji (opis w sekcji Testy) |
| `docker compose down -v` | `backend` | zatrzymanie kontenerów i usunięcie danych lokalnej bazy |

---

## CI/CD

```
Pull Request → CI (Gitleaks, Trivy, frontend, backend) → merge do main
→ CD: CI → Deploy App (Cloud Run) → Deploy Web (Cloud Storage) → Live healthcheck → E2E
```

| Workflow | Plik | Kiedy | Co robi |
|---|---|---|---|
| CI & Security Scan | `.github/workflows/ci.yml` | każdy PR do `main` i `release/**`, wywoływany też przez CD | Gitleaks, Trivy, frontend (`npm ci`, `lint`, `test`, `build`), backend (`mvn verify`) |
| CD Deploy to GCP | `.github/workflows/deploy.yml` | push do `main` (merge PR), ręcznie | obraz do Artifact Registry, wdrożenie Cloud Run, build frontendu do Cloud Storage, healthcheck HTTPS, wersji i przekierowania |
| E2E Tests | `.github/workflows/e2e.yml` | ostatni job CD, ręcznie | testy API (Supertest) i E2E (Playwright headless) na produkcji, raporty jako artefakty |
| CodeQL | `.github/workflows/codeql.yml` | push i PR do `main`, co tydzień | statyczna analiza bezpieczeństwa Java i JavaScript |
| Dependabot | `.github/dependabot.yml` | co tydzień | PR z aktualizacjami npm, Maven, Docker i GitHub Actions |

Zasady pracy z repozytorium:

- praca na gałęziach `feature/<nazwa>` i `fix/issue-<nr>`, bez bezpośrednich commitów do `main`,
- każda zmiana trafia do `main` przez Pull Request podpięty pod Issue z tablicy projektu, zielone CI jest warunkiem merge,
- od Bloku 12 obowiązuje Code Freeze: gałąź `release/v1.0.0` chroniona rulesetem, wydania oznaczane tagami `vMAJOR.MINOR.PATCH-rcX`.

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
| HTTPS Load Balancer | ok. 18 USD / mies., usuwany po prezentacji projektu (komendy w sekcji Wdrożenie w GCP) |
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

## Wdrożenie w GCP

Jednorazowo w Cloud Shell (jako właściciel projektu):

```bash
cd terraform && terraform init && terraform apply && cd ..
cd backend && bash deploy/deploy-db.sh && cd ..
bash deploy/setup-cd-gcp.sh
bash deploy/setup-https-gcp.sh
ALERT_EMAILS=<adres e-mail> bash deploy/setup-monitoring-gcp.sh
```

| Skrypt | Co tworzy |
|---|---|
| `terraform/` | VPC `budget-vpc`, trzy podsieci, Cloud NAT, reguły firewall |
| `backend/deploy/deploy-db.sh` | VM `budget-db-1` z PostgreSQL 16 w Dockerze (startup script `db-startup.sh`), hasło w Secret Manager |
| `deploy/setup-cd-gcp.sh` | konta usługowe, OIDC dla GitHub Actions, Artifact Registry, bucket na frontend |
| `deploy/setup-https-gcp.sh` | HTTPS Load Balancer z certyfikatem Google, przekierowanie HTTP → HTTPS, ingress Cloud Run tylko z Load Balancera; na końcu wypisuje domenę do zmiennej `APP_DOMAIN` |
| `deploy/setup-monitoring-gcp.sh` | alert budżetowy, kanały e-mail, logi bazy w Cloud Logging, uptime check `/health`, polityki alertów i dashboard |

Kolejne wdrożenia robi workflow `CD Deploy to GCP` po każdym merge do `main`.

Wyłączenie kosztownych zasobów po zakończeniu projektu (Load Balancer to ok. 18 USD / mies.):

```bash
gcloud compute forwarding-rules delete budget-https-rule budget-http-rule --global --quiet
gcloud compute target-https-proxies delete budget-https-proxy --global --quiet
gcloud compute target-http-proxies delete budget-http-proxy --global --quiet
gcloud compute url-maps delete budget-https-map budget-http-redirect --global --quiet
gcloud compute instances stop budget-db-1 --zone europe-central2-a
```

---

## Struktura repozytorium

```
budget-application/
├── .github/
│   ├── workflows/             ci.yml, deploy.yml, e2e.yml, codeql.yml
│   └── dependabot.yml
├── backend/                   API: Java 21, Spring Boot (opis w backend/README.md)
│   ├── src/main/java/...      controller, service, repository, model, dto, exception, config
│   ├── src/main/resources/    application.yml, migracje Flyway
│   ├── deploy/                VM bazy danych w GCP
│   ├── docker-compose.yml     lokalnie PostgreSQL + API
│   └── .env.example
├── frontend/                  React 19 + Vite (opis w frontend/README.md)
│   ├── src/                   api, components, domain, hooks, pages, utils
│   └── .env.example
├── deploy/                    skrypty GCP: OIDC/CD, HTTPS Load Balancer, monitoring (dashboard w deploy/monitoring)
├── terraform/                 sieć VPC, podsieci i firewall
├── tests/                     testy integracyjne API (Supertest) i E2E (Playwright)
├── .gitignore
├── .gitleaksignore
└── README.md
```

### Konfiguracja i czystość repozytorium

- Adresy usług (URL API, adres bazy danych) nie są wpisane na sztywno w kodzie. Aplikacja odczytuje je ze zmiennych środowiskowych (`VITE_API_BASE_URL`, `DB_*`, `CORS_ALLOWED_ORIGINS`), a workflow CD ze zmiennych repozytorium (`APP_DOMAIN`, `GCP_PROJECT_ID`) i sekretów GitHub (`GCP_WIF_PROVIDER`, `GCP_DEPLOY_SA`, `GCP_RUN_SA`).
- Szablony zmiennych: `backend/.env.example` i `frontend/.env.example`. Pliki z prawdziwymi wartościami (`.env`, `.env.local`, `terraform.tfvars`, stan Terraform) są w `.gitignore`.
- W repozytorium nie ma katalogów `node_modules/`, `dist/`, `target/`, raportów testów ani plików IDE.
- Gitleaks sprawdza każdy Pull Request i każde wdrożenie. Plik `.gitleaksignore` zawiera tylko odciski dwóch fikcyjnych wartości z kontrolowanego testu wycieku z Bloku 07 (PR #17, nigdy nie scalony do `main`, gałąź testowa usunięta). Nie były to prawdziwe klucze ani hasła.
- Kod źródłowy nie zawiera zakomentowanych bloków ani logów diagnostycznych (`console.log`, `System.out`). Usunięto nieużywane skrypty wdrożenia na maszyny wirtualne `budget-web-1` i `budget-api-1` (zastąpione przez Cloud Storage i Cloud Run w Bloku 08).
