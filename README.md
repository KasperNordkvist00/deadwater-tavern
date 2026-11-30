# Deadwater Tavern

A first-person 3D bluffing card game in a harbour tavern at night. Pick an animal sailor, play cards face down, call liars, and hold your nerve when the revolver comes up. Play solo against bots or online with up to three friends.

- `public/index.html`: the page, HUD and menus
- `public/js/scene.js`: renderer, lighting, the tavern, cards and revolvers (Three.js)
- `public/js/characters.js`: the six animal characters, faces, moods and idle animations
- `public/js/audio.js`: music, ambience, sound effects and voices, all synthesized in the browser
- `public/js/engine.js`: the rules and bots; runs on the host's page
- `public/js/net.js`: online tables and per-player hand encryption (ECDH + AES-GCM)
- `public/js/game.js`: what each player sees, input, camera and HUD
- `netlify/functions/room.mjs`: presence relay for online tables (`/api/room`), stored in Netlify Blobs (store `deadwater-rooms`)

Online: one player starts a table and shares the code; bots fill empty seats. The host's page runs the game. Each player's cards are encrypted for that player, so the relay never sees them.
