# Blitz Grade school pilot

## Start with one teacher and one class

Use a separate pilot deployment, database, Clerk instance and origin. Keep the general friends game separate. School mode provides an asynchronous team quiz and teacher invitations. It does not offer student search, chat, live football or public joining. Leave it off until the school approves the pilot. Test with fictional seats first.

1. Independently contact a school representative through the school's established office. Confirm teacher employment, authority, the class list, school, grade and end date. Agree on privacy review, family notices and permissions, incident reporting, accessibility, data retention and deletion before requesting any student data.
2. Have school IT configure the pilot identity provider for school-managed accounts only, with no public registration, personal sign-in or student-controlled account linking. Require strong authentication for staff. Verify each Clerk user ID against the official roster and role, including the teacher. A matching email domain alone is insufficient. A signed-in account cannot establish who is holding a device.
3. Prepare the approved JSON in a private location outside the repository and web root. See school.example.json for fictional data. Use nonidentifying stable seat labels, never names or email addresses. Give teachers the corresponding seat list through a school-approved channel. Only the authorized operator updates the file. Use one school, grade and term per deployment. A student has one team and staff cannot also play.
4. Set BLITZ_MODE=school, SCHOOL_ROSTER_FILE to the absolute private path, CLERK_PUBLISHABLE_KEY, CLERK_SECRET_KEY and a separate DATABASE_URL. Use a single Node process with npm start. The local file store is for fictional tests only. School mode requires Clerk and a valid roster. Confirm the school landing page before distributing access. Without BLITZ_MODE the original friends game runs.
5. Teachers sign in, check the seat list, and select Invite. Students sign in at the same address and accept their own invitation within 48 hours. No email, shared code or transferable link is sent. Students should sign out after each session on a shared device.
6. Teachers can withdraw access immediately for future requests. On roster changes, remove the account at the school identity provider, update the approved file and restart. Withdraw before transferring a seat. Withdrawal does not erase past scores. The term expires automatically at the configured UTC time. Delete pilot records and backups on the approved retention schedule.

## Class planner (teachers) and This week (students)

Teachers open **/teach** after signing in. They only see the classes the roster gives them.

- **Assignments.** Upload photos or PDFs of a study guide, or paste text, and the AI drafts practice questions (needs ANTHROPIC_API_KEY; pasted "term - meaning" lines work without it). Only the questions and the teacher's notes are kept, never the files. The teacher checks, fixes or removes questions and ticks "I checked these questions" before anything can be scheduled. Any later edit needs a fresh check.
- **Three dates per assignment.** Study opens (notes and key terms appear on the student's page), play opens (practice questions open; blank means the same time), and an optional due date. Students see nothing before study opens.
- **Week calendar.** Drafts wait in the tray. Drag a draft or a scheduled card onto a day, or use the + on a day to upload straight into it. Copy an assignment to another of the teacher's classes, with the same dates, a few weeks later, or as a draft.
- **Test dates** link to the assignments they cover. Students see the test with a countdown, reminders on their page 3 days, 1 day and the day of, and a readiness level.
- **Readiness levels.** Each practice question moves up one box when answered right and back to zero when missed. Level 1 Rookie to Level 5 Legend, where Legend means every question the test covers was answered right three times in a row: ready for a 100. The math is in public/plan.js.
- **Smart practice** picks unseen and missed questions most, and up to four times more often in the two weeks before a test that covers them. The server keeps the answers and scores each question once.
- **Class insights** list the topics the class misses most and each seat's readiness for a test, by seat label only.
- **Reuse.** Save a class plan as a file and bring it into another class or next year's deployment. It arrives as drafts to check and date again.

Optional roster field: "termStart" (an ISO date) shows students "Week N" instead of "Week of ...".

Only students who accepted their invitation can see their class's plan. The football and Castle Riot games stay off in school mode; GET /api/class/s/pack/:id returns an open assignment as a study pack for when they are approved for school use.

## Fair competition

Use scope "class" to show only the student's class average. Use "grade" only with approval for every participating class in the same grade. Questions are identical, with answer positions numbered from zero. Agree on the material and difficulty with participating teachers. Each question scores once and progress resumes after sign-in. Editing questions or the round name starts a new round. Class percentages use completed attempts, so wait for comparable participation before declaring a winner. Results appear only after at least five finishers per included class. This threshold reduces exposure but cannot guarantee anonymity. No individual leaderboard is provided.

## Pilot checks

Run node --test test/*.test.js. With school IT, test actual sign-in, expired enrollment, staff separation, shared-device sign-out, withdrawal, and the school reporting process using test identities. Complete independent privacy and security review before allowing real students. This build does not verify school records automatically.

## Start Option A at the first complete grade

Have the school confirm that all participating classes for one grade are onboarded and the roster has been reconciled, with any opt-outs accounted for. Do not require every student to play. At that milestone, start the district-approved roster integration with the provider that school uses. Map school, grade, section, role and active enrollment to the current roster format. First compare a read-only sync against teacher-confirmed seats. Resolve differences with school IT before enabling automatic updates. Keep teacher withdrawal effective during migration.
