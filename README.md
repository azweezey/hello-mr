# Mesa Nights · hello mixed reality

Tiny WebXR mixed-reality starter for the Meta Quest Browser. No install, no sideloading, no build step
(plain HTML + three.js 0.187.0 from a CDN importmap).

**Live:** https://azweezey.github.io/hello-mr/

![QR code for the live URL](qr.png)

## Headset
Built for Josh's **Quest 2**. Quest 2 passthrough is grayscale and lower resolution, so the panel is
designed to read by brightness: near-black card, big bold white "MESA NIGHTS" text, thick white border,
bold sun and mesa shapes. It also works on Quest 3 / 3S (color passthrough). Kept light for a 72 fps
target: unlit materials, no lights, about 10 draw calls, one 1024x512 canvas texture, simple box hand models.

## What it does
- **Enter AR** starts an immersive-ar session (passthrough) asking for optional
  hit-test, local-floor, hand-tracking and anchors. If AR isn't supported, the button becomes **Enter VR**.
- A white ring reticle shows where you're pointing on real surfaces (hit-test from the center of your view).
- Trigger / pinch places a floating Mesa Nights panel 22 cm above that spot, facing you.
- Grab the panel and move it around.
- The panel gently pulses (scale + brightness) on each beat of a synthesized 100 BPM kick + pad loop
  (Web Audio oscillators only, no audio files, no copyrighted music). Audio starts when you press Enter.

## Controls
| | controllers | hands |
|---|---|---|
| place / move panel to a surface | point at the surface, pull **trigger** | pinch while looking at the surface |
| grab and move the panel | point at the panel and **squeeze** (grip) or pull trigger | pinch near the panel (within ~30 cm) |
| release | let go of grip / trigger | open the pinch |
| exit | Meta button / back | Meta button / back |

If surface detection isn't available, trigger / pinch places the panel 1.2 m in front of you.

## What's next
- Try it on the Quest 2 and report what you saw (passthrough, reticle, placing, grabbing, beat).
- Swap the synth loop for one of Josh's own Mesa Nights tracks.
- Anchor the panel so it stays put, and remember its position between visits.
- Plane / mesh detection so the panel can snap to walls.

## Files
- index.html: page, start button, importmap
- main.js: the whole app
- qr.png: QR code for the live URL
