# Smart Home Showcase Practical Exam (High School CS)

Exam id: `hs-smart-home-showcase`. Student route: `/exams/hs-smart-home-showcase`. Teacher route: `/teacher/exams?exam=hs-smart-home-showcase`.

Source documents: `Smart_Home_Showcase_Practical_Exam_Short.docx` (exam and teacher copy) and `Smart_Home_Showcase_Study_Guide_Short_Exam` (study guide). The study guide PDF is served at `/study/smart-home-showcase-study-guide.pdf` and linked from the exam card. The teacher copy (marking scheme, sample solution, answer key) is only shown on the teacher grading page.

## Settings

| Variable                      | Default | Purpose                                                              |
| ----------------------------- | ------- | -------------------------------------------------------------------- |
| `EXAM_HS_SMART_HOME_PASSWORD` | `water` | Class password that unlocks the exam and starts the 60-minute timer. |

The name starts with `EXAM_`, so `amplify.yml` copies it into `.env.production` at build time. Changing it in Amplify needs a redeploy.

## Wokwi projects

Both links are set in `SMART_HOME_EXAM_META` (`src/domains/unit-exams/smart-home-exam.ts`):

- Single-LED project `305566932847821378` (LED on pin 2, 500 ms blink) for tasks 1-3: blink, change the delay, make a pattern.
- 2-LED project `343686861529547347` (LED on pin 2, LED2 on pin 4) for task 4. Its code already makes the LEDs take turns every 500 ms, so task 4 asks students to change the take-turns timing to fit their feature. The teacher page shows the starter code and warns when the pasted 2-LED code is unchanged.

Students can edit and run the projects without signing in. Saving creates their own copy, so the shared links stay unchanged. [`smart-home-wokwi-starter/`](smart-home-wokwi-starter/) holds a 2-LED circuit with single-LED code, in case you later want a task 4 starter that does not already take turns.

## Student flow

Five steps with a stepper: Get ready, Part A (10), Part B (23), Part C (12), Check and submit. 60 minutes, 45 marks plus up to 2 bonus.

Each part ends with short questions on the study guide's key terms and skills, reworded from its practice questions (15 marks in total):

- Part A (4): 2D view and circulation (multiple choice), three things a good floor plan includes (written, 2).
- Part B (7): `delay(2000)`, `setup()` runs once, the Act step, predicting on/off times (multiple choice), the missing-semicolon bug (written, 2), the pin mismatch (written, 1).
- Part C (4): descriptive link wording and strong contrast (multiple choice), the visitor journey (written, 2).

Multiple-choice answers are marked automatically. The answer key and model answers live in `smart-home-grading.ts`, which only the teacher pages import.

- Before unlocking, students can practise getting a screenshot into a box. Nothing is saved.
- Each screenshot slot accepts: **Take screenshot** (screen capture in Chrome/Edge on computers), **Paste screenshot** (clipboard, after Windows+Shift+S, Cmd+Ctrl+Shift+4, or the Chromebook shortcut), **Choose a picture** (file or photo picker, for iPads and phones), or drag and drop. Students see a preview and can retake before saving.
- Pictures are resized and re-encoded in the browser so they stay under the 4 MB upload proxy limit. They are saved as soon as the student confirms, with names such as `PartA-FloorPlan-Student-Name.png`.
- Text answers autosave to the browser and to the server every few seconds.
- Part C offers "Save a copy" buttons so students can put their floor plan and Wokwi screenshots on their Straw.page.
- Required evidence: floor plan, single-LED project, 2-LED project, finished website page, the two one-sentence answers, and the questions. Optional: extra Wokwi screenshot, pasted code for each project, servo bonus screenshot and note, published link.
- After submitting, a student can add each missing required screenshot once. Submitted answers stay locked.
- The study guide is linked on the exam card but not inside the running exam, because it contains the take-turns program.

## Teacher marking

The grading page shows each screenshot inline next to the practical criteria (A 3+3, B 3+3+5+5, C 2+2+2+1+1), then each part's questions: multiple choice shows the student's pick, the correct answer, and the auto mark; written answers show a model answer and a score box. Practical 30 + questions 15 = 45; with the optional bonus (up to 2) the most is 47. An exam counts as fully graded once every practical criterion and written question has a score. Student checklist ticks are shown as self-report only. A screenshot cannot prove that the LED blinks, so for "Blink works in the simulator" use the pasted code, the screenshot, and what you saw in class, or paste the code into Wokwi.

The CSV export includes every criterion and written question score, each multiple-choice pick with its mark, part, practical, and question totals, bonus, the written answers, the student sentences, links, file names, and feedback. Student text that starts with `=`, `+`, `-`, or `@` is prefixed with `'` so spreadsheets do not run it as a formula.
