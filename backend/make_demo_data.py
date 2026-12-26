"""
Generates realistic demo data and loads it into the running Faultline API.

Creates TWO diagnoses for class 10B:
  1. "before" — the first quiz, rich misconceptions across 4 questions
  2. "after"  — a follow-up quiz 2 weeks later, after the teacher reteached

Run:  python make_demo_data.py   (server must be running on port 8000)
"""

import json
import urllib.request

BASE = "http://localhost:8000"

MARKING_GUIDE = """Q4 (Algebra - expanding): expand (x+3)(x+2). Answer: x^2 + 5x + 6
Q7 (Algebra - solving): solve 3x - 4 = 11. Answer: x = 5
Q9 (Number - fractions): 2/3 + 1/4. Answer: 11/12
Q12 (Geometry): area of a triangle, base 10cm height 6cm. Answer: 30 cm^2
"""

MATERIALS = ("Taught: expanding double brackets with the grid method; "
             "solving linear equations with balance method; adding fractions "
             "with common denominators; area formulas. Slides used: 'Unit 3 Algebra Basics'.")


def line(student, q, text):
    return f"- {student} (Q{q}): {text}"


# ---- BEFORE: 30 students, 21 wrong across 4 questions ----
BEFORE = "\n".join([
    # Q4 — bracket expansion cluster (5)
    line("A", 4, "wrote x^2+5x+5, added the two end numbers instead of multiplying them"),
    line("B", 4, "expanded wrongly, wrote 2x+5, treated (x+3)(x+2) as x+x times something"),
    line("D", 4, "wrote x^2+5x+5, same end-numbers-added mistake as A"),
    line("F", 4, "only multiplied the first terms, wrote x^2+6"),
    line("H", 4, "wrote x^2+5x+5, added instead of multiplied the constants"),
    # Q7 — sign error when rearranging cluster (5)
    line("C", 7, "wrote x=15/3 simplified wrong, kept -4 as +4 when moving it: 3x=11-4"),
    line("E", 7, "moved 4 to the other side but changed the sign wrongly: 3x=11+4"),
    line("G", 7, "wrote 3x=7 so x=7/3, subtracted instead of adding 4"),
    line("J", 7, "wrote x=11-4=7 divided by 3, sign mistake when rearranging"),
    line("L", 7, "wrote 3x=7, dropped the sign when moving 4 across"),
    # Q9 — fraction mishandling cluster (6)
    line("K", 9, "added numerators and denominators: wrote 3/7"),
    line("M", 9, "wrote 3/7, added top and bottom without common denominator"),
    line("N", 9, "wrote 2/7, mixed up which number to add"),
    line("P", 9, "wrote 3/6, used neither common denominator nor simplification"),
    line("R", 9, "wrote 3/7 again, no common denominator found"),
    line("S", 9, "multiplied the fractions instead of adding: wrote 2/12"),
    # Q12 — unit mishandling cluster (3)
    line("T", 12, "wrote 60, doubled instead of halved base times height"),
    line("U", 12, "wrote 60 cm^2, forgot to divide by 2"),
    line("V", 12, "wrote 30 but no units, dropped cm^2"),
    # scattered singles
    line("W", 7, "misread the question, solved 3x+4=11 instead"),
    line("Y", 9, "misread the question, subtracted the fractions instead of adding"),
    line("Z", 4, "simple arithmetic slip, method fine, wrote 6+2=7 in the last step"),
])

# ---- AFTER (2 weeks later, after reteaching brackets + fractions): 30 students ----
AFTER = "\n".join([
    line("A", 4, "correct, x^2+5x+6"),
    line("B", 4, "expanded wrongly again, wrote 2x+5, still treating brackets as addition"),
    line("D", 4, "correct, x^2+5x+6"),
    line("F", 4, "wrote x^2+6, still only multiplying the first terms"),
    line("H", 4, "correct, x^2+5x+6"),
    line("C", 7, "wrote 3x=11-4, sign error when rearranging persists"),
    line("E", 7, "correct, x=5"),
    line("G", 7, "wrote 3x=7, still subtracting instead of adding"),
    line("J", 7, "correct, x=5"),
    line("L", 7, "correct, x=5"),
    line("K", 9, "correct, 11/12"),
    line("M", 9, "correct, 11/12"),
    line("N", 9, "wrote 3/7, still adding straight across"),
    line("P", 9, "correct, 11/12"),
    line("R", 9, "wrote 3/7, still no common denominator"),
    line("S", 9, "correct, 11/12"),
    line("T", 12, "wrote 30 cm^2, correct"),
    line("U", 12, "wrote 60, still forgetting to halve"),
    line("V", 12, "wrote 30 cm^2, correct"),
    line("W", 7, "misread the question again, solved the wrong equation"),
    line("Y", 9, "correct, 11/12"),
    line("Z", 4, "correct, x^2+5x+6"),
])


def post(payload):
    req = urllib.request.Request(
        BASE + "/diagnoses",
        data=json.dumps(payload).encode(),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req) as resp:
        return json.loads(resp.read())


for label, answers in (("BEFORE", BEFORE), ("AFTER", AFTER)):
    result = post({
        "class_name": "10B",
        "subject": "Maths",
        "marking_guide": MARKING_GUIDE,
        "answers_text": answers,
        "materials": MATERIALS,
    })
    print(label, "->", result)

print("\nDone. Now open:")
print("  http://localhost:8000/diagnoses              (history list)")
print("  http://localhost:8000/docs                   (try the progress endpoint)")
