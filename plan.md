# E-Commerce: multi-vendor marketplace, project plan

Last updated: 2026-12-25. Status: **design approved. Steps 1 to 7 (Docker, backend proof, design system, animation setup, accounts and roles, home and the market street, browse, shop and product pages) are done, and so are the admin dashboard (step 12) and the checkout with test payments (step 9). The vendor dashboard (step 8) is done too: products, orders, ways to pay and the shop's own settings. The admin dashboard now also covers orders, refunds, ways to pay, working inside a shop, and other admins. Cash on delivery (the first part of step 10) is built. A card company, PayPal and payouts come next.**

Live address: https://mokraizem-marketplace.vercel.app. Every push to `main` puts the site and the backend online there by themselves. How that works, and what is still missing online, is under "The live site" in section 3.

This file is the single source of truth. Every decision, step and open question goes here, and it is updated at the end of each step.

## 1. Project rules

1. **Git:** Claude never runs git commands. After each step, Claude gives Mohammed the commands and he commits and pushes.
2. **Docker only:** install, dev server, tests and builds all run in containers. Nothing but Docker is needed on the PC.
3. **Plan and design first:** no coding until Mohammed has seen the design and approved it. Any later change to the look is shown to him the same way first.
4. **Design:** cards, spacing and borders follow Apple's latest design system (section 4).
5. **Libraries:** Anime.js, Motion, GSAP, Lenis and Three.js are all used, each where it is strongest (section 5).
6. **Interaction:** every section responds to the mouse: click, hover, double-click, drag and drop (section 7).
7. **No AI slop:** nothing generic, fake or decorative for its own sake. Every section must pass the check in section 6 before it counts as done.

## 2. What we are building

A marketplace where many vendors sell through one site. Set by Mohammed on 2026-12-24.

### Roles

| Role | Can do | Limits |
|---|---|---|
| **Customer** | See all stores, categories and items. Buy from several stores in one bag. Has a dashboard for orders, parcels, returns, address, saved payment and followed stores | Can pay a store only with a method that store has turned on |
| **Vendor** | Create an account, then run one store in full: name, look, products, stock, prices, orders, payment methods, opening and closing the store | **Exactly one store per vendor.** The account has no access until an admin approves it. **Can't buy and has no bag** (Mohammed, 2026-12-25): a vendor manages the shop and looks around the market, but can't follow or write to other shops |
| **Admin** | **Can't buy and has no bag** (Mohammed, 2026-12-25), and the backend refuses it too. Full dashboard over the market: approve, decline or pause shops and work inside them like their owner, move, cancel and refund orders, choose which ways to pay exist, block, rename or delete customers, set commission, manage categories and products, add and remove admins | Every admin action is written to a log |

### Browsing and signing in

Set by Mohammed on 2026-12-24.

- **The market is the first page, open to everyone.** Visitors can see all shops, categories and items without an account. It is also where customers land after signing in or registering (Mohammed, 2026-12-25). Their own page is in the menu.
- **Buying needs an account.** Visitors can fill a bag. The sign-in window opens when they check out, and the bag is kept. The top bar has "Sign in" and "Register", which lead to the pages with the buyer or vendor choice. Someone signed in sees a link to their own area there instead.
- **The window opens on the same page,** over a blurred background. No other page loads. It can also create a customer account.
- **There is also a separate sign-in page** where the person picks buyer or vendor, the same way as on the registration page.
- **Admins have their own sign-in page** at a separate address. The public pages don't link to it, and an admin account can't sign in through the public forms.
- The admin page is `/office`. `dev admin EMAIL PASSWORD` creates an admin.
- **One email is one account: a customer, a vendor or an admin** (Mohammed, 2026-12-25). Capital letters make no difference. The backend refuses a second kind too (`backend/src/lib/one-role.ts`). Accounts from before this rule that are both count as the shop's: they sign in as a vendor, and their old customer page can't be opened. Nothing of them is deleted.
- **A shop's name is unique** (Mohammed, 2026-12-25), whatever the capital letters or extra spaces. The database refuses a second one too. `one-name-per-shop.ts` runs once and gives the newer of two equal names a number, for example "Clay 2".
- The session is one cookie that scripts in the page can't read. It lasts a day. The browser never talks to the backend itself, only the site's server does.
- A forgotten password is replaced with a link by email. It works once, for 15 minutes. Admins can't use it.
- After 10 wrong passwords in 15 minutes an account is closed for that visitor until the 15 minutes are over, and after 50 for everyone. One internet address gets 100 wrong passwords and 30 new accounts, and one email address gets 5 emails for a new password. The counts are in the database, scrambled (`backend/src/lib/tries.ts`).
- A wrong email and a wrong password give the same message, so nobody can find out who has an account that way.
- The backend checks the role on every request. Hiding a page or an address is never the only protection.

### Vendor account states

| State | What the vendor sees | What customers see |
|---|---|---|
| Waiting | "Waiting for approval". Dashboard locked | Nothing |
| Approved | Full dashboard. Must turn on at least one payment method before the store can sell | The store, once it has a payment method and a product |
| Declined | The reason, and a way to apply again | Nothing |
| Paused by admin | Read-only dashboard, open orders can still be finished | Store hidden |
| Closed by vendor | Full dashboard, "Open the shop" button | Store visible, buying is off |

The one-store limit is enforced in the backend, not only hidden in the interface. A shop must use its owner's email, and the database accepts each shop email once, so two requests at the same moment can't open two shops.

In the backend, a declined shop is a waiting shop with a reason on it. Applying again removes the reason. A vendor can also change an application while it waits.

### Vendors can sell anything

- Categories are managed by the admin, in a tree, so new kinds of goods can be added without code.
- Each category can ask for its own details (size for clothes, pot size for plants).
- "Anything" still needs a short list of goods that are illegal or that Stripe and PayPal refuse. Both providers have such lists. To be written with Mohammed before launch.

### Commission

The market earns a commission on each sale. The admin sets the rate per category. Proposed: it is taken from product prices only, not from delivery. The rate is fixed on the order when it is placed, so a later change never alters old orders.

### Payments: how a mixed bag is paid

A bag can hold goods from stores that accept different methods. The customer chooses a method once and it is applied to every store that accepts it. Any store that does not accept it keeps its own choice. The result is **one payment per method, not one per store**.

| Method | How the customer pays | How the vendor gets the money | How commission is collected |
|---|---|---|---|
| **Card (Stripe Connect)** | One charge for all stores paid by card | A separate transfer to each vendor's Stripe account | We transfer the vendor's share and keep the rest |
| **PayPal (multiparty)** | One approval for all stores paid with PayPal, up to 10 vendors per order | Paid to each vendor's PayPal business account | PayPal takes our fee from each vendor's part |
| **Cash on delivery** (built, see below) | At the door, per parcel | Vendor already has the cash | The vendor sends it to the market, and cash stops at a limit |

What this means for us:

- **Stripe:** refunds, disputes and Stripe's own fees are charged to the market's account first, so we take back the vendor's share when we refund. This kind of charge is offered in 43 listed countries, and outside a few regions the vendor must be in the same region as the market.
- **PayPal:** needs PayPal's approval as a marketplace before going live. The buyer sees one transaction per vendor, and a payment can succeed for some vendors and fail for others, so the order must handle a partial result.
- **Several payments in one order** can also succeed partly (card works, PayPal is cancelled). Stores that are paid go ahead, the others stay in the bag with a clear message.
- **Several methods in one order** wait until two real methods exist. For now one method pays for the whole bag.

### Cash on delivery

Mohammed approved the screens on 2026-12-25 (canvas row "To approve", y=-7600).

- **An order is a cash order** when its metadata says `method: "cash"`. The checkout writes that on the cart, and every shop's order gets a copy.
- **The shop decides what happened** on `/vendor/orders`. "I have the cash", or dropping the order in the cash tin, makes the shop owe the market its commission. "They didn't take it" cancels the order and puts its things back on sale. It asks once more, because it can't be undone.
- **Commission** is what was fixed when the customer bought: a part of the goods, nothing from delivery. Money that goes back takes its commission with it, the goods first.
- **The shop gives cash back itself**, for a return and for a refund by an admin. The pages and emails say so to both sides.
- **The limit:** at ₪500 owed, customers can't choose cash in that shop. Money the shop says it sent doesn't count, until an admin says that it isn't there. An admin sets the limit and the bank account on `/office`, under "Commission on cash". Both are placeholders until then, and a shop can't say that it sent money while no account is written down.
- **Late cash:** the office shows how many cash orders left over two weeks ago without a word about the money.
- **On the live site cash starts switched off.** An admin writes down the account first and then turns it on under "Ways to pay". Each shop then turns it on for itself.
- **Where it is:** the tables are in `backend/src/modules/cash`, the rules in `backend/src/lib/cash.ts`. `backend/src/migration-scripts/prepare-cash.ts` runs once per database.

### Country and money

Decided by Mohammed on 2026-12-25: the market is in **Palestine** and everything costs **shekels (₪)**.

- One file for each side says so: `backend/src/lib/money.ts` and `web/src/lib/market.ts`.
- `backend/src/migration-scripts/move-to-palestine.ts` moved every database over from dollars, once, at 3.30 shekels for a dollar ([Raya, 25 December 2026](https://www.raya.ps/news/1231355.html)). Prices became whole shekels under ₪20, steps of 5 under ₪300 and steps of 10 above it. It also empties the cache, because Redis would keep the dollar region for an hour and refuse every order.
- Orders from before keep the dollars they were paid in, and are shown in dollars.
- A postcode is optional, because many addresses here have none.

### Orders

One checkout makes one customer order, split into one vendor order per store. Each vendor sees only their own part. Each part has its own parcel, delivery cost, status, return and refund.

How it works now (step 9):

1. The bag lives in the browser, and **everyone who signs in has their own** there. What a visitor put in goes along when they sign in, and signing out leaves an empty visitor's bag. A bag doesn't follow someone to another device yet. The bag page asks the backend what the things in it cost now (`POST /storefront/bag`) and says what changed, is sold out or is gone.
2. Paying needs a signed-in customer. The backend refuses every other order, also one made outside our pages (`backend/src/workflows/hooks/who-can-buy.ts`).
3. `POST /storefront/checkout` checks stock, prices, delivery and the shops' ways to pay again. If the total isn't exactly what the customer saw, nothing is ordered.
4. One payment, one order per shop, 10% commission on the goods and not on delivery. A double click or a lost connection can't buy twice.
5. The customer gets a receipt and every shop gets its own part by email. `/orders/ID` shows the parcels, only to the customer who ordered.
6. The vendor moves a parcel from To pack to Packed to With the courier on `/vendor/orders`. The customer sees each step on `/orders/ID` and gets an email when it leaves. A packed parcel can go back to be packed, one that left can't. A parcel stays in the vendor's list for 30 days after it left.

**Arriving, and sending something back** (step 11). The tables are in `backend/src/modules/aftercare/`, the rules in `backend/src/lib/arrivals.ts` and `returns.ts`.

1. The customer drags the parcel to the door on `/orders/ID`, or presses "It is here". An admin can mark it too. From that day they have the days that the shop allows, 30 unless the shop chose another number.
2. They put things into a box and say why each goes back, with a photo if it helps. The box gets a number to write on it and the shop's address.
3. The shop sees the box on `/vendor/returns`, unpacks it, and puts each thing back on the counter, which raises the stock, or aside. Then it gives the money back, or says what isn't right.
4. When a shop doesn't agree, or does nothing for 7 days, an admin decides under Problems in the office: refund the buyer, or the shop is right. Both sides get the reason.
5. **The courier:** the shop adds what delivery cost when something was broken, wrong or different from the photos. It does so once per parcel. Whoever changed their mind pays the courier themself.
6. All returns of a parcel together never give back more than was paid.

**Messages** (step 11). A customer and a shop have one conversation, on `/messages` and `/vendor/messages`. It replaces the questions by email. Neither sees the other's email address. A vendor can keep ready answers. The vendor's bar counts new messages, because the live site can't send email yet. New messages appear by themselves while the page is open: Postgres tells every server (`LISTEN`), the server tells the open pages (`backend/src/lib/live.ts`). If that line is down, the page still looks every 20 seconds.

**Buying one thing right away:** "Buy it now" on a product page opens the payment page for that product alone, with the number that was chosen. The bag stays as it is. The address of that page carries a name for the order, so reloading it can't buy twice.

**Closing for a while:** a vendor closes the shop with `closed` in its metadata. People can still look at the shop and its products, but every buy button says "Closed for now" and the backend refuses an order with something from it. Orders from before stay open. This is separate from an admin pausing a shop, which hides it.

**Ways to pay:** a shop's choice is the list `payments` in its metadata, with `card`, `paypal` and `cash`. A shop without the list takes cards. Vendors turn them on and off on `/vendor/payments`. A way the market can't take yet can't be turned on, and with nothing on, nobody can buy from the shop.

**Test payments only.** Outside the live site, "Card" uses Medusa's built-in test payment, which accepts everything and moves no money. The page says so. On the live site there is no card company yet. Cash on delivery works there once an admin turns it on. To connect a card company: add its provider to `backend/medusa-config.ts`, name it in `backend/src/lib/payments.ts`, and add its card field to the payment page.

**A known limit:** the same product from two shops can't be in one order, because Medusa keeps one price per product and order. The customer is told to order the second one separately.

### Open questions

| # | Question | Assumption until answered |
|---|---|---|
| 1 | **Which payment company?** The market is in Palestine (Mohammed, 2026-12-25), and neither Stripe nor PayPal lists it. Proposed: cards through Lahza, applied for at Bank of Palestine, plus cash on delivery. **Lahza is off since 2026-12-25:** Mohammed couldn't open an account because of its terms. Another company is being looked for | Cash on delivery stays the working way to pay |
| 2 | What commission rate? | 10% in the design, adjustable per category |
| 3 | Which bank account do shops send their commission on cash to, and is ₪500 the right limit? Cash on delivery itself was approved on 2026-12-25 | An admin fills in both on `/office` |
| 4 | Who delivers, the vendor or a market courier? | Each vendor sends their own parcels and sets the cost |
| 5 | Name, logo and colours of the market? | Working name "Market" |
| 6 | Languages? | English. Layout is ready for a right-to-left language. The currency is decided: shekels |
| 7 | Real product photos? | Sample models. Vendors upload their own photos later |
| 8 | May shops sell used goods? | Yes, marked "Used, checked". New ones are listed first |

## 3. Tech stack

Versions are the current npm releases on 2026-12-24 and will be pinned exactly.

| Part | Choice | Why |
|---|---|---|
| Framework | Next.js 16.5.3, React 19.3.1 | Pages arrive as ready HTML, which helps search ranking and speed. Code splits per section |
| Language | TypeScript 7.1.2 | Catches mistakes in prices, variants and bag logic |
| Styling | Tailwind CSS 4.3.5 with our own design tokens | The Apple-based values live in one file |
| UI state | Zustand 5.1.1 | Small store for the bag, favourites and filters |
| Validation | Zod 4.6.7 | Checks forms and product data |
| Animation | animejs 5.1.0, motion 15.0.3, gsap 3.15.1 with @gsap/react 2.1.2, lenis 1.3.32, three 0.188.0 | Required by the project |
| Tests | Vitest 5.1.2, Playwright 1.66.1 | Logic tests, plus real mouse tests (hover, drag, double-click) |
| Lint and format | Biome 2.6.12 | One tool for both |
| Backend | **Mercur 2.5.1** (`@mercurjs/core`, MIT) on Medusa 2.23.2, with PostgreSQL 18 and Redis | Mercur adds vendors, commission and payouts to Medusa, with ready vendor and admin interfaces to learn from. Self-hosted, runs in Docker. It requires Medusa from 2.22.3 up to, but not including, 2.24.0, so we do not use the newest Medusa |

The front-end is built first on local typed product data behind one `catalog` module. When the backend arrives, only that module changes. The customer site, vendor dashboard and admin dashboard are one Next.js app with three separate areas, and each area checks the role on the server.

**Backend proof, step 2.** Checked against a running Mercur in Docker, and kept as a test that `dev test` runs:

- A new shop waits for the admin and isn't public until it is approved.
- One customer order across two shops is split into one order per shop, and a vendor can't open the other shop's order.
- Commission is taken per shop. Example: $249 of goods plus $6 delivery at 10% pays the vendor $230.10.
- A $51 partial refund on that order takes $46.02 back from that vendor. The market gives back its $4.98 of commission, and the other shop isn't touched.

These used Mercur's built-in test payment and test payout. No real Stripe or PayPal money has moved yet.

| Need | Free Mercur | What we do |
|---|---|---|
| Vendor sign-up, approve, pause, close | Yes | Use it |
| Locking a shop out while it waits | No. A waiting shop could already create products | Added in `backend/src/api/middlewares.ts` |
| One shop per vendor | No. A second shop was accepted | Added in `backend/src/workflows/hooks`. The database accepts each shop email once, so two requests at the same moment can't get past it |
| Commission by category or shop | Yes | Use it, on product prices only |
| Vendors publish products without a check | Off by default | Switched on, because vendors have full control of their shop |
| Working out payouts and refunds | Yes, but nothing starts them | We start them from our own job, step 10 |
| Stripe payouts to vendors | A package is listed in its README, untested | Test in step 10 |
| Payment methods chosen per shop | No | Added in `backend/src/lib/payments.ts` |
| Packing and sending a shop's own orders | Yes, for part of an order or all of it | Use it for whole orders, with one simple list of our own in `backend/src/lib/parcels.ts` |
| PayPal for several vendors | No | Build in step 10 |
| Cash on delivery commission | No | Built, see section 2 |
| Vendor identity checks, automated split payouts | Paid edition only | Stripe does its own identity checks. The rest is ours |

**Decided against**

- **Plain Medusa.** It has no vendors, so commission, split orders and payouts would all be ours to write.
- **Vendure.** It supports several sellers, but its GPL-3.0 licence is stricter than MIT.
- **React Three Fiber.** A minimal bundle was 245.5 KB, against 132.5 KB for a basic scene in plain Three.js. Anime.js 5 can animate Three.js objects directly, so we don't need it.
- **Three.js WebGPU renderer for now.** 223.6 KB against 132.5 KB for WebGL, and our scenes don't need it.
- **GSAP ScrollSmoother.** Lenis does this job.

**Checked so far:** a throwaway app with these versions of Next.js, React, TypeScript, Tailwind, Zustand and the five libraries built successfully. In Chrome, all five animation libraries ran on one page off one shared clock. That test ran on Node 22 outside Docker, and step 1 has since run Next.js, the browser test and the production build in Docker in the cloud. Mercur and Medusa were tested in step 2.

**Licences:** Anime.js, Motion, Lenis and Three.js are MIT. GSAP uses its own free licence, which allows commercial websites. It restricts building no-code animation tools that compete with Webflow, which doesn't apply here.

### Docker setup

| Service | Image | Purpose |
|---|---|---|
| `web` | `node:26.15.1-alpine` | Dev server on http://localhost:3000 |
| `test` | Official Playwright image, matching version | Browser tests |
| `web-prod` | Multi-stage build using Next.js standalone output | Small production image, run as a non-root user |
| `backend` | `node:26.15.1-alpine` with Medusa and Mercur | Vendors, products, orders, commission, payouts, on http://localhost:9000 |
| `backend-test` | Same as `backend` | Runs the marketplace test on its own test database |
| `browser-test-web`, `browser-test-backend` | Same as `web` and `backend` | A second site with its own database for the browser tests, so they never touch your data. `dev test` starts and removes them |
| `db`, `redis` | `postgres:18-alpine`, `redis:8-alpine` | Data and queues. Data is kept in the `db-data` volume, photos that vendors upload in `uploads` |
| `mail` | `axllent/mailpit:v1.35.1` | A test mailbox on http://localhost:8025. It catches every email and sends nothing out |

- `node_modules` stays inside the container, so Windows and Linux files never mix.
- On a dropped download, npm skips optional packages (such as the TypeScript compiler) and still reports success. The install step in `docker/web.Dockerfile` checks for this and tries up to three times, keeping what it already downloaded.
- Live reload: only `web/src` is shared with the container, and Next.js checks it for changes every half second. Edits on a Windows drive send no change events into a container. Compose Watch was dropped, because it needs its own open terminal and `dev start` must give the terminal back.
- The browser tests share the network of `browser-test-web` and open `http://localhost:3000`, because Chrome switched `http://web:3000` to https and failed.
- `.gitattributes` forces Linux line endings, since Windows ones break shell scripts in containers.
- Secrets go in `.env`, which is never committed. `.env.example` is added with the first secret.

**Everyday commands** (`dev.bat`, requested by Mohammed). In PowerShell, write `.\dev` instead of `dev`.

| Command | What it does |
|---|---|
| `dev up` | Runs everything and stays attached to the terminal |
| `dev start` | Runs everything in the background and gives the terminal back |
| `dev stop` | Pauses the containers without deleting them |
| `dev down` | Stops and deletes the containers, keeps the data volumes |
| `dev restart` | `down`, then `start` |
| `dev status`, `dev logs`, `dev open` | Container list, live logs, open the site |
| `dev test`, `dev check`, `dev format` | Backend and browser tests, code check, fix code style |
| `dev add NAME` | Adds an npm package |
| `dev shell` | Terminal inside the web container |
| `dev sample` | Adds eleven sample vendors with open shops and 85 products: 62 with new real photos, the 8 older photos of "Clay & Grain", and our own 3D pictures with true sizes, most of which can be turned in 3D. It refuses to run anywhere but on your own computer. Sign-in details are in `backend/sample/shops.json` and `more-shops.json`. The browser tests add only the seven shops of `shops.json`. Running it again is safe: it only ever replaces the sample shops' own products. It also gives a caption to products that have none, those of Plants Store included |
| `dev accounts` | Copies all accounts as one line, for the live site |
| `dev admin EMAIL PASSWORD` | Creates an admin, who signs in at http://localhost:3000/office |
| `dev build`, `dev prod` | Production image, and running it on http://localhost:3001 |

The backend, database and test mailbox start with `up` and `start`. `down` keeps the data and the uploaded photos.

### The live site

Vercel builds `web/` and `backend/` from `vercel.json` and puts both online together. The site calls the backend over a private address (`BACKEND_URL`, filled in by Vercel), so the backend can't be opened from the internet.

- `backend/live.mjs` starts the live backend. After each new version it first updates the database, which took about 40 seconds in a test with Vercel's limits. Its port opens at once and visitors wait until it's ready, because Vercel stops a server that takes no connections within 30 seconds.
- After 5 minutes without visitors the backend goes to sleep. Waking it took about 10 seconds in the same test.
- **Settings in Vercel:** `DATABASE_URL` and `DATABASE_URL_UNPOOLED` come from the Neon database. `JWT_SECRET`, `COOKIE_SECRET`, `ADMIN_EMAIL` and `ADMIN_PASSWORD` are added by hand. The last two create the first admin, once.
- **Uploaded photos** go to Neon's object storage, which comes with the database: 5 GB free, in a private place named `photos` that `live.mjs` creates. Neon fills in its `AWS_` settings. If the key doesn't reach the backend, the market still opens and only uploads fail. The key can then be added as `PHOTOS_KEY_ID` and `PHOTOS_KEY_SECRET`. The site hands photos out on `/media`, the same as on your computer, and Vercel keeps a copy of each one. That matters because the free plan allows 5 GB of traffic a month for photos and database together, and stops the database when it runs out.
- Vercel refuses requests over 4.5 MB, so photos are made smaller in the browser and sent one at a time.
- **Emails** go out through a Gmail account that belongs to the market, because services like Brevo and Resend want a domain of our own. Its address is `MAIL_ADDRESS`, and its app password is `MAIL_PASSWORD`. Gmail sends to at most 500 people a day. After each start the log says "Emails: ready." or what is wrong. Another service later needs only `SMTP_URL` and `MAIL_FROM`.
- **An answer waits for its emails** (at most 12 seconds), because Vercel pauses the server once it has answered (`mailSent` in `backend/src/lib/mail.ts`).
- **Not there yet:** Redis (`REDIS_URL`), which the live backend works without for now.
- The free Hobby plan is only for personal or non-commercial use. Real sales need a paid plan.
- **Sample data online:** with `SAMPLE_PASSWORD` in Vercel's settings (at least 8 characters, and not one from the sample files), `live.mjs` adds the eleven sample shops, Plants Store and the customer Sam, once, as soon as the photo storage works. All these accounts get that password. `PLANTS_STORE_EMAIL` sets the address Plants Store signs in with, otherwise it's `plants@example.com`. The admin isn't part of it. If the server stops halfway, the next start goes on where it was. In a test with Vercel's limits it took about 40 seconds, and visitors don't wait for it. To let it run again, delete the row `sample-data` from the table `live_version`.
- **Your own accounts online:** `dev accounts` copies every account of your own computer as one long line: emails, names, the shop each vendor owns, and the passwords in the scrambled form the database keeps. Paste it in Vercel's settings as `ACCOUNTS`, before a push. After the next deployment `live.mjs` adds them once, all or none. A shop is found by its name and then belongs to that account. Someone who is already online gets the password of your own computer. The admin comes along too (Mohammed's choice on 2026-12-25). Orders, bags and shops that aren't online don't move. The log says how many were added and never shows an email. Delete `ACCOUNTS` from the settings afterwards.
- **Addresses that get no email:** `vendor.com`, `customer.com`, `admin.com`, `test.com` and `example.com`. The sample accounts use them, and whoever owns `vendor.com` could otherwise ask for a new password (`MAIL_SKIP` in `live.mjs`).
- **Pictures:** Vercel's resizer answers 404 when a project is made of services, so `/media` makes product photos smaller itself, in four widths (`web/src/lib/picture.ts`). `next/image` picks the width, and Vercel keeps a copy of each.

## 4. Design system

Apple's current system is **Liquid Glass**, introduced in 2025 and refined in the 2026 releases (iOS 27, macOS 27). The 2026 changes that matter here: glass diffuses busy content better, it has a darker edge with a brighter highlight, macOS windows share one tighter corner radius, and a uniform bar appears when content scrolls under floating controls.

### What Apple specifies

| Topic | Rule |
|---|---|
| Where glass goes | Only on the floating layer: navigation, bag, filters, sheets, controls. **Not on content such as product cards** |
| Glass types | Regular by default. Clear only over rich photos or video, with a 35% dark layer behind it if the image is bright |
| Corners | Three shapes: fixed, capsule, concentric. Concentric means **inner radius = outer radius − padding** |
| Borders | No decorative borders or backgrounds on bars. Structure comes from spacing and grouping |
| Bars over content | A soft blur at the scroll edge instead of a divider line |
| Control size | 44×44 pt default and 28×28 minimum on touch. 28×28 default and 20×20 minimum on Mac |
| Space around controls | About 12 pt around controls with a visible shape, about 24 pt around those without |
| Text | 17 pt default and 11 pt minimum on iOS |
| Contrast | 4.5:1 up to 17 pt, 3:1 for 18 pt and larger or bold |
| Motion | With Reduce Motion on, replace movement with fades and avoid animated blur and depth |
| Gestures | Always offer another way to do the same thing |

### Our tokens

Apple doesn't publish a web spacing scale or card radius. These values are **ours**, chosen to fit the rules above.

| Token | Value |
|---|---|
| Spacing | 4, 8, 12, 16, 20, 24, 32, 48, 64, 96, 128 px |
| Page margin | 20 px phone, 32 px tablet, 48 px desktop. Content max width 1280 px |
| Grid gap | 16 px phone, 24 px desktop |
| Section spacing | Varies with meaning: 48 to 96 px on phone, 64 to 160 px on desktop. Related sections sit closer together |
| Product card | The coloured field behind the product has radius 28 px, with the name, price and button under it. Where a picture sits inside a 28 px box with 12 px padding, its radius is **16 px**. Cards are for products only. Text sections are not boxed, and a card never sits inside another card |
| Sheet or drawer | Radius 36 px, padding 16 px, so items inside have radius **20 px** |
| Buttons, chips, fields, search, lists to choose from | Capsule. Buttons and chips 44 px high, fields 56 px, with the label above. A field for longer text has the card's 28 px corners and grows while you type. One rule draws all of them: `field` in `web/src/styles/tokens.css` |
| Card border | None. Soft fill against the page. In high-contrast mode, a 1 px solid border |
| Glass edge | 1 px inner highlight on top, 1 px darker inner edge below |
| Glass fill | Blur with a tinted fill. Solid fill when the visitor asks for less transparency |
| Body text | 17 px, line height 1.47. Smallest text 12 px |
| Colour | Light and dark themes, each pair kept in one token with `light-dark()` in `web/src/styles/tokens.css`. Colours are taken from the real products and brand in the approved design, each with a named purpose. No decorative gradients |

- **Font:** **Schibsted Grotesk**, from the approved design. The Latin file is in `web/src/fonts`, so nothing loads from Google. More scripts are added when the languages are decided. Inter is ruled out as a default. Apple's font files and SF Symbols are not bundled, because their licences are meant for Apple platforms. Icons come from Lucide.
- **Glass refraction:** true lens-like bending isn't reliable across browsers. Blur plus the edge treatment is the baseline, and bending is an optional extra where supported.
- We follow the system without copying Apple's site, logo or product images.

### Approved design, version 2

Canvas: https://claude.ai/artifact/XcU31yzPjrh2EryyP7aPrX

Version 1 was for a single store and was dropped when Mohammed set the marketplace scope.

| Role | Screens |
|---|---|
| Customer | Home, browse, one shop, product, bag with checkout and parcels, account. Phone: home, bag |
| Vendor | Create account, open a shop (with the waiting for approval state), dashboard. Phone: dashboard |
| Admin | Dashboard |

- **Main idea: a market street.** Each vendor is a stall with their own awning colour and sign. The stall is the vendor's identity everywhere: on the street, on their page, in the sign-up form, in their dashboard and when the admin approves them.
- **Second idea: true size.** Products from every shop stand on one shelf at their real size relative to each other.
- **Third idea: parcels.** The bag shows what travels together and from whom, before and after paying.
- **Colours:** each shop brings its own (petrol, blue, yellow, green, red, pink in the samples). The market itself stays neutral: white, sky #BFE2F0, pavement #DCD8D0 and near-black #15181A.
- **Typeface:** Schibsted Grotesk.
- **Glass:** only the floating navigation bar.
- **Samples:** shops, products, people, prices and rates are placeholders.
- **Approved on 2026-12-24,** top row of the canvas: the sign-in window, the sign-in page for buyers and vendors, the admin sign-in page, and the dark theme on home, product and bag.
  - Sign-in window: the things in the bag stand on its top edge. Drag it down, press outside or press Escape to close.
  - Sign-in page: the same two halves as registration. Point at or press a side to open it. Once someone types, the halves stop moving.
  - Admin sign-in: the closed market at night. Pointing at a stall lights it.
  - Dark theme: the market in the evening. The site follows the system's theme, and a switch in the navigation bar overrides it. Deep petrol #12282D, raised surfaces #1F3B41, text #EEF4F3. Shops keep their own colours.
- **Approved on 2026-12-25, and built:** the arriving parcel, sending something back, returns for the shop, messages for both sides, and adding a 3D file to a product. The 404 page was asked for directly and its picture sent.
- **Not shown yet:** favourites. Shown before they are coded.

## 5. The five libraries

Sizes are minified and gzipped, measured on 2026-12-24 from the pinned versions, with React excluded.

| Library | Its one job | Not used for | Size |
|---|---|---|---|
| **Lenis** | Smooth page scrolling and the scroll position everything else reads | Drawers and inner lists, which scroll natively | 6.8 KB |
| **GSAP** | Scroll-linked storytelling (ScrollTrigger), catalogue re-sorting (Flip) and the inertia carousel (Draggable) | Buttons, drawers, page UI | 44.2 KB with ScrollTrigger |
| **Motion** | Interface state: hover, press, drawers, drag to bag, reordering, enter and exit | Scroll scenes | 6.6 KB at start, about 48 KB more loaded on demand |
| **Anime.js** | Fine detail: SVG drawing and morphing, text and number effects, staggered grids, moving Three.js objects | Scroll and drag | 14.2 KB for the core, 23.1 KB with SVG, text and timeline |
| **Three.js** | Real 3D: the market street and the product viewer | Anything CSS can do | 132.5 KB for a basic scene, 166.1 KB with model loading and orbit controls |

### Rules that keep them from fighting

1. **One clock.** GSAP's ticker drives Lenis, Anime.js and Three.js drawing. Motion schedules itself.
2. **One owner per element.** Two libraries never animate the same property on the same element. If both are needed, use a wrapper.
3. **Clean up on leave.** `useGSAP` for GSAP, and explicit teardown for Lenis, Anime.js and Three.js memory.
4. **Animate only transform and opacity** wherever possible, because they don't trigger layout.

### How it is set up

| File in `web/src` | Job |
|---|---|
| `motion/smooth-scroll.tsx` | Lenis on GSAP's clock. With reduced motion Lenis is off and the browser scrolls by itself |
| `motion/anime.ts` | Anime.js on GSAP's clock. Always import Anime.js from here |
| `motion/motion-provider.tsx` | Motion's small shell. Its features load after the page |
| `motion/use-flip.ts` | GSAP Flip for grids that change order |
| `motion/reduced-motion.ts` | The check for reduced motion |
| `components/near.tsx` | Loads a section's code when it is within a screen's height |

The home page (step 6) added these:

- `src/three/stage.ts` is a canvas that draws only when something changed and is in view. `stall.ts` builds a stall, `breeze.ts` swings the awnings, and `can-use-3d.ts` keeps the still pictures for visitors who save data or whose device can't draw 3D.
- The still picture of each stall says where its 3D twin stands, so links, text and stalls always line up.
- `src/motion/use-drag-scroll.ts` lets a mouse drag and throw a sideways row (Draggable and Inertia). Fingers use the browser's own scrolling.
- **Phones:** a finger can't hover, so the stall in the middle counts as pointed at (`use-middle.ts`). Awnings swing with every swipe and scroll, stalls tilt as the page scrolls, goods land on the shelf, and your own stall turns. A phone that is set to reduce motion shows none of this, on purpose.

### Performance budget

- At start, only Lenis, GSAP with ScrollTrigger and the small Motion shell load: about **58 KB**. Everything else waits until its section is near.
- Three.js loads after the main content is visible, behind a still image. The page works fully without it.
- 3D draws only when something changes, pauses off-screen and in hidden tabs, and caps pixel ratio at 2.
- 3D models are compressed, with a target of 1.5 MB or less each.
- Targets: largest content under 2.5 s, interaction response under 200 ms, layout shift under 0.1, scrolling at 60 fps on a mid-range laptop.
- Weaker devices and data-saver visitors get the still image instead of 3D.

## 6. No AI slop

**What it means.** Merriam-Webster, which made "slop" its 2025 word of the year, defines it as low-quality digital content, usually produced in quantity with AI. On websites it shows up as pages that could belong to any company: the most common choices, picked by default.

**Where our own first draft fell short, and what changed**

| First draft | Problem | Now |
|---|---|---|
| Inter font, blue accent | The two most common defaults | Chosen from the real brand and products |
| Category tiles that tilt | Movement that says nothing | Moving across a tile flips through its real products |
| Icon row with counting numbers | Stock section, and invites made-up figures | A delivery and returns section with real dates and costs |
| Newsletter field that glows towards the pointer | Decoration | Removed. Sign-up is a plain field in the footer |
| Buy button that leans towards the pointer | Decoration | Shows the chosen option, price and delivery date |
| Placeholder reviews | Fake proof | The section stays hidden until real reviews exist |
| Placeholder shop ratings | Fake proof | No ratings until real customers leave them |
| Featured carousel | Same cards as everywhere else | A shelf showing products at true size relative to each other |
| Logo surprise, footer icon drawing, 3D parcel | Filler | Removed |

**The check.** A section passes only if every answer is yes:

1. **Specific:** if we swapped in another shop's logo, would it look wrong?
2. **Useful motion:** does each interaction show something about the product, or confirm what the visitor did? No fade-in on every section, cursor glow, floating shapes or automatic movement.
3. **True:** are all reviews, numbers, badges, stock levels and countdowns real? No invented ones, even as filler.
4. **Real images:** are products shown with real photos or accurate models? No AI-generated product images or people, and no abstract 3D.
5. **Own layout:** is it shaped by its content? No badge, centred headline and two buttons. No row of three matching feature cards, and no bento grid used as filler.
6. **Plain words:** does the text name real materials, sizes, prices and dates? No "elevate", "seamless" or "next-level". Buttons say exactly what they do.
7. **Restraint:** is glass only on floating controls, and has anything that could be removed been removed?

**How it is enforced:** Claude checks screenshots of each finished section on desktop and phone, reports the result, and Mohammed has the final say.

**Where this meets the other rules.** Glass, 3D and heavy animation are themselves on many lists of slop signs, and this project requires all three. They stay, but each use must do a job for the shopper. The boldest effects are kept to two places: the market street and the product page.

## 7. Pages, sections and interactions

**Interaction rules**

- Every mouse action has a keyboard and touch equivalent, so nobody is locked out of buying.
- Double-click is never placed on something where a single click opens a page, because the first click would leave before the second.
- Drag and drop is always a shortcut. A normal button does the same thing.

### Addresses

| Address | What it is for | Who can open it |
|---|---|---|
| `/` | Home: the market street, search, products in random order with the same filters as `/browse`, the bag | Everyone |
| `/browse` | All products, with filters for category, shop and price (`?category=`, `?shop=`, `?max=`, `?sort=`). The order is random until another one is chosen | Everyone |
| `/shops/NAME` | One shop with its products. Following it and asking a question need a customer account | Everyone, once the shop is open |
| `/products/NAME` | One product: photos or 3D view, finishes, the shops that sell it | Everyone |
| `/sign-in` | Sign in as a buyer or a vendor (`?as=vendor` starts on vendor) | Everyone |
| `/join` | Register as a buyer or a vendor (`?as=vendor` starts on vendor) | Everyone |
| `/forgot-password` | Asks for an email with a link to a new password | Everyone |
| `/new-password` | Sets the new password, opened from that email | Whoever has the link |
| `/bag` | The bag, sorted by shop, and what is saved for later | Everyone |
| `/bag/pay` | Paying: method, address, total | Customers, others go to `/bag` |
| `/orders/ID` | The parcels of one order, where they are, and saying that one arrived | The customer who ordered |
| `/orders/ID/back/NUMBER` | Choose what goes back from one parcel, and why | The customer who ordered |
| `/returns/ID` | A box that goes back: what to write on it, and where it is | The customer who sends it |
| `/messages` | The customer's conversations with shops (`?with=NAME` opens one) | Customers, others go to `/sign-in` |
| `/account` | The customer's own page: what is on the way, buying again, orders and returns, their details, and the shops they follow | Customers, others go to `/sign-in` |
| `/vendor` | Apply to open a shop, see whether it is approved, what the vendor keeps of a sale | Vendors, others go to `/join` |
| `/vendor/orders` | The shop's orders: what to pack, what is packed, what is with the courier | Vendors with an open shop |
| `/vendor/returns` | Boxes that come back, and the shop's rules for them | Vendors with an open shop |
| `/vendor/messages` | Conversations with customers, and ready answers | Vendors with an open shop |
| `/vendor/payments` | The commission the shop owes for cash orders, and the ways to pay that it takes. What it earned by card joins it with the payouts | Vendors with an open shop |
| `/vendor/shop` | My shop: its sign, its awning, and closing it for a while | Vendors with an open shop |
| `/vendor/products` | The shop's products: price, stock, order, hiding, deleting, delivery | Vendors with an open shop |
| `/vendor/products/new` | Add a product with photos, a 3D file, a caption and a price | Vendors with an open shop |
| `/vendor/products/ID` | Change one product | The vendor whose product it is |
| `/office` | The admin dashboard: applications, orders, shops, products, customers, reported problems, ways to pay, commission and categories, admins, log | Admins, others see its sign-in form. No page links to it |
| `/office/join` | Someone who was asked to be an admin chooses a password. The link carries a code and works for one day | Whoever has the link |

Whoever is signed in has a menu at the top left with every page they can open, and signing out. The list is in `web/src/lib/pages.ts`, so add a new page there too. The main ones are also in the bar itself, except on a phone.

An admin who goes into a shop from `/office` uses the vendor's own pages (`/vendor/...`) with a yellow strip that says whose shop it is.

`Routes.txt` in the project folder is the short list of all addresses. Keep it and `links.md` up to date when a page is added.

`/live/customer` and `/live/shop` stay open while a messages page is in sight, and say when a message comes in. `/media/FILE` delivers photos and 3D files. `/vendor/products/photos`, `/vendor/products/model` and `/returns/photos` only receive them.

### Every page

| Section | Mouse interaction | Library | Without a mouse |
|---|---|---|---|
| Navigation bar (glass) | Hover slides a highlight between links. The bag accepts dropped products | Motion | Tab and arrow keys |
| Search | Results appear while typing, with the shop named. Hover a result to preview it | Motion | `/` key opens it, arrow keys move |
| Footer | Click to copy the contact address | Motion | Plain links |

### Customer: home

| # | Section | Mouse interaction | Library | Without a mouse |
|---|---|---|---|---|
| 1 | Market street | Drag to walk along. Hover lifts a stall and shows when it packs and what delivery costs. Click goes in | Three.js for the stalls, moved by Anime.js. Still pictures first, 3D after | Tab between stalls, arrow buttons |
| 2 | All products, in random order | Click a category or shop, drag the price limit, sort. Cards glide to new places and can be dragged onto the bag | GSAP Flip, Motion | Same controls by keyboard, "Add to bag" button |
| 3 | Everything at true size | Drag along the shelf, hover for measurements, click a category | GSAP Draggable, Flip for the category change | Buttons, sizes listed |
| 4 | One bag, a parcel from each shop | Drag products in and they sort into boxes by shop. Double-click takes one out | Motion, Anime.js for the total | Each product is a button |
| 5 | Open a shop | Type a name and it appears on the sign. Hover a colour to change the awning | Anime.js on the Three.js stall | Text field, buttons |

With many vendors the street shows a chosen set (followed, near, new), and "All shops" lists the rest. It never loads every stall at once.

### An address without a page

A stall that is closed, on the market's own street (`web/src/components/lost.tsx`). Drag its shutter up, or press the button, and one of the market's real shops opens behind it with its goods. Motion moves the shutter, the same one as in the office. It answers with 404, also for a shop or product that is gone.

### Customer: browse, shop and product

| Section | Mouse interaction | Library | Without a mouse |
|---|---|---|---|
| Filters | Click category and shop, drag the price limit | Motion | Same controls by keyboard |
| Product grid | Cards glide to new places. Hover fills the card with the shop's colour. Drag a card onto the bag | GSAP Flip, Motion | "Add to bag" button |
| How many, bag or buy | Press for more or fewer. Once it is in the bag, the number is the bag's own | None, on purpose | Buttons, or write the number |
| 3D view | Drag to turn, right button or Shift to move, Ctrl and wheel to come closer, double-click to start again | Three.js, GSAP | Buttons, arrow keys, + and -. On a phone one finger turns, "Move it" pushes, two fingers come closer |
| Shop header | Follow, or walk to the next stall | Three.js stall, Motion | Buttons |
| Shop counter | Pick products up and set them side by side at true size | Motion | Product links |
| Buying from this shop | Hover or click to open delivery, payment methods, returns and problems | Motion | Expandable headings |
| Ask the shop | Click a ready question or write one | Motion | Standard form |
| Product view | Drag to turn, double-click to reset, hover a finish to preview it | Three.js with Anime.js | Arrow buttons |
| Shops selling this | Sort by total price or speed and the rows change places. Click a shop to buy from it | GSAP Flip | Buttons |
| Parts and same-parcel offers | Pull the product apart, add a part or something from the same shop | GSAP ScrollTrigger over Lenis | Slider, buttons |

How the data works:

- **One product, several shops.** Every shop puts its own offer (price, stock, condition) on a product. Browse shows a product once, with the best offer: in stock before sold out, new before used, then the lowest price. When a shop is picked, it shows that shop's offer.
- **Finishes** are variants of a product. Each has its own picture and colour, and the 3D model takes that colour.
- **3D models** are optional. Vendors add one as a .glb file of up to 4 MB, because Vercel refuses larger requests. The backend checks that it really is one and that it needs no other files. A product with one gets the 3D view section. A product without one shows its picture or its photos and has no 3D view, because a flat photo turned in space isn't 3D. A material named `finish` in the file takes the colour, and an animation named `apart` takes the product apart.
- **Spare parts** are ordinary products that point to the product they belong to.
- **Filters are in the address**, so a filtered page can be shared.
- **Following** a shop is saved in the customer's account. **Questions** start a conversation with the shop. Both need signing in.
- On the live site emails need `MAIL_ADDRESS` and `MAIL_PASSWORD` in Vercel's settings. The messages themselves work without them.

### Customer: bag, checkout and account

| Section | Mouse interaction | Library | Without a mouse |
|---|---|---|---|
| Bag by shop | Drag a product to "Saved for later" and back. On a phone, swipe it aside. The total counts to its new amount | Motion, Anime.js | Buttons |
| Payment | Click a method to use it wherever it is accepted, or drag it onto one shop. The payment list updates at once. Dragging comes with the second method in step 10 | Motion | Buttons per shop |
| Address | Hover and focus feedback only. **Kept calm on purpose** | Motion | Standard form |
| Parcels after paying | Click a parcel to see its stages. Drag the box to the door when it comes | Anime.js moves the box | "It is here" button |
| Sending something back | Drag things into the box, double-click one to take it out | Motion | Press a thing |
| The taped box | Pull the tape across to say it was sent | Anime.js | "I have sent it" button |
| Messages | Drag something from the order into the message | Motion | Press a thing |
| Buy it again | Drag a past product onto the bag | Motion | Button |
| Sign-in window | Drag down or click outside to close. Hover lifts the things from the bag | Motion | Escape, buttons |
| Past orders and details | Click to open, edit or start a return | Motion | Same |
| Shops you follow | Click a stall to enter, double-click to stop following from the edit view | Motion | Buttons |

### Vendor

| Section | Mouse interaction | Library | Without a mouse |
|---|---|---|---|
| Create account and sign-in page | Hover or click a side, buyer or seller, and it opens | Motion | Tab |
| Open a shop | The stall changes while the form is filled in. Drag sample goods onto the counter | Three.js, Anime.js | Form and buttons |
| What you keep | Slide the price and see the commission | Anime.js | Arrow keys |
| Orders | Drag an order from To pack to Packed to With the courier. Double-click for the address | Motion | Button on each order. On a phone a finger scrolls, and the order flies to its next column by itself |
| Products and stock | Change price and stock in the row, show, hide or delete a product, bring back the last deleted one. Rows can be dragged into the order customers see | GSAP Flip, Motion | Buttons, arrow keys on the handle of a row |
| Add or change a product | Write the name, caption and price. Drop photos on the left half and drag them into order. The price tag swings when the price changes. The size stands next to a mug | Anime.js, GSAP Flip | Choose photos, "Put it first" |
| Empty counter, product saved | Turn the stall. Drop a photo onto the empty one to start | Three.js | Buttons |
| Returns | Press a box on the shelf to open it. Drag what came back onto the counter or aside | Motion | "Put it here" buttons |
| Messages | Press a ready answer to use it, drag a thing from the order into the message | Motion | Buttons |
| 3D file of a product | Drop the file next to the photos, then drag to turn it | Three.js | Choose a file, arrow buttons |
| Cash tin | Drop an order from "With the courier" in it, and the sum grows | Motion | "I have the cash" button |
| What the shop owes | Hover a line or its part of the bar to see where it comes from | Motion | Click |
| How customers pay you | Click a method on or off | Motion | Switch |
| My shop | Turn the stall. Pointing at an awning colour tries it on, pressing it or dragging it onto the stall keeps it. Closing the shop rolls down its shutter | Anime.js on Three.js | Form and buttons |

### Admin

| Section | Mouse interaction | Library | Without a mouse |
|---|---|---|---|
| Admin sign-in | Hover a stall to light it. All light up on signing in | Motion | Tab |
| Applications | Drag the stall onto Approve or Decline, or click | Motion | Buttons |
| Shops | Search, filter, sort. Pull the shutter on a stall down to pause the shop, push it up to open it. Edit the sign, text and awning on the live stall | GSAP Flip for sorting, Motion for the shutter | Buttons |
| Orders | Drag the parcel along the line from the shop to the door, or press a stop. Search and filter. Open an order to fix its address, give money back or cancel it | Motion | Stops are buttons |
| Products | Drag a picture onto the tray to take it off sale or put it back. Edit text and prices, delete | Motion | Buttons |
| Customers | Search, rename, see their orders, send a password link, block with a reason, unblock, delete | Motion | Buttons |
| Commission and categories | Slide the usual rate and each category's own. Add, rename or hide a category, drag to reorder | Motion | Arrow keys, up and down buttons |
| Log | Click a name to see everything that happened to it | None | Tab |
| Problems | Refund the buyer, say that the shop is right, or ask one of them. Click a photo to see it large | Motion | Buttons |
| Ways to pay | Press a switch, it counts for every shop at once | Motion | Space |
| Inside a shop | The vendor's pages, with every interaction they have | As there | As there |
| Admins | Ask someone by email, copy their link, take it back, remove an admin | Motion | Tab |

Working screens (dashboards, checkout) use quick, small movement only. No scroll effects and no 3D apart from the stall.

## 8. Folder structure

```
E-Commerce/
  plan.md
  dev.bat               everyday commands
  compose.yaml
  vercel.json           what Vercel puts online
  docker/               the site's Dockerfile
  web/
    src/app/(shop)/     public pages, sign-in, customer account, vendor pages
    src/app/vendor/     orders, products and payments of a vendor's own shop
    src/app/office/     admin sign-in and dashboard
    src/app/actions.ts  everything a form can do: sign in, open a shop, approve
    src/sections/       one folder per section in section 7
    src/components/     shared UI: button, card, glass, sheet
    src/motion/         shared clock, Lenis setup, reduced-motion switch
    src/three/          the canvas, stalls and awnings in 3D
    src/lib/            catalog, bag, prices, roles, payment choice
    src/styles/         design tokens
    public/             images, models
    tests/              unit and browser tests
  backend/
    Dockerfile          for your computer (dev) and for Vercel (live)
    live.mjs            starts the live backend
    src/modules/        returns and messages, vendor approval, commission, payment methods
    src/providers/      Stripe, PayPal, cash on delivery
    src/workflows/      split orders, payouts, refunds
    src/subscribers/    emails
    src/scripts/        the sample shops
    emails/             pictures for the emails
    sample/             sample shops, their photos, pictures and 3D models
    tests/
```

## 9. Build steps

Each step ends with something to look at in the browser, an update to this file and the git commands. A section is done only when its mouse actions, its keyboard and touch versions, the no-slop check, reduced motion, both themes and the performance budget all pass.

| Step | What gets built | Suggested commit message | Status |
|---|---|---|---|
| 0 | This plan | `docs: add project plan` | Pushed |
| 0b | **Design approval** of version 2, repeated until Mohammed approves | `docs: rework plan for multi-vendor marketplace` | Approved and pushed |
| 1 | Docker, empty Next.js app, live reload proven on Windows | `chore: set up docker, next.js and dev.bat` | Done |
| 2 | **Backend proof.** Mercur in Docker. Two test vendors, one order across both, commission taken, one partial refund. If it fails, we choose another way before building on it | `chore: prove marketplace backend` | Done |
| 3 | The approved design as tokens, glass, buttons and cards, plus the dark theme | `feat: add design system` | Done, in both themes |
| 4 | Shared clock, Lenis, lazy loading, reduced-motion switch | `feat: add motion foundation` | Done |
| 5 | Accounts and the three roles, vendor sign-up, admin approval | `feat: add roles and vendor approval` | Done: sign-up, sign-in, the window, opening a shop, approving and declining, applying again, forgotten passwords, three emails |
| 6 | Home and the market street | `feat: add home and market street` | Done: the 3D street, search, true-size shelf, bag with parcels, your own stall, footer |
| 7 | Browse, shop and product pages | `feat: add browse, shop and product pages` | Done: filters and price limit, true-size counter, following and asking a shop, turning 3D view, a 3D section to turn, move and come closer, how many, buying right away, finishes, shops compared, spare parts |
| 8 | Vendor dashboard: products, stock, orders, shop | `feat: let vendors add and manage products` | Products and stock done: adding with photos, changing, hiding, deleting, order in the shop, delivery cost. Orders and ways to pay done: columns to drag between, addresses, the email when a parcel leaves, switches for the ways to pay. Shop settings done: the sign, the awning and closing for a while |
| 9 | Bag split by shop, checkout, card payments in test mode, commission | `feat: add checkout and card payments` | Done with test payments: bag by shop, saved for later, address, one payment, an order per shop, commission, emails, parcels page. A real card company waits for the bank's answers (open question 1) |
| 10a | Cash on delivery | `feat: add cash on delivery` | Built |
| 10b | A card company, PayPal, payouts | `feat: add card payments and payouts` | Waits for the payment company. Payouts must take off what went back to customers and give the shop its commission on it back |
| 11 | Customer dashboard, returns, messages | `feat: add returns, messages and customer dashboard` | Done: arriving parcels, sending things back, the shop's returns, messages for both sides, the customer's page, problems for the admin |
| 12 | Admin dashboard: shops, products, customers, commission, categories, log | `feat: add admin dashboard` | Done, with orders, refunds, ways to pay, working inside a shop and other admins. Problems joined it in step 11, payouts come in the step that connects a payment company |
| 13 | Speed, accessibility, security (including a limit on sign-in attempts) and browser testing, production image | `chore: harden and optimise for launch` | |

## 10. Risks

| Risk | What we do about it |
|---|---|
| Five animation libraries slow the page | One job each, lazy loading, a size budget checked at every step |
| Too much motion distracts from buying | Strongest effects on home and product pages, calm checkout |
| Drag conflicts with scrolling on phones | Drag starts from a handle or a sideways move only. Buttons always work |
| Glass makes text hard to read | Contrast checked over light, dark and photo backgrounds |
| Mercur is young and mostly kept up by one agency | Exact versions pinned, proven in step 2 before anything depends on it |
| A payment provider is not available in the market's country, or refuses the market | Stripe and PayPal don't list Palestine. Lahza's terms ruled it out. Cash on delivery works without any company |
| One vendor sees another's orders or customers | Role and store checked on the server for every request, with tests that try to break it |
| Money errors: part refunds, part payments, rounding | Whole cents only, a ledger entry for every movement, tests for each case |
| Vendors list illegal or fake goods | Admin approval, a list of banned goods, a report button, admin can remove a product |
| 3D models are missing or heavy | Real photography instead of a generic model, size limit, still-image fallback |
| The site looks AI-made | Design direction from real products, and the check in section 6 on every section |

## 11. Decision log

| Date | Decision |
|---|---|
| 2026-12-24 | Six project rules set by Mohammed |
| 2026-12-24 | Mohammed must approve the design before any coding |
| 2026-12-24 | Seventh rule set by Mohammed: no AI slop. Draft revised to match (section 6) |
| 2026-12-24 | Proposed: Next.js stack, plain Three.js over React Three Fiber, front-end first with Medusa later |
| 2026-12-24 | Scope set by Mohammed: a multi-vendor marketplace, not a single store |
| 2026-12-24 | Set by Mohammed: three roles, vendors approved by the admin, one store per vendor, vendors choose their payment methods, customers can only use those, commission on each sale, vendors can sell anything |
| 2026-12-24 | Proposed: Mercur on Medusa in place of plain Medusa, one payment per method, commission rate per category |
| 2026-12-24 | Design version 2 made for the three roles, **approved by Mohammed** |
| 2026-12-24 | `dev.bat` holds the everyday commands, requested by Mohammed |
| 2026-12-24 | Design system (step 3) started before the backend proof (step 2), because it doesn't depend on the backend |
| 2026-12-24 | Differences on the `html` tag are not reported, because browser extensions add attributes to it |
| 2026-12-24 | Set by Mohammed: anyone can browse. Buying needs signing in, in a window over the same page with a blurred background. A separate sign-in page has the buyer or vendor choice |
| 2026-12-24 | Set by Mohammed: admins have their own sign-in page |
| 2026-12-24 | Mercur passed the backend proof (section 3), so we build on it. One shop per vendor and the lock on waiting shops are our own additions |
| 2026-12-24 | Proposed: visitors can fill a bag, and the sign-in window opens at checkout |
| 2026-12-24 | Sign-in window, both sign-in pages and the dark theme **approved by Mohammed** |
| 2026-12-24 | The theme follows the system, with a switch in the navigation bar |
| 2026-12-24 | Browsers from 2024 on are supported (Chrome and Edge 123, Firefox 128, Safari 17.5), because the colours of both themes depend on them |
| 2026-12-24 | Declining, declined shop, forgotten password and email screens **approved by Mohammed**, who asked for inputs that fit the main style better |
| 2026-12-24 | Asked for by Mohammed: inputs that match the rest of the site. They are capsules like the buttons, filters and search, with the label above. What browsers add themselves (blue behind saved details, a second eye in Edge, the blue cross, the grey drop-down list) is gone or in our style |
| 2026-12-24 | Asked for by Mohammed: a menu at the top left with the profile, the pages each person can open, and signing out. Sign out is nowhere else. Its edge is the awning of the vendor's own stall |
| 2026-12-24 | The list of a customer's orders moved forward from step 11, because the page of an older order couldn't be reached any more |
| 2026-12-24 | Requested by Mohammed: "Sign in" and "Register" in the top bar, and a sample vendor with a real store and photos |
| 2026-12-24 | Sample photos come from Unsplash (free for commercial use). Sources are in `backend/sample/README.md` |
| 2026-12-24 | The site hands out only images from what vendors upload, so no other file can run as part of our site |
| 2026-12-24 | The bag is kept in the visitor's browser until checkout is built |
| 2026-12-24 | The home page shows only shops that are really open. Free places on the street are "Free stall" and lead to opening a shop. Without shops or without the backend, the page still works |
| 2026-12-24 | A product can carry its size in centimetres and a picture without a background. The shelf shows true sizes from those. Products with an ordinary photo appear as a photo |
| 2026-12-24 | Asked for by Mohammed: the page has to move on a phone too. Browser tests now swipe and scroll at phone size |
| 2026-12-24 | The browser tests start with an empty database each time, because uploaded pictures don't outlive the test backend |
| 2026-12-24 | Asked for by Mohammed: the admin gets full control of the market, not only of applications. Step 12 moved forward |
| 2026-12-24 | Pausing a shop, hiding a product and blocking a customer always need a reason, which the shop gets by email and the customer reads when signing in |
| 2026-12-24 | A product that an admin hid can't be put back on sale by the shop. A blocked customer is shut out at once, also when already signed in |
| 2026-12-24 | Every change an admin makes is written into a log with their name. Medusa's own log needs a paid licence, so this one is ours (`backend/src/modules/office`) |
| 2026-12-24 | Commission starts at 10% until an admin changes it, and the pages for vendors show the real rate |
| 2026-12-24 | On a phone the theme switch is in the footer, so Browse, Sign in, Register and the bag all fit in the top bar. The smallest phones (380 px and under) find Browse in the footer |
| 2026-12-24 | Approved by Mohammed: the design for adding and managing products |
| 2026-12-24 | **Placeholders:** a migration creates the first region, with the United States and US dollars. The commission is 10%. Both can change |
| 2026-12-24 | A vendor says what delivery costs once, with the first product. It counts for everything in the shop and can be changed under the list |
| 2026-12-24 | The browser makes photos smaller before they are sent (2000 px, up to 8 per product). A picture without a background loses its empty edge, so its size is true |
| 2026-12-24 | A deleted product stays hidden until the next product is added or deleted, so it can be brought back. A product that another shop also sells can't be hidden, only set to 0 in stock |
| 2026-12-24 | The checkout is built with test payments, and the card company is chosen once the country is known |
| 2026-12-24 | The total a customer sees is the only amount that can be charged. If a price changed in between, the order is refused with the reason |
| 2026-12-24 | The email field from the design is left out at checkout, because whoever pays is signed in. The page says where the receipt goes |
| 2026-12-24 | The vendor's page from the design is split into Orders, Products and Payments, because one page with everything gets long on a phone. The look stays as approved |
| 2026-12-24 | A vendor sends an order whole, in one parcel. The customer marks it as arrived (step 11) |
| 2026-12-24 | Requested by Mohammed: more shops and more products with real, sharp photos. Four new sample shops (Slow Kettle for coffee, Saddle Stitch for bags, Cast On for knitwear, Half Frame for film cameras). Every photo is at least 1100 pixels on its shorter side and was looked at in full size |
| 2026-12-24 | Asked for by Mohammed: products come in a random order, new with every visit, on the home page and on `/browse`. Filters narrow that order down, and "Sort by" replaces it. Asking for more goes on in the same order, so nothing comes twice |
| 2026-12-25 | Requested by Mohammed: buy one product without the bag, choose how many on the product page, a 3D view to turn and move the product, and a bag for each user |
| 2026-12-25 | A new name on the sign doesn't change the shop's address, so links to it keep working |
| 2026-12-25 | Decided by Mohammed: vendors can add a 3D file (.glb) to a product, so real products get the 3D view too. Its screen is approved, up to 4 MB |
| 2026-12-24 | Asked for by Mohammed a second time: the admin controls everything in the market. Orders, refunds, ways to pay, customers' accounts and other admins are in the dashboard |
| 2026-12-24 | An admin works in a shop through the vendor's own pages, so whatever a vendor can do, an admin can do too, also in a paused shop. All of it goes into the log |
| 2026-12-24 | An order can be cancelled until the courier has it. The money goes back and the goods are for sale again. After that only money can go back |
| 2026-12-24 | An admin can mark a parcel as arrived too, for a customer who forgot |
| 2026-12-24 | A refund says how much was given back before, so a double click never pays twice |
| 2026-12-24 | A new admin gets a link and chooses a password. The office shows the link too, because the live site can't send email yet. Someone who already shops or sells here needs another email for it |
| 2026-12-24 | A deleted customer's orders stay, because the shops and the accounts need them |
| 2026-12-25 | Requested by Mohammed: a caption for every product, written by the vendor. It is optional, one line of at most 90 characters, and shows on the cards and under the name on the product page. Search finds words in it too. The captions for the products that already existed are in `backend/sample/captions.json`, and `dev sample` fills them in where a product has none |
| 2026-12-25 | Decided by Mohammed: the market is in Palestine and uses shekels. This replaces the United States and dollars, which were placeholders. How it moved over is in section 2, "Country and money" |
| 2026-12-25 | Decided by Mohammed: an admin can't buy anything and has no bag. A customer account with an admin's email can't buy either, so the rule can't be walked around |
| 2026-12-25 | Decided by Mohammed: no two shops with the same name, also not in other capital letters. An email can be used once, so a vendor can't be a customer and a customer can't be a vendor. A vendor has no bag and can't buy |
| 2026-12-25 | Our choice, open to change: a vendor can't follow other shops or ask them things either, because both belong to a customer's account |
| 2026-12-25 | Signing out is a plain form to `/sign-out`. As a server action it failed when a new version went live while the page was open. For the same reason a page that can't find its action loads itself again (`fresh.tsx`), and `error.tsx` and `global-error.tsx` replace Next's black page |
| 2026-12-26 | Asked for by Mohammed: emails on the live site. Our choice: a Gmail account of the market's own, until there is a domain |
| 2026-12-25 | Asked for by Mohammed: a 404 page in the market's own style |
| 2026-12-25 | Renamed: `create-us-region.ts` is `create-the-region.ts`, and the shutter moved from the office to `web/src/components/shutter.tsx` |
| 2026-12-25 | Our choice, open to change: an admin can also say that the shop is right, a customer can ask the market after 7 days without an answer, and the shop pays the courier for its own mistakes once per parcel, at the delivery cost |
| 2026-12-25 | Conversations replace the questions by email. The live site can't send email yet, and a shop shouldn't see a customer's address |
| 2026-12-25 | Approved by Mohammed: the screens for cash on delivery. How it works is in section 2 |
| 2026-12-25 | Our choice, open to change: cash stops at ₪500 owed, a parcel nobody took needs a second press, and a cart that doesn't say how it is paid can't become an order, also not through Medusa's own routes |

## 12. Sources

- Apple: [Materials](https://developer.apple.com/design/human-interface-guidelines/materials), [Layout](https://developer.apple.com/design/human-interface-guidelines/layout), [Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility), [Get to know the new design system](https://developer.apple.com/videos/play/wwdc2025/356/), [WWDC26 Platforms State of the Union](https://developer.apple.com/videos/play/wwdc2026/102/), [WWDC26 design guide](https://developer.apple.com/wwdc26/guides/design/)
- Libraries: [Anime.js](https://animejs.com/), [Motion](https://motion.dev/), [GSAP](https://gsap.com/) and its [licence](https://gsap.com/community/standard-license/), [Lenis](https://lenis.dev/), [Three.js](https://threejs.org/) and its [r188 notes](https://github.com/mrdoob/three.js/releases/tag/r188)
- Stack: [Next.js 16.5](https://nextjs.org/blog/next-16-5), [Docker Compose Watch](https://docs.docker.com/compose/how-tos/file-watch/)
- AI slop: [Merriam-Webster's word of the year, via TechCrunch](https://techcrunch.com/2025/12/15/merriam-webster-names-slop-the-word-of-the-year/), [signs in interface design](https://supercharge.design/blog/60-signs-of-ai-slop-in-ui-design), [signs in web design](https://www.925studios.co/blog/ai-slop-web-design-guide)
- Marketplace: [Mercur](https://github.com/mercurjs/mercur), [an independent Mercur review](https://www.owerczuk.dev/en/blog/mercur-review), [Vendure marketplaces](https://docs.vendure.io/guides/how-to/multi-vendor-marketplaces/)
- Payments: [Stripe separate charges and transfers](https://docs.stripe.com/connect/separate-charges-and-transfers), [PayPal multiseller payments](https://developer.paypal.com/docs/multiparty/checkout/multiseller-payments/), [PayPal multiparty](https://developer.paypal.com/docs/multiparty/)
