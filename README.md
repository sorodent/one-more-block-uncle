# One More Block, Uncle!

A magical child is building a tower, and a whole sleepwalking village is helping. Nobody knows why. You are worker 47: a middle-aged uncle with a belly.

**Play: https://sorodent.github.io/one-more-block-uncle/**

- Seven hills and eleven materials: ground, stone, gold, crystal, leaves, wood, running water, lava, ice, air, and something that looks back. The child cuts each block square and spirals it into a round tower.
- The tower grows without you. Climb the village rankings anyway.
- Your belly is your backpack. Walk to a shop and press F to buy one thing at a time: bigger belly, better tools, slippers up to a scooter, lunch for the crew.
- Nine neighbours need favours: cricket, a kite rescue, a runaway goat and more.
- Put your head through the little window to see how high it goes.
- Tea, fishing, chickens, and the Murmur, which grants favours and keeps count of them.

Move with WASD, arrows or by dragging. F uses things, Space is the belly slam, E asks the Murmur, N is the notebook, P is the menu. Progress is saved in your browser.

## Run it
No build. Serve the folder (`python3 -m http.server`) and open it. `npm test` needs Node 22: a robot uncle plays three whole games and does every side quest.

`sim.js` and `quests.js` hold the rules. `main.js` runs the screen, `world.js` paints the island, `tiles.js` paints the block pixel art, `blocks.js` draws the blocks and `people.js` builds the characters. `sound.js` plays effects and makes the music as it goes. `lines.js` is the script; `tools/make-voices.mjs` records it. `vendor/three.js` is three.js 0.188 bundled with the parts used here.

## Credits
Idea by a friend, built by Claude. Voices: recorded with [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M), Apache 2.0. Models: [KayKit](https://github.com/KayKit-Game-Assets) Medieval Hexagon and Halloween Bits, CC0. Sounds: [100 CC0 SFX](https://opengameart.org/content/100-cc0-sfx) and [Kenney Interface Sounds](https://opengameart.org/content/interface-sounds), CC0. Engine: [three.js](https://threejs.org), MIT. Font: Lilita One, Open Font License. The film quotes are parody lines; no clips are used.
