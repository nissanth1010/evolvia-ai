# EVOLVIA AI

**Tagline:** Learn. Evolve. Excel.

EVOLVIA AI is an intelligent academic companion for school students (initially targeting Tamil Nadu State Board Classes 1–12 with English and Tamil support, and extensible to additional education boards).

---

## Project Structure

- `database/schema.sql` — 14-table Supabase PostgreSQL schema, triggers, Row Level Security (RLS) policies, and idempotent `promote_student_enrollment` function.
- `database/seed.sql` — Legitimate reference configuration data (education boards, academic years, subjects, grading rules). Zero fake student records.
- `backend/` — Node.js + Express.js REST API (`server.js`, `config/`, `middleware/`, `routes/`, `services/`, `utils/`, `tests/`).
- `frontend/` — Vanilla JS + HTML5 + CSS3 SPA (`index.html`, `css/styles.css`, `js/pages/`, `js/app.js`).

---

## 1. Supabase Setup

1. Create a new project in [Supabase](https://supabase.com/).
2. Open **SQL Editor** and run `database/schema.sql`.
3. Run `database/seed.sql` in the **SQL Editor** to populate education boards, academic years, subjects, and grading rules.
4. In **Project Settings -> API**, copy:
   - **Project URL** (`SUPABASE_URL`)
   - **anon / public** key (`SUPABASE_ANON_KEY`)
5. Never expose a `service_role` key in the frontend or use it for ordinary student operations. All student tables enforce Row Level Security (`auth.uid() = student_id`).

---

## 2. Environment Variables

### Backend (`backend/.env`)
Copy `backend/.env.example` to `backend/.env`:

```env
PORT=4000
NODE_ENV=development
FRONTEND_URL=http://localhost:5500
SUPABASE_URL=https://your-project-id.supabase.co
SUPABASE_ANON_KEY=your-supabase-anon-key
GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL=gemini-2.5-flash
```

### Frontend (`frontend/js/env.js`)
Update `frontend/js/env.js` (also documented in `frontend/.env.example`) with **only public values**:

```js
window.__EVOLVIA_CONFIG__ = {
  SUPABASE_URL: 'https://your-project-id.supabase.co',
  SUPABASE_ANON_KEY: 'your-supabase-anon-key',
  API_BASE_URL: 'http://localhost:4000/api'
};
```

---

## 3. Local Development

### Start the Backend
```bash
cd backend
npm install
npm run dev
```
The API listens on `http://localhost:4000` (health check: `GET /api/health`).

### Run Backend Tests
```bash
cd backend
npm test
```

### Start the Frontend
Serve `frontend/` on port `5500` (matching `FRONTEND_URL` in `backend/.env`):
```bash
npx serve frontend -l 5500
```
Then open `http://localhost:5500`.

---

## 4. Deployment

### Backend on Render
1. Push the repository to GitHub.
2. Create a new **Web Service** on Render (or use `render.yaml` Blueprint) with Root Directory `backend`.
3. Build command: `npm install`
4. Start command: `npm start`
5. Set environment variables: `FRONTEND_URL` (your Vercel URL), `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `GEMINI_API_KEY`, `GEMINI_MODEL`.

### Frontend on Vercel
1. Update `frontend/js/env.js` with your production `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and Render `API_BASE_URL` (e.g., `https://evolvia-ai-api.onrender.com/api`).
2. Deploy `frontend/` as the Root Directory on Vercel (`frontend/vercel.json` handles SPA rewrites).

---

## 5. Known Limitations

- **Live Supabase & Gemini credentials:** This repository does not include live `.env` credentials; you must provide your own Supabase project and Google Gemini API key to test end-to-end persistence and AI responses.
- **AI Conversation History:** Chat history is kept in the active browser session (not persisted in a separate database table).
- **Automatic Progression:** Class progression depends on `academic_years.promotion_date` and a configured next academic year in `academic_years`; if the next year is not configured, progression displays a clear status message rather than fabricating a year.
