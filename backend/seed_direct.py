"""Seed the SQLite database DIRECTLY (no server needed) with the mock class.

Run:  .venv/Scripts/python seed_direct.py
"""
import sqlite3
from pathlib import Path

from pipeline import diagnose

DB = Path(__file__).parent / "faultline.db"
text = (Path(__file__).parent / "sample_data" / "class10b_mock.txt").read_text()
guide = text.split("STUDENT ANSWERS")[0].split("MARKING GUIDE")[1].strip()
answers = text.split("STUDENT ANSWERS")[1].strip()
materials = ("Taught: expanding double brackets (grid method), solving linear "
             "equations with negatives, adding fractions with unlike denominators, "
             "speed = distance / time, difference of two squares.")

report = diagnose(guide, answers, materials)
print("MODE:", report["mode"])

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
conn.commit()
conn.close()
print(f"Saved as diagnosis {diag_id}: {len(report['clusters'])} clusters")
for c in report["clusters"]:
    print(f"  Q{c['question_id']}: {c['student_count']:>2} students [{c['severity']:>11}] {c['misconception']}")
