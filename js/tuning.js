// Every number that shapes how the game feels lives here.
// Units: metres, seconds, metres per second.
globalThis.TD = globalThis.TD || {};
TD.defaults = {
  // Launch
  launchSpeed: 44,        // speed of a full pull with no upgrades
  launchPerLevel: 1.8,    // added by each slingshot level
  minPull: 0.15,          // a shorter pull than this cancels the launch

  // Sliding
  slope: 0.16,             // how steep the hill is on average
  bumps: 1,               // size of the small rolls underfoot
  swell: 14,              // height of the huge slow rolls you fly off when you're fast
  swellLength: 760,       // metres from one of those to the next
  ridges: 1,              // size of the big ridges that split a hill into stages
  ridgeFirst: 45,         // height of the first ridge on hill 1
  ridgeStep: 40,         // each ridge is this much taller than the last
  ridgePerHill: 120,       // and every ridge grows by this on the next hill
  ridgeBonus: 25,         // coins for clearing a ridge for the first time
  gravity: 14,            // pulls you down slopes and back out of the air
  moonGravity: 0.6,       // share of gravity on the moon hills
  friction: 6,            // constant slowdown on snow
  slickPerLevel: 0.045,   // friction is divided by 1 + this for each sled level, so there is always more to gain
  airDrag: 0.0012,        // slowdown that grows with speed
  softSnow: 7,            // extra slowdown off the edge of the track

  // Tucking. Thumb down = tuck: heavy, so you gain more going down, lose more
  // going up and drop out of the air sooner. Thumb up = light and floaty.
  tuckWeight: 2.2,
  tuckClimb: 1.2,         // the same, going up a slope
  upWeight: 0.42,

  // Pop: let go of a tuck right at a takeoff to spring higher.
  popPower: 9,            // upward speed added by a perfectly timed release
  popWindow: 0.3,         // how early you can let go, in seconds
  popLate: 0.12,          // how late you can let go after leaving the snow
  popTuck: 0.2,           // you must have been tucked for at least this long

  // Sky: it starts to darken this many metres up, and is full night with stars at skyFull
  skyFrom: 30,
  skyFull: 150,

  // Steering
  steerResponse: 7.5,       // how quickly the sled chases your thumb
  steerSpeed: 7,          // sideways speed limit when slow
  steerSpeedGain: 0.185,    // added to that limit per m/s of forward speed
  sideGrip: 45,          // how fast sideways speed can build or stop. Low = heavy sled
  carveDrag: 0.06,           // forward speed lost while turning hard
  airSteer: 1,            // share of sideways speed you keep in the air, so you can line up a landing
  airGrip: 1,             // share of grip you keep in the air
  thumbScale: 18,         // metres moved by a drag across the whole screen

  // An easy start: hill 1 gets all of this help, and it fades out over the next few hills
  easyHills: 6,           // how many hills it takes to fade out. 0 = no help anywhere
  easyRidge: 0.8,         // share taken off ridge heights
  easyRocks: 0.6,         // share of obstacles taken away
  easySlide: 0.1,        // share taken off snow friction
  easyCrash: 0.6,         // share of the speed lost in a crash that you keep

  // Things on the hill
  obstacles: 1,           // 0 = none, 1 = normal, 1.6 = crowded
  crashKeep: 0.6,         // share of speed kept after a crash
  padSpeed: 9,            // speed added by an arrow pad
  nearMiss: 0.9,          // how close counts as a near miss

  // Surfaces
  iceFriction: 0.25,      // share of normal friction on ice
  iceGrip: 0.45,          // share of normal steering on ice
  powderFriction: 2,      // powder is slow, but its route pays more coins

  // Big jumps
  bigJumpHeight: 7,
  hugeJumpHeight: 26,     // the monsters: one to open every hill, and one behind every ridge
  hugeJumpLength: 75,
  hugeKick: 15,           // they throw you up by this much on top, however well you time it
  hugeJumpEvery: 1200,     // and at least one every this many metres

  // Boost: starts full and keeps refilling, faster when you play well, never bought
  boostAtStart: 1,        // 1 = every run starts with a full boost
  boostLift: 0.45,        // share of gravity while boosting in the air
  boostPerAirSecond: 0.4,
  boostPerNearMiss: 0.16,
  boostPerCoin: 0.012,
  boostPerSecond: 0.13,   // steady refill that never stops: empty to full in about 8 seconds
  boostTime: 1.4,
  boostPush: 5,
  doubleTap: 0.25,        // longest tap, and longest gap between taps, in seconds
  boostWindow: 0.35,      // seconds either side of a takeoff that count as perfect
  boostPerfect: 3,        // how much stronger a perfect boost is
  boostOnIce: 1.4,
  boostInPowder: 0.4,

  // Tailwind: help that builds up when a player is stuck.
  windGain: 0.04,          // progress is a new ridge, or beating your best by this share of the hill
  windAfter: 2,           // runs without progress before the wind starts
  windStep: 0.15,         // launch speed added, and friction removed, by each further run
  windMax: 0.8,

  // New types: every few levels an upgrade becomes a new type with a bigger jump
  levelsPerType: 5,
  launchPerType: 6,       // extra launch speed for each slingshot type
  slickPerType: 0.09,     // the same, for each sled type
  incomePerType: 1.3,     // each money type multiplies all your coins by this

  // Boost upgrade: each level is stronger and refills faster
  boostPowerPerLevel: 0.05,
  boostPowerPerType: 0.2,
  boostRefillPerLevel: 0.04,
  boostRefillPerType: 0.1,

  // Money
  coinValue: 1,
  metresPerCoin: 45,       // distance pay
  airCoinsPerSecond: 5,
  jumpBonus: 0.1,         // coins for each metre you add to your longest jump

  incomePerLevel: 0.2,
  priceStart: 20,
  priceGrowth: 1.26,      // each level costs this many times the last one
  priceEase: 18,          // from this level on, prices climb more slowly:
  priceGrowthLate: 1.23,
  finishBonus: 150,       // multiplied by the hill number

  // Hills
  hillLength: 8000,
  hillLengthGrowth: 2500, // each hill is this much longer than the last
  hillFriction: 0.3,     // and its snow is this much stickier
  trackHalfWidth: 9
};
// Wild ride: a just-for-fun mode, built from settings that were a hit in playtesting.
// It replaces the numbers above and keeps its own records.
TD.wild = {
  launchSpeed: 45, friction: 9, gravity: 45, tuckWeight: 2.5, tuckClimb: 2.5, upWeight: 0.3, slope: 0.25, bumps: 0, ridges: 0,
  swell: 0, hugeJumpHeight: 0, hillLength: 5000, hillLengthGrowth: 1500, hillFriction: 0.22, easyHills: 0, boostPerSecond: 0.02, boostPerAirSecond: 0.3, thumbScale: 32, steerSpeed: 14, sideGrip: 80, airSteer: 0.6, airGrip: 0.6, carveDrag: 0.6, iceGrip: 1, popPower: 12, bigJumpHeight: 7,
  obstacles: 0, crashKeep: 1, boostPush: 10
};
TD.T = Object.assign({}, TD.defaults);

// The sliders shown in the in-game tuning panel.
TD.sliders = [
  ['launchSpeed', 'Launch speed', 10, 90, 1],
  ['friction', 'Snow friction', 0.5, 12, 0.1],
  ['gravity', 'Gravity', 1, 30, 0.5],
  ['moonGravity', 'Moon gravity (share)', 0.1, 1, 0.05],
  ['tuckWeight', 'Tuck weight', 1, 2.5, 0.1],
  ['upWeight', 'Weight when not tucked', 0.3, 1, 0.05],
  ['slope', 'Hill steepness', 0.05, 0.25, 0.01],
  ['bumps', 'Bump size', 0, 2.5, 0.1],
  ['swell', 'Big rolls', 0, 40, 1],
  ['ridges', 'Ridge height', 0, 2, 0.1],
  ['thumbScale', 'Steering sensitivity', 8, 40, 1],
  ['steerSpeed', 'Sideways speed', 1, 14, 0.5],
  ['sideGrip', 'Sled grip (low is heavy)', 5, 80, 1],
  ['carveDrag', 'Speed lost in turns', 0, 0.6, 0.02],
  ['popPower', 'Pop off a jump', 0, 12, 0.5],
  ['easyHills', 'Easy start (hills)', 0, 12, 1],
  ['boostPerSecond', 'Boost recharge', 0.02, 0.5, 0.01],
  ['obstacles', 'Obstacles', 0, 1.6, 0.1],
  ['crashKeep', 'Speed kept in a crash', 0, 1, 0.05],
  ['boostPush', 'Boost power', 0.5, 14, 0.5],
  ['iceGrip', 'Grip on ice', 0.05, 1, 0.05],
  ['hugeJumpHeight', 'Huge jump height (0 is none)', 0, 60, 1],
  ['hugeKick', 'Huge jump kick', 0, 40, 1],
  ['bigJumpHeight', 'Big jump height', 2, 12, 0.1],
  ['coinValue', 'Coin value', 1, 10, 1]
];
