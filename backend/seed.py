"""Seed the database with the mock class-10B exam via the running API.

Run:  .venv/Scripts/python seed.py
Requires the server:  uvicorn main:app --reload
"""
import json
import urllib.request
from pathlib import Path

URL = "http://localhost:8000/diagnoses"
DATA = Path(__file__).parent / "sample_data" / "class10b_mock.txt"

text = DATA.read_text()
guide = text.split("STUDENT ANSWERS")[0].replace("FAKE CLASS 10B — MOCK EXAM DATA (simulated, for demo only)\nFormat per line: - <StudentID>: <their working/answer>\n\n", "").replace("MARKING GUIDE\n", "").strip()
answers = text.split("STUDENT ANSWERS")[1].strip()

payload = {
    "class_name": "10B",
    "subject": "Maths",
    "marking_guide": guide,
    "answers_text": answers,
    "materials": "Taught: expanding double brackets (grid method), solving linear "
                 "equations with negatives, adding fractions with unlike denominators, "
                 "speed = distance / time, difference of two squares.",
}

req = urllib.request.Request(
    URL, data=json.dumps(payload).encode(), headers={"Content-Type": "application/json"}
)
with urllib.request.urlopen(req, timeout=300) as resp:
    out = json.loads(resp.read())
print("Seeded:", out)

report_url = f"http://localhost:8000/diagnoses/{out['diagnosis_id']}/report"
with urllib.request.urlopen(report_url, timeout=60) as resp:
    report = json.loads(resp.read())

print(f"\nREPORT for diagnosis {report['diagnosis_id']} — {report['total_clusters']} clusters:")
for c in report["clusters"]:
    print(f"  {c['student_count']:>2} students [{c['severity']:>11}] {c['misconception']}")
    print(f"      -> {c['suggestion'][:90]}")
