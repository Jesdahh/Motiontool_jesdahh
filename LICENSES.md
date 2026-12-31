# Third-party licenses

The third-party files next to `index.html` are copies of these npm packages, pinned to exact versions. They are unmodified, except that the three.js add-ons sit in the same folder as everything else, so their `../shaders/` imports were changed to `./`:

| File | Package | Version | License | Source |
|---|---|---|---|---|
| ag-psd-34.2.3.js | ag-psd (dist/bundle.js) | 34.2.3 | MIT | https://github.com/Agamnentzar/ag-psd |
| mp4-muxer-5.2.2.js | mp4-muxer (build/mp4-muxer.js) | 5.2.2 | MIT | https://github.com/Vanilagy/mp4-muxer |
| webm-muxer-5.1.4.js | webm-muxer (build/webm-muxer.js) | 5.1.4 | MIT | https://github.com/Vanilagy/webm-muxer |
| delaunator.js | delaunator (delaunator.min.js, wrapped as a module; includes robust-predicates, public domain) | 5.0.1 | ISC | https://github.com/mapbox/delaunator |

The 3D models in the library (`m-*.glb`) and the pictures `models.jpg`, `looks.jpg` and `pv-*.jpg` are original work made for this tool. The anatomy under `m-hand.glb` and `m-skull.glb` starts from the Human Base Meshes bundle by Blender Studio (https://www.blender.org/download/demo-files/), which is CC0 (public domain).

## delaunator

```
ISC License

Copyright (c) 2021, Mapbox

Permission to use, copy, modify, and/or distribute this software for any purpose
with or without fee is hereby granted, provided that the above copyright notice
and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH
REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND
FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT,
INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS
OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER
TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF
THIS SOFTWARE.
```

## ag-psd

```
The MIT License (MIT)

Copyright (c) 2016 Agamnentzar

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.



Any image or brush files included in this repository are not covered by this
license and belong to their copyright holders.

CMYK to RGB conversion coefficients in src/psdReader.ts are taken from pdf.js
(https://github.com/mozilla/pdf.js), Copyright 2012 Mozilla Foundation,
licensed under the Apache License, Version 2.0
(http://www.apache.org/licenses/LICENSE-2.0).
```

## mp4-muxer

```
MIT License

Copyright (c) 2023 Vanilagy

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## webm-muxer

```
MIT License

Copyright (c) 2022 Vanilagy

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```


---

# Logo 3D libraries and fonts

| Folder | Package | Version | License | Source |
|---|---|---|---|---|
| three.module.js, three.core.js and the add-ons listed in README.md | three (build/three.module.js, build/three.core.js and a few files from examples/jsm: postprocessing, shaders, objects/Reflector.js, utils/BufferGeometryUtils.js, utils/SkeletonUtils.js, exporters/GLTFExporter.js, loaders/GLTFLoader.js, loaders/OBJLoader.js, loaders/STLLoader.js, loaders/DRACOLoader.js, controls/TransformControls.js); license in three-LICENSE.txt | 0.187.0 | MIT | https://github.com/mrdoob/three.js |
| draco_wasm_wrapper.js, draco_decoder.wasm | Draco glTF decoder, as shipped in three (examples/jsm/libs/draco/gltf), unchanged | three 0.187.0 | Apache-2.0 (full text in FONT-LICENSES.txt, under Permanent Marker) | https://github.com/google/draco |
| meshopt_decoder.module.js | meshoptimizer decoder, as shipped in three (examples/jsm/libs/meshopt_decoder.module.js), unchanged | three 0.187.0 | MIT, Copyright (C) 2016-2026 Arseny Kapoulkine | https://github.com/zeux/meshoptimizer |

The three.js add-ons sit in the same folder as everything else, so their `../utils/` and `../shaders/` imports were changed to `./`. Nothing else in them was changed.
| *.woff2 | @fontsource font packages (woff2 files, unchanged) | see below | SIL OFL 1.1 / Apache 2.0 | https://fontsource.org |

## three.js

```
The MIT License

Copyright © 2010-2026 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```

## Fonts

Each font's full license text is in `FONT-LICENSES.txt`. The fonts are free to use in
the videos and images you make with this tool. Under the SIL Open Font License you may share the
font files with the app, but not sell the fonts on their own.

| Font | Package | Version | License | Copyright |
|---|---|---|---|---|
| abril-fatface | @fontsource/abril-fatface | 5.3.1 | OFL-1.1 | Copyright (c) 2011, Copyright (c) 2011, TypeTogether (www.type-together.com info@type-together.com), with Reserved Font Names "Abril" and "Abril Fatface" |
| anton | @fontsource/anton | 5.3.1 | OFL-1.1 | Copyright 2020 The Anton Project Authors (https://github.com/googlefonts/AntonFont.git) |
| audiowide | @fontsource/audiowide | 5.3.1 | OFL-1.1 | Copyright (c) 2012 by Brian J. Bonislawsky DBA Astigmatic (AOETI) (astigma@astigmatic.com), with Reserved Font Name "Audiowide" |
| black-ops-one | @fontsource/black-ops-one | 5.3.1 | OFL-1.1 | Copyright 2022 The PinyonScript Project Authors (https://github.com/SorkinType/Black-Ops) |
| bowlby-one | @fontsource/bowlby-one | 5.3.1 | OFL-1.1 | Copyright (c) 2011 by vernon adams (vern@newtypography.co.uk), with Reserved Font Names "Bowlby" "Bowlby One" and "Bowlby One SC". This Font Software is licensed under the SIL Open Font License, Version 1.1. This license is available with a FAQ at: http://scripts.sil.org/OFL |
| bungee | @fontsource/bungee | 5.3.1 | OFL-1.1 | Copyright 2023 The Bungee Project Authors (https://github.com/djrrb/Bungee) |
| creepster | @fontsource/creepster | 5.3.1 | OFL-1.1 | Copyright (c) 2011, Font Diner, Inc (diner@fontdiner.com), with Reserved Font Names "Creepster" |
| faster-one | @fontsource/faster-one | 5.3.1 | OFL-1.1 | Copyright 2012 The Faster Project Authors (https://github.com/etunni/faster), with Reserved Font Name 'Faster' |
| fredoka | @fontsource/fredoka | 5.3.1 | OFL-1.1 | Copyright 2016 The Fredoka Project Authors (https://github.com/hafontia/Fredoka-One) |
| koulen | @fontsource/koulen | 5.3.1 | OFL-1.1 | Copyright 2019 The Koulen Project Authors (https://github.com/danhhong/Koulen) |
| krovaxe | made for this tool | 1.0 | Free for personal and commercial work | Original letter drawings, 2026 |
| lobster | @fontsource/lobster | 5.3.1 | OFL-1.1 | Copyright 2010 The Lobster Project Authors (https://github.com/impallari/The-Lobster-Font), with Reserved Font Name "Lobster". |
| monoton | @fontsource/monoton | 5.3.1 | OFL-1.1 | Copyright (c) 2011, Vernon Adams (vern@newtypography.co.uk) with Reserved Font Name 'Monoton'. All rights reserved. |
| moul | @fontsource/moul | 5.3.1 | OFL-1.1 | Copyright 2020 The Moul Project Authors (https://github.com/danhhong/Moul) |
| pacifico | @fontsource/pacifico | 5.3.1 | OFL-1.1 | Copyright 2018 The Pacifico Project Authors (https://github.com/googlefonts/Pacifico) |
| permanent-marker | @fontsource/permanent-marker | 5.3.1 | Apache-2.0 | Font Diner (Permanent Marker), see license file |
| press-start-2p | @fontsource/press-start-2p | 5.3.1 | OFL-1.1 | Copyright 2012 The Press Start 2P Project Authors (cody@zone38.net), with Reserved Font Name "Press Start 2P" |
| righteous | @fontsource/righteous | 5.3.1 | OFL-1.1 | Copyright (c) 2011 by Brian J. Bonislawsky DBA Astigmatic (AOETI) (astigma@astigmatic.com), with Reserved Font Name "Righteous" |
| rubik-bubbles | @fontsource/rubik-bubbles | 5.3.1 | OFL-1.1 | Copyright 2020 The Rubik Filtered Project Authors (https://github.com/NaN-xyz/Rubik-Filtered) |
| rubik-glitch | @fontsource/rubik-glitch | 5.3.1 | OFL-1.1 | Copyright 2020 The Rubik Filtered Project Authors (https://github.com/NaN-xyz/Rubik-Filtered) |
| rubik-mono-one | @fontsource/rubik-mono-one | 5.3.1 | OFL-1.1 | Copyright 2015 The Rubik Project Authors (mail@hubertfischer.com) |
| rubik-wet-paint | @fontsource/rubik-wet-paint | 5.3.1 | OFL-1.1 | Copyright 2020 The Rubik Filtered Project Authors (https://github.com/NaN-xyz/Rubik-Filtered) |
| sedgwick-ave-display | @fontsource/sedgwick-ave-display | 5.3.1 | OFL-1.1 | Copyright 2017 The Sedgwick Ave Project Authors (https://github.com/googlefonts/sedgwickave) |
| shrikhand | @fontsource/shrikhand | 5.3.1 | OFL-1.1 | Copyright (c) 2015 Jonny Pinhorn (jonpinhorn.typedesign@gmail.com) |
| unifrakturmaguntia | @fontsource/unifrakturmaguntia | 5.3.1 | OFL-1.1 | Copyright (c) 2010 j. 'mach' wust (j.mach.wust@gmail.com) with Reserved Font Name UnifrakturMaguntia. Copyright (c) 2009 Peter Wiegel (wiegel@peter-wiegel.de). This Font Software is licensed under the SIL Open Font License, Version 1.1. |
| zyvolt | made for this tool | 1.0 | Free for personal and commercial work | Original letter drawings, 2026 |
