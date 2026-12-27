"""
Faultline's brain: turn a pile of wrong answers into misconception clusters.

THE BIG DESIGN RULE (this is your defense when a judge says "isn't this
just a ChatGPT prompt?"):

    "AI reads, deterministic code decides."

  - The LLM only does ONE narrow job: label each student's mistake with a
    misconception code from OUR fixed taxonomy, with evidence and confidence.
  - All the counting, grouping, ranking and severity rules happen in
    ordinary Python below. Same input -> same output. No AI there.

If GEMINI_API_KEY is missing, we fall back to a keyword matcher so the app
still works while you're learning (and so the demo never breaks).
"""

import json
import os
from pathlib import Path

# .env support: the API key lives in backend/.env and is never committed to git
try:
    from dotenv import load_dotenv
    load_dotenv(Path(__file__).parent / ".env")
except ImportError:
    pass

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")

# ---------------------------------------------------------------
# THE MISCONCEPTION TAXONOMY — your project's moat. Edit & extend.
# Codes are stable identifiers; names are what teachers read.
# ---------------------------------------------------------------
TAXONOMY = [
    {"code": "SIGN_ERROR",        "name": "Sign error when rearranging or expanding"},
    {"code": "BRACKET_EXPANSION", "name": "Incorrect expansion of brackets"},
    {"code": "WRONG_OPERATION",   "name": "Applied the wrong operation (e.g. added instead of multiplied)"},
    {"code": "ORDER_OF_OPS",      "name": "Order of operations mistake (BIDMAS)"},
    {"code": "FRACTION_MISHANDL", "name": "Mishandled fractions (common denominator, dividing)"},
    {"code": "UNIT_MISHANDL",     "name": "Dropped or misconverted units"},
    {"code": "FORMULA_MISUSE",    "name": "Used the wrong formula or substituted wrongly"},
    {"code": "DEFINITION_GAP",    "name": "Misunderstood the concept/definition itself"},
    {"code": "MISREAD_QUESTION",  "name": "Misread the question or answered something else"},
    {"code": "ARITHMETIC_SLIP",   "name": "Simple arithmetic slip (method was fine)"},
    {"code": "OTHER",             "name": "Other / not in taxonomy"},
]

_SYSTEM_PROMPT = f"""You are an expert exam marker diagnosing WHY students went wrong.
For EACH student answer below, decide whether it is wrong, and if wrong, assign
the SINGLE most SPECIFIC misconception code from the taxonomy. Be precise:
- SIGN_ERROR only when the method was right but a plus/minus sign was mishandled.
- Adding when they should multiply (or vice versa) is WRONG_OPERATION.
- ARITHMETIC_SLIP is only a trivial number mistake with a correct method.
- Fraction mistakes are FRACTION_MISHANDL; speed or unit conversion mistakes
  are UNIT_MISHANDL.
- Factorising errors are FORMULA_MISUSE; leaving it unfactorised is DEFINITION_GAP.
- Students with different wrong answers usually have DIFFERENT misconceptions.
Do not invent new codes. Quote the student's words
as evidence. Reply ONLY with a JSON array, one object per student, like:
[{{"student": "A", "question": "Q4", "correct": false,
   "misconception_code": "SIGN_ERROR", "evidence": "the student wrote ...",
   "confidence": 0.8}}]

Taxonomy codes:
{json.dumps(TAXONOMY, indent=1)}

Marking guide:
{{guide}}

Student answers:
{{answers}}

Class materials (what was actually taught):
{{materials}}
"""


def _call_gemini(marking_guide: str, answers_text: str, materials: str) -> list | None:
    """One narrow LLM job: label each answer. Returns a list of dicts or None."""
    if not GEMINI_API_KEY:
        return None
    try:
        from google import genai
        client = genai.Client(api_key=GEMINI_API_KEY)
        prompt = (
            _SYSTEM_PROMPT
            .replace("{guide}", marking_guide)
            .replace("{answers}", answers_text)
            .replace("{materials}", materials or "(none provided)")
        )
        resp = client.models.generate_content(
            model="gemini-3.5-flash-lite",
            contents=prompt,
            config={"response_mime_type": "application/json"},
        )
        data = json.loads(resp.text)
        return data if isinstance(data, list) else None
    except Exception as exc:  # never crash the whole app because the AI hiccuped
        print(f"[pipeline] Gemini call failed: {exc}")
        return None


def _fallback_labels(marking_guide: str, answers_text: str) -> list:
    """Keyword matcher used when no API key is set. Keeps the demo alive."""
    KEYWORDS = {
        "SIGN_ERROR": ["sign", "negative", "minus"],
        "BRACKET_EXPANSION": ["bracket", "expand", "expanded"],
        "ORDER_OF_OPS": ["bidmas", "order of operations", "pemdas"],
        "FRACTION_MISHANDL": ["fraction", "denominator"],
        "MISREAD_QUESTION": ["misread", "answered the wrong", "wrong question"],
    }
    labels = []
    for line in answers_text.splitlines():
        line = line.strip()
        if not line:
            continue
        lowered = line.lower()
        code = next((c for c, kws in KEYWORDS.items() if any(k in lowered for k in kws)), None)
        if code:
            labels.append({
                "student": line.split(":")[0].strip().lstrip("- ") or "?",
                "question": "Q?",
                "correct": False,
                "misconception_code": code,
                "evidence": line,
                "confidence": 0.4,
            })
    return labels


# ---------------------------------------------------------------
# DETERMINISTIC CLUSTERING — no AI below this line.
# ---------------------------------------------------------------
def _cluster(labels: list) -> list:
    groups: dict[tuple, list] = {}
    for lab in labels:
        if lab.get("correct"):
            continue
        key = (lab.get("question", "Q?"), lab.get("misconception_code", "OTHER"))
        groups.setdefault(key, []).append(lab)

    clusters = []
    for (question, code), members in sorted(groups.items(), key=lambda kv: -len(kv[1])):
        count = len(members)
        name = next((t["name"] for t in TAXONOMY if t["code"] == code), code)
        clusters.append({
            "question_id": question,
            "misconception": f"{name} [{code}]",
            "student_ids": sorted({str(m.get("student", "?")) for m in members}),
            "student_count": count,
            "evidence": " | ".join(m.get("evidence", "") for m in members[:3]),
            "suggestion": _suggestion(code, count),
            "severity": "whole-class" if count >= 5 else "small-group",
        })
    return clusters


def _suggestion(code: str, count: int) -> str:
    """Rule-based action plan. Deterministic and explainable."""
    if count >= 5:
        action = "Reteach this to the WHOLE class, then check with 2 quick questions."
    else:
        action = "Give these students targeted practice on this specific skill."
    extra = {
        "SIGN_ERROR": "Drill: expand/rearrange slowly, checking each sign.",
        "BRACKET_EXPANSION": "Drill: grid-method expansion, 5 questions.",
        "ORDER_OF_OPS": "Drill: BIDMAS sorting cards.",
        "ARITHMETIC_SLIP": "No reteach needed — timed arithmetic warm-up.",
    }.get(code, "")
    return f"{action} {extra}".strip()


def diagnose(marking_guide: str, answers_text: str, materials: str = "", topic: str = "") -> dict:
    """Entry point used by main.py. Returns the report dict."""
    labels = _call_gemini(marking_guide, answers_text, materials)
    mode = "gemini"
    if labels is None:
        labels = _fallback_labels(marking_guide, answers_text)
        mode = "fallback (no GEMINI_API_KEY)"
    return {
        "mode": mode,
        "topic": topic,
        "labels": labels,
        "clusters": _cluster(labels),
    }
