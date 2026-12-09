// Blanke gelé-figurer: rundt hoved og blød, klokkeformet krop. Bruges til spilleren og NPC'erne.
import * as THREE from 'three';

const bodyProfile = (() => {
  const pts = [];
  // fra bunden og op: bred, rund bund, der smalner ind mod halsen
  const ctrl = [[0.0, 0.0], [0.5, 0.0], [0.6, 0.06], [0.62, 0.2], [0.6, 0.45], [0.55, 0.65], [0.44, 0.82], [0.28, 0.93], [0.12, 0.98], [0.0, 1.0]];
  const curve = new THREE.SplineCurve(ctrl.map(([x, y]) => new THREE.Vector2(x, y)));
  curve.getPoints(40).forEach((p) => pts.push(new THREE.Vector2(Math.max(0.0001, p.x), p.y)));
  return pts;
})();
const bodyGeo = new THREE.LatheGeometry(bodyProfile, 48);
const headGeo = new THREE.SphereGeometry(0.42, 48, 32);
const shineGeo = new THREE.SphereGeometry(0.2, 24, 12);
const armGeo = new THREE.CapsuleGeometry(0.13, 0.35, 6, 12);
const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false });

export function makeFigure(color) {
  const c = new THREE.Color(color);
  const mat = new THREE.MeshPhysicalMaterial({
    color: c, emissive: c.clone().multiplyScalar(0.18), roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.03,
    sheen: 0.4, sheenColor: c.clone().lerp(new THREE.Color(0xffffff), 0.3), iridescence: 0.15, envMapIntensity: 1.1, side: THREE.DoubleSide,
  });
  const fig = new THREE.Group();
  const body = new THREE.Mesh(bodyGeo, mat);
  body.scale.set(1, 1.05, 0.85);
  const head = new THREE.Mesh(headGeo, mat);
  head.position.y = 1.42;
  const headShine = new THREE.Mesh(shineGeo, shineMat);
  headShine.scale.set(1.1, 0.45, 0.8); headShine.position.set(-0.05, 0.25, 0.12);
  head.add(headShine);
  const bodyShine = new THREE.Mesh(shineGeo, shineMat);
  bodyShine.scale.set(1.6, 0.35, 0.9); bodyShine.position.set(0, 0.78, 0.22);
  const arms = [-1, 1].map((s) => {
    const a = new THREE.Mesh(armGeo, mat);
    a.position.set(s * 0.6, 0.52, 0); a.rotation.z = s * 0.25;
    return a;
  });
  [body, head, ...arms].forEach((m) => { m.castShadow = true; });
  fig.add(body, head, bodyShine, ...arms);
  fig.userData = { head, arms };
  return fig;
}

// Gå-animation: hop i trinene, svaj og arme der svinger
export function animateFigure(fig, t, speed) {
  const { head, arms } = fig.userData;
  const walking = speed > 0.4;
  const f = walking ? Math.min(1, speed / 6) : 0;
  fig.position.y = walking ? Math.abs(Math.sin(t * 8)) * 0.12 * (0.5 + f) : Math.sin(t * 2) * 0.02;
  fig.rotation.z = walking ? Math.sin(t * 8) * 0.06 : 0;
  head.position.y = 1.42 + (walking ? 0 : Math.sin(t * 2 + 1) * 0.02);
  arms[0].rotation.x = walking ? Math.sin(t * 8) * 0.7 : 0;
  arms[1].rotation.x = walking ? -Math.sin(t * 8) * 0.7 : 0;
}
