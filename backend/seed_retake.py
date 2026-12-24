"""Seed the retake exam (2 weeks after reteach) directly into SQLite.

Run:  .venv/Scripts/python seed_retake.py
"""
import sqlite3
from pathlib import Path

from pipeline import diagnose

DB = Path(__file__).parent / "faultline.db"
text = (Path(__file__).parent / "sample_data" / "class10b_retake.txt").read_text()
guide = text.split("STUDENT ANSWERS")[0].split("MARKING GUIDE")[1].replace("(same 6 questions as before)", "").strip()
answers = text.split("STUDENT ANSWERS")[1].strip()
materials = ("Taught: expanding double brackets (grid method), solving linear "
             "equations with negatives, adding fractions with unlike denominators, "
             "speed = distance / time, difference of two squares. RETAKE after targeted revision.")

report = diagnose(guide, answers, materials)
conn = sqlite3.connect(DB)
cur = conn.execute(
    "INSERT INTO diagnoses (class_name, subject, marking_guide, answers_text, materials) VALUES (?,?,?,?,?)",
    ("10B", "Maths", guide, answers, materials),
)
diag_id = cur.lastrowid
for c in report["clusters"]:
    conn.execute(
        """INSERT INTO clusters (diagnosis_id, question_id, misconception, student_ids,
           student_count, evidence, suggestion, severity) VALUES (?,?,?,?,?,?,?,?)""",
        (diag_id, c["question_id"], c["misconception"], ", ".join(c["student_ids"]),
         c["student_count"], c["evidence"], c["suggestion"], c["severity"]),
    )
conn.commit(); conn.close()
print("MODE:", report["mode"])
print("Retake saved as diagnosis", diag_id)
for c in report["clusters"]:
    print(f"  {c['question_id']}: {c['student_count']} students {c['misconception']}")
