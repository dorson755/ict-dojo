# Smart Home Showcase Practical Exam (High School CS)

Exam id: `hs-smart-home-showcase`. Student route: `/exams/hs-smart-home-showcase`. Teacher route: `/teacher/exams?exam=hs-smart-home-showcase`.

Source documents: `Smart_Home_Showcase_Practical_Exam_Short.docx` (exam and teacher copy) and `Smart_Home_Showcase_Study_Guide_Short_Exam` (study guide). The study guide PDF is served at `/study/smart-home-showcase-study-guide.pdf` and linked from the exam card. The teacher copy (marking scheme, sample solution, answer key) is only shown on the teacher grading page.

## Settings

| Variable                      | Default | Purpose                                                                                                                                                                              |
| ----------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `EXAM_HS_SMART_HOME_PASSWORD` | `water` | Class password that unlocks the exam and starts the 50-minute timer.                                                                                                                 |
| `EXAM_SMART_HOME_WOKWI_URL`   | not set | The Wokwi project with the pre-built two-LED circuit. Must be a `https://wokwi.com/projects/...` link. When it is not set, students are told to use the link the teacher gives them. |

Both names start with `EXAM_`, so `amplify.yml` copies them into `.env.production` at build time. Changing them in Amplify needs a redeploy.

## Preparing the Wokwi circuit

Do not reuse the class project `343686861529547347`: its code already makes the two LEDs take turns, which is the Part B answer.

1. Go to <https://wokwi.com/projects/new/esp32> while signed in.
2. Replace `diagram.json` with [`smart-home-wokwi-starter/diagram.json`](smart-home-wokwi-starter/diagram.json) (LED on D2, LED2 on D4, resistors and ground, the same wiring as the class project).
3. Replace the sketch with [`smart-home-wokwi-starter/sketch.ino`](smart-home-wokwi-starter/sketch.ino) (the single-LED blink program from the study guide).
4. Save, then open the link in a private window and press Start once to check that the first LED blinks.
5. Set `EXAM_SMART_HOME_WOKWI_URL` to the saved link in Amplify and redeploy.

Students can edit and run the project without signing in. Saving creates their own copy, so the shared link stays unchanged.

## Student flow

Five steps with a stepper: Get ready, Part A (6), Part B (16), Part C (8), Check and submit.

- Before unlocking, students can practise getting a screenshot into a box. Nothing is saved.
- Each screenshot slot accepts: **Take screenshot** (screen capture in Chrome/Edge on computers), **Paste screenshot** (clipboard, after Windows+Shift+S, Cmd+Ctrl+Shift+4, or the Chromebook shortcut), **Choose a picture** (file or photo picker, for iPads and phones), or drag and drop. Students see a preview and can retake before saving.
- Pictures are resized and re-encoded in the browser so they stay under the 4 MB upload proxy limit. They are saved as soon as the student confirms, with names such as `PartA-FloorPlan-Student-Name.png`.
- Text answers autosave to the browser and to the server every few seconds.
- Part C offers "Save a copy" buttons so students can put their floor plan and Wokwi screenshots on their Straw.page.
- Required evidence: floor plan, Wokwi circuit and code, finished website page, and the two one-sentence answers. Optional: extra Wokwi screenshot, pasted code, servo bonus screenshot and note, published link.
- After submitting, a student can add each missing required screenshot once. Submitted answers stay locked.
- The study guide is linked on the exam card but not inside the running exam, because it contains the take-turns program.

## Teacher marking

The grading page shows each screenshot inline next to the marking-scheme criteria (A 3+3, B 3+3+5+5, C 2+2+2+1+1) and the optional bonus (up to 2). Core marks are out of 30; with bonus the most is 32. Student checklist ticks are shown as self-report only. A screenshot cannot prove that the LED blinks, so for "Blink works in the simulator" use the pasted code, the screenshot, and what you saw in class, or paste the code into Wokwi.

The CSV export includes every criterion, part totals, bonus, the student sentences, links, file names, and feedback. Student text that starts with `=`, `+`, `-`, or `@` is prefixed with `'` so spreadsheets do not run it as a formula.
