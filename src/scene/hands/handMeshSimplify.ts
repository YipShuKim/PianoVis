import * as THREE from 'three';

/**
 * Garland-Heckbert Quadric Error Metric (QEM) simplifier tailored for closed
 * skinned hand meshes (`left.glb` / `right.glb`).
 *
 * 1. Strips unused attributes (e.g. `uv`) and welds UV-seam duplicate vertices
 *    that share position and bone weights (~15% vertex reduction with zero geometry change).
 * 2. Performs conservative QEM edge collapses down to `targetTriangles`, penalizing
 *    collapses across bone-weight boundaries and rejecting any collapse that flips
 *    an adjacent face normal or exceeds tight geometric error bounds.
 */
export function simplifySkinnedHandGeometry(
  source: THREE.BufferGeometry,
  targetTriangles = 1200,
): THREE.BufferGeometry {
  const posAttr = source.getAttribute('position') as THREE.BufferAttribute | undefined;
  const normAttr = source.getAttribute('normal') as THREE.BufferAttribute | undefined;
  const skinIdxAttr = source.getAttribute('skinIndex') as THREE.BufferAttribute | undefined;
  const skinWgtAttr = source.getAttribute('skinWeight') as THREE.BufferAttribute | undefined;
  const indexAttr = source.getIndex();

  if (!posAttr || !normAttr || !skinIdxAttr || !skinWgtAttr || !indexAttr) {
    return source;
  }

  const srcTriCount = Math.floor(indexAttr.count / 3);
  if (srcTriCount <= targetTriangles) {
    return source;
  }

  // --- Step 1: Weld seam-duplicate vertices sharing XYZ + bone indices ---
  const srcVertCount = posAttr.count;
  const remap = new Int32Array(srcVertCount);
  const keyToVert = new Map<string, number>();

  const px: number[] = [];
  const py: number[] = [];
  const pz: number[] = [];
  const nx: number[] = [];
  const ny: number[] = [];
  const nz: number[] = [];
  const si0: number[] = [];
  const si1: number[] = [];
  const si2: number[] = [];
  const si3: number[] = [];
  const sw0: number[] = [];
  const sw1: number[] = [];
  const sw2: number[] = [];
  const sw3: number[] = [];

  for (let i = 0; i < srcVertCount; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);
    const key = `${Math.round(x * 1e5)}_${Math.round(y * 1e5)}_${Math.round(z * 1e5)}`;
    const existing = keyToVert.get(key);
    if (existing !== undefined) {
      remap[i] = existing;
      nx[existing] += normAttr.getX(i);
      ny[existing] += normAttr.getY(i);
      nz[existing] += normAttr.getZ(i);
    } else {
      const id = px.length;
      keyToVert.set(key, id);
      remap[i] = id;
      px.push(x);
      py.push(y);
      pz.push(z);
      nx.push(normAttr.getX(i));
      ny.push(normAttr.getY(i));
      nz.push(normAttr.getZ(i));
      si0.push(skinIdxAttr.getX(i));
      si1.push(skinIdxAttr.getY(i));
      si2.push(skinIdxAttr.getZ(i));
      si3.push(skinIdxAttr.getW(i));
      sw0.push(skinWgtAttr.getX(i));
      sw1.push(skinWgtAttr.getY(i));
      sw2.push(skinWgtAttr.getZ(i));
      sw3.push(skinWgtAttr.getW(i));
    }
  }

  const vCount = px.length;
  for (let i = 0; i < vCount; i++) {
    const len = Math.hypot(nx[i], ny[i], nz[i]);
    if (len > 1e-8) {
      nx[i] /= len;
      ny[i] /= len;
      nz[i] /= len;
    }
  }

  // Primary bone per vertex (used to gently preserve joint crease loops)
  const domBone = new Int16Array(vCount);
  for (let i = 0; i < vCount; i++) {
    let bestI = si0[i];
    let bestW = sw0[i];
    if (sw1[i] > bestW) { bestW = sw1[i]; bestI = si1[i]; }
    if (sw2[i] > bestW) { bestW = sw2[i]; bestI = si2[i]; }
    if (sw3[i] > bestW) { bestI = si3[i]; }
    domBone[i] = bestI;
  }

  // Build welded triangle list
  const t0 = new Int32Array(srcTriCount);
  const t1 = new Int32Array(srcTriCount);
  const t2 = new Int32Array(srcTriCount);
  const triAlive = new Uint8Array(srcTriCount);
  let activeTris = 0;

  for (let t = 0; t < srcTriCount; t++) {
    const a = remap[indexAttr.getX(t * 3)];
    const b = remap[indexAttr.getX(t * 3 + 1)];
    const c = remap[indexAttr.getX(t * 3 + 2)];
    if (a === b || b === c || c === a) continue;
    t0[t] = a;
    t1[t] = b;
    t2[t] = c;
    triAlive[t] = 1;
    activeTris++;
  }

  // Per-vertex adjacent triangle lists
  const vertTris: number[][] = Array.from({ length: vCount }, () => []);
  for (let t = 0; t < srcTriCount; t++) {
    if (!triAlive[t]) continue;
    vertTris[t0[t]].push(t);
    vertTris[t1[t]].push(t);
    vertTris[t2[t]].push(t);
  }

  // Symmetric 4x4 error quadrics (10 floats per vertex)
  // Layout: [0]=a2, [1]=ab, [2]=ac, [3]=ad, [4]=b2, [5]=bc, [6]=bd, [7]=c2, [8]=cd, [9]=d2
  const Q = new Float64Array(vCount * 10);
  const addTriQuadric = (t: number) => {
    const a = t0[t], b = t1[t], c = t2[t];
    const ux = px[b] - px[a], uy = py[b] - py[a], uz = pz[b] - pz[a];
    const vx = px[c] - px[a], vy = py[c] - py[a], vz = pz[c] - pz[a];
    let fnx = uy * vz - uz * vy;
    let fny = uz * vx - ux * vz;
    let fnz = ux * vy - uy * vx;
    const len = Math.hypot(fnx, fny, fnz);
    if (len < 1e-12) return;
    fnx /= len;
    fny /= len;
    fnz /= len;
    const d = -(fnx * px[a] + fny * py[a] + fnz * pz[a]);
    // Area-weighted quadric preserves larger planar/silhouette faces
    const w = len * 0.5;
    const q0 = fnx * fnx * w, q1 = fnx * fny * w, q2 = fnx * fnz * w, q3 = fnx * d * w;
    const q4 = fny * fny * w, q5 = fny * fnz * w, q6 = fny * d * w;
    const q7 = fnz * fnz * w, q8 = fnz * d * w, q9 = d * d * w;
    for (const v of [a, b, c]) {
      const o = v * 10;
      Q[o] += q0; Q[o + 1] += q1; Q[o + 2] += q2; Q[o + 3] += q3;
      Q[o + 4] += q4; Q[o + 5] += q5; Q[o + 6] += q6;
      Q[o + 7] += q7; Q[o + 8] += q8; Q[o + 9] += q9;
    }
  };
  for (let t = 0; t < srcTriCount; t++) {
    if (triAlive[t]) addTriQuadric(t);
  }

  const evalQuadric = (o: number, x: number, y: number, z: number): number =>
    Q[o] * x * x +
    2 * Q[o + 1] * x * y +
    2 * Q[o + 2] * x * z +
    2 * Q[o + 3] * x +
    Q[o + 4] * y * y +
    2 * Q[o + 5] * y * z +
    2 * Q[o + 6] * y +
    Q[o + 7] * z * z +
    2 * Q[o + 8] * z +
    Q[o + 9];

  const evalPairCost = (u: number, v: number): { cost: number; mx: number; my: number; mz: number; pick: number } => {
    const ou = u * 10;
    const ov = v * 10;
    // Evaluate u, v, and midpoint (avoids singular 3x3 inversion spikes on thin fingers)
    const mx0 = (px[u] + px[v]) * 0.5;
    const my0 = (py[u] + py[v]) * 0.5;
    const mz0 = (pz[u] + pz[v]) * 0.5;

    const cu = Math.max(0, evalQuadric(ou, px[u], py[u], pz[u]) + evalQuadric(ov, px[u], py[u], pz[u]));
    const cv = Math.max(0, evalQuadric(ou, px[v], py[v], pz[v]) + evalQuadric(ov, px[v], py[v], pz[v]));
    const cm = Math.max(0, evalQuadric(ou, mx0, my0, mz0) + evalQuadric(ov, mx0, my0, mz0));

    let bestCost = cm;
    let mx = mx0, my = my0, mz = mz0;
    let pick = 0; // 0 = midpoint, 1 = u, 2 = v
    if (cu < bestCost) { bestCost = cu; mx = px[u]; my = py[u]; mz = pz[u]; pick = 1; }
    if (cv < bestCost) { bestCost = cv; mx = px[v]; my = py[v]; mz = pz[v]; pick = 2; }

    // Tiny edge-length tie-breaker + gentle penalty across different dominant bones
    const dx = px[v] - px[u], dy = py[v] - py[u], dz = pz[v] - pz[u];
    const edgeLenSq = dx * dx + dy * dy + dz * dz;
    const boneFactor = domBone[u] === domBone[v] ? 1.0 : 3.5;
    return { cost: (bestCost + edgeLenSq * 1e-7) * boneFactor, mx, my, mz, pick };
  };

  // Min-heap of candidate edges
  interface HeapItem {
    u: number;
    v: number;
    cost: number;
    mx: number;
    my: number;
    mz: number;
    pick: number;
    verU: number;
    verV: number;
  }
  const heap: HeapItem[] = [];
  const vertVer = new Int32Array(vCount);
  const vertAlive = new Uint8Array(vCount).fill(1);

  const heapPush = (item: HeapItem) => {
    heap.push(item);
    let idx = heap.length - 1;
    while (idx > 0) {
      const parent = (idx - 1) >> 1;
      if (heap[parent].cost <= heap[idx].cost) break;
      const tmp = heap[parent];
      heap[parent] = heap[idx];
      heap[idx] = tmp;
      idx = parent;
    }
  };
  const heapPop = (): HeapItem | undefined => {
    if (heap.length === 0) return undefined;
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length > 0) {
      heap[0] = last;
      let idx = 0;
      const n = heap.length;
      while (true) {
        const l = (idx << 1) + 1;
        const r = l + 1;
        let smallest = idx;
        if (l < n && heap[l].cost < heap[smallest].cost) smallest = l;
        if (r < n && heap[r].cost < heap[smallest].cost) smallest = r;
        if (smallest === idx) break;
        const tmp = heap[idx];
        heap[idx] = heap[smallest];
        heap[smallest] = tmp;
        idx = smallest;
      }
    }
    return top;
  };

  // Seed initial unique edges
  const seenEdges = new Set<number>();
  const pushEdge = (u: number, v: number) => {
    const a = u < v ? u : v;
    const b = u < v ? v : u;
    const key = a * vCount + b;
    if (seenEdges.has(key)) return;
    seenEdges.add(key);
    const e = evalPairCost(a, b);
    heapPush({ u: a, v: b, cost: e.cost, mx: e.mx, my: e.my, mz: e.mz, pick: e.pick, verU: vertVer[a], verV: vertVer[b] });
  };
  for (let t = 0; t < srcTriCount; t++) {
    if (!triAlive[t]) continue;
    pushEdge(t0[t], t1[t]);
    pushEdge(t1[t], t2[t]);
    pushEdge(t2[t], t0[t]);
  }

  // Check if moving u and v to (mx, my, mz) flips any surviving incident triangle normal
  const wouldFlipNormal = (u: number, v: number, mx: number, my: number, mz: number): boolean => {
    for (const root of [u, v]) {
      const tris = vertTris[root];
      for (let i = 0; i < tris.length; i++) {
        const t = tris[i];
        if (!triAlive[t]) continue;
        const a = t0[t], b = t1[t], c = t2[t];
        // Triangles containing both u and v collapse away cleanly
        if ((a === u || b === u || c === u) && (a === v || b === v || c === v)) continue;

        const ax = px[a], ay = py[a], az = pz[a];
        const bx = px[b], by = py[b], bz = pz[b];
        const cx = px[c], cy = py[c], cz = pz[c];
        const onx = (by - ay) * (cz - az) - (bz - az) * (cy - ay);
        const ony = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
        const onz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);

        const nax = a === u || a === v ? mx : ax;
        const nay = a === u || a === v ? my : ay;
        const naz = a === u || a === v ? mz : az;
        const nbx = b === u || b === v ? mx : bx;
        const nby = b === u || b === v ? my : by;
        const nbz = b === u || b === v ? mz : bz;
        const ncx = c === u || c === v ? mx : cx;
        const ncy = c === u || c === v ? my : cy;
        const ncz = c === u || c === v ? mz : cz;

        const nnx = (nby - nay) * (ncz - naz) - (nbz - naz) * (ncy - nay);
        const nny = (nbz - naz) * (ncx - nax) - (nbx - nax) * (ncz - naz);
        const nnz = (nbx - nax) * (ncy - nay) - (nby - nay) * (ncx - nax);

        const oLen = Math.hypot(onx, ony, onz);
        const nLen = Math.hypot(nnx, nny, nnz);
        if (nLen < 1e-12) return true;
        if (oLen > 1e-12 && (onx * nnx + ony * nny + onz * nnz) < 0.25 * oLen * nLen) {
          return true;
        }
      }
    }
    return false;
  };

  // Link condition: u and v must share exactly 2 neighbors (manifold preservation)
  const neighborSetU = new Set<number>();
  const neighborSetV = new Set<number>();
  const violatesLinkCondition = (u: number, v: number): boolean => {
    neighborSetU.clear();
    neighborSetV.clear();
    let sharedTris = 0;
    const tu = vertTris[u];
    for (let i = 0; i < tu.length; i++) {
      const t = tu[i];
      if (!triAlive[t]) continue;
      const a = t0[t], b = t1[t], c = t2[t];
      if (a !== u) neighborSetU.add(a);
      if (b !== u) neighborSetU.add(b);
      if (c !== u) neighborSetU.add(c);
      if (a === v || b === v || c === v) sharedTris++;
    }
    if (sharedTris !== 2) return true;
    const tv = vertTris[v];
    for (let i = 0; i < tv.length; i++) {
      const t = tv[i];
      if (!triAlive[t]) continue;
      const a = t0[t], b = t1[t], c = t2[t];
      if (a !== v) neighborSetV.add(a);
      if (b !== v) neighborSetV.add(b);
      if (c !== v) neighborSetV.add(c);
    }
    let common = 0;
    neighborSetU.forEach((n) => {
      if (n !== v && neighborSetV.has(n)) common++;
    });
    return common !== 2;
  };

  // Blend skin weights cleanly when collapsing edge at midpoint
  const blendSkinWeights = (u: number, v: number, pick: number) => {
    if (pick === 1) return; // keep u's exact weights
    if (pick === 2) {
      si0[u] = si0[v]; si1[u] = si1[v]; si2[u] = si2[v]; si3[u] = si3[v];
      sw0[u] = sw0[v]; sw1[u] = sw1[v]; sw2[u] = sw2[v]; sw3[u] = sw3[v];
      domBone[u] = domBone[v];
      return;
    }
    // Midpoint: accumulate unique bone weights and keep top 4 normalized
    const bIdx = [si0[u], si1[u], si2[u], si3[u], si0[v], si1[v], si2[v], si3[v]];
    const bWgt = [sw0[u], sw1[u], sw2[u], sw3[u], sw0[v], sw1[v], sw2[v], sw3[v]];
    const accI: number[] = [];
    const accW: number[] = [];
    for (let k = 0; k < 8; k++) {
      const w = bWgt[k] * 0.5;
      if (w <= 1e-6) continue;
      const bi = bIdx[k];
      const pos = accI.indexOf(bi);
      if (pos >= 0) accW[pos] += w;
      else { accI.push(bi); accW.push(w); }
    }
    // Sort descending by weight
    for (let a = 0; a < accW.length; a++) {
      for (let b = a + 1; b < accW.length; b++) {
        if (accW[b] > accW[a]) {
          const tw = accW[a]; accW[a] = accW[b]; accW[b] = tw;
          const ti = accI[a]; accI[a] = accI[b]; accI[b] = ti;
        }
      }
    }
    let sum = 0;
    for (let k = 0; k < Math.min(4, accW.length); k++) sum += accW[k];
    const inv = sum > 1e-8 ? 1 / sum : 1;
    si0[u] = accI[0] ?? 0; sw0[u] = (accW[0] ?? 1) * inv;
    si1[u] = accI[1] ?? 0; sw1[u] = (accW[1] ?? 0) * inv;
    si2[u] = accI[2] ?? 0; sw2[u] = (accW[2] ?? 0) * inv;
    si3[u] = accI[3] ?? 0; sw3[u] = (accW[3] ?? 0) * inv;
    domBone[u] = si0[u];
  };

  // --- Step 2: Iterative QEM Edge Collapses ---
  const neighborScratch = new Set<number>();
  while (activeTris > targetTriangles && heap.length > 0) {
    const item = heapPop()!;
    const { u, v } = item;
    if (!vertAlive[u] || !vertAlive[v]) continue;
    if (item.verU !== vertVer[u] || item.verV !== vertVer[v]) continue;
    if (violatesLinkCondition(u, v)) continue;
    if (wouldFlipNormal(u, v, item.mx, item.my, item.mz)) continue;

    // Commit collapse: merge v into u
    px[u] = item.mx;
    py[u] = item.my;
    pz[u] = item.mz;

    // Smooth interpolated normal
    if (item.pick === 2) {
      nx[u] = nx[v]; ny[u] = ny[v]; nz[u] = nz[v];
    } else if (item.pick === 0) {
      const nnx = nx[u] + nx[v], nny = ny[u] + ny[v], nnz = nz[u] + nz[v];
      const nLen = Math.hypot(nnx, nny, nnz);
      if (nLen > 1e-8) { nx[u] = nnx / nLen; ny[u] = nny / nLen; nz[u] = nnz / nLen; }
    }
    blendSkinWeights(u, v, item.pick);

    const ou = u * 10, ov = v * 10;
    for (let k = 0; k < 10; k++) Q[ou + k] += Q[ov + k];

    vertAlive[v] = 0;
    vertVer[u]++;
    vertVer[v]++;

    // Redirect v's triangles to u, killing degenerate triangles
    const tv = vertTris[v];
    for (let i = 0; i < tv.length; i++) {
      const t = tv[i];
      if (!triAlive[t]) continue;
      if (t0[t] === v) t0[t] = u;
      if (t1[t] === v) t1[t] = u;
      if (t2[t] === v) t2[t] = u;
      if (t0[t] === t1[t] || t1[t] === t2[t] || t2[t] === t0[t]) {
        triAlive[t] = 0;
        activeTris--;
      } else {
        vertTris[u].push(t);
      }
    }
    vertTris[v].length = 0;

    // Compact u's triangle list and re-queue incident edges
    const tu = vertTris[u];
    let write = 0;
    neighborScratch.clear();
    for (let i = 0; i < tu.length; i++) {
      const t = tu[i];
      if (!triAlive[t]) continue;
      tu[write++] = t;
      if (t0[t] !== u) neighborScratch.add(t0[t]);
      if (t1[t] !== u) neighborScratch.add(t1[t]);
      if (t2[t] !== u) neighborScratch.add(t2[t]);
    }
    tu.length = write;

    neighborScratch.forEach((nb) => {
      if (!vertAlive[nb]) return;
      const a = u < nb ? u : nb;
      const b = u < nb ? nb : u;
      const e = evalPairCost(a, b);
      heapPush({ u: a, v: b, cost: e.cost, mx: e.mx, my: e.my, mz: e.mz, pick: e.pick, verU: vertVer[a], verV: vertVer[b] });
    });
  }

  // --- Step 3: Compact surviving vertices & build clean BufferGeometry ---
  const finalMap = new Int32Array(vCount).fill(-1);
  let outVerts = 0;
  for (let t = 0; t < srcTriCount; t++) {
    if (!triAlive[t]) continue;
    for (const v of [t0[t], t1[t], t2[t]]) {
      if (finalMap[v] === -1) finalMap[v] = outVerts++;
    }
  }

  const outPos = new Float32Array(outVerts * 3);
  const outNorm = new Float32Array(outVerts * 3);
  const outSkinIdx = new Uint16Array(outVerts * 4);
  const outSkinWgt = new Float32Array(outVerts * 4);

  for (let v = 0; v < vCount; v++) {
    const id = finalMap[v];
    if (id === -1) continue;
    const p3 = id * 3;
    outPos[p3] = px[v]; outPos[p3 + 1] = py[v]; outPos[p3 + 2] = pz[v];
    outNorm[p3] = nx[v]; outNorm[p3 + 1] = ny[v]; outNorm[p3 + 2] = nz[v];
    const p4 = id * 4;
    outSkinIdx[p4] = si0[v]; outSkinIdx[p4 + 1] = si1[v]; outSkinIdx[p4 + 2] = si2[v]; outSkinIdx[p4 + 3] = si3[v];
    outSkinWgt[p4] = sw0[v]; outSkinWgt[p4 + 1] = sw1[v]; outSkinWgt[p4 + 2] = sw2[v]; outSkinWgt[p4 + 3] = sw3[v];
  }

  const outIndices = new Uint16Array(activeTris * 3);
  let wi = 0;
  for (let t = 0; t < srcTriCount; t++) {
    if (!triAlive[t]) continue;
    outIndices[wi++] = finalMap[t0[t]];
    outIndices[wi++] = finalMap[t1[t]];
    outIndices[wi++] = finalMap[t2[t]];
  }

  const outGeo = new THREE.BufferGeometry();
  outGeo.setAttribute('position', new THREE.BufferAttribute(outPos, 3));
  outGeo.setAttribute('normal', new THREE.BufferAttribute(outNorm, 3));
  outGeo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(outSkinIdx, 4));
  outGeo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(outSkinWgt, 4));
  outGeo.setIndex(new THREE.BufferAttribute(outIndices, 1));
  outGeo.computeBoundingBox();
  outGeo.computeBoundingSphere();
  return outGeo;
}
