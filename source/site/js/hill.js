// The mountain the lane is cut into: on one side the hill goes up behind the houses, on the other it falls away into
// a dark valley. Also what stands about on such a road: a jeep, an oil drum, firewood.
import * as THREE from 'three';
import { kit, board } from './lane.js';
import { noise } from './textures.js';
const { sin, cos, PI, abs, min, max, floor } = Math,
  std = (color, roughness = 0.8, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...o }),
  smooth = (a, b, v) => ((v = min(1, max(0, (v - a) / (b - a)))), v * v * (3 - 2 * v));

/* what lies behind everything: ridges, mist and the lamps of villages across the valley. It has no distance (it is
   drawn first, around the camera) and it knows no fog. -x is the valley, +x the hill. k: how many lamps are lit */
export function backdrop() {
  const m = new THREE.ShaderMaterial({
    uniforms: { k: { value: 1 } },
    depthTest: false,
    depthWrite: false,
    fog: false,
    side: 2,
    vertexShader: `varying vec3 d; void main(){ d=position; vec4 p=viewMatrix*vec4(mat3(modelMatrix)*position+cameraPosition,1.);
      gl_Position=projectionMatrix*p; }`,
    fragmentShader: `varying vec3 d; uniform float k;
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p),f=fract(p); f*=f*(3.-2.*f);
        return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); }
      float r(float a,float s){ return n(vec2(a*2.3+s,s))*.6+n(vec2(a*6.1+s,s+4.))*.27+n(vec2(a*17.+s,s+9.))*.13; }
      void main(){ vec3 q=normalize(d); float a=atan(q.z,-q.x),e=asin(clamp(q.y,-1.,1.)),up=smoothstep(1.15,1.95,abs(a));
        vec3 sky=vec3(.0033,.0065,.016), c=sky+vec3(.0095,.0155,.028)*exp(-max(e,0.)*4.2)*(1.-up*.75)*(.6+.7*n(vec2(a*2.,e*9.)));
        float w=.0022, f1=.13+.24*r(a,3.)+.05*up, f2=.02+.2*r(a,17.)+.13*up,
          t=abs(fract(a*61.)-.5)*.022*h(vec2(floor(a*61.),2.))+.012*n(vec2(a*140.,1.)), f3=mix(-.1+.12*r(a,31.),.2+.2*r(a,37.),up)+t;
        c=mix(c,vec3(.0036,.0066,.0142),smoothstep(w,-w,e-f1));
        c=mix(c,vec3(.0021,.0042,.0094),smoothstep(w,-w,e-f2));
        // the mist lies in the bottom, and fields are cut into the slope across the valley
        float low=smoothstep(f2,-.32,e); c+=vec3(.0022,.004,.0082)*low*(.35+1.1*n(vec2(a*3.,e*16.)))*(1.-up);
        c*=1.-.3*smoothstep(.25,.0,abs(fract(e*34.+n(vec2(a*5.,3.))*2.)-.5))*low*(1.-up);
        c=mix(c,vec3(.0009,.0019,.0042),smoothstep(w,-w,e-f3));
        for(int j=0;j<2;j++){ float s=j<1?64.:97.; vec2 p=vec2(a,e)*s,i=floor(p); float g=h(i+float(j)*7.),v=n(vec2(a*4.+float(j)*5.,e*9.+2.));
          float on=step(.885,g)*step(.59,v)*step(e,min(f1-.06,.075))*step(f3+.012,e)*(1.-up);
          c+=on*smoothstep(.17,.05,length(fract(p)-.3-.4*vec2(h(i+3.),h(i+5.))))*(h(i+8.)>.2?vec3(1.,.56,.2):vec3(.6,.75,.8))*(.25+.75*h(i+11.))*k; }
        gl_FragColor=vec4(c,1.); }`,
  });
  const o = new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), m);
  o.frustumCulled = false;
  o.renderOrder = -20;
  o.layers.set(1); // not in the puddles
  return o;
}

/* fields cut into the slope below the road, down into the dark */
export const below = (x, z) => {
  const t = -3.35 - x,
    s = (t - 0.4) / (3.6 + 1.2 * noise(z * 0.05 + 30, 3)) + 0.7 * noise(z * 0.09 + 50, t * 0.05 + 7),
    k = floor(s);
  return -3.1 - 1.75 * (k + smooth(0.78, 1, s - k)) - 0.25 * noise(x * 0.8 + 90, z * 0.8 + 90);
};
/* and the hill above it */
export const above = (x, z) => {
  const t = max(0, x - 12.4),
    s = t / (3 + noise(z * 0.07 + 20, 9)),
    k = floor(s);
  return 1.3 + 0.2 * noise(x + 40, z + 140) + (t ? 1.9 * (k + smooth(0.6, 1, s - k)) : 0);
};
export function ground(f, x0, x1, z0, z1, m, X0, sx = 0.6, sz = 1.6) {
  const a = Math.ceil((x1 - x0) / sx),
    b = Math.ceil((z1 - z0) / sz),
    g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, a, b).rotateX(-PI / 2),
    p = g.attributes.position,
    u = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + (x0 + x1) / 2,
      z = p.getZ(i) + (z0 + z1) / 2,
      y = f(x, z);
    p.setXYZ(i, x + X0, y, z);
    u.setXY(i, (x + y) / 3, z / 3);
  }
  g.computeVertexNormals();
  const o = new THREE.Mesh(g, m);
  o.receiveShadow = true;
  return o;
}

/* an old jeep with a canvas top, mud up to the bonnet. Of a jeep at night you see the lamps, and then it is past */
export function jeep(signs, mudMap) {
  const root = new THREE.Group(),
    K = kit(),
    paint = std(0x2b2f22, 0.82, { map: mudMap }),
    mud = std(0x5a4632, 0.97, { map: mudMap }),
    canvas = std(0x262219, 1),
    black = std(0x08080a, 0.9),
    glass = std(0x05070a, 0.12),
    iron = std(0x1b1a18, 0.7, { metalness: 0.5 });
  // tub, bonnet, grille with seven slots, flat wings
  K.box(paint, 1.42, 0.5, 1.75, 0, 0.83, -0.78);
  K.box(paint, 1.46, 0.05, 1.8, 0, 1.09, -0.78);
  K.box(paint, 1.02, 0.42, 1.22, 0, 0.9, 0.76, 0.05);
  K.box(paint, 0.94, 0.05, 1.2, 0, 1.12, 0.75, 0.06);
  K.box(iron, 1.06, 0.5, 0.06, 0, 0.84, 1.4);
  for (let i = 0; i < 7; i++) K.box(black, 0.05, 0.34, 0.03, (i - 3) * 0.085, 0.86, 1.425);
  for (const s of [-1, 1]) {
    K.box(paint, 0.34, 0.05, 1.05, s * 0.66, 0.86, 1.02, 0.06);
    K.box(mud, 0.33, 0.05, 0.42, s * 0.66, 0.68, 0.37, -0.95);
    K.box(mud, 0.03, 0.26, 0.9, s * 0.72, 0.64, -0.2);
    K.box(paint, 0.3, 0.05, 0.95, s * 0.72, 0.86, -1.05);
    K.box(iron, 0.05, 0.72, 0.05, s * 0.66, 1.45, 0.13, -0.12);
    K.box(iron, 0.05, 0.75, 0.05, s * 0.68, 1.45, -1.6);
    K.box(iron, 0.14, 0.1, 0.03, s * 0.86, 1.32, 0.18);
    K.turn(iron, [[0.11, 0], [0.125, 0.02], [0.105, 0.05]], 0, 0, 0).rotateX(PI / 2).translate(s * 0.39, 0.93, 1.43); // prettier-ignore
  }
  for (const y of [1.14, 1.78]) K.box(iron, 1.36, 0.05, 0.05, 0, y, 0.17 - (y - 1.14) * 0.13);
  K.box(iron, 0.04, 0.62, 0.04, 0, 1.46, 0.13, -0.12);
  K.box(glass, 1.28, 0.6, 0.015, 0, 1.46, 0.13, -0.12);
  // the canvas sags between its hoops
  {
    const g = new THREE.PlaneGeometry(1.52, 1.95, 12, 16).rotateX(-PI / 2),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) / 0.76,
        z = p.getZ(i);
      p.setY(i, 1.86 - 0.13 * x ** 4 - 0.035 * abs(sin(z * 4.8)) + 0.012 * sin(x * 9 + z * 5));
    }
    g.computeVertexNormals();
    canvas.side = 2;
    K.put(canvas, g.translate(0, 0, -0.77));
    for (const s of [-1, 1]) K.box(canvas, 0.02, 0.66, 0.85, s * 0.74, 1.43, -1.28);
    K.box(canvas, 1.45, 0.68, 0.02, 0, 1.43, -1.72);
  }
  K.disc(black, 0.34, 0.2, 0, 1.0, -1.83, 'z');
  for (const z of [1.62, -1.78]) K.box(iron, 1.5, 0.13, 0.07, 0, 0.52, z);
  K.box(black, 1.0, 0.16, 3.1, 0, 0.5, -0.1);
  K.box(mud, 1.43, 0.14, 1.77, 0, 0.62, -0.78);
  root.add(K.done());
  const plate = new THREE.Mesh(board(0.42, 0.105, [512, 896, 256, 64]), signs);
  plate.position.set(0, 0.52, 1.665);
  root.add(plate);
  const wheels = [];
  for (const x of [-0.64, 0.64])
    for (const z of [-1.05, 1.05]) {
      const w = kit(),
        q = new THREE.Group();
      w.disc(black, 0.36, 0.2, 0, 0, 0);
      w.disc(mud, 0.2, 0.215, 0, 0, 0);
      for (let i = 0; i < 14; i++) w.box(mud, 0.22, 0.06, 0.05, 0, cos(i * 0.449) * 0.355, sin(i * 0.449) * 0.355, i * 0.449); // prettier-ignore
      q.add(w.done());
      q.position.set(x, 0.37, z);
      root.add(q);
      wheels.push(q);
    }
  const eye = new THREE.MeshBasicMaterial({ color: new THREE.Color(11, 7.6, 3.6) }),
    tail = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 0.1, 0.05) }),
    beam = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: 2,
      vertexShader:
        'varying float h;void main(){h=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying float h;void main(){gl_FragColor=vec4(vec3(1.,.78,.46)*h*h*.15,1.);}',
    }),
    // seen from far away through rain, two lamps are two stars
    star = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader:
        'varying vec2 u;void main(){u=uv*2.-1.;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);p.xy+=position.xy*(.5-.018*p.z);p.z+=.3;gl_Position=projectionMatrix*p;}',
      fragmentShader:
        'varying vec2 u;void main(){float r=max(0.,1.-length(u));gl_FragColor=vec4(vec3(1.,.74,.4)*(r*r*r*1.3),1.);}',
    });
  for (const s of [-1, 1]) {
    const a = new THREE.Mesh(new THREE.SphereGeometry(0.095, 20, 12).scale(1, 1, 0.4), eye),
      b = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 8), tail),
      c = new THREE.Mesh(
        new THREE.ConeGeometry(1.1, 9, 24, 1, true).rotateX(-PI / 2).translate(0, 0, 4.6),
        beam,
      ),
      f = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), star);
    a.position.set(s * 0.39, 0.93, 1.46);
    b.position.set(s * 0.62, 0.72, -1.7);
    c.position.copy(a.position);
    f.position.set(s * 0.39, 0.93, 1.55);
    c.layers.set(1);
    f.layers.set(1);
    root.add(a, b, c, f);
  }
  root.visible = false;
  return { root, wheels };
}

/* an oil drum that has stood in the rain for thirty years. Its lid lies loose on it */
export function drum(rust) {
  const prof = [[0, 0.02], [0.285, 0.02], [0.295, 0], [0.297, 0.03], [0.285, 0.05], [0.285, 0.28], [0.3, 0.3], [0.285, 0.32], [0.285, 0.56], [0.3, 0.58], [0.285, 0.6], [0.285, 0.85], [0.298, 0.87], [0.298, 0.885], [0.27, 0.88]], // prettier-ignore
    g = new THREE.LatheGeometry(
      prof.map((p) => new THREE.Vector2(...p)),
      36,
    ),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      d =
        1 -
        0.09 * smooth(0.55, 0.8, noise(Math.atan2(x, z) * 1.5 + 30, y * 4 + 12)) * sin(min(1, y / 0.88) * PI);
    p.setXYZ(i, x * d, y, z * d);
  }
  g.computeVertexNormals();
  const l = new THREE.LatheGeometry(
      [[0.308, -0.035], [0.31, 0], [0.285, 0.006], [0.28, -0.008], [0.1, -0.004], [0, -0.006]].map((p) => new THREE.Vector2(...p)), // prettier-ignore
      36,
    ),
    q = l.attributes.position;
  for (let i = 0; i < q.count; i++)
    q.setY(i, q.getY(i) + 0.012 * sin(q.getX(i) * 9 + 1) * cos(q.getZ(i) * 7));
  l.computeVertexNormals();
  const o = new THREE.Mesh(g, rust),
    lid = new THREE.Mesh(l, rust);
  for (const k of [o, lid]) k.castShadow = k.receiveShadow = true;
  return { o, lid };
}

/* firewood for the winter, ends to the road, under a bent sheet of tin with stones on it. Length along z */
export function firewood(bark, wood, tin, stone, L = 1.5) {
  const K = kit(),
    rnd = (n) => (((sin(n * 91.7) * 43758.5453) % 1) + 1) % 1;
  for (let r = 0, n = 0, y = 0.07; r < 6; r++, y += 0.125)
    for (let z = -L / 2 + (r % 2) * 0.07 + 0.06; z < L / 2 - r * 0.02; n++) {
      const R = 0.05 + rnd(n) * 0.028,
        l = 0.62 + rnd(n * 3) * 0.2,
        x = (rnd(n * 5) - 0.5) * 0.1,
        c = n % 3 ? 9 : 3 + (n % 2), // split logs have corners
        a = rnd(n * 7) * 6,
        tilt = (rnd(n * 11) - 0.5) * 0.09;
      const g = (q, m) => K.put(m, q.rotateY(tilt).translate(x, y, z));
      g(new THREE.CylinderGeometry(R, R * 1.06, l, c, 1, true).rotateY(a).rotateZ(PI / 2), bark);
      for (const s of [-1, 1]) g(new THREE.CircleGeometry(s > 0 ? R : R * 1.06, c).rotateY((s * PI) / 2).translate((s * l) / 2, 0, 0), wood); // prettier-ignore
      z += R * 2 + 0.012;
    }
  const t = new THREE.PlaneGeometry(0.95, L + 0.25, 4, 60).rotateX(-PI / 2),
    p = t.attributes.position;
  for (let i = 0; i < p.count; i++)
    p.setY(
      i,
      0.86 + 0.014 * sin(p.getZ(i) * 60) - 0.12 * p.getX(i) + 0.05 * sin(p.getZ(i) * 2 + 1) * p.getX(i),
    );
  t.computeVertexNormals();
  K.put(tin, t);
  for (const [x, z, r] of [[0.2, -0.5, 0.11], [-0.2, 0.1, 0.09], [0.25, 0.55, 0.12]]) K.ball(stone, r, x, 0.9 - 0.12 * x, z, 1.2, 0.6, 1); // prettier-ignore
  return K.done();
}
