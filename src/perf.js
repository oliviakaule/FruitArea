// Ydelse: billigere materialer, frosne stillestående objekter og grafikkvalitet (høj/lav).

// Gennemsigtighed via "transmission" kræver en ekstra rendering af hele scenen hvert billede.
// Vi bruger almindelig gennemsigtighed i stedet, som ser næsten ens ud for bobler og glas.
export function cheapenMaterials(scene) {
  scene.traverse((o) => {
    const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    for (const m of mats) {
      if (m.transmission > 0) {
        m.transmission = 0; m.transparent = true; m.depthWrite = false;
        m.opacity = Math.min(m.opacity ?? 1, 0.28);
        m.needsUpdate = true;
      }
    }
  });
}

// Objekter der aldrig flytter sig får ikke genberegnet deres matricer hvert billede.
export function freezeStatic(scene) {
  scene.updateMatrixWorld(true);
  const visit = (o) => {
    if (o.userData.dyn || o.isLight || o.isCamera) return;
    o.matrixAutoUpdate = false;
    o.matrixWorldAutoUpdate = false;
    o.children.forEach(visit);
  };
  scene.children.forEach(visit);
}

const KEY = 'fruitarea-grafik';
export function loadQuality() {
  try { return localStorage.getItem(KEY); } catch { return null; }
}
export function saveQuality(q) {
  try { localStorage.setItem(KEY, q); } catch { /* ingen lagring */ }
}
