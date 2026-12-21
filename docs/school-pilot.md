# Blitz Grade school pilot

## Start with one teacher and one class

Use a separate pilot deployment, database, Clerk instance and origin. Keep the general friends game separate. School mode provides an asynchronous team quiz and teacher invitations. It does not offer student search, chat, live football or public joining. Leave it off until the school approves the pilot. Test with fictional seats first.

1. Independently contact a school representative through the school's established office. Confirm teacher employment, authority, the class list, school, grade and end date. Agree on privacy review, family notices and permissions, incident reporting, accessibility, data retention and deletion before requesting any student data.
2. Have school IT configure the pilot identity provider for school-managed accounts only, with no public registration, personal sign-in or student-controlled account linking. Require strong authentication for staff. Verify each Clerk user ID against the official roster and role, including the teacher. A matching email domain alone is insufficient. A signed-in account cannot establish who is holding a device.
3. Prepare the approved JSON in a private location outside the repository and web root. See school.example.json for fictional data. Use nonidentifying stable seat labels, never names or email addresses. Give teachers the corresponding seat list through a school-approved channel. Only the authorized operator updates the file. Use one school, grade and term per deployment. A student has one team and staff cannot also play.
4. Set BLITZ_MODE=school, SCHOOL_ROSTER_FILE to the absolute private path, CLERK_PUBLISHABLE_KEY, CLERK_SECRET_KEY and a separate DATABASE_URL. Use a single Node process with npm start. The local file store is for fictional tests only. School mode requires Clerk and a valid roster. Confirm the school landing page before distributing access. Without BLITZ_MODE the original friends game runs.
5. Teachers sign in, check the seat list, and select Invite. Students sign in at the same address and accept their own invitation within 48 hours. No email, shared code or transferable link is sent. Students should sign out after each session on a shared device.
6. Teachers can withdraw access immediately for future requests. On roster changes, remove the account at the school identity provider, update the approved file and restart. Withdraw before transferring a seat. Withdrawal does not erase past scores. The term expires automatically at the configured UTC time. Delete pilot records and backups on the approved retention schedule.

## Blitz Grade for Teachers (/teach) and the student study page

Teachers open **/teach** after signing in. They only see the classes the roster gives them. The side menu has:

- **Overview**: students joined, invites not opened, the next test and class readiness, who needs help, weakest topics, and this week's schedule.
- **Calendar**: a week view. Drafts wait in a tray; drag one onto a day, or use + on a day to upload straight into it. Scheduled cards can be dragged to another day.
- **Study materials**: every uploaded study guide with its status. Uploading photos, PDFs or pasted text makes AI practice questions (needs ANTHROPIC_API_KEY; "term - meaning" lines work without it). Only the questions and the teacher's notes are kept, never the files. The teacher checks the questions and ticks "I checked these questions" before anything can be scheduled; any later edit needs a fresh check. Each one has study opens, practice opens (blank = same time) and an optional due date. Students see nothing before study opens. Copy to another class or a later week, or save the whole plan as a file to bring back next year as drafts.
- **Tests**: test dates linked to what they cover, with class readiness. Students get a countdown and reminders 3 days before, the day before and the day of.
- **Readiness**: by test (each student's level), by subject (a student × subject grid) and weakest topics. Level 5 (Legend) means every question the test covers was answered right three times in a row: ready for a 100. The math is in public/plan.js.
- **Students**: invite by email. Statuses: Not opened, Opened (the link was visited), Joined, Expired. Resend makes a new link and kills the old one; Cancel or Remove takes access away and deletes the stored email address and name right away.

### Email invitations

- A link works once, for 7 days, and only for a signed-in account whose verified email (from Clerk) matches the invited address. Teacher accounts can't accept. For students under 13, invite the parent's email the student signs in with.
- Invites are sent through Nylas from the mailbox connected as a Nylas grant (for example a no-reply school or Blitz Grade address). Set NYLAS_API_KEY and NYLAS_GRANT_ID; NYLAS_API_URI only for a non-US Nylas region (default https://api.us.nylas.com); MAIL_FROM (an address the grant can send as) and MAIL_FROM_NAME optionally to change the sender shown. Without the Nylas settings the teacher copies the link and sends it themselves. Set SITE_URL so links point at the right address.
- "Opened" means the link was visited. No tracking pixels are used.
- This stores each invited student's email and the optional name the teacher typed. Cover it in the school's privacy review and the privacy policy.

Students who joined by email or by roster seat see "This week" at the school address: reminders, focus topics, notes and key terms, readiness levels, and smart practice (graded on the server; missed questions come back more, up to 4x in the two weeks before a test). A student can be in several classes.

Optional roster field: "termStart" (an ISO date) shows students "Week N". A class can list no students and use email invitations only. ### Class games

Each assignment that is open for practice also shows **Play football** and **Play Castle Riot** on the student's page. Both are against the computer only, with that assignment's questions:

- Football (/football?class=…): the student picks 5 to 30 minutes and a team. Every play asks one class question from the server, which grades it.
- Castle Riot (/lane/?class=…): a battle against the bot. Only class assignments can be picked; the built-in subjects are off.
- Every graded answer moves the same readiness record as smart practice, so the teacher's levels include game play. A question left to time out doesn't count either way.
- Questions are picked the same way as smart practice (what the student misses comes back more). Answers never reach the browser before grading. GET /api/class/s/pack/:id now returns only the title and question count.
- No contact with anyone: no leagues, friends, chat, emotes, watching or online lists. The live friends-game connection is closed in school mode; only the Castle Riot battle connection (one student against the bot) is open.

## Fair competition

Use scope "class" to show only the student's class average. Use "grade" only with approval for every participating class in the same grade. Questions are identical, with answer positions numbered from zero. Agree on the material and difficulty with participating teachers. Each question scores once and progress resumes after sign-in. Editing questions or the round name starts a new round. Class percentages use completed attempts, so wait for comparable participation before declaring a winner. Results appear only after at least five finishers per included class. This threshold reduces exposure but cannot guarantee anonymity. No individual leaderboard is provided.

## Pilot checks

Run node --test test/*.test.js. With school IT, test actual sign-in, expired enrollment, staff separation, shared-device sign-out, withdrawal, and the school reporting process using test identities. Complete independent privacy and security review before allowing real students. This build does not verify school records automatically.

## Start Option A at the first complete grade

Have the school confirm that all participating classes for one grade are onboarded and the roster has been reconciled, with any opt-outs accounted for. Do not require every student to play. At that milestone, start the district-approved roster integration with the provider that school uses. Map school, grade, section, role and active enrollment to the current roster format. First compare a read-only sync against teacher-confirmed seats. Resolve differences with school IT before enabling automatic updates. Keep teacher withdrawal effective during migration.

## Weekly teacher email and student requests

- Every teacher gets one email a week (default Sunday 4 PM) with the coming week's schedule, upcoming tests and class readiness, study materials that still need a check, a date or a test, and open student requests. It is sent through Nylas with the same `NYLAS_API_KEY` and `NYLAS_GRANT_ID` as class invites, to the teacher's primary verified Clerk email. Teachers change the day (Fri–Mon), time and time zone, preview it and send themselves a test under **Weekly email**. Without Nylas settings nothing is sent and the page says so.
- Optional roster field `"timeZone"` (for example `"America/Chicago"`, the default) sets the zone used until a teacher opens the portal, which then switches to the teacher's own zone.
- Students can tap one of six preset requests ("Can you post next week's study guide?" and so on, listed in `public/plan.js`). There is no free text. Teachers see them under **Student requests**, grouped, with who asked; students see Sent, Seen or Done. Limits: each message once a day, six a day in all.
