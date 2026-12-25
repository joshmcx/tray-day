# Tray Day (working title)

Browser prototype of a sledding launcher. No build step: serve this folder (`npx serve`) and open it. three.js is in `lib/`, so the only thing loaded from elsewhere is the fonts.

- `js/tuning.js`: every number that affects feel, pacing and prices, plus the Wild ride numbers. Start here.
- `js/types.js`: the named sled, slingshot and money types you reach every five levels.
- `js/course.js`: builds a hill (bumps, ridges, obstacles, coins) from its number.
- Huge jumps are the heart of it: `jump` size 2 in course, the lift and kick in run, and the numbers starting with `huge` in tuning. One opens every hill and one sits behind every ridge. `swell` is the slow rolls you fly off.
- Easy start: hill 1 has lower ridges, fewer obstacles and softer crashes, fading out by `easyHills`. All numbers start with `easy` in tuning.
- `js/run.js`: the physics and rules of one run. No drawing or page code.
- `js/economy.js`: coins, upgrades, prices, tailwind, save file.
- `js/log.js`: the play log and the advice on the results card. One row per run, kept in this browser only, the last 300. "Copy play log" in Tune copies the last 150 as comma-separated text. Nothing is sent anywhere.
- Prices: `priceGrowth` for the first `priceEase` levels, then `priceGrowthLate`.
- `js/view.js`: 3D drawing with three.js r128. `js/sound.js`: made-up sound effects.
- Controls: a Tuck pad under each thumb, drag anywhere to steer, double tap anywhere to boost. Finger rules are in the touch section of main.
- Testing: the "10x coins" switch on the start screen multiplies every payout (`tenX` in the save). Take it out before release.
- `js/main.js`: touch and keys, screens, tuning panel, main loop.

Out of scope for now: ads, gems, tickets, chests, events, accounts.

## Web version

GitHub Pages serves the main branch as it is. Progress is saved in each browser, so every device starts its own game.

## The ski poster look

- `LOOKS` at the top of `js/view.js` holds each hill's palette: five snow colours, five sky bands, mountains, trees.
- `ink` is the one material for objects (base, shade, sun edge). `snowInk` draws the snow bands. Both are flat colour with no lights, so new objects match by themselves.
- Snow bands follow steepness: brightest = steepest downhill, plum = climb.
- Hill 1 is the finished one. Hills 2, 3 and later only have first-draft palettes.
