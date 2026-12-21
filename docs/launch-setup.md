# Launch setup: the parts only the owner can do

Plain steps to get Blitz Grade ready for the first parent invites on **Saturday, January 2, 2027**. The code side (privacy page, sign-up screen) is done in the pull request that added this file. Everything below happens in websites you sign in to: Render, a domain seller, Clerk and Google.

Do them in this order. Steps 2 and 3 can take up to two days to settle (internet address changes spread slowly), so start them by **December 28**.

| # | What | Cost | Time |
|---|------|------|------|
| 1 | Keep the site awake and the database from expiring (Render) | about $13 a month | 10 min |
| 2 | Buy a domain and point it at Render | about $10 to $15 a year | 20 min, then wait |
| 3 | Switch sign-in to Clerk production | free | 45 min, then wait |
| 4 | Fill in the privacy page and pick the sign-up rule | free | 10 min |
| 5 | Merge the pull request and test | free | 30 min |

---

## 1. Render: move to paid plans

Why: on the free plan the site falls asleep after 15 minutes with no visitors and takes about a minute to wake up, and the free database is **deleted** a few weeks after it was made. Free databases expire 30 days after they're made. The database page in Render shows the exact date. If it was made in December, it runs out in January, during the first season.

1. Sign in at dashboard.render.com.
2. Open the database **blitz-grade-db**. Choose **Upgrade** (or **Change instance type**) and pick the smallest paid size (about $6 a month, 256 MB). Confirm. Your data stays.
3. Open the web service **blitz-grade**. Go to **Settings → Instance type**, pick the smallest paid size (about $7 a month, 512 MB) and save.
4. Tell Claude when it's done. The code has a settings file (`render.yaml`) that still says "free". Claude will update it to match, so a later code change can't switch you back.

Until step 4 is done, avoid merging any pull request that changes `render.yaml`.

## 2. Buy a domain

Why: Clerk only allows real sign-ins (without the "Development mode" badge) on a domain you own. `blitz-grade.onrender.com` belongs to Render, so it can't be used.

1. Buy a domain from a seller like Cloudflare, Porkbun or Namecheap. Something like `blitzgrade.com`, or `blitzgrade.app` if the .com is taken.
2. In Render, open **blitz-grade → Settings → Custom Domains**. Add `blitzgrade.com` and `www.blitzgrade.com` (use your real domain).
3. Render shows one or two records to add (usually an `A` record and a `CNAME`). In your domain seller's **DNS** page, add exactly those. If you use Cloudflare, set each one to **DNS only** (grey cloud).
4. Wait until Render shows both as **Verified** with a certificate. Usually minutes, sometimes a few hours.

## 3. Clerk: switch to production sign-in

1. Sign in at dashboard.clerk.com and open the Blitz Grade app.
2. At the top, switch from **Development** and choose **Create production instance**. Pick **Clone development settings**.
3. Enter your domain from step 2. Clerk shows about five DNS records (names starting `clerk.`, `accounts.`, `clkmail.` and two `_domainkey` ones). Add each one in your domain seller's DNS page, exactly as shown. On Cloudflare, **DNS only**.
4. **Google sign-in.** Production needs your own Google keys. In Clerk, go to **Configure → SSO connections → Google**, turn on **Use custom credentials**, and follow the link to Clerk's Google guide. In short: in console.cloud.google.com make a project, set up the **OAuth consent screen** (app name Blitz Grade, your email), create an **OAuth client ID** of type **Web application**, paste in the redirect address Clerk shows, then copy the Client ID and Client Secret back into Clerk. Set the consent screen to **In production** so anyone can use it.
5. **Apple sign-in.** This needs a paid Apple Developer account ($99 a year). Recommendation: turn Apple off for the launch. Email codes and Google cover every parent. Add Apple later if people ask.
6. **Email addresses.** Under **Configure → Restrictions**, make sure **Block email subaddresses** is off. That's what lets a parent use `you+sam@gmail.com` and `you+ava@gmail.com` to give each child their own account.
7. When every DNS record shows green on Clerk's home page, click **Deploy certificates**.
8. Go to **API keys** (still in production). Copy the **Publishable key** (starts `pk_live_`) and **Secret key** (starts `sk_live_`).
9. In Render, open **blitz-grade → Environment**. Replace `CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` with the two new keys. Save. Render restarts the site.
10. Open your new domain and sign up. The "Development mode" badge should be gone.

Good to know:
- Accounts made on the development version don't carry over. Everyone (you included) signs up again on the new domain. Today those are only test accounts.
- Sign-in will only work on your new domain, not on `blitz-grade.onrender.com`. Send parents the new address.
- Optional, once it all works: add a Render setting `SITE_URL` = `https://blitzgrade.com,https://www.blitzgrade.com`. It tells the server to only accept sign-ins made on your own pages.

## 4. Privacy page and the sign-up rule

In Render, **blitz-grade → Environment**, add these settings and save:

| Setting | What to put | Example |
|---|---|---|
| `OPERATOR_NAME` | Who runs Blitz Grade: your name or your business | `Jane Smith` |
| `CONTACT_EMAIL` | Where parents send questions and delete requests | `help@blitzgrade.com` |
| `PRIVACY_UPDATED` | Today's date, written out | `January 1, 2027` |
| `SIGNUP_MODE` | `parent` (recommended, also the default) or `13plus` | `parent` |

Until the first three are set, `/privacy` shows red boxes where they go. Then read `/privacy` once, top to bottom. It promises a few things you need to keep:
- **Accounts not used for 12 months are deleted.** You can do this by hand once a year in Clerk, or Claude can add an automatic cleanup later. If you'd rather not promise it, ask Claude to take the line out.
- **Your own accounts use two-step sign-in.** Turn it on for Render, Clerk, GitHub, Google and Anthropic if it isn't already.
- **Parents get an email if data is ever exposed.**

### How kids under 13 sign up: the choice

| Option | How it works | Built? |
|---|---|---|
| **A. Parent makes the account** (recommended) | The parent signs up with their own email, Google or Apple, confirms they're the parent and agrees to the privacy page. No child email is ever collected. One account per child (Gmail `+name` makes this easy). Students 13+ sign up themselves. | Yes: `SIGNUP_MODE=parent` |
| B. 13 and up only | Everyone confirms they're 13 or older. Under-13s are told to wait. Simplest privacy-wise, but your first players are 12. | Yes: `SIGNUP_MODE=13plus` |
| C. Class codes, no kid account | An adult signs in, kids join with a code and nickname only. Kids can't pick up their account on another device. | No, about a week of work |
| D. One parent login, several kid profiles | A parent signs in once and switches between children. Best long term, most work. | No, one to two weeks |

**Why A:** it fits the friends-first launch (every invite already goes to a parent), keeps the child's email out of the system, and works today. It also leaves room to add D later without starting over.

**Honest caveat (not legal advice):** a checkbox from a parent who signed in with their own email is a reasonable start for Wave 0, where you know every family personally. Before Wave 2 (strangers, school newsletter), have a children's privacy lawyer or a COPPA Safe Harbor program look at the sign-up and the privacy page. They may ask for a stronger parent check, like a follow-up confirmation email, which Claude can add.

## 5. Merge and test

1. Merge the pull request on GitHub (Claude won't merge it without your OK). Render puts it live in a few minutes.
2. On your phone, in a private browser window, open your domain and tap **Create an account → I'm a parent**. Check both boxes, sign up, and make sure you land in the game.
3. Tap **I'm a student, 12 or younger** on a fresh visit and make sure it says to grab a parent.
4. Open `/privacy` and check your name, email and date show up with no red boxes.
5. Then go on with the launch checklist: one full league game between two iPads, and the real-family test.
