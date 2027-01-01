// Government and public-service careers. A shift is a list of places to visit; some ask a question.
export const RANKS = {
  police: ['Constable', 'Sergeant', 'Inspector', 'Superintendent', 'Commissioner'],
  warden: ['Trainee Warden', 'Traffic Warden', 'Senior Warden', 'Road Safety Chief'],
  judge: ['Court Clerk', 'Magistrate', 'Judge', 'Chief Judge'],
  lawmaker: ['Councillor', 'Assembly Member', 'Senator', 'Speaker'],
  soldier: ['Recruit', 'Corporal', 'Sergeant', 'Captain', 'General'],
  servant: ['Clerk', 'Officer', 'Manager', 'Director'],
  engineer: ['Apprentice', 'Technician', 'Engineer', 'Chief Engineer'],
  driver: ['Learner', 'Bus Driver', 'Senior Driver', 'Transport Captain'],
};
const at = (x, z, label, more = {}) => ({ x, z, label, ...more });

// Places are all in Unity City
export const CAREERS = [
  { id: 'police', icon: '👮', name: 'Police officer', pay: 18_000, office: 'Police Headquarters', info: 'Patrol the streets in a police car',
    ride: { type: 'police', name: 'Police car', speed: 18, color: [0.1, 0.16, 0.45] },
    shifts: [[at(0, 600, 'Check Justice Junction'), at(-56, 600, 'Check West Street'), at(0, 562, 'Check Government Avenue'), at(56, 600, 'Check East Street'), at(-45, 636, 'Report at headquarters')],
      [at(20, 650, 'Comfort a lost child', { ask: ['A child cannot find their parents. What do you do?', ['Stay with them and call for their family', 'Tell them to walk home alone', 'Ignore it'], 0] }), at(-45, 636, 'Take the family report to headquarters')]] },
  { id: 'warden', icon: '🚦', name: 'Traffic warden', pay: 14_000, office: 'Transport Ministry', info: 'Keep the roads safe and orderly',
    shifts: [[at(-24, 608, 'Inspect the parked van', { ask: ['The van blocks the zebra crossing. What is fair?', ['Give a ticket and ask the driver to move it', 'Break a window', 'Look away'], 0] }),
      at(24, 592, 'Check the speeding report', { ask: ['A car went too fast near a school. What do you do?', ['Warn and fine the driver', 'Race the driver', 'Nothing'], 0] }), at(45, 636, 'File the report at the Ministry')]] },
  { id: 'judge', icon: '⚖️', name: 'Judge', pay: 22_000, office: 'High Court', info: 'Hear both sides, then decide fairly',
    shifts: [[at(45, 581, 'Hear the bicycle case', { ask: ['Ada lent Tobi her bicycle and he broke the chain. What is fair?', ['Tobi helps pay for the repair', 'Ada must buy Tobi a new bicycle', 'Nobody may use bicycles again'], 0] })],
      [at(45, 581, 'Hear the garden case', { ask: ["A ball broke a neighbour's flower pot. What is fair?", ['Apologise and replace the pot', 'The neighbour keeps the ball forever', 'Break another pot'], 0] })],
      [at(45, 581, 'Hear the lost purse case', { ask: ['Someone found a purse with Gold in it. What should happen?', ['Return it to the owner', 'Keep it quietly', 'Share it with friends'], 0] })]] },
  { id: 'lawmaker', icon: '🏛️', name: 'Lawmaker', pay: 20_000, office: 'House of Assembly', info: 'Read bills and vote',
    shifts: [[at(-45, 636, 'Listen to the citizens'), at(-45, 581, 'Vote on the Parks Bill', { ask: ['Bill: build a new park in every district. How do you vote?', ['Yes', 'No', 'Send it back to improve it'], -1] })],
      [at(0, 553, 'Meet the Governor'), at(-45, 581, 'Vote on the Safe Roads Bill', { ask: ['Bill: slower speed limits near schools. How do you vote?', ['Yes', 'No', 'Send it back to improve it'], -1] })]] },
  { id: 'soldier', icon: '🎖️', name: 'Military officer', pay: 18_000, office: 'Military Base', info: 'Drill, guard duty and helping people',
    shifts: [[at(-60, 676, 'Run to the first drill flag'), at(-30, 676, 'Run to the second flag'), at(-30, 656, 'Run to the third flag'), at(-45, 666, 'Salute the commander')],
      [at(-45, 666, 'Collect relief supplies'), at(0, 612, 'Deliver supplies to the families'), at(-45, 666, 'Report back to base')]] },
  { id: 'servant', icon: '🗂️', name: 'Civil servant', pay: 14_000, office: 'State Secretariat', info: 'Send each request to the right office',
    shifts: [[at(-14, 530, 'Help the first visitor', { ask: ['"The street lamp is broken." Which office?', ['Maintenance Depot', 'High Court', 'Military Base'], 0] }),
      at(-14, 530, 'Help the next visitor', { ask: ['"I want to suggest a new law." Which office?', ['House of Assembly', 'Taxi rank', 'Maintenance Depot'], 0] })]] },
  { id: 'engineer', icon: '🔧', name: 'Maintenance engineer', pay: 16_000, office: 'Maintenance Depot', info: 'Repair lamps, buses and rails',
    shifts: [[at(45, 670, 'Pick up your tools'), at(22, 604, 'Repair the street lamp'), at(14, 646, 'Fix the bus stop screen'), at(64, 660, 'Tighten the rail bolts'), at(45, 670, 'Return the tools')]] },
  { id: 'driver', icon: '🚌', name: 'Bus driver', pay: 15_000, office: 'Transport Ministry', info: 'Drive the route and pick up riders',
    ride: { type: 'bus', name: 'City bus', speed: 15, color: [0.1, 0.5, 0.85] },
    shifts: [[at(14, 641, 'Pick up at Central Stop'), at(6, 600, 'Stop at Justice Junction'), at(16, 561, 'Drop off at Government Stop'), at(6, 600, 'Drive back through the junction'), at(14, 641, 'Finish at Central Stop')]] },
];

export const career = id => CAREERS.find(c => c.id === id);
const done = (state, id) => state.career?.[id] ?? 0;
export const rank = (state, id) => Math.min(Math.floor(done(state, id)/3), RANKS[id].length - 1);
export const title = (state, id) => RANKS[id][rank(state, id)];
export const pay = (state, id) => Math.round(career(id).pay*(1 + rank(state, id)*0.5));

export function startShift(state, id) {
  const c = career(id);
  return { id, step: 0, steps: c.shifts[done(state, id) % c.shifts.length] };
}
// Do the current step. choice is needed for questions; right = -1 means any answer is accepted.
export function advance(state, shift, choice) {
  const step = shift.steps[shift.step];
  if (step.ask && step.ask[2] >= 0 && choice !== step.ask[2]) return { ok: false, msg: 'Think again. What would be fair and kind?' };
  if (++shift.step < shift.steps.length) return { ok: true, finished: false };
  const before = rank(state, shift.id), gold = pay(state, shift.id);
  state.career ??= {}; state.career[shift.id] = done(state, shift.id) + 1; state.stats.jobs++;
  return { ok: true, finished: true, gold, promoted: rank(state, shift.id) > before ? title(state, shift.id) : null };
}
