# Faultline — see where understanding breaks

**Track: AI + Education**

## Problem statement and target users

When a class hands back poor exam results, grading tells the teacher *who* got
each question wrong — but not *why*. Eight students miss the same question for
three different reasons: five share one misconception, two share another, one
just made an arithmetic slip. Today, discovering that means hours of manually
reading answers after school. So the whole class gets re-taught a topic that
most of it already understood, while the real root causes stay invisible until
the next exam.

Target users: secondary school teachers (maths, sciences, humanities) who mark
written work and have no time for diagnostic analysis. Secondary beneficiary:
students, who get targeted practice instead of blanket revision.

## Technical approach and how AI is used

Faultline is a full-stack web app. Teachers paste a marking guide and
anonymized student answers (or use the built-in simulated classes); a React
frontend talks to a FastAPI backend that stores every diagnosis in SQLite.

Our core design rule is **"AI reads, deterministic code decides."**

- The LLM (Google Gemini) does exactly one job: for each student answer, it
  labels the mistake with a code from our own misconception taxonomy
  (SIGN_ERROR, WRONG_OPERATION, FRACTION_MISHANDL, UNIT_MISHANDL, …), quoting
  the student's words as evidence with a confidence score.
- Everything downstream is ordinary, deterministic Python: clustering by code,
  counting distinct students, ranking clusters, deciding severity
  (whole-class reteach vs small-group intervention), generating the action
  plan, and computing before/after trends. Same input, same output, every
  time — no hallucinated statistics.

That split is our answer to "isn't this just a ChatGPT wrapper?" — the AI never
writes the report, and the teacher always sees the evidence behind every
verdict. A keyword-only fallback mode keeps the app honest and functional
without an API key.

## Real-world impact

- **Time:** diagnosis that takes a teacher an evening happens in seconds.
- **Precision:** the teacher reteaches the actual root cause, once, instead of
  re-teaching topics most of the class already understood.
- **Measurement:** the trend view compares diagnoses for the same class over
  time — "wrong-operation errors fell from 14 students to 0 after the
  intervention" — so teachers can see whether their reteaching actually
  worked, closing the feedback loop that ordinary grading never provides.
- **Privacy by design:** answers are anonymized end-to-end (Student A/B/C),
  demo data is labeled simulated, API keys and local data never leave the
  machine (gitignored), and the report presents evidence and confidence rather
  than naked verdicts.

## What we built during the hackathon

Everything, from zero, between December 20 and 27: the misconception taxonomy,
the Gemini labeling pipeline, the clustering and severity engine, the SQLite
storage and history/trend endpoints, the FastAPI service, the connected React
frontend (dark/light dashboard, report and history screens), seed scripts with
a simulated 50-student class containing 12 planted misconception types, and
the judge quickstart in the README so anyone can clone the repo and run their
own diagnosis in under 15 minutes.

## Try it

- GitHub (public, source + README with judge quickstart):
  https://github.com/hadleynathansujubudiman-gif/Faultline
- Run locally: `npm install && npm run dev` for the UI, plus the backend steps
  in the README (free Gemini key, 2 minutes)
- Demo video: [YouTube link]
