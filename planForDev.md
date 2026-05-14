# Application Tracker

## Prosjektbeskrivelse

Dette prosjektet skal være en enkel moderne webapp for å tracke jobbsøknader.  
Appen skal være bygget med JavaScript/TypeScript og fungere som en personlig “Application Tracker” hvor brukere kan lagre, organisere og analysere jobbprosesser.

Målet er å lage en oversiktlig app med fokus på:

- tracking av søknader
- status/prosess
- statistikk
- visualisering av søknadsflyt
- Sankey-diagrammer for analyse av avslag, intervjuer og tilbud

---

# Kjernefunksjoner

## 1. Authentication

Brukere skal kunne:

- registrere konto
- logge inn/logge ut
- kun se sine egne søknader

### Foreløpig plan

- Supabase Auth eller Firebase Auth

---

## 2. Application CRUD

Brukeren skal kunne:

- opprette ny søknad
- redigere søknad
- slette søknad
- markere status
- se tidligere søknader

### Hver søknad skal inneholde

| Felt | Beskrivelse |
|---|---|
| Company | Bedrift |
| Position | Rolle/stilling |
| Deadline | Søknadsfrist |
| Application Link | Link til stillingsannonse |
| Applied Date | Dato sendt |
| Current Status | Nåværende status |
| Process Stage | Hvor langt i prosessen brukeren er |
| Offer Response | Accepted / Declined |
| Notes | Egne notater |
| Tags | frontend/backend/internship/etc |

---

## 3. Status System

Appen skal ha standardiserte statuser for å kunne analysere data senere.

### Eksempel på statuser

- Wishlist
- Planned
- Applied
- Screening
- Interview 1
- Interview 2
- Technical Case
- Final Interview
- Offer
- Accepted
- Rejected
- Ghosted
- Withdrawn

Statusene skal kunne endres enkelt via dropdown eller drag-and-drop.

---

## 4. Dashboard

Planen er et dashboard som viser:

- Total applications
- Active applications
- Interviews
- Offers
- Rejections
- Acceptance rate
- Response rate
- Average time to response

Dashboardet skal være enkelt og visuelt, og man kan endre det etter hva man vil se.

### Brukeren skal kunne

- filtrere på status
- filtrere på dato
- søke etter bedrift
- sortere etter:
  - deadline
  - applied date
  - status
  - newest/oldest

---

## 5. Sankey Diagram Feature

En viktig feature er Sankey-diagrammer som viser flyten mellom søknadssteg.

### Eksempler

- Applied → Rejected
- Applied → Interview
- Interview → Offer
- Offer → Accepted
- Offer → Declined

### Målet er å visualisere

- hvor brukeren faller ut i prosessen
- hvilke steg som gir flest avslag
- konverteringsrate mellom steg

---

## 6. Foreløpig planlagt Tech Stack

### Frontend

- React
- TypeScript
- Tailwind CSS
- React Router

### Backend

- Supabase

### Database

- PostgreSQL (via Supabase)

### Charts

- Nivo
- Recharts

---

## 7. Eventuelle fremtidsfeatures

Mulige features senere:

- Upload av CV
- Flere CV-versjoner per søknad
- Auto reminders før frist
- Export til CSV/PDF av Sankey-diagrammer og tabeller
- Mobil app?

---

## 8. Database Structure

### Eksempel

```sql
applications
- id
- user_id
- company
- position
- deadline
- application_link
- applied_date
- current_status
- process_stage
- offer_response
- notes
- created_at
