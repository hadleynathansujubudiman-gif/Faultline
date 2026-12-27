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

import os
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

# Allow the frontend (different port) to call this API from the browser.
# Without this, Chrome/Firefox silently block every request. Lock down
# allow_origins before any real deployment; localhost only for now.
from fastapi.middleware.cors import CORSMiddleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:4173", "http://127.0.0.1:4173"],
    allow_methods=["*"],
    allow_headers=["*"],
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


@app.get("/classes/{class_name}/history")
def class_history(class_name: str) -> dict:
    """
    History + trend: every diagnosis for a class, plus how each misconception
    moved between the first and the most recent diagnosis.

    Deterministic: pure SQL + Python. Trend logic:
      'improved'  = latest count < first count
      'worsened'  = latest count > first count
      'unchanged' = equal
    Misconceptions matched by the code in brackets in the stored string
    (e.g. 'Sign error ... [SIGN_ERROR]'), since names may vary slightly.
    """
    import re

    with closing(sqlite3.connect(DB_PATH)) as conn:
        conn.row_factory = sqlite3.Row
        diags = conn.execute(
            """SELECT id, class_name, subject, created_at FROM diagnoses
               WHERE class_name = ? ORDER BY created_at ASC""",
            (class_name,),
        ).fetchall()
        if not diags:
            raise HTTPException(status_code=404, detail=f"No diagnoses for class {class_name}.")

        rows = conn.execute(
            """SELECT c.diagnosis_id, c.misconception, c.student_count
               FROM clusters c
               JOIN diagnoses d ON d.id = c.diagnosis_id
               WHERE d.class_name = ?
               ORDER BY c.diagnosis_id ASC""",
            (class_name,),
        ).fetchall()

    by_diag: dict[int, list] = {d["id"]: [] for d in diags}
    for r in rows:
        m = re.search(r"\[([A-Z_]+)\]", r["misconception"])
        code = m.group(1) if m else r["misconception"]
        by_diag[r["diagnosis_id"]].append(
            {"code": code, "misconception": r["misconception"], "student_count": r["student_count"]}
        )

    # trend: compare earliest vs latest diagnosis per misconception code
    first_counts: dict[str, int] = {}
    latest_counts: dict[str, int] = {}
    for c in by_diag[diags[0]["id"]]:
        first_counts[c["code"]] = c["student_count"]
    for c in by_diag[diags[-1]["id"]]:
        latest_counts[c["code"]] = c["student_count"]
    trends = []
    for code in sorted(set(first_counts) | set(latest_counts)):
        a, b = first_counts.get(code, 0), latest_counts.get(code, 0)
        trends.append({
            "misconception_code": code,
            "first_count": a,
            "latest_count": b,
            "status": "improved" if b < a else ("worsened" if b > a else "unchanged"),
        })

    return {
        "class_name": class_name,
        "diagnosis_count": len(diags),
        "diagnoses": [
            {"id": d["id"], "subject": d["subject"], "created_at": d["created_at"],
             "clusters": by_diag[d["id"]]}
            for d in diags
        ],
        "trends": trends,
    }


# ---------- compatibility routes for the React frontend ----------
# The React app (vite proxy on :4173) calls /api/*. These translate its
# request/response shapes onto the same pipeline + SQLite as the contract
# routes above, so there is exactly ONE diagnosis brain (pipeline.py).

class AnalyzeInput(BaseModel):
    guide: str = ""
    responses: str = ""
    materials: str = ""
    intervention: str = ""
    className: str = "10B"
    topic: str = ""
    demo: bool = False


@app.get("/api/status")
def api_status() -> dict:
    return {"aiReady": bool(os.getenv("GEMINI_API_KEY"))}


@app.post("/api/analyze")
def api_analyze(payload: AnalyzeInput) -> dict:
    if not payload.responses.strip():
        raise HTTPException(status_code=400, detail="Add anonymised student answers before analyzing.")
    if len(payload.guide) + len(payload.responses) + len(payload.materials) > 120_000:
        raise HTTPException(status_code=413, detail="This demo accepts up to 120,000 characters per diagnosis.")

    report = diagnose(payload.guide, payload.responses, payload.materials, topic=payload.topic)
    clusters = report["clusters"]

    # unique students reviewed = distinct labels in the AI output
    students = {str(l.get("student", "?")) for l in report["labels"]}
    responses_reviewed = len(students)

    # question overview: per question, students correct vs total answering
    from collections import defaultdict
    per_question = defaultdict(lambda: {"wrong": 0, "total": 0})
    for l in report["labels"]:
        q = str(l.get("question", "Q?"))
        per_question[q]["total"] += 1
        if not l.get("correct"):
            per_question[q]["wrong"] += 1
    questions = [
        {
            "label": q,
            "correctCount": max(v["total"] - v["wrong"], 0),
            "flagged": v["wrong"] > 0,
            "flagReason": f"{v['wrong']} responses share a misconception." if v["wrong"] else "",
        }
        for q, v in sorted(per_question.items())
    ]

    # patterns: severity whole-class -> REVISIT, small-group -> CHECK
    patterns = [
        {
            "label": c["misconception"].split(" [")[0],
            "count": c["student_count"],
            "confidence": "high" if c["student_count"] >= 5 else "medium",
            "reasoning": c["evidence"],
            "evidence": [e for e in c["evidence"].split(" | ") if e][:3],
            "teacherMove": c["suggestion"],
            "type": "REVISIT" if c["severity"] == "whole-class" else "CHECK",
        }
        for c in clusters
    ]
    biggest = max(patterns, key=lambda p: p["count"]) if patterns else None

    return {
        "responsesReviewed": responses_reviewed,
        "questions": questions,
        "wholeClassReteach": biggest["teacherMove"] if biggest else "No whole-class reteach needed — praise the class and extend the strong students.",
        "examPractice": f"Exam-style question on '{payload.topic or 'the assessed topic'}' targeting the flagged misconceptions, marked with the original rubric.",
        "patterns": patterns,
        "mode": report["mode"],
        "diagnosisId": _save_report(payload, report),
        "notice": "Report ready. Check the evidence and decide what the class needs next." if report["mode"] != "fallback (no GEMINI_API_KEY)" else "AI key not configured on the backend — this report used keyword fallback. Ask Hadley to check backend/.env.",
    }


def _save_report(payload: AnalyzeInput, report: dict) -> int:
    """Persist through the same tables as POST /diagnoses."""
    with closing(sqlite3.connect(DB_PATH)) as conn:
        cur = conn.execute(
            "INSERT INTO diagnoses (class_name, subject, marking_guide, answers_text, materials) VALUES (?,?,?,?,?)",
            (payload.className or "10B", payload.topic or "General", payload.guide, payload.responses, payload.materials),
        )
        diag_id = cur.lastrowid
        if diag_id is None:
            raise HTTPException(status_code=500, detail="Failed to save diagnosis.")
        for c in report["clusters"]:
            conn.execute(
                """INSERT INTO clusters (diagnosis_id, question_id, misconception, student_ids,
                   student_count, evidence, suggestion, severity) VALUES (?,?,?,?,?,?,?,?)""",
                (diag_id, c["question_id"], c["misconception"], ", ".join(c["student_ids"]),
                 c["student_count"], c["evidence"], c["suggestion"], c["severity"]),
            )
        conn.commit()
    return int(diag_id)


# run at import time so the DB always exists before first request
init_db()
