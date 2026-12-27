// Niveau 3 : La veillée des trois lanternes. Nuit d'hiver, rivière gelée en raccourci facultatif.
LEVELS.push({
    id: 3,
    nom: 'La veillée des trois lanternes',
    resume: 'Allume les 3 lanternes, puis ramène les 6 animaux pour faire lever le jour. Prends ton temps.',
    consigne: 'Approche-toi d’une lanterne pour l’allumer !',
    regle: 'lanternes',
    but: 6,
    lumiere: 'nuit',
    graine: 41,
    depart: [662, 566],
    refuge: { nom: 'poulailler', x: 1022, y: 470, enseigne: 'poule' },
    batiments: [['chaumiereNeige', 655, 505]],
    chemins: [
        [24, [[622, 508], [640, 570], [720, 636], [850, 652], [980, 610], [1022, 540]]],
        [24, [[850, 652], [872, 720], [880, 800], [884, 900], [840, 1010], [700, 1200]]],
        [20, [[980, 612], [1130, 640], [1400, 570], [1600, 570]]],
        [18, [[650, 580], [500, 664], [250, 630], [0, 680]]]
    ],
    eau: (x, y) => 48 - Math.abs(y - (800 + Math.sin(x / 210) * 46 + Math.sin(x / 90) * 10)) + (noise2(x / 44, y / 40) - 0.5) * 20,
    glace: true,
    ponts: [[830, 736, 104, 134, true]],
    degage: [[560, 500, 560, 170]],
    foret: (x, y) => clampTo((Math.hypot((x - 820) / 560, (y - 560) / 330) - 0.84) * 2.0, 0, 1) * 0.75 + clampTo((noise2(x / 140 + 5, y / 140 + 9) - 0.6) * 1.6, 0, 0.35),
    arbres: [['sapinNeige', 0.74], ['feuilluNeige', 0.1], ['buissonNeige', 0.16]],
    maxArbres: 130,
    ecart: 74,
    objets: [
        ['sapinNeige', 800, 440], ['rocherNeige', 780, 560], ['buissonNeige', 540, 560], ['sapinNeige', 520, 470], ['sapinNeige', 1190, 470],
        ['tonneau', 764, 502], ['foin', 1132, 474], ['rocherNeige', 700, 960], ['buissonNeige', 1010, 940]
    ],
    lanternes: [[500, 650], [1130, 618], [930, 985]],
    lumieres: [[640, 470, 110], [676, 486, 90], [1022, 450, 85]],
    sol: ramp('#5a6eae #7890cc #98b0e2 #b6ccf2 #cfe0fb #e6f0ff #fbfdff'),
    terre: ramp('#5d5f8c #7577a2 #8f92b9 #a9aecf #c3cae4'),
    eauTeintes: ramp('#2a549a #3a70b4 #5590c8 #7db2dc #a8d2ee #d8effb'),
    berge: ramp('#3c4a86 #5166a4 #7388c4 #b9cdf0'),
    clarte: 0.66,
    neige: true,
    fleurs: [],
    champignons: 0,
    vegetation: { roseaux: true }
});
