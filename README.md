# FruitArea

Et 3D-spil i **Frutiger Aero**-stil: blanke bobler, klar himmel, vand og frisk grøn natur.

Du starter midt i en stor glasby med gadenet, karréer og bygninger med luft imellem. Der kører biler i gaderne og en monorail rundt om byen, og der er busstoppesteder, reklameskærme, frugtboder, en park med sø og løbesti og tårne med grønne tagterrasser og gangbroer.

Du kan gå ind i fire bygninger: **Boblemallen** (butikker, isbar, food court, akvarie-globus med fisk, balkon og frugtbod), **Café Dråben** (borde, disk og terrasse), kontortårnet **Lysets Hus** (reception, kontorpladser og elevatorer) og lejlighedshuset **Boblehusene** (stue med tv, køkken med spisebord, soveværelse og spillerum med arkademaskine).

To busser kører en rundtur gennem byen og ud til **stranden** øst for byen, og monorail-toget holder ved fire stationer. Ved stranden er der palmer, liggestole, en mole med glaspavillon, klart vand med fisk og vandmænd, vindmøller og en regnbue.

NPC'erne har et hverdagsliv: de shopper, køber kakao, is og frugt og sætter sig og spiser, kigger i telefonen, mødes og snakker sammen, arbejder, venter på bussen og toget, jogger i parken, ser tv, laver mad, sover og spiller derhjemme, og ligger i liggestole og bader ved stranden. Kommer du tæt på, fortæller de, hvad de laver.

Uden for byen ligger bakkede enge med en flod og en bro. Find alle 40 frugter. Pilen øverst viser vej til den nærmeste.

Alle bygninger bruges til noget: Hotel Boblen, Biblioteket, Skolen, Biografen og boligerne Himmelhuset, Havehuset og Boblehusene, hvor alle NPC'erne bor. I **Madgaden** ligger seks madboder (pizza, bageri, sushi, juice, burger og nudler) med personale bag disken, og der står også personale i caféen og mallens butikker. To tog kører rundt, og stationerne har venteplads, bænke og afgangstavle. En gang imellem regner det; vejret står øverst på skærmen, og NPC'erne finder paraplyen frem.

Du har dit **eget hus** i den vestlige del af byen, som du låser op med din nøgle, og din egen bil holder ude foran. Der står også biler ved kontoret og ved stranden, som du kan køre.

Der er **dag og nat** med et ur øverst: om natten tænder gadelygterne, der kommer lys i vinduerne, og stjernerne kommer frem. Parkpassere vander blomsterbedene, og en gadefejer holder pladsen ren. Lejlighedstårnene Himmelhuset og Havehuset har lobby med reception og elevatorer, og du har din egen lejlighed på 10. sal i Himmelhuset.

**Penge:** tjen penge som gartner (ved skuret i parken), pizzabud (ved Pizzeria Boble) eller ved et skrivebord på kontoret. Brug pengene på mad, eller byg dit **drømmehus** på byggegrunden ved vejen til stranden i tre trin. Penge og byggeri bliver gemt i browseren.

Du kan selv gøre mange af de samme ting med **E**: hoppe på og af bussen og toget, køre bil, låse dit hus op, sove i din seng, sætte dig, lægge dig i en liggestol, købe og spise eller drikke. På dybt vand svømmer du.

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
