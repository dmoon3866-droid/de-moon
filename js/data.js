// All prices, odds and rewards live here so they are easy to change.
export const START_GOLD = 100_000;

export const VEHICLES = [
  { id: 'okada', name: 'Okada', price: 40_000, speed: 17, type: 'bike', color: [0.9, 0.75, 0.1] },
  { id: 'horse', name: 'Moon Horse', price: 60_000, speed: 14, type: 'horse', color: [0.45, 0.24, 0.1] },
  { id: 'motorbike', name: 'Motorbike', price: 150_000, speed: 22, type: 'bike', color: [0.8, 0.08, 0.1] },
  { id: 'sedan', name: 'Comet Sedan', price: 400_000, speed: 21, type: 'car', color: [0.2, 0.35, 0.8] },
  { id: 'jeep', name: 'Crater Jeep', price: 600_000, speed: 20, type: 'jeep', color: [0.16, 0.34, 0.18] },
  { id: 'pickup', name: 'Rover Pickup', price: 700_000, speed: 20, type: 'pickup', color: [0.75, 0.3, 0.08] },
  { id: 'suv', name: 'Highland SUV', price: 900_000, speed: 22, type: 'suv', color: [0.85, 0.87, 0.9] },
  { id: 'gbike', name: 'Galaxy Motorbike', price: 1_000_000, speed: 28, type: 'bike', color: [0.45, 0.2, 0.95] },
  { id: 'gcoupe', name: 'Galaxy Coupe', price: 3_000_000, speed: 27, type: 'sport', color: [0.3, 0.75, 0.9] },
  { id: 'bull', name: 'Moon Bull', price: 12_000_000, speed: 32, type: 'sport', color: [0.95, 0.7, 0.05] },
  { id: 'bolt', name: 'Galaxy Bolt', price: 20_000_000, speed: 36, type: 'sport', color: [0.7, 0.74, 0.82] },
];

export const HOUSES = [
  { id: 'starter', name: 'Starter House', price: 0 },
  { id: 'cottage', name: 'Moon Cottage', price: 100_000 },
  { id: 'mansion', name: 'Medium Mansion', price: 1_000_000 },
  { id: 'palace', name: 'Grand Mansion', price: 300_000_000 },
  { id: 'crater', name: 'Crater Rim Villa', price: 2_500_000 },
  { id: 'cliff', name: 'Cliffside Lodge', price: 5_000_000 },
];

export const PETS = [{ id: 'bella', name: 'Bella the cat', price: 5_000_000 }];

export const FURNITURE = [
  { id: 'rtr', name: 'RTR', price: 200_000, color: [0.2, 0.7, 0.6] },
  { id: 'jfr', name: 'JFR', price: 1_500_000, color: [0.8, 0.45, 0.2] },
  { id: 'mfc', name: 'MFC', price: 5_000_000, color: [0.55, 0.3, 0.85] },
  { id: 'oblack', name: 'O-Black', price: 6_000_000_000_000, color: [0.03, 0.03, 0.04] },
];

export const FOOD = [
  ['rice', 'Rice', 1, 15], ['noodles', 'Noodles', 1, 15], ['chicken', 'Chicken', 2, 25],
  ['pasta', 'Pasta', 2, 25], ['burger', 'Burger', 3, 30], ['pizza', 'Pizza', 3, 35],
  ['sushi', 'Sushi', 5, 40],
].map(([id, name, price, energy]) => ({ id, name, price, energy }));

export const SPIN_PRICE = 100_000;
export const DUPLICATE_REFUND = 50_000;
// Weights are per 1,000 and must add up to 1,000.
export const PRIZES = [
  { weight: 469, name: 'Moon Cottage', give: ['cottage'] },
  { weight: 340, name: 'Galaxy Motorbike or Medium Mansion', give: ['gbike', 'mansion'] },
  { weight: 150, name: 'Galaxy Coupe', give: ['gcoupe'] },
  { weight: 40, name: 'Galaxy Bolt', give: ['bolt'] },
  { weight: 1, name: 'Grand Mansion', give: ['palace'] },
];

export const REWARDS = { mallQuest: 1_000, delivery: 25_000, goal: 2_000, basket: 1_500 };

export const SHOP_NAMES = [
  'Pizza Planet', 'Burger Orbit', 'Sushi Star', 'Noodle Nova', 'Rice House', 'Chicken Comet', 'Pasta Luna',
  'Sports Outfit', 'Furniture World', 'Pet Paradise', 'Vehicle Centre', 'Moon Estates',
];

export const DAILY_REWARD = 5_000;
export const ENERGY_PER_MINUTE = 1;

export const OUTFITS = [
  { id: 'fit_silver', name: 'Moon Silver', price: 0, tint: [1, 1, 1] },
  { id: 'fit_blue', name: 'Royal Blue', price: 10_000, tint: [0.25, 0.4, 0.95] },
  { id: 'fit_ruby', name: 'Ruby Red', price: 10_000, tint: [0.9, 0.15, 0.22] },
  { id: 'fit_green', name: 'Emerald', price: 10_000, tint: [0.1, 0.65, 0.4] },
  { id: 'fit_black', name: 'Night Black', price: 25_000, tint: [0.14, 0.14, 0.18] },
  { id: 'fit_gold', name: 'Royal Gold', price: 1_000_000, tint: [1, 0.76, 0.22] },
];

const has = (s, list) => list.some(i => s.owned.includes(i.id));
export const BADGES = [
  { id: 'mall', icon: '🏬', name: 'Mall Explorer', bonus: 1_000, done: s => s.mallVisited },
  { id: 'ride', icon: '🛵', name: 'First Ride', bonus: 5_000, done: s => has(s, VEHICLES) },
  { id: 'job1', icon: '📦', name: 'First Job', bonus: 2_000, done: s => s.stats.jobs >= 1 },
  { id: 'job10', icon: '🏆', name: 'Ten Jobs Done', bonus: 50_000, done: s => s.stats.jobs >= 10 },
  { id: 'goal', icon: '⚽', name: 'Perfect Penalties', bonus: 20_000, done: s => s.stats.perfect >= 1 },
  { id: 'dribble', icon: '🥇', name: 'Dribble Star', bonus: 10_000, done: s => s.stats.dribble > 0 },
  { id: 'crystal', icon: '💎', name: 'Underground Miner', bonus: 25_000, done: s => s.stats.crystals >= 1 },
  { id: 'days7', icon: '📅', name: 'Seven Days on the Moon', bonus: 35_000, done: s => s.stats.days >= 7 },
  { id: 'bella', icon: '🐾', name: "Bella's Friend", bonus: 100_000, done: s => s.owned.includes('bella') },
  { id: 'homes', icon: '🏰', name: 'Owner of Every Home', bonus: 1_000_000, done: s => HOUSES.every(h => s.owned.includes(h.id)) },
];

export const TECH = [
  { id: 'tv', name: 'Holo TV', price: 150_000 },
  { id: 'console', name: 'Game Console', price: 300_000 },
  { id: 'telescope', name: 'Moon Telescope', price: 750_000 },
  { id: 'robot', name: 'Helper Robot', price: 2_000_000 },
];
