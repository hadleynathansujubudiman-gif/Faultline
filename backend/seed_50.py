"""Seed the 50-student class 10C dataset directly into SQLite.

Run:  .venv/Scripts/python seed_50.py
"""
import sqlite3
from pathlib import Path

from pipeline import diagnose

DB = Path(__file__).parent / "faultline.db"
text = (Path(__file__).parent / "sample_data" / "class10c_50students.txt").read_text()
guide = text.split("STUDENT ANSWERS")[0].split("MARKING GUIDE")[1].strip()
answers = text.split("STUDENT ANSWERS")[1].strip()
materials = ("Taught: collecting like terms, expanding double brackets (grid method), "
             "solving equations with negatives, adding fractions with unlike denominators, "
             "speed = distance / time, difference of two squares.")

report = diagnose(guide, answers, materials, topic="Year 10 mixed-topic algebra and number quiz")
conn = sqlite3.connect(DB)
cur = conn.execute(
    "INSERT INTO diagnoses (class_name, subject, marking_guide, answers_text, materials) VALUES (?,?,?,?,?)",
    ("10C", "Maths", guide, answers, materials),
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
print("MODE:", report["mode"], "| labels:", len(report["labels"]), "| saved as diagnosis", diag_id)
for c in report["clusters"]:
    print(f"  {c['question_id']:>3}: {c['student_count']:>2} students [{c['severity']:>11}] {c['misconception'][:60]}")
