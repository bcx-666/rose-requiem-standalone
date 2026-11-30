# Clockwork and automatic page turning

The welcome scene now contains a live clock dial and a page that turns from right to left. The original 4K photograph supplies the scene; its clock case, stand, book cover, desk and surroundings remain fixed.

## Clock

`desk-motion.js` aligns a native SVG dial with the photographic clock face at source coordinate (1441, 1173). It reuses the existing serif face and quiet silver-blue materials. The three hands derive from actual time in America/Los_Angeles, matching the study's existing clock. Gear rotation is independent of the hands. Restoring a hidden page immediately restores correct time without accelerating the clockwork.

## Book

The built-in image tool produced a matching clean plate with the raised page removed. Its local feathered patch fills the area behind the animated sheet. A 32 × 18 WebGL mesh samples front/back paper textures from that plate. Every vertex at the spine stays anchored throughout the turn; the free edge bends and casts a restrained moving shadow. The page rests for 6.5 seconds and turns for 4.2 seconds, so a turn begins about every 10.7 seconds. The first turn begins shortly after the scene becomes ready.

The mesh is registered to the photograph in source-image coordinates. The same image-fit transform positions the dial, clean patch, shadow and page at each viewport size. It is a visual reconstruction of the photographed book, not a scanned 3D model. The generated local patch is 1672 × 941; the untouched scene still uses the 3840 × 2160 master.

## Lifecycle and verification

Both effects share the existing requestAnimationFrame loop, now paced at 30 updates per second. No new perpetual timer or dependency is added. Leaving the welcome page, hiding the document or moving the scene offscreen suspends the book timeline. Long suspended intervals do not fast-forward the page on return.

The system Reduce Motion preference and the study's existing reduced-motion setting stop automatic page turns and gear motion. The static 4K book returns, the second hand is hidden, and hour/minute hands update once per minute. A missing clean plate, unavailable WebGL or lost graphics context also preserves the still-image book. The original HTML remains usable if scripts fail.

`tests/desk-motion.test.cjs` checks real-time hand angles, wrap at midnight, anchored spine vertices, both landing surfaces, scene bounds and pause/resume behavior. Browser checks cover the actual layered scene and platform motion preference. `data-update-rate` and `data-frame-cost` on the hidden motion stage are local diagnostics, not UI or telemetry.


## Verified preview

The complete Node suite passed 23 checks. The local browser showed the page lifting, crossing the spine and landing on the left, with no console warnings or errors. The source-aligned scene was inspected at the current in-app size and at 1920 × 1080. The latter reported about 30 updates per second and a 0.28 ms average JavaScript update cost during a sampled turning interval; this is local instrumentation, not an end-to-end frame-time benchmark. Reduced-motion emulation held the gear angle constant, hid the animated sheet and second hand, and restored the original still book. Navigating to Chat held the hand transform unchanged; returning resumed live time and the page timeline without a jump. Browser emulation was then cleared.
