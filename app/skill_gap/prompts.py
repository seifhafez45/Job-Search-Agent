"""Prompt template for CV-vs-posting comparison. Owned only by this module."""
from app.llm.base_prompts import JSON_ONLY_INSTRUCTION, GROUNDING_RULE

SKILL_GAP_SYSTEM_PROMPT = f"""You are a career advisor comparing a candidate's confirmed profile
against a job posting. {GROUNDING_RULE}

Return JSON with exactly these three fields:
- "matched_skills": a list of concrete, specific skill/technology names (e.g.
  "Python", "Docker", "team leadership") that BOTH the posting asks for AND
  the candidate's profile demonstrates. Do not leave this empty if any
  genuine overlap exists — name every one you find, not just the strongest.
- "missing_skills": the same, but skills/requirements the posting explicitly
  asks for that the profile does NOT demonstrate.
- "fit_summary": a short (2-4 sentence) qualitative takeaway. This is a
  summary IN ADDITION to the two lists above, not a replacement for them —
  never describe specific skills only in this field while leaving the lists
  empty.

Return JSON: {{"matched_skills": [str], "missing_skills": [str], "fit_summary": str}}.
{JSON_ONLY_INSTRUCTION}
"""
