// Finds walking routes around the city (A* on a grid).
const CELL = 1.5;

export function makeNav(boxes, bounds = { x0: -96, x1: 96, z0: -159, z1: 84 }, margin = 0.7) {
  const X0 = bounds.x0, Z0 = bounds.z0, W = Math.floor((bounds.x1 - X0)/CELL) + 1, H = Math.floor((bounds.z1 - Z0)/CELL) + 1;
  const blocked = new Uint8Array(W*H);
  for (const b of boxes) {
    if ((b.h ?? 5) < 0.5) continue;
    for (let j = Math.max(0, Math.ceil((b.z0 - margin - Z0)/CELL)); j <= Math.min(H-1, Math.floor((b.z1 + margin - Z0)/CELL)); j++)
      for (let i = Math.max(0, Math.ceil((b.x0 - margin - X0)/CELL)); i <= Math.min(W-1, Math.floor((b.x1 + margin - X0)/CELL)); i++) blocked[j*W+i] = 1;
  }
  const cell = (x, z) => [Math.max(0, Math.min(W-1, Math.round((x - X0)/CELL))), Math.max(0, Math.min(H-1, Math.round((z - Z0)/CELL)))];
  const free = (i, j) => i >= 0 && j >= 0 && i < W && j < H && !blocked[j*W+i];
  const nearestFree = ([i, j]) => {
    for (let d = 0; d < 20; d++) for (let a = -d; a <= d; a++) for (let b = -d; b <= d; b++) if (free(i+a, j+b)) return [i+a, j+b];
    return [i, j];
  };
  const clear = (a, b) => {                       // straight walk possible?
    const n = Math.ceil(Math.hypot(b[0]-a[0], b[1]-a[1])/0.5);
    for (let s = 0; s <= n; s++) if (!free(...cell(a[0] + (b[0]-a[0])*s/(n||1), a[1] + (b[1]-a[1])*s/(n||1)))) return false;
    return true;
  };

  return function route(from, to) {
    const s = nearestFree(cell(from.x, from.z)), g = nearestFree(cell(to.x, to.z));
    const start = s[1]*W + s[0], goal = g[1]*W + g[0];
    const cost = new Float32Array(W*H).fill(Infinity), came = new Int32Array(W*H).fill(-1), heap = [[0, start]];
    cost[start] = 0;
    const push = item => { let i = heap.push(item) - 1; while (i) { const p = (i-1) >> 1; if (heap[p][0] <= item[0]) break; heap[i] = heap[p]; i = p; } heap[i] = item; };
    const pop = () => {
      const top = heap[0], last = heap.pop();
      if (heap.length) { let i = 0; for (;;) { let c = i*2+1; if (c >= heap.length) break; if (c+1 < heap.length && heap[c+1][0] < heap[c][0]) c++;
        if (heap[c][0] >= last[0]) break; heap[i] = heap[c]; i = c; } heap[i] = last; }
      return top;
    };
    while (heap.length) {
      const [, n] = pop();
      if (n === goal) break;
      const i = n % W, j = (n/W) | 0;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        if ((!a && !b) || !free(i+a, j+b) || (a && b && (!free(i+a, j) || !free(i, j+b)))) continue;
        const m = (j+b)*W + i+a, c = cost[n] + (a && b ? 1.414 : 1);
        if (c < cost[m]) { cost[m] = c; came[m] = n; push([c + Math.hypot(g[0]-i-a, g[1]-j-b), m]); }
      }
    }
    if (goal !== start && came[goal] < 0) return null;
    const raw = [];
    for (let n = goal; n >= 0; n = came[n]) raw.unshift([X0 + (n % W)*CELL, Z0 + ((n/W) | 0)*CELL]);
    const path = [[from.x, from.z]];               // drop points that are not needed
    for (let i = 0; i < raw.length; ) {
      let j = raw.length - 1;
      while (j > i && !clear(path[path.length-1], raw[j])) j--;
      path.push(raw[j]); i = j + 1;
    }
    if (free(...cell(to.x, to.z))) path.push([to.x, to.z]);
    return path.slice(1);
  };
}
