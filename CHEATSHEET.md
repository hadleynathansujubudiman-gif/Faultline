# Faultline — developer cheatsheet

## Daily sync loop (both of you, every session)
```powershell
cd C:\Users\hadle\ForgeHacks-2026\faultline   # (friend: cd Faultline after cloning)
git pull                  # get the other person's latest changes
# ... do your work ...
git add -A
git commit -m "short description of what changed"
git push                  # upload; first time may ask you to sign in once
```

## Start the backend server
```powershell
cd C:\Users\hadle\ForgeHacks-2026\faultline\backend
.venv\Scripts\Activate.ps1
uvicorn main:app --reload        # http://localhost:8000/docs to test
```
Stop it: click the terminal, press Ctrl+C.
NOTE: after editing .env, fully stop (Ctrl+C) and start again.

## Seed demo data (no server needed)
```powershell
cd C:\Users\hadle\ForgeHacks-2026\faultline\backend
.venv\Scripts\python seed_direct.py
```
Fake dataset: `sample_data/class10b_mock.txt` — 30 students, 6 questions,
labelled "simulated, for demo only" (never present as real student data).

## The API contract (full detail in README.md)
- `POST /diagnoses`   -> `{diagnosis_id}`
- `GET /diagnoses/{id}/report` -> the Misconception Report JSON
- `GET /diagnoses`    -> list for the History screen

## Design rules (do not break these)
1. "AI reads, deterministic code decides" — LLM only labels; Python clusters.
2. Student data stays anonymized (A/B/C...). No real names anywhere.
3. `.env` and `faultline.db` are gitignored — NEVER force-add or share them.
4. Label demo data honestly: "simulated" stays in the file and the video.

## If git says "denied to <wrong-username>"
Windows saved the wrong GitHub login. Fix:
```powershell
cmdkey /delete:"LegacyGeneric:target=git:https://github.com"
git push     # sign in as the CORRECT account when the browser opens
```
