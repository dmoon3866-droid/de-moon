// Towns, stations and fares. Pure data and rules, so they can be tested.
export const ZONES = {
  at6: { name: 'AT6 City', lga: 'Mall District', state: 'Central Moon State', cz: 0, bounds: { x0: -96, x1: 96, z0: -159, z1: 84 }, centre: { x: 0, z: 34 } },
  unity: { name: 'Unity City', lga: 'Capital Territory', state: 'Central Moon State', cz: 600, bounds: { x0: -84, x1: 84, z0: 516, z1: 692 }, centre: { x: 0, z: 636 } },
  tranq: { name: 'Tranquility Town', lga: 'Crater Coast', state: 'Tranquility State', cz: -700, bounds: { x0: -72, x1: 72, z0: -760, z1: -652 }, centre: { x: 0, z: -680 } },
};
export const zoneAt = z => z > 300 ? 'unity' : z < -400 ? 'tranq' : 'at6';

export const MODES = {
  bus: { icon: '🚌', name: 'Public bus', fare: 200, far: 500, station: 'Bus stop' },
  taxi: { icon: '🚕', name: 'Taxi', fare: 1_000, far: 3_000, station: 'Taxi rank' },
  train: { icon: '🚆', name: 'Train', fare: 500, far: 800, station: 'Train station' },
  heli: { icon: '🚁', name: 'Helicopter', fare: 5_000, far: 7_500, station: 'Helipad' },
  jet: { icon: '✈️', name: 'Jet', fare: 10_000, far: 15_000, station: 'Airport' },
  ship: { icon: '🚀', name: 'Space ship', fare: 20_000, far: 25_000, station: 'Spaceport' },
};

const stop = (mode, zone, name, x, z) => ({ id: `${mode}_${zone}_${name}`.replace(/\W/g, ''), mode, zone, name, x, z });
export const STATIONS = [
  stop('bus', 'at6', 'Plaza Stop', 13, 22), stop('bus', 'at6', 'Mall Gate', -16, -22), stop('bus', 'unity', 'Central Stop', 14, 646), stop('bus', 'unity', 'Government Stop', 16, 566),
  stop('taxi', 'at6', 'Plaza Rank', -13, 46), stop('taxi', 'unity', 'Capital Rank', -14, 646),
  stop('train', 'at6', 'AT6 Central', -86, 44), stop('train', 'unity', 'Unity Terminal', 72, 660), stop('train', 'tranq', 'Crater Coast', -56, -668),
  stop('heli', 'at6', 'City Helipad', 82, 62), stop('heli', 'unity', 'Government Helipad', 70, 540), stop('heli', 'tranq', 'Town Helipad', 54, -668),
  stop('jet', 'at6', 'AT6 Airport', -84, -54), stop('jet', 'unity', 'Unity Airport', -68, 542), stop('jet', 'tranq', 'Coast Airport', -52, -730),
  stop('ship', 'at6', 'AT6 Spaceport', 84, -56), stop('ship', 'tranq', 'Tranquility Spaceport', 40, -736),
];
export const stationsFrom = station => STATIONS.filter(s => s.mode === station.mode && s.id !== station.id);
export const fare = (mode, fromZone, toZone) => fromZone === toZone ? MODES[mode].fare : MODES[mode].far;

export function payFare(state, mode, fromZone, toZone) {
  const cost = fare(mode, fromZone, toZone);
  if (state.gold < cost) return { ok: false, msg: `The fare is ${cost.toLocaleString('en')} Gold` };
  state.gold -= cost; state.stats.trips = (state.stats.trips ?? 0) + 1;
  return { ok: true, msg: `${MODES[mode].icon} Fare paid: ${cost.toLocaleString('en')} Gold` };
}
