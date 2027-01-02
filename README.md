# PSD to Motion Poster + Logo 3D

Two browser tools in one page. Switch between them with **PSD Poster / Logo 3D** in the header.

- **PSD Poster** turns a layered Photoshop poster (event, wedding, DJ or party flyer) into a seamless looping motion video.
- **Logo 3D** turns a logo image or typed text into a 3D object with real depth and bevels, and exports a looping video or a still. Open it directly with `index.html#3d`.

## PSD Poster

1. Drop in a `.psd`. The layers are read and separated in your browser; nothing is uploaded.
2. Choose **Auto-animate for me** (the tool guesses layer roles, picks a style and starts playing) or **I'll choose myself** (start from the still poster and follow a 5-step checklist). The **Auto / Manual** switch in the header works at any time.
3. Preview live, then **Export** to get a 10-second loop as MP4 (H.264), or WebM where MP4 encoding isn't available.

It is a static site: `index.html`, `logo3d.js`, `shade.js`, `ledscene.js`, `aura.js`, `weather.js`, `models3d.js`, `cute.js`, `cuteaura.js`, `beast.js`, `critter.js`, `fest.js`, `reveal.js`, `carve.js`, `webm-alpha.js`, `yuv709.js`, `looks.jpg`, `models.jpg`, `pv-*.jpg`, the 3D models (`m-*.glb`), `setup_blender.py` and pinned libraries, all side by side in one folder (no subfolders, so you can upload everything to GitHub in one drag). It needs no backend, no build step and no environment variables.

## Features

- **PSD import:** layers, groups, opacity, blend modes (normal, screen, overlay, lighten, multiply and more), layer masks, clipping layers (merged into their base), hidden layers, and text layers (as their rasterized pixels). Big files are read in a Web Worker, so the page doesn't freeze.
- **Fixes for Photoshop effects:** Color Overlay and Gradient Overlay are rebuilt. For other effects (stroke, glow, shadow…) each layer shows a warning and offers **Replace with PNG**, **Force white** and **Force black**. **Compare** checks your own flattened export with the rebuild.
- **Roles:** Background, Subject/Person, Title, Small text, Logo, Shape/Block, Light overlay and Static. These are guessed from size, position, name, blend mode and pixel shape, and can be changed per layer.
- **Layer names:** name your layers with keywords (for example `BG`, `DJ name`, `Title`, `Date`, `Logo`, `Light`) and the tool reads the roles straight from the names. Group names count too, `[title]` or `#title` works on any layer, and `DJ shadow` or `Title glow` moves together with its person or title. The import window has the full list with a **Copy this list** button.
- **Styles (30):** one click each, with a strength slider, in both Auto and Manual. Auto picks one from the poster's content (colours, layer names, chrome title, number of people) and says why. Hover a style card to see its preview move.
  - *Calm Float, Club Pop, Glitch Reveal, Winter Snow, Neon Night, Minimal*
  - **Reel:** snow and dust, lens streaks, lightning arcs, shock ring, zoom-punch cuts with motion blur and RGB split, tilt-whip, lands on a clean loop frame.
  - **Slice Cut:** opens on a big crop of the date with a stair-step pixel glitch, whips to the full poster, floats, leaves through diagonal slices. Blue electric tone.
  - **Heat Wipe:** giant cropped title, motion-blurred bar wipe, pixel-block dissolve, warm gold streaks, the person slides in after the wipe.
  - **Liquid Chrome:** ripple on the title, moving shine, subtle breathing.
  - **Spotlight Reveal:** starts dark; moving beams reveal each person and the title; haze.
  - **Parallax Depth:** fake 3D, each layer moves a different amount on a slow camera drift, with soft shadows.
  - **Collage Cut:** layers pop in slightly rotated, 12 fps stepped motion, paper-cut shadows.
  - **Retro VHS:** scanlines, tracking jitter, tape wobble, glow, timestamp.
  - **Dreamy Bloom:** soft bloom, petals, fireflies and bokeh. For weddings.
  - **Lineup:** the whole group, then each person in turn with a soft blur dissolve, then back to the group.
  - **Celebration:** soft fireworks, confetti and ribbon bursts on the beat.
  - **New:** Blockbuster, Inferno, Holo Card, Rainy Window, Glass Shatter, Hype Edit, Type Wall, Underwater, Comic Punch, Gold Luxury, Echo Dance, Ink Story and Fluted Glass.
  
  You can also randomize, save your own styles, and export or import them as JSON.
- **Motion:** spring pop, zoom-from-giant, slide, wipe, spin, fade, blur-in, 3D flip and circle-reveal entrances with staggering (offset and delay). Floating, breathing, sway and glow idle motion. Beat pops, shake bursts, off-beat bounces and flicker. Pop, slide, zoom, back-to-giant and fade exits. Camera push-in, sway and zoom punches.
- **Camera shots:** a list of shots (whole poster, title, date, face, person 1–5, logo), each arriving with a cut, whip, tilt whip, zoom blur, smooth move, blur dissolve, diagonal slices or bar wipe. Add shots at the playhead in the Motion tab; green marks on the timeline show the transitions.
- **Effects** (each one on/off with its own amount): light rays, moving light, holographic foil, 3D card tilt, lens bend, heat haze, underwater, rain on glass, fluted glass, fire, neon outline, echo copies, type wall, speed lines, split screen, cinema bars (light, glass, fire and water effects need WebGL; without it they are skipped), light sweep, glints (click the preview to place them), two particle layers (sparks, bokeh, snow with depth, confetti, hearts, dust, embers, petals, fireflies), beat sparks, mist, light leaks, lightning, lightning arcs, shock ring, directional / radial / zoom motion blur, diagonal slice transition, horizontal bar wipe, pixel-stair dissolve, scanlines/VHS, ripple/liquid displacement, parallax depth, spotlight beams, halftone dots, film burn, kinetic text (letters staggering in), anamorphic lens streaks, bloom, fireworks and ribbons, paper collage, glitch transition, chromatic pulse, white flash, vignette, grain and post looks (Clean, Cinematic, Neon, Warm, Electric blue, Gold, Dreamy pastel). Defaults are kept restrained; turn the strength up if you want more.
- **Timeline editor** (under the preview, open by default in Manual mode): a track timeline in the style of After Effects, Premiere or CapCut.
  - Tracks: a camera track (CAM), one per layer (V, with thumbnail filmstrips), light overlays (O) and one per effect (FX).
  - Drag clips to move them and drag their ends to trim them. An effect trimmed to part of the loop fades in and out.
  - Striped boxes are transitions and entrances; drag their edge to change their length.
  - Click any clip to edit it in the inspector. **+ Add** puts a camera shot, glitch hit or effect at the playhead.
  - Snap to beats and cuts with the magnet (Shift for free moves). Eye and lock per track, a zoom slider and a resizable height.
  - Everything goes through undo/redo.
- **Seamless loops:** every repeating motion completes a whole number of cycles per loop, and every camera transition finishes before the loop point, so the first frame is clean. **Loop check** compares the last frame with the first.
- **Motion blur:** on fast moves the export blends 4 sub-frames per frame (the preview uses up to 3 and fewer on slow devices). Switch it off in the Export tab.
- **Export:** 1080×1080, 1080×1350, 1080×1920, 1920×1080 or the poster's own shape (the default). Frames are rendered one by one (not recorded in real time), so the file matches the preview. Videos are written as **yuv420p with BT.709 limited range** (Y 16–235) and tagged that way, so they play back with the right colours in editors, players and on social apps.
- **Loop safety rules:** Glitch Reveal's last glitch ends at least 0.5 s before the loop point, so the first frame is clean. Slice Cut, bar wipe and blur transitions into the first shot finish a moment before the loop, so the last frame matches the first. The Warm look is only used on bright or warm posters; on dark posters styles fall back to Clean.
- **Saved state:** settings are saved in `localStorage`, with undo/redo and a **Start over** button. The interface works on laptops, tablets and phones. Every label goes through one `T()` lookup, so a Khmer translation can be added in `L10N.km`.

## Logo 3D

1. **Image:** choose an **SVG**, PNG, JPG or WebP. A plain background (white, black or any flat colour) is removed automatically; set how much with **Sensitivity**, or switch **Remove background** off for PNGs that are already transparent. The outline is traced and extruded with a rounded bevel. The front keeps the image's own colours and the sides and bevel take colours from the logo, so it looks like the original. The chip under the preview shows shapes, holes and points.
   - **SVG (vector) logos trace best.** The browser draws the SVG itself (gradients, strokes and text included) at 2400 px, whatever size the file says, and the outline is traced on a field twice as fine as for a PNG, with more outline points and less smoothing. Corners stay sharp, small gaps (chain links, thin counters) stay open, and the face texture is 2048 px. PNG and JPG still work the same way as before. An SVG that loads external images or web fonts draws without them (browsers block those inside SVG files), so convert text to outlines before exporting the SVG.
   - **Glow and shadow** (in **Cut out**): a soft glow, drop shadow or halo around a transparent logo is found automatically and left out of the 3D shape, so the letters stay apart instead of melting into one blob. **Leave out** and **Keep** override the automatic choice. A logo saved at partial opacity (for example 45 %) is traced from its own most opaque level.
   **Type text:** type up to 5 lines and pick one of 26 fonts (metal, street, fun, script, block, classic, retro and Khmer: Koulen and Moul). The two metal fonts, Krovaxe and Zyvolt, grow **long edges** on the first and last letter by themselves; choose Whole name, Every word or Off under the font buttons. Fill (gradient or solid), outline, thickness, spacing, line height and slant. **Add your own font** loads a TTF, OTF, WOFF or WOFF2 file; it is kept in your browser.
   From PSD Poster, **Send this layer to Logo 3D** in a layer's panel opens that layer here.
2. **Sections** (the icons beside the settings):
   - **Logo:** your picture or text, the quick looks, colour mode, **Shape** (**Flat + bevel**, **Chisel**: a sharp cut-metal bevel, **Carved**: faces cut to a ridge like a gemstone, or **Round**: inflated like chrome or a foil balloon), **Glowing sides** (the depth of the logo gets its own glowing colour behind the front; in one colour, the dark borders of the artwork take that colour too, so the letters stand out), depth or puffiness, bevel smoothness, detail relief (keeps the logo's inner lines as relief, also on Round), size and tilt.
   - **Colour** (in **Logo**): the logo's own colours, one colour, a **Gradient** (17 ready ones or your own with 2 to 6 colours; straight, from the middle, from the edge, around, liquid; for the whole logo or for every letter) or your own **Picture**. All of them work with every material.
   - **Torn outline** (in **Shape**) gives the letters a rough, ripped edge.
   - **Letters stay whole:** tips, tails and serifs belong to their letter, so they move with it. If a logo is still cut in the wrong place, **Fix letters by hand** (in **Motion**, **Letters**) joins two pieces with a tap or cuts one with a line.
   - **Parts:** the logo is read for separate elements: text, objects (an icon, a mascot) and thin lines (chains, rings, wires). Thin strokes that run along the letters (an outline around the text, a thin serif, what is left of a glow) stay part of the text; only thin pieces that cross the gaps, such as a chain or a wire, become a line part. Each part gets its own 3D shape (Logo, Flat, Chisel, Round, Tube, Chain links, Beads) and its own looping motion (float, swing, spin, orbit, pulse, letters one by one and more), with amount, speed, timing, thickness and material. Tap a part on the stage or in the list to edit it. If the split is wrong, **Fix parts by hand** opens a brush to paint parts yourself; your painting is kept in the browser.
   - **Models:** a library of 26 detailed models made for this tool: DJ gear (headphones, turntable, speaker, mic, mirror ball, helmet, boombox), Y2K chrome (star, butterfly, dragon, liquid chrome, heart, cross, cherry, flip phone, digital pet, CD, tribal), street (chrome wheel, lips with grill, hand, iced pendant, skull) and more. Tap one to add it, then move, turn, size and animate it. The wheel tyre and the record label take your own words, and the phone, the pet and the helmet have moving screens.
   - **Your own 3D models** (in **Parts**): **Add 3D model** puts your own 3D objects next to the logo: **GLB** (best: one file with its textures and animations), glTF (choose the `.gltf` together with its `.bin` and texture files), OBJ or STL, up to 150 MB each. Draco- and Meshopt-compressed GLB files work. Each model is a part like the others: its own motion (float, swing, spin, orbit, pulse…), amount, speed and timing, and a material (**Own look** keeps the model's own colours and textures; **Same as logo** or any material such as Chrome or Gold; **Keep the model's own colours and textures** keeps them under the new finish). A model's own animation plays too: pick the clip and its speed; it always completes whole cycles so the video loops. **Moves with the logo's animation** makes it follow the logo's motion; switch it off to keep the model still. **Duplicate**, **Hide this model** and **Remove** (Undo brings it back). Models are kept in the browser, so they come back after a reload.
   - **Moving things like in Blender:** tap a model or a logo part on the stage (or in the list) and a gizmo appears: drag an arrow to move along one axis, a ring to rotate, a cube to scale. The **Move / Rotate / Scale** buttons on the stage switch tools, and the keyboard works too: **G** move, **R** rotate, **S** scale, hold **Ctrl** (⌘ on Mac) to snap (0.1 steps, 15°), **Esc** or **Done** to finish, **Delete** or **X** to remove a model. Sliders under **Move, rotate, scale** set X, Y, Z, size, turn, tilt and roll exactly, and **Reset position** puts it back. The camera zooms out by itself so everything stays in the picture.
   - **LED:** puts the logo inside a themed 3D set made for LED screens and stage walls: **Party Room** (pastel LED room, cakes, gifts, balloons, party hats, stars), **Dreamland** (pink sky, clouds, fuzzy hill, flowers), **Spooky Night** (starry sky, moon, iron fence, glowing pumpkins, bats), **Trophy Night** (neon strokes, a gold cup, footballs flying round the logo), **Garden Party** (grass, bunting, lanterns, plants) and **LED Stage** (a curved LED screen with a turning sunburst and floating balloons). Sliders for props, prop motion, LED dots and screen brightness, two theme colours, **Make balloon letters** / **Chrome letters**, and LED screen sizes (16:9, 32:9 LED wall, 21:9, 3:1 strip, 4K). The letters reflect the set they stand in. Every prop and wall animation loops perfectly. Green-screen export leaves the set out.
   - **Backdrop:** transparent, colour, gradient or image, a floor shadow and a mirror floor with reflection.
   - **Material:** Original, chrome, liquid chrome, black chrome, red, purple and blue chrome, balloon foil, gold, glass, plastic, matte and more, with roughness, metal and shine. **Ready finishes** set material, colour and surface with one tap (liquid chrome, gold foil, LED wall, burnt titanium, hologram, blood metal, old gold, torn cloth and more). **Rainbow film** and **Glow** are extra sliders. **My materials** keeps up to 16 looks of your own in the browser.
   - **Texture:** **Photo real** surfaces (liquid chrome, foil, steel, LED dots), metal, nature, skin and fabric, grunge and horror, plus the 12 simple patterns. **Your own texture** takes one photo, or the files of a texture pack for Blender together (colour, normal, roughness, metal, height). Scale, turn, relief, **Cover the logo colour** and **Bright worn edges** tune it. Textures go round the corner onto the sides at the same size.
   - **Motion:** object moves (sway, spin, flip, bounce, speed ramp, tumble, punch and more), **Letters** (every letter moves on its own: jump, spin, domino, drop in, typewriter, vortex, explode, wave, music bars, glitch and more, with delay, order and intensity), camera moves, or **Make Your Own** keyframes. Typed text always splits into letters; in a picture, letters that touch are cut apart along their outline when it can be found. Khmer and similar scripts move as one piece.
   - **Reveal:** 14 ways for the logo to arrive (lightning strike, slam, assemble, warp speed, power spin, gates, light gate, flip board, lights on, laser scan, hologram, liquid, burn, digital), with length, strength, shake, colour, letter order and an exit.
   - **Effects:** one-click looks, coils and aura (chain, Cuban link, snake, thorns with roses, barbed wire, liquid metal, wings, crossed swords, crown, fangs, tribal spikes, chrome stars, lightning, flames, rings, halo; with their own brightness, glow, glow colour and material, or the same material as the logo), particles, flying objects, lighting (including **Chrome Studio**, a black room with thin light strips for real chrome reflections, and pastel and spooky sets for LED scenes), colour grading, camera effects, bloom, **shine sweep** (a light band that runs across the logo), vignette, fog and grain.
   - **Export:** settings for the output.
   Undo and Redo work everywhere (Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z). **Save project** in the Export tab writes everything (logo, parts, 3D models, font, background, settings) into one `.logo3d` file; open it on any device with **Open project** or by dropping it on the stage. In the Blender export, wraps and lightning hold still and flames are left out.
3. **Presets:** True Colours, Chrome Spin, Liquid Chrome, Red Glow, Purple Glow, Blue Ice, Glass Float, Gold Beat, Neon Orbit, Snow Globe, Liquid Drip and six LED looks (LED Party, LED Dreamland, LED Spooky, LED Trophy, LED Garden, LED Stage; these switch a square or tall video to 16:9), plus **Surprise me** and saving and loading your own style.
4. **Export:** MP4 (H.264, yuv420p, BT.709 limited range), a **green screen** MP4 (green, blue, or black with the glow kept), a **transparent WebM** (VP9 with alpha), **transparent PNG frames** in a ZIP (for After Effects, Premiere, Final Cut), or a **PNG still**. Sizes 1:1, 4:5, 9:16, 16:9, LED sizes (32:9, 21:9, 3:1, 4K) or custom; 2–30 seconds; 24, 30 or 60 fps. Frames are rendered one by one, so the file matches the preview. **Render quality** High and Ultra render larger and blend more sub-frames for smoother edges and motion blur; they are slower. Every motion completes whole cycles, so the video loops without a jump.
5. **Blender:** **Export for Blender (.glb + script)** in the Export tab downloads a zip with:
   - `logo.glb`: every logo part (and each letter, when letters move on their own) as its own object, with its materials and textures, the camera, and the animation baked frame by frame, so it loops exactly like the web version. In LED Visual scenes the set comes too: props as real objects, the LED walls as glowing pictures. Your 3D models come with their own names, placement, materials and motion; an animated (rigged) model is exported in the pose it has, and its own clip is not.
   - `studio.hdr`: the studio light the reflections use here, as an HDR for Blender's world.
   - `setup_blender.py`: in Blender, open it in the Scripting tab and press **Run Script** (or run `blender --python setup_blender.py`; add `-b` and `-- --render` to render without opening Blender). It builds the scene: key, rim and spot lights, the studio world, the background colour or gradient, a floor that catches the shadow and the logo's reflection (Cycles), bloom glow, motion blur, depth of field, the Khronos PBR Neutral view (the same tone mapping as the web tool), the size, frame rate and frame range, and MP4 or PNG output. It saves `logo3d.blend` next to it. Engine, samples, GPU and output can be changed at the top of the script.
   Tested with Blender 4.2 LTS and 5.0. Particles, flying objects, fog, the shine sweep, the vignette, the colour grade and the LED wall motion stay in the web tool. The fine relief of the front comes along as a normal map; pattern relief on the sides does not.

The scene uses three.js (WebGL), with image-based studio lighting, bloom, depth of field and tone mapping. It works on phones and tablets; the preview lowers its resolution on slow devices, and the export is unaffected.

**Adding fonts to the list:** put the `.woff2` file next to `index.html`, add a line to the `FONTS` list near the top of the fonts section in `logo3d.js` (id, name, group, file), and add its license to `FONT-LICENSES.txt` and `LICENSES.md`. Only use fonts whose license allows this, such as SIL OFL or Apache 2.0. A font with its own long-edge letters gets `'edge'` as the sixth value (see `edgeText` for the letter codes).

- **Place your coils:** every chain, wrap and aura object has its own size, position, turn, stretch, metal, entrance and motion. Select one and drag it on the stage.
- **Keep the letters clear** (in Effects, Glow) keeps strong glow around the logo and off its face. **Fog takes the colour of the glow** tints fog and smoke.
- **Shuffle for coils and aura:** *Shuffle all* or *Shuffle* on one object gives it a new place, size and motion. *Places in one video* (1 to 4) lets objects move to new places during the loop.
- **Particles and weather:** snowfall, snowstorm, rain with splashes, low fog, sparks, embers, fireworks, shooting stars, fireflies, dust, bokeh lights, glitter, magic swirl and bubbles, with size, speed, wind, glow, focus blur, colour and shuffle.
- **Flying objects:** butterflies, leaves, petals, feathers, doves, confetti, streamers, balloons, music notes, hearts, stars, gold coins, party money and diamonds. Size effects (pulse on beat, breathe, pop, grow, shrink, big in front), eight motions, speed, spin, wind, colour and shuffle. Particles and flying objects are not part of the Blender file.

## 3D logo inside a poster

In PSD Poster open **Effects** and use **3D logo in the poster**: **Turn this layer into 3D** sends the title or logo layer to Logo 3D, and **Put my Logo 3D here** shows the logo you already made there. It stays live, so changes in Logo 3D show in the poster and in its export. A poster shows one 3D logo at a time: the one that is open in Logo 3D. The two tools keep their own projects, so save the Logo 3D project too.

## Every size at once

Both Export panels have **All sizes at once**: tick the sizes and the videos are made one after the other and saved. The browser may ask once to allow several downloads.

## Run locally

Video export uses WebCodecs, which only works on `https://` or `http://localhost`. Serve the folder with any static server:

```sh
# Python 3
python3 -m http.server 8000
# or Node
npx serve .
```

Then open http://localhost:8000.

Opening `index.html` directly as a file mostly works: PSD import falls back to the main thread. Use a local server for the full experience.

## Deploy to Cloudflare Pages

1. Put all the files in a GitHub repository, with `index.html` in the repository root. Every file sits at the top level, so on github.com you can use **Add file → Upload files**, select all the files (Cmd + A / Ctrl + A) and drag them in at once.
2. In Cloudflare, go to **Workers & Pages → Create → Pages → Connect to Git** and pick the repository.
3. Build settings:
   - Framework preset: **None**
   - Build command: *(leave empty)*
   - Build output directory: **/** (the repository root)
4. Deploy. Every push to the main branch redeploys.

No special headers are needed. The tool does not use `SharedArrayBuffer`, so it needs no COOP/COEP headers. You can also deploy without Git: **Create → Pages → Upload assets** and drop the folder in.

## Files

| Path | What it is |
|---|---|
| `index.html` | The app shell and PSD Poster (HTML, CSS, JS) |
| `logo3d.js` | Logo 3D (loaded when you open it) |
| `ledscene.js` | The LED Visual sets for Logo 3D |
| `aura.js` | Coils and aura for Logo 3D: chains, snake, thorns, wings, crown and more |
| `models3d.js`, `m-*.glb`, `models.jpg` | The 3D model library: the code, the 56 models and their small pictures |
| `cute.js`, `cuteaura.js`, `m-cutebits.glb` | The Cute Y2K pack for Logo 3D: DJ girl, Cyber Kitty and friends, and the girly coils (beads with your word, heart chain, ribbon, boa, kitty ears, neon hearts, pixie dust, fairy wings) |
| `beast.js`, `m-cat.glb`, `m-drake.glb`, `m-starset.glb` | The living creatures for Logo 3D: the Black Cat (real fur, glowing eyes, paws on the letters, the name spins once) and the Black Dragon, and Star and Loops (long chrome star, two loops, flying twin star) |
| `critter.js`, `m-wyrm.glb`, `m-tiger.glb`, `m-gorilla.glb`, `m-kitsune.glb`, `m-oni.glb`, `m-shiba.glb`, `m-capy.glb`, `m-frog.glb`, `m-fuzz.glb`, `m-astro.glb`, `m-alien.glb`, `m-ystars.glb` | Eleven more living creatures for Logo 3D (silver dragon, tiger, gorilla DJ, fox mask, oni, shiba with pixel shades, capybara with an orange, frog, fuzzy monster, astronaut, alien) and a set of Y2K stars. They hold the letters, look round and blink, and the name spins once. Every one comes in several colours, most of them in chrome too |
| `fest.js`, `m-lion.glb`, `m-goat.glb`, `m-naga.glb`, `m-jack.glb`, `m-lantern.glb`, `m-starlamp.glb`, `m-lotus.glb` | The festival set for Logo 3D: Lion Dance, Lucky Goat, seven-headed Naga and Pumpkin King (they live in `critter.js`), red lanterns, star lanterns and the lotus candle, and the coils Firecrackers, Jasmine Garland and Festival Lights. The flying things (red packets, rumduol flowers, bats, sky lamps) are in `weather.js`, krama and Khmer silk in `paint.js`, and the five festival looks under Quick looks |
| `paint.js`, `surfaces.jpg` | Gradients, textures and ready finishes for Logo 3D, and their small pictures |
| `tx-*.jpg` | The photo real surfaces. Each one is loaded only when it is chosen |
| `letters.js` | Keeps every letter in one piece, and the Join and Cut tool |
| `shade.js` | Shadows, reflections, light and hits between the logo and everything around it |
| `pv-motion.jpg`, `pv-letters.jpg`, `pv-camera.jpg`, `pv-reveal.jpg`, `pv-effects.jpg`, `pv-objects.jpg`, `pv-hands.jpg` | The small preview pictures on the buttons. If one is missing, its buttons show their names only |
| `reveal.js` | The logo reveals |
| `carve.js`, `delaunator.js` | The carved letter shape, and the triangulation library it uses (Delaunator 5.0.1, ISC) |
| `weather.js` | Particles, weather and flying objects for Logo 3D |
| `webm-alpha.js` | Writes the transparent WebM (colour and transparency, frame by frame) |
| `looks.jpg` | The small pictures on the look buttons |
| `yuv709.js` | Converts export frames to yuv420p, BT.709 limited range |
| `setup_blender.py` | The Blender setup script; Logo 3D fills in your settings and puts it in the Blender zip |
| `favicon.svg` | Icon |
| `ag-psd-34.2.3.js` | PSD reader (MIT) |
| `mp4-muxer-5.2.2.js` | MP4 muxer for WebCodecs output (MIT) |
| `webm-muxer-5.1.4.js` | WebM muxer for WebCodecs VP9 output (MIT) |
| `three.module.js`, `three.core.js` | three.js 0.187.0 (MIT, `three-LICENSE.txt`) |
| `EffectComposer.js`, `RenderPass.js`, `ShaderPass.js`, `MaskPass.js`, `Pass.js`, `UnrealBloomPass.js`, `OutputPass.js`, `BokehPass.js`, `CopyShader.js`, `LuminosityHighPassShader.js`, `OutputShader.js`, `BokehShader.js`, `Reflector.js`, `BufferGeometryUtils.js`, `GLTFExporter.js`, `GLTFLoader.js`, `OBJLoader.js`, `STLLoader.js`, `DRACOLoader.js`, `SkeletonUtils.js`, `TransformControls.js` | three.js add-ons Logo 3D uses (MIT) |
| `draco_wasm_wrapper.js`, `draco_decoder.wasm` | Draco decoder for compressed GLB models (Apache 2.0) |
| `meshopt_decoder.module.js` | Meshopt decoder for compressed GLB models (MIT) |
| `*.woff2` | Fonts for Type text (SIL OFL 1.1, one Apache 2.0); licenses in `FONT-LICENSES.txt` |
| `LICENSES.md` | Versions, sources and license texts of the third-party libraries |

## Browser support

| Browser | Export |
|---|---|
| Chrome / Edge 94+ (desktop and Android) | MP4 (H.264) via WebCodecs, fast |
| Safari 16.4+ (macOS, iPadOS, iOS) | MP4 via WebCodecs |
| Firefox 130+ | WebCodecs; MP4 where the system has an H.264 encoder, otherwise WebM (VP9) |
| Older browsers | WebM via MediaRecorder: rendered first, then recorded at real speed |

Logo 3D needs WebGL 2 (all current browsers). Its transparent WebM needs a VP9 or VP8 encoder in the browser (Chrome and Edge have one). CapCut, QuickTime, iPhone and Safari don't show transparency in WebM: use the green screen MP4 or the PNG frames there.

The yuv420p / BT.709 limited-range format applies to every WebCodecs export (MP4 and WebM). The MediaRecorder fallback is encoded by the browser itself, which picks its pixel format.

The Export tab says which path your browser will use. If none is available, the Export button is disabled and a message explains why.

## Not supported yet

- Adjustment layers, layer styles other than Color/Gradient Overlay (stroke, glows, shadows, bevel), vector masks, smart filters, 16/32-bit colour accuracy.
- Editing text and Khmer text shaping: text is used as the pixels saved in the PSD.
- 3D models with KTX2 (Basis) textures: re-export the GLB with PNG or JPG textures. FBX, USDZ and .blend files: export them from Blender as GLB first.
- Audio. Pixels from **Replace with PNG** are not kept after a reload (Force white/black are).
- Layer drag-and-drop reordering on touch screens; use **Move up / Move down** in the layer panel instead.

## Ideas for next versions

- An audio track with beat detection to set the BPM and sync punches.
- A Khmer interface and Khmer text editing.
- GIF export and reusable templates.
- A WebGL renderer for very large canvases and faster previews on low-end phones (the heavier styles can preview below 30 fps on older phones; the export is unaffected).

## Phones and tablets

Logo 3D switches to phone mode by itself on iPhone, iPad and Android: exports keep their full size but use much less graphics memory, and the screen stays on. If the phone still closes the page, the work is saved and safe mode starts at the next visit (turn it off in Export > Render quality). For 4K, long PNG sequences and many 3D models, use a computer.
