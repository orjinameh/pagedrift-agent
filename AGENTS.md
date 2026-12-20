# AGENTS.md

## Rules

- Never invent APIs for Tirion, Omega (@future-agi/omega-core, @future-agi/omega-memory) or SonarQube Cloud. Read the installed docs or run --help first. If unclear, write the question to OPEN_QUESTIONS.md and stop.
- Never hardcode demo numbers. Every number in the UI or a report comes from JSON written by a real run.
- Every task ends with the command that was run and its real output.
- All state files are written atomically (temp file, then rename).
- Never commit secrets. .env is ignored.
- Keep DECISIONS.md updated.