"""
Faultline backend — the "brain" server of the app.

WHAT THIS FILE IS:
  A list of "endpoints" (mailboxes). Your friend's frontend sends data
  to one of these URLs, and this code replies with JSON.

HOW TO RUN IT (from the `backend` folder in a terminal):
  1. Activate the virtual environment:  .venv\\Scripts\\activate
  2. Start the server:                  uvicorn main:app --reload
  3. Open http://localhost:8000/docs  ->  you can TEST every endpoint
     by clicking, with zero frontend. That page is your playground.
"""

import sqlite3
from contextlib import closing
from pathlib import Path

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel

from pipeline import diagnose  # our AI + logic brain (pipeline.py)

DB_PATH = Path(__file__).parent / "faultline.db"

app = FastAPI(
    title="Faultline API",
    description="Diagnoses WHY a class got questions wrong, not just who.",
    version="0.1.0",
)


# ---------- database helpers ----------

def init_db() -> None:
    """Create the tables if they don't exist. Runs once at startup."""
    with closing(sqlite3.connect(DB_PATH)) as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS diagnoses (
                id            INTEGER PRIMARY KEY AUTOINCREMENT,
                class_name    TEXT NOT NULL,
                subject       TEXT NOT NULL,
                marking_guide TEXT NOT NULL,
                answers_text  TEXT NOT NULL,
                materials     TEXT,
                created_at    TEXT DEFAULT (datetime('now'))
            );

            CREATE TABLE IF NOT EXISTS clusters (
                id            INTEGER PRIMARY KEY AUTOINCREMENT,
                diagnosis_id  INTEGER NOT NULL REFERENCES diagnoses(id),
                question_id   TEXT NOT NULL,
                misconception TEXT NOT NULL,
                student_ids   TEXT NOT NULL,
                student_count INTEGER NOT NULL,
                evidence      TEXT NOT NULL,
                suggestion    TEXT NOT NULL,
                severity      TEXT NOT NULL   -- 'whole-class' or 'small-group'
            );
            """
        )
        conn.commit()


# ---------- what the frontend is allowed to send us ----------

class DiagnosisInput(BaseModel):
    """The shape of data for POST /diagnoses. Pydantic auto-checks it."""
    class_name: str
    subject: str
    marking_guide: str   # the marking guide / correct answers, as text
    answers_text: str    # the anonymized student mistakes, typed by the teacher
    materials: str = ""  # optional: slides/notes so AI knows what was taught


# ---------- the endpoints (the API contract) ----------

@app.get("/")
def home() -> dict:
    return {"app": "Faultline", "status": "running"}


@app.post("/diagnoses")
def create_diagnosis(payload: DiagnosisInput) -> dict:
    """
    Step 1 of the contract.
    Receives the teacher's data -> runs the AI pipeline -> saves everything
    -> returns the new diagnosis's id.
    """
    if len(payload.answers_text.strip()) < 20:
        raise HTTPException(status_code=400, detail="answers_text looks empty — paste the student mistakes.")

    report = diagnose(payload.marking_guide, payload.answers_text, payload.materials)

    with closing(sqlite3.connect(DB_PATH)) as conn:
        cur = conn.execute(
            "INSERT INTO diagnoses (class_name, subject, marking_guide, answers_text, materials) VALUES (?,?,?,?,?)",
            (payload.class_name, payload.subject, payload.marking_guide, payload.answers_text, payload.materials),
        )
        diagnosis_id = cur.lastrowid
        for cluster in report["clusters"]:
            conn.execute(
                """INSERT INTO clusters
                   (diagnosis_id, question_id, misconception, student_ids,
                    student_count, evidence, suggestion, severity)
                   VALUES (?,?,?,?,?,?,?,?)""",
                (
                    diagnosis_id,
                    cluster["question_id"],
                    cluster["misconception"],
                    ", ".join(cluster["student_ids"]),
                    cluster["student_count"],
                    cluster["evidence"],
                    cluster["suggestion"],
                    cluster["severity"],
                ),
            )
        conn.commit()

    return {"diagnosis_id": diagnosis_id, "message": "Diagnosis saved."}


@app.get("/diagnoses/{diagnosis_id}/report")
def get_report(diagnosis_id: int) -> dict:
    """
    Step 2 of the contract. The report page asks for this.
    Returns everything the Misconception Report screen needs.
    """
    with closing(sqlite3.connect(DB_PATH)) as conn:
        conn.row_factory = sqlite3.Row
        diag = conn.execute("SELECT * FROM diagnoses WHERE id = ?", (diagnosis_id,)).fetchone()
        if diag is None:
            raise HTTPException(status_code=404, detail="Diagnosis not found.")
        rows = conn.execute(
            "SELECT * FROM clusters WHERE diagnosis_id = ? ORDER BY student_count DESC",
            (diagnosis_id,),
        ).fetchall()

    clusters = [
        {
            "question_id": r["question_id"],
            "misconception": r["misconception"],
            "student_ids": r["student_ids"].split(", "),
            "student_count": r["student_count"],
            "evidence": r["evidence"],
            "suggestion": r["suggestion"],
            "severity": r["severity"],
        }
        for r in rows
    ]
    return {
        "diagnosis_id": diagnosis_id,
        "class_name": diag["class_name"],
        "subject": diag["subject"],
        "created_at": diag["created_at"],
        "total_clusters": len(clusters),
        "clusters": clusters,
    }


@app.get("/diagnoses")
def list_diagnoses() -> dict:
    """History page: list every diagnosis ever made."""
    with closing(sqlite3.connect(DB_PATH)) as conn:
        conn.row_factory = sqlite3.Row
        rows = conn.execute(
            "SELECT id, class_name, subject, created_at FROM diagnoses ORDER BY created_at DESC"
        ).fetchall()
    return {"diagnoses": [dict(r) for r in rows]}


init_db()
