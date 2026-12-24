# E-Commerce: project plan

Last updated: 2026-12-24. Status: **draft, waiting for Mohammed's review. Nothing is built yet.**

This file is the single source of truth. Every decision, step and open question goes here, and it is updated at the end of each step.

## 1. Project rules

1. **Git:** Claude never runs git commands. After each step, Claude gives Mohammed the commands and he commits and pushes.
2. **Docker only:** install, dev server, tests and builds all run in containers. Nothing but Docker is needed on the PC.
3. **Plan first:** no building until this plan is approved.
4. **Design:** cards, spacing and borders follow Apple's latest design system (section 4).
5. **Libraries:** Anime.js, Motion, GSAP, Lenis and Three.js are all used, each where it is strongest (section 5).
6. **Interaction:** every section responds to the mouse: click, hover, double-click, drag and drop (section 7).
7. **No AI slop:** nothing generic, fake or decorative for its own sake. Every section must pass the check in section 6 before it counts as done.

## 2. Open questions

Work can start on the assumptions. The first one has the biggest effect, because it decides the 3D models and the images.

| # | Question | Assumption until answered |
|---|---|---|
| 1 | What does the store sell? | Tech accessories, about 24 products. **Only good enough for steps 1 to 4.** The look of the site must come from the real products, so the design direction waits for this answer |
| 2 | Brand name, logo and accent colour? | Working name "Store" in plain black, white and grey. No accent colour is picked until the brand is known |
| 3 | Which languages and currency? | English and USD. Layout is written so a right-to-left language can be added without a redesign |
| 4 | Which country and payment methods? | Card payments through a provider's hosted fields, chosen at step 9. No real payments before then |
| 5 | Are there product photos or 3D models? | None. Plain grey shapes marked "placeholder". Before launch we need real photos of every product, and one accurate 3D model of the main product |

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
| Backend (step 9) | Medusa 2.25.4 with PostgreSQL 18 and Redis | Open source (MIT) and self-hosted, so it runs in Docker. Handles products, stock, orders and admin |

The front-end is built first on local typed product data behind one `catalog` module. When Medusa arrives, only that module changes.

**Decided against**

- **React Three Fiber.** A minimal bundle was 245.5 KB, against 132.5 KB for a basic scene in plain Three.js. Anime.js 5 can animate Three.js objects directly, so we don't need it.
- **Three.js WebGPU renderer for now.** 223.6 KB against 132.5 KB for WebGL, and our scenes don't need it.
- **GSAP ScrollSmoother.** Lenis does this job.

**Checked so far:** a throwaway app with these versions of Next.js, React, TypeScript, Tailwind, Zustand and the five libraries built successfully. In Chrome, all five animation libraries ran on one page off one shared clock. That test ran on Node 22 outside Docker, so the Docker setup is still to be proven in step 1. Medusa has not been tested.

**Licences:** Anime.js, Motion, Lenis and Three.js are MIT. GSAP uses its own free licence, which allows commercial websites. It restricts building no-code animation tools that compete with Webflow, which doesn't apply here.

### Docker setup

| Service | Image | Purpose |
|---|---|---|
| `web` | `node:26-alpine` (current LTS) | Dev server on http://localhost:3000 |
| `test` | Official Playwright image, matching version | Browser tests |
| `web-prod` | Multi-stage build using Next.js standalone output | Small production image, run as a non-root user |
| `db`, `redis`, `backend` | PostgreSQL 18, Redis, Medusa | Added in step 9 |

- `node_modules` stays inside the container, so Windows and Linux files never mix.
- Live reload uses Docker Compose Watch, because file changes on a Windows drive often don't reach a Linux container through a normal mount. To be confirmed on this PC in step 1.
- `.gitattributes` forces Linux line endings, since Windows ones break shell scripts in containers.
- Secrets go in `.env`, which is never committed. `.env.example` is.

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
| Product card | Radius 28 px, padding 12 px, so the image inside has radius **16 px**. Cards are for products only. Text sections are not boxed, and a card never sits inside another card |
| Sheet or drawer | Radius 36 px, padding 16 px, so items inside have radius **20 px** |
| Buttons, chips, search | Capsule, 44 px high |
| Card border | None. Soft fill against the page. In high-contrast mode, a 1 px solid border |
| Glass edge | 1 px inner highlight on top, 1 px darker inner edge below |
| Glass fill | Blur with a tinted fill. Solid fill when the visitor asks for less transparency |
| Body text | 17 px, line height 1.47. Smallest text 12 px |
| Colour | Light and dark themes. Colours are taken from the real products and brand at step 2, each with a named purpose. No decorative gradients |

- **Font:** chosen at step 2 to suit the brand and its languages. Until then, each device's own system font. Inter is ruled out as a default. Apple's font files and SF Symbols are not bundled, because their licences are meant for Apple platforms. Icons come from Lucide.
- **Glass refraction:** true lens-like bending isn't reliable across browsers. Blur plus the edge treatment is the baseline, and bending is an optional extra where supported.
- We follow the system without copying Apple's site, logo or product images.

## 5. The five libraries

Sizes are minified and gzipped, measured on 2026-12-24 from the pinned versions, with React excluded.

| Library | Its one job | Not used for | Size |
|---|---|---|---|
| **Lenis** | Smooth page scrolling and the scroll position everything else reads | Drawers and inner lists, which scroll natively | 6.8 KB |
| **GSAP** | Scroll-linked storytelling (ScrollTrigger), catalogue re-sorting (Flip) and the inertia carousel (Draggable) | Buttons, drawers, page UI | 44.2 KB with ScrollTrigger |
| **Motion** | Interface state: hover, press, drawers, drag to bag, reordering, enter and exit | Scroll scenes | 6.6 KB at start, about 48 KB more loaded on demand |
| **Anime.js** | Fine detail: SVG drawing and morphing, text and number effects, staggered grids, moving Three.js objects | Scroll and drag | 14.2 KB for the core, 23.1 KB with SVG, text and timeline |
| **Three.js** | Real 3D: the hero and the product viewer | Anything CSS can do | 132.5 KB for a basic scene, 166.1 KB with model loading and orbit controls |

### Rules that keep them from fighting

1. **One clock.** GSAP's ticker drives Lenis, Anime.js and Three.js drawing. Motion schedules itself.
2. **One owner per element.** Two libraries never animate the same property on the same element. If both are needed, use a wrapper.
3. **Clean up on leave.** `useGSAP` for GSAP, and explicit teardown for Lenis, Anime.js and Three.js memory.
4. **Animate only transform and opacity** wherever possible, because they don't trigger layout.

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

**Where this meets the other rules.** Glass, 3D and heavy animation are themselves on many lists of slop signs, and this project requires all three. They stay, but each use must do a job for the shopper. The boldest effects are kept to two places: the hero and the product story.

## 7. Pages, sections and interactions

**Interaction rules**

- Every mouse action has a keyboard and touch equivalent, so nobody is locked out of buying.
- Double-click is never placed on something where a single click opens a page, because the first click would leave before the second.
- Drag and drop is always a shortcut. A normal button does the same thing.

### Every page

| Section | Mouse interaction | Library | Without a mouse |
|---|---|---|---|
| Navigation bar (glass) | Hover slides a highlight between links and opens category previews. Condenses on scroll | Motion | Tab and arrow keys, menu button on phones |
| Search | Click expands it from the icon. Hover a result to preview it | Motion | `/` key opens it |
| Bag drawer (glass) | Drop target for products. Drag to reorder, drag out to remove, with undo. Total counts up | Motion, Anime.js for the total | Remove and quantity buttons |
| Footer | Click opens link groups. Hover a contact method to see its opening hours, click to copy it. Plain newsletter field | Motion | Plain links and form |

### Home

| # | Section | Mouse interaction | Library | Without a mouse |
|---|---|---|---|---|
| 1 | Hero: the main product, its name, price and one button | Drag turns the product. Hover a part to name its material. Double-click resets the view | Three.js, with Anime.js moving the object | Arrow keys rotate, reset button |
| 2 | Categories | Moving across a tile flips through its real products. Click opens the category | Motion | Normal links |
| 3 | True-size shelf | Products stand at their real size relative to each other. Drag along the shelf, hover for dimensions | GSAP Draggable | Previous and next buttons, dimensions listed |
| 4 | Product story | Scroll takes the main product apart to show how it is made. Click a part for detail | GSAP ScrollTrigger over Lenis | Parts are buttons |
| 5 | Build your set | Drag products together and see the real total price. Double-click an item to remove it | Motion, Anime.js for the price | "Add to set" and "Remove" buttons |
| 6 | Compare finishes | Drag a divider between photos of two finishes. Double-click to centre it | Motion | Slider with arrow keys |
| 7 | Delivery and returns | Pick a destination and the route draws itself with the real cost and arrival date. Hover a stage for detail | Anime.js | Drop-down list, visible text |
| 8 | Reviews (hidden until real ones exist) | Drag across the star ratings to filter. Click to read in full | Motion | Checkboxes |

If there is no accurate 3D model of the main product, sections 1 and 4 use real photography until there is one. A generic model is not used to fill the gap.

### Shop

| Section | Mouse interaction | Library | Without a mouse |
|---|---|---|---|
| Filter bar (glass) | Click chips, drag the price range. Double-click a chip to select only that one | Motion | Checkboxes, number fields |
| Product grid | Cards glide to new places when filtered or sorted | GSAP Flip | Same result, instant |
| Product card | Hover shows the second image and colour swatches. Drag the card to the bag. Click opens the product | Motion | "Add to bag" button |
| Compare tray | Drop up to three products to compare. Hover a row to highlight differences | Motion | "Compare" button |

### Product

| Section | Mouse interaction | Library | Without a mouse |
|---|---|---|---|
| Gallery | Hover to magnify, drag between photos, double-click to zoom | Motion | Thumbnails, zoom button |
| 3D viewer | Drag to orbit, scroll to zoom only after clicking in, double-click to focus on a part | Three.js | Arrow keys, plus and minus buttons |
| Options | Hover a colour to preview it on the model, click to choose | Anime.js on the Three.js material | Radio buttons |
| Buy panel (glass, sticky) | Hover an option to see its price and delivery date. The product moves to the bag when added | Motion | Standard button |
| Specifications | Hover highlights the matching part in a line drawing. Click expands | Anime.js | Expandable headings |
| Related products | Drag and throw row, cards can be dropped in the bag | GSAP Draggable for the row, Motion for a card's drag handle | Buttons |

### Bag, checkout and account

| Section | Mouse interaction | Library | Without a mouse |
|---|---|---|---|
| Bag page | Drag to reorder or to "Save for later" | Motion | Buttons |
| Checkout steps | Hover and click steps to go back. Progress line draws itself | Anime.js | Headings and buttons |
| Address and payment | Hover and focus feedback only. **Kept calm on purpose** | Motion | Standard form |
| Order confirmation | Delivery timeline draws itself with real dates. Hover a stage for detail, click an item to open it | Anime.js | Text summary |
| Favourites | Drag between lists. Double-click a list name to rename it | Motion | Menu and rename button |
| Account and orders | Hover the timeline for dates, click to expand an order | Motion | Expandable headings |
| 404 page | Throw the numbers around | GSAP Draggable | Links home and to search |

## 8. Folder structure

```
E-Commerce/
  plan.md
  compose.yaml
  docker/               Dockerfiles
  web/
    src/app/            pages
    src/sections/       one folder per section in section 7
    src/components/     shared UI: button, card, glass, sheet
    src/motion/         shared clock, Lenis setup, reduced-motion switch
    src/three/          scenes, loaders, cleanup
    src/lib/            catalog, bag, prices
    src/styles/         design tokens
    public/             images, models
    tests/              unit and browser tests
```

## 9. Build steps

Each step ends with something to look at in the browser, an update to this file and the git commands. A section is done only when its mouse actions, its keyboard and touch versions, the no-slop check, reduced motion, both themes and the performance budget all pass.

| Step | What gets built | Suggested commit message | Status |
|---|---|---|---|
| 0 | This plan | `docs: add project plan` | In review |
| 1 | Docker, empty Next.js app, live reload proven on Windows | `chore: set up docker and next.js` | |
| 2 | Design direction from the real products and brand: typeface, colours and layout, approved by Mohammed. Then tokens, glass, buttons and cards on one page | `feat: add design system` | |
| 3 | Shared clock, Lenis, lazy loading, reduced-motion switch | `feat: add motion foundation` | |
| 4 | Navigation, search, bag drawer, footer, product data | `feat: add site shell and bag` | |
| 5 | Home sections 1 to 4 | `feat: add home hero and story` | |
| 6 | Home sections 5 to 8 | `feat: complete home page` | |
| 7 | Shop and product pages | `feat: add shop and product pages` | |
| 8 | Bag, checkout screens, favourites, account, 404 | `feat: add checkout and account screens` | |
| 9 | Medusa, database, real stock, orders, payments in test mode | `feat: connect commerce backend` | |
| 10 | Speed, accessibility and browser testing, production image | `chore: harden and optimise for launch` | |

## 10. Risks

| Risk | What we do about it |
|---|---|
| Five animation libraries slow the page | One job each, lazy loading, a size budget checked at every step |
| Too much motion distracts from buying | Strongest effects on home and product pages, calm checkout |
| Drag conflicts with scrolling on phones | Drag starts from a handle or a sideways move only. Buttons always work |
| Glass makes text hard to read | Contrast checked over light, dark and photo backgrounds |
| 3D models are missing or heavy | Real photography instead of a generic model, size limit, still-image fallback |
| The site looks AI-made | Design direction from real products, and the check in section 6 on every section |

## 11. Decision log

| Date | Decision |
|---|---|
| 2026-12-24 | Six project rules set by Mohammed |
| 2026-12-24 | Seventh rule set by Mohammed: no AI slop. Draft revised to match (section 6) |
| 2026-12-24 | Proposed: Next.js stack, plain Three.js over React Three Fiber, front-end first with Medusa later |

## 12. Sources

- Apple: [Materials](https://developer.apple.com/design/human-interface-guidelines/materials), [Layout](https://developer.apple.com/design/human-interface-guidelines/layout), [Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility), [Get to know the new design system](https://developer.apple.com/videos/play/wwdc2025/356/), [WWDC26 Platforms State of the Union](https://developer.apple.com/videos/play/wwdc2026/102/), [WWDC26 design guide](https://developer.apple.com/wwdc26/guides/design/)
- Libraries: [Anime.js](https://animejs.com/), [Motion](https://motion.dev/), [GSAP](https://gsap.com/) and its [licence](https://gsap.com/community/standard-license/), [Lenis](https://lenis.dev/), [Three.js](https://threejs.org/) and its [r188 notes](https://github.com/mrdoob/three.js/releases/tag/r188)
- Stack: [Next.js 16.5](https://nextjs.org/blog/next-16-5), [Docker Compose Watch](https://docs.docker.com/compose/how-tos/file-watch/)
- AI slop: [Merriam-Webster's word of the year, via TechCrunch](https://techcrunch.com/2025/12/15/merriam-webster-names-slop-the-word-of-the-year/), [signs in interface design](https://supercharge.design/blog/60-signs-of-ai-slop-in-ui-design), [signs in web design](https://www.925studios.co/blog/ai-slop-web-design-guide)
