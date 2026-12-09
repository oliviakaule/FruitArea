# FruitArea

Et 3D-spil i **Frutiger Aero**-stil: blanke bobler, klar himmel, vand og frisk grøn natur.

Du starter midt i en stor glasby med gadenet, karréer og bygninger med luft imellem. Der kører biler i gaderne og en monorail rundt om byen, og der er busstoppesteder, reklameskærme, frugtboder, en park med sø og løbesti og tårne med grønne tagterrasser og gangbroer.

Du kan gå ind i tre bygninger: **Boblemallen** (butikker, akvarie-globus med fisk, balkon og frugtbod), **Café Dråben** (borde, disk og terrasse) og kontortårnet **Lysets Hus** (reception, kontorpladser og elevatorer).

NPC'erne har et hverdagsliv: de shopper, sidder på bænke og på café, arbejder, venter på bussen, jogger i parken, snakker sammen og kigger på springvandet og fiskene. Kommer du tæt på, fortæller de, hvad de laver.

Uden for byen ligger bakkede enge med en flod og en bro. Find alle 40 frugter. Pilen øverst viser vej til den nærmeste.

Tip: Tilføj `#mall`, `#cafe` eller `#kontor` til adressen for at starte inde i en bygning.

## Styring

- Gå: WASD eller piletaster
- Løb: Shift
- Hop: mellemrum
- Kamera: træk med musen, zoom med musehjulet
- På telefon/tablet: knapperne nederst på skærmen
- Grafik: knappen øverst til højre skifter mellem høj og lav grafik. Spillet skifter selv til lav, hvis det kører langsomt.

## Kom i gang

Kræver [Node.js](https://nodejs.org/) (version 20 eller nyere).

```bash
npm install
npm run dev
```

Åbn derefter adressen der vises i terminalen (normalt http://localhost:5173).

## Teknologi

- [three.js](https://threejs.org/) til 3D-grafik i browseren
- [Vite](https://vite.dev/) som udviklingsserver og build-værktøj
