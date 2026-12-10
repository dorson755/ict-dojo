# Keyboarding exam AI suggestions

Teachers and admins can request Groq suggestions on the keyboarding grading
form after submission. The checkbox explicitly authorizes sending typed answers
and extracted document text to Groq. Student profile names and emails are not
added to the prompt, but students may include personal information in their work.
Use only with the school's approval for external AI processing.

The model is the existing `GROQ_MODELS.QUALITY` model. API billing is separate
from Perplexity subscriptions. `GROQ_API_KEY` must be configured on the server.

Suggestions cover Q1–Q4, Section B, Section C, and Section D. Multiple choice
and matching retain deterministic scoring. The Scratch exam is unchanged.
Suggestions show scores and reasons separately. “Use score” and “Use feedback”
fill the form, but only “Save Grades” persists marks or shows them to students.
Existing marks remain unchanged when generating suggestions or when a request
fails. Missing responses score zero; unreadable evidence is not assigned zero.

DOCX extraction includes body text and direct paragraph alignment/tab markers,
not complete Word styles, drawings, page positions, font sizes, or physical
spacing. PDF extraction reads selectable text from the first five pages, not
visual layout. Document scores are provisional and need teacher inspection.
Images, scanned PDFs without selectable text, corrupt files and legacy `.doc`
files require manual grading. Extracted text is capped at 12,000 characters per
document. Oversized DOCX body XML is rejected before decompression.

No suggestions are saved automatically. Requests re-read the stored attempt
and its versioned uploads after checking teacher/admin access. Uploaded content
is untrusted evidence, never grading instructions.
