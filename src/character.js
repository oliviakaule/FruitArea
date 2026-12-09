// Blanke gelé-figurer: rundt hoved og blød, klokkeformet krop. Bruges til spilleren og NPC'erne.
import * as THREE from 'three';

const bodyProfile = (() => {
  const pts = [];
  // fra bunden og op: bred, rund bund, der smalner ind mod halsen
  const ctrl = [[0.0, 0.0], [0.5, 0.0], [0.6, 0.06], [0.62, 0.2], [0.6, 0.45], [0.55, 0.65], [0.44, 0.82], [0.28, 0.93], [0.12, 0.98], [0.0, 1.0]];
  const curve = new THREE.SplineCurve(ctrl.map(([x, y]) => new THREE.Vector2(x, y)));
  curve.getPoints(20).forEach((p) => pts.push(new THREE.Vector2(Math.max(0.0001, p.x), p.y)));
  return pts;
})();
const bodyGeo = new THREE.LatheGeometry(bodyProfile, 28);
const headGeo = new THREE.SphereGeometry(0.42, 28, 18);
const shineGeo = new THREE.SphereGeometry(0.2, 12, 8);
const armGeo = new THREE.CapsuleGeometry(0.13, 0.35, 4, 8);
const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false });

const phoneGeo = new THREE.BoxGeometry(0.16, 0.03, 0.28);
const phoneMat = [0, 0, 0, 0, 0, 0].map((_, i) => new THREE.MeshStandardMaterial(i === 2 ? { color: 0x8fe0ff, emissive: 0x5fd3ff, emissiveIntensity: 1.2 } : { color: 0xe8f0f8, metalness: 0.6, roughness: 0.2 }));
const cupGeo = new THREE.CylinderGeometry(0.09, 0.07, 0.2, 12);
const cupMat = new THREE.MeshPhysicalMaterial({ color: 0x9be83a, roughness: 0.2, clearcoat: 1 });
const foodGeo = new THREE.SphereGeometry(0.11, 12, 8);
const foodMat = new THREE.MeshPhysicalMaterial({ color: 0xff3b3b, roughness: 0.15, clearcoat: 1 });
const coneGeo = new THREE.ConeGeometry(0.07, 0.22, 10); const coneMat = new THREE.MeshStandardMaterial({ color: 0xe8c07a });
const scoopGeo = new THREE.SphereGeometry(0.09, 12, 8); const scoopMat = new THREE.MeshPhysicalMaterial({ color: 0xff9ad0, roughness: 0.3, clearcoat: 0.5 });
const umbGeo = new THREE.SphereGeometry(0.85, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2.4);
const umbMats = [0x5fd3ff, 0xff8ac8, 0x9be83a, 0xffd21e, 0xa45cff].map((c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.15, clearcoat: 1, transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
const stickGeo = new THREE.CylinderGeometry(0.025, 0.025, 1.5, 6); const stickMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
const canGeo = new THREE.CylinderGeometry(0.13, 0.15, 0.28, 14); const canMat = new THREE.MeshPhysicalMaterial({ color: 0x37d43a, roughness: 0.2, clearcoat: 1 });
const spoutGeo = new THREE.CylinderGeometry(0.025, 0.035, 0.35, 8);
const broomStickGeo = new THREE.CylinderGeometry(0.025, 0.025, 1.4, 6); const broomMat = new THREE.MeshStandardMaterial({ color: 0xd9b07a });
const brushGeo = new THREE.ConeGeometry(0.18, 0.3, 10); const brushMat = new THREE.MeshStandardMaterial({ color: 0xffd21e });
const boxGeo = new THREE.BoxGeometry(0.5, 0.08, 0.5); const boxMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
export function holdItem(fig, name) { Object.entries(fig.userData.items).forEach(([k, m]) => { m.visible = k === name; }); }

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
  body.castShadow = head.castShadow = true;
  fig.add(body, head, bodyShine, ...arms);
  // ting i hånden: telefon, kop og mad (skjult indtil de bruges)
  const hand = new THREE.Group(); hand.position.set(0, -0.36, 0.08); arms[1].add(hand);
  const items = {
    phone: new THREE.Mesh(phoneGeo, phoneMat), cup: new THREE.Mesh(cupGeo, cupMat), food: new THREE.Mesh(foodGeo, foodMat), ice: new THREE.Group(),
  };
  items.phone.rotation.x = 0.4;
  const cone = new THREE.Mesh(coneGeo, coneMat); cone.rotation.x = Math.PI; const scoop = new THREE.Mesh(scoopGeo, scoopMat); scoop.position.y = 0.17;
  items.ice.add(cone, scoop);
  // vandkande og kost til parkpasserne, pizzaæske til pizzabudet
  items.can = new THREE.Group();
  const can = new THREE.Mesh(canGeo, canMat); const spout = new THREE.Mesh(spoutGeo, canMat); spout.rotation.x = 1.0; spout.position.set(0, 0.05, 0.2);
  items.can.add(can, spout); items.can.position.y = -0.1;
  items.broom = new THREE.Group();
  const bStick = new THREE.Mesh(broomStickGeo, broomMat); bStick.position.y = 0.2; const brush = new THREE.Mesh(brushGeo, brushMat); brush.position.y = -0.55;
  items.broom.add(bStick, brush);
  items.box = new THREE.Mesh(boxGeo, boxMat); items.box.position.set(0, 0, 0.15);
  Object.values(items).forEach((m) => { m.visible = false; hand.add(m); });
  // paraply til regnvejr (holdes over hovedet)
  const umbrella = new THREE.Group();
  const canopy = new THREE.Mesh(umbGeo, umbMats[Math.floor(Math.random() * umbMats.length)]); canopy.position.y = 2.35;
  const stick = new THREE.Mesh(stickGeo, stickMat); stick.position.y = 1.6;
  umbrella.add(canopy, stick); umbrella.position.set(0.55, 0, 0.15); umbrella.visible = false; fig.add(umbrella);
  fig.userData = { head, arms, items, umbrella, mat };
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
