# FruitArea

Et 3D-spil i **Frutiger Aero**-stil: blanke bobler, klar himmel, vand og frisk grøn natur.

Du starter midt i en stor glasby med gadenet, karréer og bygninger med luft imellem. Der kører biler i gaderne og en monorail rundt om byen, og der er busstoppesteder, reklameskærme, frugtboder, en park med sø og løbesti og tårne med grønne tagterrasser og gangbroer.

Du kan gå ind i fire bygninger: **Boblemallen** (butikker, isbar, food court, akvarie-globus med fisk, balkon og frugtbod), **Café Dråben** (borde, disk og terrasse), kontortårnet **Lysets Hus** (reception, kontorpladser og elevatorer) og lejlighedshuset **Boblehusene** (stue med tv, køkken med spisebord, soveværelse og spillerum med arkademaskine).

To busser kører en rundtur gennem byen og ud til **stranden** øst for byen, og monorail-toget holder ved fire stationer. Ved stranden er der palmer, liggestole, en mole med glaspavillon, klart vand med fisk og vandmænd, vindmøller og en regnbue.

NPC'erne har et hverdagsliv: de shopper, køber kakao, is og frugt og sætter sig og spiser, kigger i telefonen, mødes og snakker sammen, arbejder, venter på bussen og toget, jogger i parken, ser tv, laver mad, sover og spiller derhjemme, og ligger i liggestole og bader ved stranden. Kommer du tæt på, fortæller de, hvad de laver.

Uden for byen ligger bakkede enge med en flod og en bro. Find alle 40 frugter. Pilen øverst viser vej til den nærmeste.

Du kan selv gøre mange af de samme ting med **E**: hoppe på og af bussen og toget, sætte dig, lægge dig i en liggestol, købe og spise eller drikke. På dybt vand svømmer du.

Tip: Tilføj `#mall`, `#cafe`, `#kontor`, `#lejlighed` eller `#strand` til adressen for at starte et af de steder.

## Styring

- Gå: WASD eller piletaster
- Løb: Shift
- Hop: mellemrum
- Gør ting (hop på bus/tog, sæt dig, køb, spis): E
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
