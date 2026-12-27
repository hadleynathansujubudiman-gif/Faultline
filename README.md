# Faultline — see where understanding breaks

Teacher-facing diagnostic tool: not "which students got it wrong" but
"WHY they got it wrong." AI + Education, ForgeHacks December 2026.

**Not another tutoring chatbot — this is for the teacher.**

## Frontend (React + Vite)

A calm, animated SaaS diagnostic dashboard built with React 19, Vite 8, Lenis smooth scroll, GSAP, Framer Motion, Matter.js, and React Bits / 21st.dev-style components:

- **Dark & Light Mode** — Botanical charcoal dark theme and warm paper light theme (`localStorage`-persisted + OS preference).
- **Clean Reasoning Breakdown** — Stacked proportional bar and percentage table summarizing cluster counts and types (`Revisit`, `Check`, `Strength`).
- **Physics Teaching Notes** — Matter.js `FolderFloat` interactive notes shelf, rich-text editor with image paste/upload and color tones, and a 3D draggable `PaperCrumple` delete interaction with Undo.
- **One AI brain** — all analysis runs through the FastAPI backend (`backend/`) on the Gemini pipeline with our misconception taxonomy; `server.mjs` is legacy and unused.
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

---

## Try it yourself (judges, this means you)

Two terminals, two minutes:

```bash
# Terminal 1 — backend (needs Python 3.10+)
cd backend
python -m venv .venv && .venv\Scripts/activate      # Windows; macOS/Linux: source .venv/bin/activate
pip install fastapi "uvicorn[standard]" google-genai python-dotenv
copy .env.example .env      # paste your free Gemini key from aistudio.google.com
uvicorn main:app --reload

# Terminal 2 — frontend (needs Node 18+)
npm install
npm run dev
```

Open http://localhost:4173. The badge top-right should say **AI connected**.
In **New diagnosis**, paste the contents of
`backend/sample_data/class10c_50students.txt` — a simulated 50-student, 6-question
quiz with 12 planted misconception types — then run the diagnosis.
No key? It still works: the backend falls back to keyword labeling and tells you so.
The badge shows **Demo data** and every report is labelled honestly.

Want the full arc? Seed two datasets and compare:
```bash
.venv\Scripts\python seed_50.py        # first quiz (50 students, 11 clusters)
.venv\Scripts\python seed_retake.py    # retake 2 weeks after the reteach
```
Then open `GET /classes/10B/history` at http://localhost:8000/docs — the trend
view shows which misconceptions improved after the teacher acted.

All student data in `sample_data/` is simulated. No real names, ever.

## Architecture — one brain

```
React UI (:4173) ──/api──▶ FastAPI (:8000) ──▶ Gemini (labels only)
                                  │
                                  ▼
                               SQLite (diagnoses, clusters)
```

"AI reads, deterministic code decides": the LLM only labels answers against our
taxonomy (evidence + confidence). Grouping, counting, ranking, severity and
trends are plain Python — same input, same output. Key files: `backend/main.py`,
`backend/pipeline.py`. History/trends endpoint: `GET /classes/{class}/history`.
