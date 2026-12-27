// Niveau 1 : la course du matin. Toutes les positions sont en pixels du monde (1600 x 1200).
// Un objet est repéré par le milieu de sa base ; l'eau est une fonction : positive = mouillé.
const LEVELS = [];

LEVELS.push({
    id: 1,
    nom: 'La clairière au matin',
    resume: 'Rapporte des animaux au poulailler et atteins 30 points.',
    consigne: 'Ramène les animaux au poulailler : 30 points pour gagner !',
    regle: 'course',
    but: 30,
    lumiere: 'matin',
    graine: 11,
    depart: [628, 540],
    refuge: { nom: 'poulailler', x: 890, y: 392, enseigne: 'poule' },
    batiments: [['chaumiere', 650, 480]],
    // [demi-largeur, points]
    chemins: [
        [32, [[618, 482], [622, 540], [605, 600], [562, 700], [550, 800], [555, 930], [555, 1010], [548, 1060], [500, 1120], [425, 1200]]],
        [28, [[630, 570], [690, 592], [760, 588], [850, 572], [1000, 536], [1100, 530], [1200, 566], [1230, 650], [1215, 770], [1180, 900], [1180, 1030], [1205, 1085], [1280, 1135], [1375, 1200]]],
        [24, [[890, 440], [887, 510], [872, 565]]],
        [16, [[470, 1140], [300, 1090], [150, 1080], [0, 1120]]],
        [15, [[1210, 570], [1360, 520], [1500, 430], [1600, 420]]],
        [14, [[560, 706], [420, 690], [250, 640], [0, 650]]]
    ],
    eau: (x, y) => 35 - Math.abs(y - 975 - Math.sin(x / 170) * 7) + (noise2(x / 46, y / 40) - 0.5) * 13,
    ponts: [[495, 924, 120, 102, true], [1120, 924, 120, 102, true]],
    degage: [[430, 250, 740, 560]],
    foret: (x, y) => {
        const d = Math.max(Math.abs(x - 800) - 390, Math.abs(y - 520) - 300);
        return clampTo(1 - d / -90, 0, 1) * 0.55 + clampTo((noise2(x / 170 + 3, y / 170) - 0.4) * 1.7, 0, 1) * 0.6;
    },
    arbres: [['sapin', 0.5], ['feuillu', 0.34], ['buisson', 0.16]],
    maxArbres: 150,
    ecart: 70,
    objets: [
        ['cloture', 505, 392, 3], ['foin', 754, 474], ['tonneau', 786, 478],
        ['feuillu', 452, 330], ['sapin', 742, 288], ['feuillu', 1040, 330], ['sapin', 1108, 402], ['buisson', 780, 330],
        ['saule', 385, 922], ['saule', 742, 924], ['saule', 960, 1112], ['saule', 1352, 918], ['saule', 250, 1100],
        ['buisson', 700, 700], ['rocher', 985, 690], ['buisson', 1010, 760], ['feuillu', 470, 640], ['feuillu', 860, 760], ['rocher', 660, 782]
    ],
    potager: [505, 442, 4, 4],
    sol: ramp('#0a4a30 #11683a #1b8240 #2f9c43 #4db64c #7ccc52 #aee068'),
    terre: ramp('#5a3620 #7c4e2c #986438 #b17d48 #c9985f'),
    eauTeintes: ramp('#12508a #186ba6 #2289bf #3aa8d4 #66c8e4 #a8e4f0'),
    berge: ramp('#3a2519 #5a3b25 #7a5535 #a2794c'),
    clarte: 0.72,
    fleurs: ['#fffdf2', '#ffd84d', '#6fa8ff', '#ff8fa8', '#d9a2ff'],
    champignons: 1,
    vegetation: { roseaux: true, nenuphars: true }
});
