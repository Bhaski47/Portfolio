# Portfolio review prompt

Review the entire Portfolio app locally. Start with the repository instructions and inventory the sections, shared components, external services, and deployment settings. Record the initial Git status and preserve existing edits.

1. Run the production build and available tests. Exercise Home, About, Skills, Works, and Contact in a browser at phone, tablet, and desktop sizes, including 320px, 390px, 620px, 768px, 1024px, and 1440px. Check both sides of breakpoints, orientation changes, zoom, touch, keyboard navigation, focus visibility, and reduced motion.
2. Look for clipping, overlapping cards, layout shifts, broken navigation, missing assets, stale links, and console errors. Follow an entire Skills animation loop. Verify each glow stays inside its card, both Data tools light together, and the Boardroom screenshot and link work across sizes. Check animation cleanup and performance when sections leave the viewport.
3. Mock EmailJS locally. Check validation, repeated submissions, slow responses, failures, retries, and accessible feedback. Do not send messages or change external data.
4. Review defensive security hygiene against the project's requirements. Check dependency advisories, public build configuration, handling of private data, external links, form privacy, and documented deployment protections. Redact sensitive values. Keep checks local and passive. Do not probe live services.
5. Rank confirmed issues by user impact. For each, provide the affected file and line, observed and expected behavior, evidence, a recommended fix, and a regression check. Separate confirmed bugs from unverified concerns. End with commands run, coverage gaps, and any checks that require deployment access. Report findings before changing code.
