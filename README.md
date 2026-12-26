# Faultline — see where understanding breaks

Teacher-facing diagnostic tool: not "which students got it wrong" but
"WHY they got it wrong." AI + Education, ForgeHacks December 2026.

**Not another tutoring chatbot — this is for the teacher.**

## Frontend (React + Vite)

A calm, animated SaaS diagnostic dashboard built with React 19, Vite 8, Lenis smooth scroll, GSAP, Framer Motion, Three.js / React Three Fiber, Matter.js, and React Bits / 21st.dev-style components:

- **Dark & Light Mode** — Botanical charcoal dark theme and warm paper light theme (`localStorage`-persisted + OS preference).
- **Interactive 3D Signal Orbital Map** — Lazy-loaded Three.js orbital constellation whose satellite size, color, and orbit reflect cluster counts and types (`Revisit`, `Check`, `Strength`), with pointer-tracking tilt and hover tooltips.
- **Physics Teaching Notes** — Matter.js `FolderFloat` interactive notes shelf, rich-text editor with image paste/upload and color tones, and a 3D draggable `PaperCrumple` delete interaction with Undo.
- **Local-First Analysis + Optional AI Backend** — Works out of the box with a local sample engine and TXT/CSV uploads. Set `ANTHROPIC_API_KEY` in `.env` (see `.env.example`) to enable live Claude analysis via `server.mjs`.
- **Intervention History & Export** — Compare matching misconception cluster deltas across reports, delete with Undo, copy lesson moves, or export `.txt` summaries.

```bash
npm install
npm run dev
```

Open `http://localhost:4173`.

To run the production preview:

```bash
npm run build
npm run preview
```

---

## The API contract (agreed 20 Dec — frontend builds against this)

### `POST /diagnoses`
Frontend sends:
```json
{
  "class_name": "10B",
  "subject": "Maths",
  "marking_guide": "Q4: (x+3)(x+2) = x^2 + 5x + 6 ...",
  "answers_text": "- A: (x+3)(x+2) = x^2+5x+5 (sign error)\n- B: ...",
  "materials": "optional slides/notes text"
}
```
Backend replies: `{ "diagnosis_id": 3 }`

### `GET /diagnoses/{id}/report`
Backend replies (the Report screen renders this):
```json
{
  "diagnosis_id": 3,
  "class_name": "10B",
  "subject": "Maths",
  "total_clusters": 2,
  "clusters": [
    {
      "question_id": "Q4",
      "misconception": "Sign error when rearranging [SIGN_ERROR]",
      "student_ids": ["A", "D", "F"],
      "student_count": 3,
      "evidence": "A wrote x^2+5x+5 | D wrote ...",
      "suggestion": "Reteach to the WHOLE class ...",
      "severity": "small-group"
    }
  ]
}
```

### `GET /diagnoses` — list for the History page.

## Run the backend

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate          # Windows
pip install fastapi "uvicorn[standard]" google-genai python-dotenv
copy .env.example .env          # then paste your Gemini key into .env
uvicorn main:app --reload
```

Open http://localhost:8000/docs to test every endpoint with clicks.

## Design rules

- "AI reads, deterministic code decides" — the LLM only labels mistakes
  against our taxonomy; Python does all grouping/ranking/suggestions.
- Student data is anonymized end-to-end (Student A/B/C). No names, ever.
- The database file (faultline.db) never leaves this machine — gitignored.
