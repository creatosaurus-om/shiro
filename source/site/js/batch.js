// Many small things that stand still and share a material are drawn as one. The things themselves stay where they were
// and only move to a layer no camera looks at. Every frame each is checked: one that is hidden, moved or changed leaves
// its piece of the merged shape empty and is drawn by itself again, until it is back as it was.
import * as THREE from 'three';
const AWAY = 1 << 30,
  O = THREE.Object3D.prototype,
  rel = new THREE.Matrix4(),
  inv = new THREE.Matrix4(),
  box = new THREE.Box3(),
  v = new THREE.Vector3(),
  hue = new THREE.Color(),
  view = new THREE.Frustum(),
  ball = new THREE.Sphere();
// of a merged shape only the stretch from the first to the last thing this camera can see is sent. Things that are
// near each other stand near each other in it, so that the stretch is short.
const morton = (p) => {
  let k = 0;
  const x = ((p.x + 2048) / 2) | 0,
    z = ((p.z + 2048) / 2) | 0;
  for (let i = 0; i < 11; i++) k += (((x >> i) & 1) + ((z >> i) & 1) * 2) * 4 ** i;
  return k + 4 ** 11 * Math.floor((p.y + 0.4) / 3.2);
};
function stretch(mesh, spans, cam) {
  view.setFromProjectionMatrix(rel.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  const M = mesh.matrixWorld;
  let a = 0,
    z = spans.length - 1;
  const seen = ({ e }) => {
    if (!e.on) return false;
    ball.copy(e.ball).applyMatrix4(M);
    return view.intersectsSphere(ball);
  };
  while (a <= z && !seen(spans[a])) a++;
  while (z > a && !seen(spans[z])) z--;
  if (a > z) mesh.geometry.setDrawRange(0, 0);
  else mesh.geometry.setDrawRange(spans[a].start, spans[z].end - spans[a].start);
}
const whole = (mesh) => mesh.geometry.setDrawRange(0, Infinity);

// what two materials must share to be drawn as one; the colour is kept in the corners of the shape instead
const id = (t) => (t ? t.id : 0);
const sig = (m) =>
  Object.hasOwn(m, 'onBeforeCompile') || !m.color || m.type === 'MeshBasicMaterial'
    ? 'm' + m.id
    : [
        m.type,
        id(m.map),
        id(m.normalMap),
        id(m.roughnessMap),
        id(m.metalnessMap),
        id(m.aoMap),
        id(m.bumpMap),
        id(m.alphaMap),
        id(m.emissiveMap),
        id(m.envMap),
        m.emissive?.getHex(),
        m.emissiveIntensity,
        m.roughness,
        m.metalness,
        m.envMapIntensity,
        m.bumpScale,
        m.normalScale?.x,
        m.side,
        m.vertexColors,
        m.alphaTest,
        m.flatShading,
        m.depthWrite,
        m.polygonOffset,
        m.polygonOffsetFactor,
        m.fog,
        m.toneMapped,
      ].join();

export function makeBatcher(roots, floors) {
  // shadows do not care what a thing is made of: for them everything standing near is one shape
  const depth = [THREE.FrontSide, THREE.BackSide, THREE.DoubleSide].map(
    (side) => new THREE.MeshBasicMaterial({ side }),
  );
  const batches = [],
    proxies = [],
    alone = [], // drawn by themselves in the picture, but not in the shadows
    tiny = [], // no bigger than a marble or a button: their shadows would not be seen
    members = [],
    extra = new Set(),
    painted = new Map();
  const plain = (o) => {
    if (!o.isMesh || o.isSkinnedMesh || o.isBatchedMesh || floors.includes(o)) return false;
    const m = o.material,
      g = o.geometry;
    if (Array.isArray(m) || !m.visible || m.transparent || m.isShaderMaterial) return false;
    // a shader of its own may count in the thing's own space: those stay alone
    if (Object.hasOwn(m, 'onBeforeCompile') || Object.hasOwn(o, 'onBeforeRender')) return false;
    if (!o.frustumCulled || o.renderOrder || o.customDepthMaterial || o.morphTargetInfluences) return false;
    const p = g.attributes.position;
    if (!p || g.isInstancedBufferGeometry || g.drawRange.start || g.drawRange.count !== Infinity)
      return false;
    if (Object.values(g.attributes).some((a) => a.isInterleavedBufferAttribute)) return false;
    if (o.isInstancedMesh && (o.morphTexture || o.count * p.count > 6000 || (o.instanceColor && !m.color)))
      return false;
    return p.count < 70000;
  };
  // puts one thing's corners into the merged shape, at its place in the world it belongs to
  function write(geo, s) {
    const e = s.e,
      o = e.o,
      g = o.geometry,
      count = g.attributes.position.count;
    let vi = s.v;
    for (let c = 0; c < e.n; c++, vi += count) {
      if (o.isInstancedMesh) (o.getMatrixAt(c, rel), rel.premultiply(e.rel));
      else rel.copy(e.rel);
      const part = new THREE.BufferGeometry();
      for (const k in geo.attributes) {
        const to = geo.attributes[k],
          from = g.attributes[k],
          view = to.array.subarray(vi * to.itemSize, (vi + count) * to.itemSize);
        if (s.tint && k === 'color') {
          let t = s.tint;
          if (o.instanceColor) (o.getColorAt(c, hue), (t = hue.multiply(s.tint)));
          for (let i = 0; i < count; i++) {
            const r = from ? from.getX(i) : 1,
              u = from ? from.getY(i) : 1,
              b = from ? from.getZ(i) : 1;
            to.setXYZ(vi + i, r * t.r, u * t.g, b * t.b);
          }
          continue;
        }
        view.set(from.array.subarray(0, count * to.itemSize));
        if (k === 'position' || k === 'normal' || k === 'tangent')
          part.setAttribute(k, new THREE.BufferAttribute(view, to.itemSize, to.normalized));
      }
      part.applyMatrix4(rel);
    }
  }
  function merge(root, list, shade) {
    list.sort((a, b) => a.order - b.order);
    const names = shade === undefined ? Object.keys(list[0].o.geometry.attributes) : ['position'];
    let mat = shade === undefined ? list[0].o.material : depth[shade];
    const coloured = list.some((e) => e.o.instanceColor);
    if (shade === undefined && (coloured || list.some((e) => e.o.material !== mat))) {
      // several materials that differ only in colour, or not at all
      const tint = coloured || list.some((e) => !e.o.material.color.equals(mat.color));
      const k = sig(mat) + (tint ? 'c' : mat.color.getHex());
      if (!painted.has(k)) {
        const m = mat.clone();
        if (tint) (m.color.set(0xffffff), (m.vertexColors = true));
        painted.set(k, m);
      }
      mat = painted.get(k);
      if (tint) {
        for (const e of list) {
          const c = e.o.material.color;
          e.tint = c.clone();
        }
        if (!names.includes('color')) names.push('color');
      }
    }
    let nv = 0,
      ni = 0;
    for (const e of list) {
      const g = e.o.geometry;
      e.v = nv;
      nv += g.attributes.position.count * e.n;
      ni += (g.index ? g.index.count : g.attributes.position.count) * e.n;
    }
    const geo = new THREE.BufferGeometry(),
      ix = new Uint32Array(ni);
    for (const k of names) {
      const a = list.map((e) => e.o.geometry.attributes[k]).find(Boolean);
      geo.setAttribute(
        k,
        k === 'color' && list[0].tint
          ? new THREE.BufferAttribute(new Float32Array(nv * 3), 3)
          : new THREE.BufferAttribute(new a.array.constructor(nv * a.itemSize), a.itemSize, a.normalized),
      );
    }
    let ii = 0;
    const spans = [];
    for (const e of list) {
      const o = e.o,
        g = o.geometry,
        count = g.attributes.position.count,
        n = g.index ? g.index.count : count,
        span = { e, start: ii, end: 0, v: e.v, tint: e.tint };
      spans.push(span);
      write(geo, span);
      for (let c = 0; c < e.n; c++) {
        if (o.isInstancedMesh) (o.getMatrixAt(c, rel), rel.premultiply(e.rel));
        else rel.copy(e.rel);
        const vi = span.v + c * count;
        for (let i = 0; i < n; i++) ix[ii + i] = vi + (g.index ? g.index.getX(i) : i);
        // a mirrored shape is wound the other way
        if (rel.determinant() < 0)
          for (let i = 0; i + 2 < n; i += 3) {
            const t = ix[ii + i + 1];
            ix[ii + i + 1] = ix[ii + i + 2];
            ix[ii + i + 2] = t;
          }
        ii += n;
      }
      span.end = ii;
    }
    const index = new THREE.BufferAttribute(ix, 1);
    geo.setIndex(index);
    geo.computeBoundingSphere();
    geo.computeBoundingBox();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.matrixAutoUpdate = false;
    mesh.userData.batch = true;
    mesh.onAfterRender = mesh.onAfterShadow = () => whole(mesh);
    const b = { root, mesh, index, geo, whole: ix.slice() };
    for (const s of spans) s.e.parts.push({ b, s });
    if (shade === undefined) {
      const first = list[0];
      // where a proxy stands in for them in the shadows, they throw none themselves
      mesh.castShadow = !first.proxied && list.some((e) => e.cast);
      mesh.receiveShadow = list.some((e) => e.o.receiveShadow);
      mesh.layers.mask = first.mask;
      // small things do not show in a blurred puddle: the mirror only looks at the first layer
      if (mesh.layers.mask === 1 && list.every((e) => e.r < 0.22)) mesh.layers.set(1);
      mesh.onBeforeRender = (R, S, cam) => stretch(mesh, spans, cam);
      mesh.onBeforeShadow = (R, o, cam, light) => stretch(mesh, spans, light);
      batches.push(b);
      for (const e of list) {
        e.painted = mat !== e.mat;
        e.paints = 0;
        e.hide = true;
        e.o.layers.mask = AWAY;
        // a copy made later must be seen
        e.o.clone = function (deep) {
          const c = O.clone.call(this, deep);
          c.layers.mask = e.mask;
          return c;
        };
      }
    } else {
      mesh.castShadow = true;
      mesh.visible = false; // only while the shadows are drawn
      mesh.onBeforeShadow = (R, o, cam, light) => stretch(mesh, spans, light);
      proxies.push(b);
    }
    root.add(mesh);
    mesh.updateMatrixWorld(true);
  }
  async function build(scene, pause) {
    // the other big lots of standing things (the hiding places and their like) are worked the same way
    for (const g of scene.children) {
      if (!g.isGroup || roots.includes(g)) continue;
      let n = 0;
      g.traverse((o) => (n += o.isSkinnedMesh ? -1e4 : +!!o.isMesh));
      if (n >= 12) extra.add(g);
    }
    for (const root of [...roots, ...extra]) {
      await pause?.(); // the loading picture goes on moving
      const was = root.visible;
      root.visible = true;
      root.updateMatrixWorld(true);
      root.visible = was;
      inv.copy(root.matrixWorld).invert();
      const groups = new Map(),
        shades = new Map(),
        found = [];
      root.traverse((o) => {
        if (!plain(o) || o.userData.batch) return;
        for (let p = o; p !== root; p = p.parent) if (p.userData.alone) return;
        const g = o.geometry;
        if (!g.boundingSphere) g.computeBoundingSphere();
        const r = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
        if (o.isInstancedMesh) {
          o.computeBoundingBox();
          box.copy(o.boundingBox);
        } else {
          if (!g.boundingBox) g.computeBoundingBox();
          box.copy(g.boundingBox);
        }
        box.applyMatrix4(r);
        const at = box.getBoundingSphere(new THREE.Sphere());
        v.copy(at.center);
        const e = {
          o,
          rel: r,
          ball: at,
          order: morton(at.center),
          base: o.matrixWorld.clone(),
          mat: o.material,
          color: o.material.color?.getHex(),
          glow: o.material.emissiveIntensity,
          map: o.material.map,
          geo: g,
          last: new THREE.Matrix4(),
          ver: g.attributes.position.version,
          iver: o.isInstancedMesh ? o.instanceMatrix.version : 0,
          count: o.isInstancedMesh ? o.count : 1,
          hver: o.instanceColor ? o.instanceColor.version : 0,
          n: o.isInstancedMesh ? o.count : 1,
          mask: o.layers.mask,
          cast: o.castShadow,
          r: g.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis(),
        };
        found.push(e);
        // a thing no bigger than a fist throws no shadow anyone would miss; a cut-out leaf keeps its own
        const m = o.material;
        if (e.cast && !m.alphaTest && !m.alphaMap && !m.wireframe && o.layers.mask !== 0) {
          const side = m.shadowSide ?? (m.side === THREE.DoubleSide ? 2 : m.side === THREE.BackSide ? 0 : 1);
          const k = [side, Math.floor(v.x / 8), Math.floor((v.y + 0.4) / 3.2), Math.floor(v.z / 8)].join();
          if (!shades.has(k)) shades.set(k, { side, list: [] });
          shades.get(k).list.push(e);
          e.shade = k;
        }
        const key = [
          sig(o.material),
          // on a small thing nobody can tell whether it throws or takes a shadow
          e.r < 0.13 ? 2 : +o.castShadow,
          +!!e.shade,
          o.layers.mask,
          Object.entries(g.attributes)
            .filter(([k]) => k !== 'color')
            .map(([k, a]) => k + a.itemSize + a.array.constructor.name + +a.normalized)
            .sort()
            .join(),
          g.attributes.color ? g.attributes.color.itemSize + g.attributes.color.array.constructor.name : '',
        ].join('|');
        e.tris = ((g.index ? g.index.count : g.attributes.position.count) / 3) * e.n;
        e.cell = [Math.floor(v.x / 11), Math.floor((v.y + 0.4) / 3.2), Math.floor(v.z / 11)].join();
        const l = groups.get(key);
        l ? l.push(e) : groups.set(key, [e]);
      });
      for (const e of found) e.parts = [];
      for (const { side, list } of shades.values()) {
        const proxied = list.length > 1;
        for (const e of list) e.proxied = proxied;
        // the shadow pass wants the side it would have drawn: a proxy has no other rule to go by
        if (proxied) merge(root, list, [1, 0, 2].indexOf(side) < 0 ? 0 : side);
      }
      for (const l of groups.values()) {
        // a big lot is split by place, so that what is behind him or far off is still left out
        const parts = new Map();
        const big = l.reduce((s, e) => s + e.tris, 0) > 14000;
        for (const e of l) {
          const k = big ? e.cell : '';
          parts.has(k) ? parts.get(k).push(e) : parts.set(k, [e]);
        }
        for (const p of parts.values()) if (p.length > 1) merge(root, p);
      }
      for (const e of found) {
        if (!e.parts.length) continue;
        e.on = true;
        e.flips = e.wait = 0;
        e.root = root;
        members.push(e);
        if (e.proxied && !e.hide) alone.push(e);
      }
    }
    scene.traverse((o) => {
      if (!o.isMesh || o.isSkinnedMesh || o.isInstancedMesh || o.userData.batch || !o.castShadow) return;
      o.geometry.boundingSphere || o.geometry.computeBoundingSphere();
      if (o.geometry.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis() < 0.07) tiny.push(o);
    });
  }
  const same = (a, b) => {
    const x = a.elements,
      y = b.elements;
    for (let i = 0; i < 15; i++) if (Math.abs(x[i] - y[i]) > 1e-4) return false;
    return true;
  };
  // after the places of all things are worked out, before anything is drawn
  const dirty = new Set(),
    painting = new Set();
  function sync() {
    for (let j = 0; j < members.length; j++) {
      const e = members[j],
        root = e.root,
        o = e.o,
        m = e.mat;
      if (!root.visible || e.flips > 12) continue; // one that never stands still is left alone for good
      const moved =
        extra.has(root) || root.position.x !== 0 || root.position.z !== 0 || root.rotation.y !== 0;
      let ok =
        o.material === m &&
        o.geometry === e.geo &&
        o.castShadow === e.cast &&
        m.visible &&
        (!e.painted || (m.emissiveIntensity === e.glow && m.map === e.map));
      // its colour was changed (a lamp goes out, a wall gets dirty): paint its corners again
      if (ok && e.painted && m.color.getHex() !== e.color) {
        if (++e.paints > 90 || !e.parts.some((p) => p.s.tint)) ok = false;
        else {
          e.color = m.color.getHex();
          for (const { b, s } of e.parts) {
            const a = b.geo.attributes.color;
            if (!s.tint || !a) continue;
            s.tint.copy(m.color);
            write(b.geo, s);
            if (!painting.has(a)) (painting.add(a), a.clearUpdateRanges());
            a.addUpdateRange(s.v * 3, e.geo.attributes.position.count * e.n * 3);
            a.needsUpdate = true;
          }
        }
      }
      for (let p = o; ok && p !== root; p = p.parent) ok = p !== null && p.visible;
      ok &&= e.geo.attributes.position.version === e.ver;
      ok &&= !o.isInstancedMesh || (o.instanceMatrix.version === e.iver && o.count === e.count);
      ok &&= !o.instanceColor || o.instanceColor.version === e.hver;
      // somebody else has said on which layer it is to be: let him have it
      if (o.layers.mask !== (e.on && e.hide ? AWAY : e.mask)) ok = false;
      if (ok && !same(o.matrixWorld, moved ? rel.multiplyMatrices(root.matrixWorld, e.rel) : e.base)) {
        ok = false;
        // put somewhere else and left there: it is written into its new place
        if (!o.isInstancedMesh) {
          rel.multiplyMatrices(inv.copy(root.matrixWorld).invert(), o.matrixWorld);
          if (!same(rel, e.last)) (e.last.copy(rel), (e.wait = 0));
          else if (++e.wait > 40) {
            e.base.copy(o.matrixWorld);
            e.rel.copy(e.last);
            o.geometry.boundingBox || o.geometry.computeBoundingBox();
            box.copy(o.geometry.boundingBox).applyMatrix4(e.rel).getBoundingSphere(e.ball);
            for (const { b, s } of e.parts) {
              write(b.geo, s);
              for (const k in b.geo.attributes) b.geo.attributes[k].needsUpdate = true;
              b.geo.computeBoundingSphere();
              b.geo.computeBoundingBox();
            }
            ok = true;
          }
        }
      }
      if (ok === e.on) continue;
      e.on = ok;
      e.flips++;
      if (e.hide) {
        if (ok) o.layers.mask = AWAY;
        else if (o.layers.mask === AWAY) o.layers.mask = e.mask;
      }
      for (const { b, s } of e.parts) {
        const a = b.index.array;
        if (ok) a.set(b.whole.subarray(s.start, s.end), s.start);
        else a.fill(a[s.start], s.start, s.end);
        if (!dirty.has(b)) (dirty.add(b), b.index.clearUpdateRanges());
        b.index.addUpdateRange(s.start, s.end - s.start);
        b.index.needsUpdate = true;
      }
    }
    dirty.clear();
    painting.clear();
  }
  // while the shadows are drawn the proxies stand in
  function shadows(R) {
    const sm = R.shadowMap,
      draw = sm.render,
      was = [],
      kept = [];
    sm.render = function (lights, scene, cam) {
      if (!sm.enabled || !(sm.autoUpdate || sm.needsUpdate) || !lights.length)
        return draw.call(this, lights, scene, cam);
      for (let i = 0; i < proxies.length; i++) proxies[i].mesh.visible = true;
      for (let i = 0; i < alone.length; i++) {
        const o = alone[i].o;
        was[i] = o.layers.mask;
        if (alone[i].on) o.layers.mask = AWAY;
      }
      for (let i = 0; i < tiny.length; i++) {
        kept[i] = tiny[i].layers.mask;
        tiny[i].layers.mask = AWAY;
      }
      draw.call(this, lights, scene, cam);
      for (let i = 0; i < proxies.length; i++) proxies[i].mesh.visible = false;
      for (let i = 0; i < tiny.length; i++) tiny[i].layers.mask = kept[i];
      for (let i = 0; i < alone.length; i++) alone[i].o.layers.mask = was[i];
    };
  }
  return { build, sync, shadows, batches, proxies, members };
}
