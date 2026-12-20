# Portfolio review

The review covered Home, About, Skills, Works, Contact, shared animation components and the production build. The starting workspace already included the Skills edits, Boardroom screenshot and review prompt. These changes are preserved.

## Findings and fixes

| Priority | Location | Evidence and resolution | Regression check |
| --- | --- | --- | --- |
| High | package.json lines 15–39, package-lock.json | npm reported 108 dependency findings including five critical. The old build chain kept affected transitive packages installed. Replaced React Scripts with Vite, removed unused libraries and added the lockfile. The clean install audited 42 packages with zero reported findings. | npm ci, npm audit, npm run build |
| High | src/slides/Works.jsx line 147 | At 360×400, project links extended 46–58 px past the clipped panel. The panel now uses normal page flow and manual project selection when it cannot fit. | Check section bounds and tap Clinic Management, then Billing. |
| Medium | src/slides/Contact.jsx line 25 | Required text fields accepted spaces. A stalled send could lock the form indefinitely. Added inline feedback, duplicate-submit protection and a 30-second timeout. A late response leaves new drafts alone. | Mock invalid input, double submit, failure, retry, success and a stalled request. |
| Medium | src/slides/Home.jsx line 47, src/styles/home.module.scss line 53 | The cue lacked a native link destination and extended about 38 px below Home at 1280×450. Added a named About anchor and responsive sizing. | Tab to the cue, press Enter, check the fragment and section bounds. |
| Medium | index.html, src/components/common/Cursor.jsx line 6, src/styles/home.module.scss line 42 | Smooth scrolling and pointer animation could continue with reduced motion enabled. Limited motion to applicable media preferences, hid the cursor until pointer movement and paused the cue outside Home. | Exercise reduced motion, keyboard navigation, motion-enabled scrolling and offscreen pause. |
| Low | src/components/feature/Starfield.jsx line 26 | The decorative tile assumed a 2D canvas context was available. Added a fallback when the browser returns no context. | Code review of the fallback. |

## Defensive defaults and verification

The production build applies a content security policy in vite.config.mjs. It permits local scripts and the EmailJS connection, blocks native form submissions, and retains inline styles for the existing animations. Source maps are absent from the generated build. New-tab links have referrer protection. The EmailJS browser key is public by design. The timeout cannot recall a request already submitted to EmailJS.

The original test command found no tests. The new tests/portfolio.test.mjs checks 25 viewport sizes, portrait and landscape layouts, touch controls, keyboard navigation, image decoding, project switching, a complete Skills loop, simultaneous Data highlights, offscreen pause and mocked contact delivery. A separate local Chromium development check at 125% CSS zoom found no page-width overflow at 1280 px.

Commands used include `npm ci`, `npm audit`, `npm run build`, `npm test`, `node --test tests/*.test.mjs`, `BROWSER=firefox node --test tests/*.test.mjs` and `git diff --check`.

## Coverage limits

The dependency counts describe npm advisories for the installed tree. They do not establish production exploitability or guarantee the absence of security issues. Testing used local browsers and intercepted network calls. External destinations, live email delivery, provider origin restrictions, hosting headers, Safari and physical devices remain unverified. Deployment should use the root Vite project and publish the build directory. No deployment was made.
