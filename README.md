# Faultline — see where understanding breaks

Teacher-facing diagnostic tool: not "which students got it wrong" but
"WHY they got it wrong." AI + Education, ForgeHacks December 2026.

**Not another tutoring chatbot — this is for the teacher.**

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
