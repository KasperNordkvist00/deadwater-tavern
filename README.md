# Deadwater Tavern

A first-person 3D bluffing card game in a harbour tavern at night. Pick an animal sailor, play cards face down, call liars, and hold your nerve when the revolver comes up. Play solo against bots or online with up to three friends.

- `public/index.html`: the page, HUD and menus
- `public/js/scene.js`: renderer, lighting, the tavern, cards and revolvers (Three.js)
- `public/js/characters.js`: the sculpted cast, faces, moods and idle animations, and where hats sit on each head (`HAT_FIT`)
- `public/js/rigged.js`: characters made from model files (bunny, witch, chicken, robot, pug); builds a skeleton for each from measured joints, and places hats on them
- `public/js/wardrobe.js`: the wardrobe (try on hats, revolvers and card backs on your character) and the 3D pictures of items and characters
- `public/js/models.js`: the hats and revolvers made from model files, fitted into the same frame as the sculpted ones
- `CREDITS.md`: who made each model file, and its license

- `public/js/audio.js`: ambience, sound effects and voices (no music), all synthesized in the browser
- `public/js/engine.js`: the rules and bots; runs on the host's page
- `public/js/net.js`: online tables and per-player hand encryption (ECDH + AES-GCM)
- `public/js/game.js`: what each player sees, input, camera and HUD
- `netlify/functions/room.mjs`: presence relay for online tables (`/api/room`), stored in Netlify Blobs (store `deadwater-rooms`)

Online: one player starts a table and shares the code; bots fill empty seats. The host's page runs the game. Each player's cards are encrypted for that player, so the relay never sees them.

Adding a model: slim it with `node tools/models/prep.mjs` (run `npm install` in `tools/models` first), read joint positions off `tools/models/measure.html`, and check every character in every hat with `tools/models/lineup.html` (`node tools/models/shot.mjs` takes screenshots of these pages).
