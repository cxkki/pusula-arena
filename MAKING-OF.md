# How Pusula Arena was made

[Play the game](https://cxkki.github.io/pusula-arena/) · [Source code](https://github.com/cxkki/pusula-arena) · [Recording credits](assets/performances/CREDITS.md)

## People and AI tools

[@cxkki](https://github.com/cxkki) directed the project, selected features, tried the game and gave feedback on the combat, presentation and sound. OpenAI’s ChatGPT and Codex assisted throughout development. This included writing and revising the JavaScript, Blender Python generators, SVG artwork, effects, interface translations, tests and documentation. Multiple Codex agents worked on game rules, character animation, visuals and verification.

The release work used OpenAI Codex with GPT-6. A complete model-by-model record of earlier iterations is unavailable. The project makes no claim that every earlier contribution came from the same model. The interface translations were AI-assisted and have automated coverage for missing keys and layout. Native-speaker corrections are welcome.

## What runs when you play

The browser runs Three.js, WebGL 2 and Web Audio. Bot opponents use hand-coded rules for timing, positioning, target choice and abilities. No language model runs during gameplay. Playing requires no API key or AI service. High scores and the chosen language stay in browser storage.

The website supports one-keyboard duels and [Online VS](https://cxkki.github.io/pusula-arena/#online) on separate devices. PeerJS connects two browsers over WebRTC. The waiting player hosts a 60 Hz match clock and both browsers replay the same ordered inputs. The optional Node.js server supports a separate pool of two-browser matches via WebSockets.

## From 3D models to the harbor

| Part | Source | How it works |
| --- | --- | --- |
| The 15 captains | [Character rig](src/captain.js), [costumes](src/costumes.js), [poses](src/techniques.js) | Three.js geometry and procedural joint animation. Each captain has a distinct set of three actions. |
| Dock | [Scene](scenes/Dock.blend), [generator](blender/dock.py) | A Blender model exported to GLB with brass inlays and lanterns. |
| Flying dragon | [Scene](scenes/Dragon.blend), [generator](blender/dragon.py) | A Blender mesh with a shader that animates its body along the spine. |
| Clouds | [Scene](scenes/Sky.blend), [generator](blender/sky.py) | Blender 5.3 and Cycles rendered a cloud texture. The game recolors it for three lighting conditions. |
| Portraits and skills | [Artwork](assets), [ability icons](src/emblems.js) | Original SVG illustrations. The [share card](qa/card.mjs) uses the same portraits. |

The playable build embeds its artwork, fonts and sounds. Blender is only needed to edit or regenerate the environment. The [gameplay video](https://github.com/cxkki/pusula-arena/releases/download/v1.4.0/Pusula-Arena.mp4) uses scripted inputs in the actual game renderer. Playwright captured the frames, Web Audio mixed the sound and FFmpeg encoded the result.

## Audio history

An early prototype used Kokoro-82M text-to-speech with the am_fenrir and am_puck voices. Version 1.4 replaces those spoken lines with 25 recorded combat cries and creature sounds, three contact sounds and two transformation effects. Captains share recordings with different timing, pitch and processing. The original source recordings are CC0. The game adds synthesized Web Audio effects and drives jaw movement from the sound envelope. See the [full credits](assets/performances/CREDITS.md) for recording links and license details.

## Verification and licensing

Node tests cover game rules, scores, local networking and asset integrity. Headless Chrome checks the playable build, touch emulation, language selection, shared-keyboard play, two-browser matches on a local server, and all six raid waves. Emulation does not cover every phone or GPU. See [development](README.md#development) to rerun these checks.

The original project code and artwork use the [MIT license](LICENSE). Third-party licenses are listed in the [README](README.md#license) and embedded in the corresponding compiled files.
