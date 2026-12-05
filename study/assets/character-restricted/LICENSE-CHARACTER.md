# Rose Requiem — Heroine Character Assets License (Non-Commercial Only)

Copyright © 2026 bcx (https://github.com/bcx-666)

## 1. Covered Scope

This license governs **all heroine character visual assets and character likeness** in `study/assets/character-restricted/`, including:

- `portraits/` — Heroine expression portraits (light and dark persona variants)
- `chibi/` — Heroine chibi idle art and walking sprite sheets (light and dark persona variants)
- `poses/` — Heroine furniture pose animation sprite sheets (light and dark persona variants)
- `live2d/` — Heroine Live2D layered parts, rig manifests, and `clips/greet_stacked.mp4`
- `study-theatre/` — Living Study Theatre anchor stills, Live2D rig/textures/lighting plates, UI plates featuring character likeness, and action cinema videos (`videos/01_entrance.mp4`–`07_rose_touch.mp4`)

Any copy, extraction, derivative rendering, or portrayal of the Rose Requiem heroine character design and likeness — including character-bearing documentation screenshots (`docs/screenshots/03-theatre.webp`, `docs/screenshots/04-sanctuary.webp`) — remains subject to these terms even if moved or renamed.

## 2. License Grant (CC BY-NC-SA 4.0)

Only to the extent the author owns or is legally entitled to license these rights, the covered character assets are licensed under:

**Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International (CC BY-NC-SA 4.0)**
- Summary: https://creativecommons.org/licenses/by-nc-sa/4.0/
- Legal Code: https://creativecommons.org/licenses/by-nc-sa/4.0/legalcode

## 3. What Is Permitted

- **Non-Commercial Use & Sharing:** You may use, display, and share the heroine character assets in personal, educational, hobby, and other strictly non-commercial projects.
- **Non-Commercial Fanworks & Modifications Allowed:** You may adapt, repaint, mod, or create non-commercial derivative fanworks based on these character assets, provided that you:
  1. **Attribute** the creator (`Rose Requiem Heroine — bcx, https://github.com/bcx-666`) and indicate changes made;
  2. **ShareAlike** your derivative character works under **CC BY-NC-SA 4.0** (or an officially compatible license);
  3. **Do not imply official endorsement** by the author.

## 4. Strictly Prohibited Uses (Without Written Permission)

- **No Commercial Use:** You may **NOT** use, host, bundle, sell, or distribute these heroine character assets or character likeness in any commercial product, paid service, monetized application, paid asset pack, merchandise, or for commercial advantage or monetary compensation.
- **No Commercial AI / LoRA Training:** You may **NOT** use these character images, sprite sheets, or video clips to train, fine-tune, or distill commercial generative AI models, LoRA weights, or character-cloning pipelines.

For commercial character licensing inquiries, contact the repository maintainer (`https://github.com/bcx-666`) for separate written authorization.

## 5. Commercial Deployment Replacement Guide

All Rose Requiem source code (`Apache-2.0`) and non-character environment/UI assets (`CC BY 4.0`) allow commercial and closed-source use. To deploy Rose Requiem commercially while remaining 100% compliant:

1. Delete this restricted directory:
   ```sh
   rm -rf study/assets/character-restricted
   ```
2. Supply your own commercial-safe character portraits, chibi sprites, pose sheets, Live2D rig, and theatre videos, and update the asset paths in:
   - `study/room-sanctuary/character-pack.js`
   - Initial fallback `<img id="room-portrait">` `src` in `study/index.html`
   - Character asset references in `study/theatre/`
   - Remove or replace character-bearing documentation screenshots (`docs/screenshots/03-theatre.webp`, `docs/screenshots/04-sanctuary.webp`) before commercial redistribution.

## 6. Disclaimer

Provided **"AS IS"**, without warranty of any kind to the maximum extent permitted by law.
