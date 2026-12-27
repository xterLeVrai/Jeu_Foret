// Niveau 2 : Le moulin des canetons. Un étang d'automne, un ruisseau et sa roue de moulin.
// Deux passages sur l'eau : le long ponton de l'étang (par les îlots) et le pont du moulin.
LEVELS.push({
    id: 2,
    nom: 'Le moulin des canetons',
    resume: 'Ramène les 6 canetons au nid, 3 à la file au maximum.',
    consigne: 'Approche-toi des canetons : ils te suivent jusqu’au nid !',
    regle: 'canetons',
    but: 6,
    lumiere: 'soir',
    graine: 23,
    depart: [846, 462],
    refuge: { nom: 'nid', x: 930, y: 388, enseigne: 'canard' },
    batiments: [['moulin', 1196, 318]],
    chemins: [
        [24, [[0, 300], [180, 330], [380, 420], [560, 440], [700, 462]]],
        [24, [[700, 462], [820, 470], [940, 474], [1040, 452], [1130, 392], [1180, 366], [1290, 388], [1420, 392], [1600, 440]]],
        [18, [[1178, 322], [1180, 366]]],
        [22, [[1076, 1060], [1080, 1120], [1000, 1200]]],
        [18, [[380, 420], [330, 600], [262, 760], [250, 900], [330, 1030], [520, 1080], [760, 1096], [1080, 1106]]],
        [16, [[1420, 392], [1510, 560], [1540, 760], [1500, 980], [1330, 1080], [1080, 1112]]]
    ],
    eau: (x, y) => {
        let m = -99;
        for (const e of [[850, 700, 370, 185], [1210, 830, 230, 165], [560, 840, 225, 130], [1310, 590, 130, 120]]) {
            m = Math.max(m, (1 - Math.hypot((x - e[0]) / e[2], (y - e[1]) / e[3])) * Math.min(e[2], e[3]));
        }
        for (const e of [[720, 698, 92, 50], [1076, 750, 100, 58], [430, 850, 50, 26]]) {
            m = Math.min(m, (Math.hypot((x - e[0]) / e[2], (y - e[1]) / e[3]) - 1) * Math.min(e[2], e[3]));
        }
        // ruisseau du moulin
        const stream = [[1318, 0], [1296, 130], [1290, 300], [1294, 420], [1310, 520]];
        let d = 999;
        if (y < 540 && x > 1200) for (let i = 0; i < stream.length - 1; i++) d = Math.min(d, segmentDistance(x, y, stream[i], stream[i + 1]));
        m = Math.max(m, 34 - d);
        return m + (noise2(x / 38, y / 32) - 0.5) * (d < 60 ? 10 : 24);
    },
    ponts: [[680, 478, 80, 190, true], [784, 660, 214, 78, false], [1036, 786, 80, 262, true], [1232, 346, 118, 84, false]],
    degage: [],
    foret: (x, y) => clampTo((Math.hypot((x - 830) / 640, (y - 660) / 430) - 0.94) * 2.6, 0, 1) * 0.8 + clampTo((noise2(x / 150 + 8, y / 150 + 2) - 0.6) * 2, 0, 0.4),
    arbres: [['saule', 0.2], ['dore', 0.32], ['roux', 0.18], ['sapin', 0.1], ['buissonDore', 0.2]],
    maxArbres: 120,
    ecart: 74,
    objets: [
        ['saule', 604, 424], ['dore', 1080, 330], ['roux', 505, 372], ['buissonDore', 780, 420], ['dore', 770, 344], ['tonneau', 1096, 340], ['foin', 1068, 356],
        ['buissonDore', 660, 712], ['saule', 1130, 752], ['rocher', 1040, 786], ['saule', 1452, 640], ['roux', 1440, 300], ['saule', 380, 950], ['dore', 900, 1010],
        ['buissonDore', 1400, 480]
    ],
    // Les canetons se cachent dans 6 de ces endroits ; le premier est toujours choisi.
    cachettes: [[712, 690], [1086, 730], [1470, 330], [1500, 720], [1260, 1096], [700, 1060], [300, 960], [250, 640], [300, 350], [900, 1110]],
    sol: ramp('#25493a #35603c #4f7a3a #748f3d #a2a043 #ceb74e #f0d46c'),
    terre: ramp('#5a3a28 #7a5232 #9a6c40 #b88850 #d6a868'),
    eauTeintes: ramp('#1a4a5c #246472 #398083 #679c8a #bfa673 #f4bf74 #ffe2a2'),
    berge: ramp('#2e2420 #4b3828 #6d5233 #94754a'),
    clarte: 0.62,
    dore: true,
    fleurs: ['#fff3cf', '#ff9f5a', '#e86a7a', '#c99bff'],
    champignons: 0.6,
    vegetation: { roseaux: true, nenuphars: true }
});
