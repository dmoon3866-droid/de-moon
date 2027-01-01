// Jobs, sports challenges, moon events and day/night.
import { MAT } from './engine.js';
import { placer } from './models.js';
import { DROPS, CAVE } from './world.js';
import { REWARDS, VEHICLES } from './data.js';
import { Actor } from './gltf.js';
import { ARENA } from './rooms.js';

const GOAL_Z = -128, SPOT_Z = -117;
const CONES = [[32, -88], [24, -96], [15, -104], [24, -112], [33, -104], [24, -88]];
const pick = list => list[Math.floor(Math.random()*list.length)];
const far = (p, x, z, d = 40) => Math.hypot(p.x - x, p.z - z) > d;

export function createActivities(ctx) {
  const { player, ball, toast, reward, people } = ctx;
  let job = null, game = null;
  let event = null, nextEvent = 100, clock = 0;
  const guest = new Actor('girl', people.girl, [0.95, 0.8, 0.45]);
  const keeper = new Actor('boy', people.boy, [0.95, 0.55, 0.1]);

  const done = (msg, gold) => { job = null; ctx.state.stats.jobs++; reward(gold, msg); };
  const drop = () => { const options = DROPS.filter(([x, z]) => far(player, x, z)); const [x, z] = pick(options); return { x, z }; };

  const jobs = [
    { icon: '📦', name: 'Parcel delivery', info: `${REWARDS.delivery.toLocaleString('en')} Gold`,
      start() { job = { type: 'parcel', ...drop() }; toast('Parcel collected! Follow the green beam.'); } },
    { icon: '🍔', name: 'Food delivery', info: 'Needs a ride. Fast = bigger tip', need: () => VEHICLES.some(v => ctx.state.owned.includes(v.id)),
      start() { const d = drop(); job = { type: 'food', time: 0, limit: Math.hypot(player.x - d.x, player.z - d.z)/9 + 12, ...d }; toast('Hop on your ride and hurry!'); } },
    { icon: '🧽', name: 'Car wash', info: '8,000 Gold',
      start() { job = { type: 'wash', step: 0, x: -31, z: 19.5 }; toast('Go to the car at the Vehicle Centre and scrub each side.'); } },
    { icon: '🚶', name: 'Walk a visitor', info: '15,000 Gold',
      start() { job = { type: 'escort', px: player.x + 2, pz: player.z, ry: 0, ...drop() }; toast('Walk with your visitor. Do not run too far ahead.'); } },
  ];
  const washPoints = [[-31, 19.5], [-34, 22], [-37, 19.5], [-34, 14]];

  function crystalRun() {
    const spread = () => (Math.random()*2 - 1)*(CAVE.half - 3);
    game = { type: 'crystals', time: 60, list: Array.from({ length: 8 }, () => ({ x: CAVE.x + spread(), z: CAVE.z + spread() })) };
    toast('Collect all 8 crystals in 60 seconds!');
  }
  const resetBall = (x = 24, z = -100) => Object.assign(ball, { x, z, vx: 0, vz: 0, y: 0.45 });
  function penalties() {
    game = { type: 'penalty', shots: 0, goals: 0, t: 0, flight: null, keeperX: 24 };
    resetBall(24, SPOT_Z); Object.assign(player, { x: 24, z: SPOT_Z + 3, ry: Math.PI }); ctx.cam.yaw = 0; ctx.cam.pitch = 0.3;
    toast('Wait for the gold marker, then press Interact to shoot.');
  }
  function dribble() { game = { type: 'dribble', next: 0, time: 0 }; resetBall(32, -82); toast('Dribble the ball to each gold ring!'); }

  const aim = () => 24 + Math.sin(game.t*2.6)*3.4;

  function hoops() {
    game = { type: 'hoops', shots: 0, goals: 0, t: 0, flight: null };
    Object.assign(player, { x: ARENA.x, z: ARENA.lineZ + 1.5, ry: Math.PI }); ctx.cam.yaw = 0;
    toast('Shoot when the gold marker is over the hoop!');
  }
  const hoopAim = () => ARENA.x + Math.sin(game.t*2.4)*3;

  function action() {            // what Interact does during an activity
    if (game?.type === 'hoops') return { label: game.flight ? 'Watch…' : `Shoot (${game.goals}/${game.shots}, 5 shots)`,
      run: () => { if (!game.flight) game.flight = { t: 0, x: hoopAim() }; } };
    if (game?.type === 'penalty') return { label: game.flight ? 'Watch…' : `Shoot (${game.goals}/${game.shots}, 5 shots)`,
      run: () => { if (!game.flight) game.flight = { t: 0, x: aim() }; } };
    if (job?.type === 'wash') {
      const [x, z] = washPoints[job.step];
      if (Math.hypot(player.x - x, player.z - z) < 2.5) return { label: 'Scrub the car 🧽', run: () => {
        if (++job.step === 4) done('Sparkling clean!', 8_000); else { [job.x, job.z] = washPoints[job.step]; toast(`${4 - job.step} sides to go`); } } };
    }
    return null;
  }

  function update(dt) {
    clock += dt;
    if (job?.type === 'food') job.time += dt;
    if (job?.type === 'escort') {
      const dx = player.x - job.px, dz = player.z - job.pz, d = Math.hypot(dx, dz);
      job.moving = d > 2 && d < 14;
      if (job.moving) { job.px += dx/d*3.8*dt; job.pz += dz/d*3.8*dt; job.ry = Math.atan2(dx, dz); }
      if (Math.hypot(job.px - job.x, job.pz - job.z) < 5) done('Your visitor says thank you!', 15_000);
    } else if (job && (job.type === 'parcel' || job.type === 'food') && Math.hypot(player.x - job.x, player.z - job.z) < 3) {
      if (job.type === 'parcel') done('Delivered!', REWARDS.delivery);
      else { const tip = Math.round(Math.max(0, 1 - job.time/job.limit/2)*15)*1000; done(`Hot food delivered! Tip ${tip.toLocaleString('en')}`, 15_000 + tip); }
    }
    if (game?.type === 'crystals') {
      game.time -= dt;
      game.list = game.list.filter(c => Math.hypot(player.x - c.x, player.z - c.z) > 1.4);
      if (!game.list.length) { game = null; ctx.state.stats.crystals++; ctx.state.stats.jobs++; reward(60_000, 'All crystals collected!'); }
      else if (game.time <= 0) { game = null; toast('Time is up. Try again!'); }
    }
    if (game?.type === 'penalty') {
      game.t += dt;
      game.keeperX = 24 + Math.sin(game.t*1.7 + 1)*2.8;
      if (game.flight) {
        const f = game.flight, k = Math.min(1, (f.t += dt)/0.55);
        resetBall(24 + (f.x - 24)*k, SPOT_Z + (GOAL_Z - SPOT_Z)*k); ball.y = 0.45 + Math.sin(k*Math.PI)*0.8; ball.spin += dt*18;
        if (k === 1) {
          const saved = Math.abs(game.keeperX - f.x) < 1.15;
          game.shots++; if (!saved) game.goals++;
          toast(saved ? 'Saved by the keeper!' : 'GOAL!');
          game.flight = null; resetBall(24, SPOT_Z);
          if (game.shots === 5) {
            const { goals } = game; game = null; resetBall();
            if (goals === 5) ctx.state.stats.perfect++;
            reward(goals*2_000 + (goals === 5 ? 5_000 : 0), `You scored ${goals} of 5`);
          }
        }
      } else resetBall(24, SPOT_Z);
    }
    if (game?.type === 'hoops') {
      game.t += dt;
      const f = game.flight;
      if (f && (f.t += dt) > 0.9) {
        const hit = Math.abs(f.x - ARENA.x) < 0.75;
        game.flight = null; game.shots++; if (hit) game.goals++;
        toast(hit ? 'Swish! 🏀' : 'Just missed!');
        if (game.shots === 5) { const { goals } = game; game = null; reward(goals*3_000, `${goals} of 5 baskets`); }
      }
    }
    if (game?.type === 'dribble') {
      game.time += dt;
      const [x, z] = CONES[game.next];
      if (Math.hypot(ball.x - x, ball.z - z) < 2.2 && ++game.next === CONES.length) {
        const t = game.time, best = ctx.state.stats.dribble;
        if (!best || t < best) ctx.state.stats.dribble = Math.round(t*10)/10;
        game = null; resetBall();
        reward(t < 30 ? 10_000 : t < 60 ? 4_000 : 1_000, `Course done in ${t.toFixed(1)} s`);
      } else if (game.time > 120) { game = null; resetBall(); toast('Challenge over. Try again!'); }
    }
    // Moon events
    if (event && (event.left -= dt) <= 0) { toast(`${event.name} is over`); event = null; }
    if (!event && (nextEvent -= dt) <= 0) {
      event = Math.random() < 0.5 ? { type: 'meteors', name: '☄️ Meteor shower', left: 30 } : { type: 'lowg', name: '🪶 Low gravity', left: 90 };
      toast(`${event.name}!`); nextEvent = 180 + Math.random()*120;
    }
  }

  function draw(dt, show) {
    const r = ctx.r, cube = (x, y, z, s, c, ry = 0) => r.add('moving', 'box', ctx.M.trs(x, y, z, s, s*1.6, s, ry, 0, 0.6), c, MAT.glow);
    if (job) placer(r, 'moving', job.x, 0, job.z, 0)('cyl', 0, 30, 0, job.type === 'wash' ? 0.35 : 1.2, 60, job.type === 'wash' ? 0.35 : 1.2, [0.1,0.95,0.5], MAT.glow);
    if (job?.type === 'wash') r.vehicle(-34, 19.5);
    if (job?.type === 'escort') { guest.animate(job.moving ? 'Walk' : 'Wave', dt, job.moving ? 2 : 1); show(guest, job.px, 0, job.pz, job.ry); }
    if (game?.type === 'penalty') {
      keeper.animate('Idle', dt); show(keeper, game.keeperX, 0, GOAL_Z + 0.8, 0);
      cube(aim(), 1.6, GOAL_Z + 0.2, 0.5, [1,0.8,0.1]);
    }
    if (game?.type === 'hoops') {
      cube(hoopAim(), 5.6, ARENA.hoopZ, 0.4, [1,0.8,0.1]);
      const f = game.flight, k = f ? f.t/0.9 : 0;
      const x = f ? ARENA.x + (f.x - ARENA.x)*k : player.x + 0.35, y = f ? 1.6 + 2.2*k + Math.sin(k*Math.PI)*2.4 : 1.2;
      const z = f ? ARENA.lineZ + (ARENA.hoopZ - ARENA.lineZ)*k : player.z - 0.35;
      r.add('moving', 'sphere', ctx.M.trs(x, y, z, 0.55, 0.55, 0.55), [0.95,0.4,0.05], MAT.plain, 0.4);
    }
    if (game?.type === 'dribble') for (const [i, [x, z]] of CONES.entries()) {
      if (i < game.next) continue;
      const P = placer(r, 'moving', x, 0, z, 0);
      P('cone', 0, 0.45, 0, 0.6, 0.9, 0.6, [1,0.45,0.05], MAT.plain);
      if (i === game.next) for (let a = 0; a < 16; a++) P('sphere', Math.cos(a/16*6.283)*2.2, 0.15, Math.sin(a/16*6.283)*2.2, 0.25, 0.25, 0.25, [1,0.8,0.1], MAT.glow);
    }
    if (game?.type === 'crystals') for (const c of game.list) cube(c.x, 1 + Math.sin(clock*3 + c.x)*0.2, c.z, 0.5, [0.3,0.9,1], clock*2);
    if (event?.type === 'meteors') for (let i = 0; i < 14; i++) {
      const k = (clock*0.35 + i*0.173) % 1, x = player.x - 150 + (i*67 % 300) + k*60, y = 110 - k*90, z = player.z - 170 - (i % 5)*22;
      r.add('moving', 'sphere', ctx.M.trs(x, y, z, 0.9, 9, 0.9, 0, 0, 0.6), [1, 0.62, 0.25], MAT.glow);
    }
  }

  return {
    jobs, crystalRun, penalties, dribble, hoops, action, update, draw,
    stop() { job = null; game = null; resetBall(); },
    get job() { return job; }, get game() { return game; },
    get jumpSpeed() { return event?.type === 'lowg' ? 8.5 : 6; },
    status() {
      if (game?.type === 'crystals') return `💎 ${8 - game.list.length}/8 crystals · ${Math.ceil(game.time)} s`;
      if (game?.type === 'penalty') return `⚽ Penalties ${game.goals} of ${game.shots}`;
      if (game?.type === 'hoops') return `🏀 Baskets ${game.goals} of ${game.shots}`;
      if (game?.type === 'dribble') return `🥇 Ring ${game.next + 1}/${CONES.length} · ${game.time.toFixed(0)} s`;
      if (job?.type === 'parcel') return `📦 Deliver the parcel to the green beam`;
      if (job?.type === 'food') return `🍔 Deliver the food · ${Math.floor(job.time)} s`;
      if (job?.type === 'wash') return `🧽 Car wash: ${job.step}/4 sides`;
      if (job?.type === 'escort') return `🚶 Walk your visitor to the green beam`;
      return '';
    },
  };
}
