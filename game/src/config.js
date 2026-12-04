// STARFARER: The Long Dark — balance and fiction constants.
// Every number that tunes how the game feels lives here, so the loop in
// main.js reads like rules instead of magic numbers.

export const CFG = {
  // Ship
  shipTurn: 3.4, // radians per second
  shipThrust: 260, // px per second squared
  shipDrag: 0.55, // velocity lost per second (fraction)
  shipRadius: 14,
  bulletSpeed: 620,
  bulletCooldown: 0.22,
  // Fuel: every burn is a decision. Thrust, scanning and warping all cost it.
  fuelMax: 100,
  fuelThrustPerSec: 2.2,
  fuelScan: 3,
  fuelWarp: 20,
  fuelMinePerSec: 0.4,
  fuelPrice: 2, // credits per unit at a station
  fuelBuyChunk: 10,
  // Hull and hazards
  hullMax: 100,
  asteroidDamage: 6,
  planetBumpDamage: 4,
  pirateBulletDamage: 5,
  pirateRamDamage: 8,
  stormDamagePerSec: 1.1,
  stormCycle: 55, // seconds between storms in storm systems
  stormDuration: 12,
  // Scanning and mining
  scanRange: 260,
  scanTime: 2.0, // seconds to finish a scan
  scanReward: 15, // credits for survey data
  mineRange: 150,
  mineTime: 2.5, // seconds per unit of ore
  cargoMax: 30,
  orePrice: 10, // credits per unit sold
  // Upgrades (credits)
  upgradeTankCost: 150,
  upgradeTankBonus: 100,
  upgradeScannerCost: 120,
  upgradeShieldCost: 200,
  upgradeEngineCost: 180,
  // Pirates
  pirateHull: 20,
  pirateSpeed: 150,
  pirateAggro: 620,
  pirateFireRange: 420,
  pirateFireCooldown: 1.6,
  pirateBounty: 40,
  // Rescue
  rescueCost: 50,
  rescueFuel: 30,
  // Galaxy
  systemCount: 7,
  systemRadius: 1500, // playable radius inside a system, in world px
  warpFade: 0.9, // seconds of fade on a warp
};

// Original names for the galaxy. No borrowed fiction anywhere in this game.
export const SYSTEM_NAMES = [
  'Vireo',
  'Kestrel Reach',
  'The Ember Veil',
  'Hollowlight',
  'Tarn',
  'Meridian Deep',
  'Aurora Core',
];

export const PLANET_TYPES = {
  rocky: { label: 'Rocky world', ore: 6, fuel: 0, artifact: 0.08, hue: [150, 120, 90] },
  desert: { label: 'Desert world', ore: 5, fuel: 0, artifact: 0.15, hue: [205, 160, 90] },
  ocean: { label: 'Ocean world', ore: 2, fuel: 2, artifact: 0.22, hue: [60, 130, 200] },
  ice: { label: 'Ice world', ore: 1, fuel: 6, artifact: 0.1, hue: [190, 220, 235] },
  gas: { label: 'Gas giant', ore: 0, fuel: 10, artifact: 0.05, hue: [220, 170, 110] },
  volcanic: { label: 'Volcanic world', ore: 9, fuel: 0, artifact: 0.18, hue: [200, 70, 40] },
};

export const STAR_COLORS = ['#ffd9a0', '#fff3c4', '#ffb36b', '#cfe4ff', '#ff9d7a'];

// Mute key: M is the star chart, so N toggles sound. Documented in README.
export const MUTE_KEY = 'KeyN';
export const CHART_KEY = 'KeyM';
