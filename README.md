# One More Block, Uncle!

A magical child wants a tower. The whole village is under a spell. You are a middle-aged uncle with a belly, and there is a mountain to move, starting with your bare hands.

**Play: https://sorodent.github.io/one-more-block-uncle/**

- Every block you take off the mountain ends up in the tower.
- Your belly is your backpack. Samosas make it bigger.
- Teaspoon, chappal, frying pan, and worse. A run takes about 20 minutes.
- Purple blocks are cursed: worth a lot, but they wake spirits. Belly slam them for dust, and spend dust on black magic.
- On the side: chai, fishing, chickens, and a child with demands.

Move with WASD, arrows or by dragging. Space is the belly slam, E is the hex. Progress is saved in your browser.

## Run it
No build. Serve the folder (`python3 -m http.server`) and open it. `npm test` needs Node 22; a robot uncle plays three whole games.
`sim.js` holds all the rules, `main.js` draws them, and `people.js` builds the characters. `vendor/three.js` is three.js 0.188 bundled with its glTF loader and rounded box.

## Credits
Idea by a friend, built by Claude. Models: [KayKit](https://github.com/KayKit-Game-Assets) Medieval Hexagon and Halloween Bits, CC0. Sounds: [100 CC0 SFX](https://opengameart.org/content/100-cc0-sfx) and [Kenney Interface Sounds](https://opengameart.org/content/interface-sounds), CC0. Engine: [three.js](https://threejs.org), MIT. Font: Lilita One, Open Font License.
