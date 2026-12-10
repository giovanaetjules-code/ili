/*
 * La Cybercité (côté jeu) : on y arrive par la Main de Dieu, on en repart par la Borne de retour (place centrale, vers le lobby).
 * Les distributeurs et hologrammes de marques inventées répondent par un petit texte (événement 'say', côté hôte).
 * « Elle » : la femme du rêve (avatar dessiné par le joueur) est la seule présence de la ville. Trois rencontres, à trois endroits ;
 * ensuite elle reste sur la place et dit une phrase différente à chaque fois. Avancement : state.progress.flags.love (0 à 3).
 */
(function (I) {
  const K = function () { return I.CYBER; };
  const SC = function (id, lines) { if (I.STORY && I.STORY.SCENES) I.STORY.SCENES[id] = { id: id, lines: lines }; };
  SC('cy_love0', [
    'n|Au pied du globe, entre deux écrans géants qui hurlent leurs slogans à personne, quelqu’un se tient debout sous la pluie. Quelqu’un de vrai.',
    'femme|Tu es venu. Je commençais à croire que je t’avais inventé.',
    'joueur|C’est toi… la femme du rêve. Je t’ai dessinée de mémoire, et tu es là.',
    'femme|Peut-être que c’est toi qui m’as dessinée, et peut-être que c’est la ville qui nous a rêvés ensemble. Je n’ai pas la réponse.',
    'femme|Regarde-la. Trois cents tours allumées, des pubs pour des choses que plus personne ne peut acheter. Et moi, toute seule, à attendre.',
    'joueur|Tu attendais quoi ?',
    'femme|Que quelqu’un me regarde comme tu viens de le faire. Marche un peu avec moi : je te retrouve devant l’écran, plus loin.',
  ]);
  SC('cy_love1', [
    'n|Devant l’immense écran de façade, les pubs défilent et colorent son visage de rouge, de bleu, de blanc.',
    'femme|Tu vois ces marques ? KOLAX, AMAZZON, POMMETECH… Elles me promettent le bonheur toutes les neuf secondes. Je les connais par cœur.',
    'femme|C’est drôle : le jour où je t’ai rêvé, plus aucune ne m’a donné envie de rien.',
    'joueur|Moi, avant, je courais pour ne pas penser. À mon frère, à l’île, à tout ce qui a brûlé.',
    'femme|Alors reste ici, juste un peu. Les villes se taisent quand on les regarde ensemble.',
    'n|Vous restez là, côte à côte, sans rien dire, pendant que la pluie tombe dans le reflet des écrans.',
    'femme|Viens. Il y a un dernier endroit que je voulais te montrer : la borne verte, près de la place.',
  ]);
  SC('cy_love2', [
    'n|Près de la Borne de retour, un halo vert tremble dans les flaques.',
    'femme|C’est par là que tu repars, n’est-ce pas ? Vers ton monde, vers ceux qui comptent sur toi.',
    'joueur|Je reviendrai. La Main de Dieu sait où te trouver, et moi aussi maintenant.',
    'femme|Alors je n’ai pas peur. Je resterai sur la place, sous le globe, et je laisserai la ville allumée pour toi.',
    'n|Elle te prend la main, un instant, comme si c’était la chose la plus simple du monde.',
    'femme|Va. Et reviens-moi.',
  ]);
  const AFTER = [
    ['femme|Tu as vu ? Ce soir, la pluie fait presque de la musique sur les écrans.'],
    ['femme|J’ai compté les marques pendant ton absence. Douze. Aucune ne m’a manqué autant que toi.'],
    ['femme|Raconte-moi ton monde : les arbres, le vent, les gens. Ici, il n’y a que de la lumière.'],
    ['femme|Un jour, on trouvera comment sortir d’ici ensemble. En attendant, la ville est à nous.'],
  ];
  AFTER.forEach(function (l, i) { SC('cy_love_x' + i, l); });

  /** E sur un distributeur ou un hologramme : la marque (o.k) dit sa publicité ; sur « elle » : la rencontre. */
  function talk(state, p, o, ev) {
    if (o.type === 'cy_her') return meet(state, p, o, ev);
    const B = K().BRANDS, n = B.length, b = B[((o.k | 0) % n + n) % n];
    p.stats.cyberAds = (p.stats.cyberAds | 0) + 1;
    ev.push({ type: 'say', pid: p.id, title: b.name, text: b.say });
  }
  function meet(state, p, o, ev) {
    const f = state.progress.flags, lv = f.love | 0, cur = lv >= 3 ? 0 : lv; if (o.stage !== cur) return;
    const sg = I.saga && I.saga.st && I.saga.st(state), extra = sg && sg.woman ? { woman: sg.woman } : {};
    if (lv < 3) { f.love = lv + 1; ev.push(Object.assign({ type: 'scene', id: 'cy_love' + lv, who: [p.id] }, extra)); if (lv === 2) p.stats.cyberLove = 1; }
    else { f.lovet = (f.lovet | 0) + 1; ev.push(Object.assign({ type: 'scene', id: 'cy_love_x' + (f.lovet % AFTER.length), who: [p.id] }, extra)); }
  }
  /** E sur la Borne de retour : retour au lobby. */
  function exit(state, p, ev) {
    ev.push({ type: 'msg', pid: p.id, text: K().BACK });
    I.dimension.go(state, p, 'lobby', ev);
  }
  I.cyber = { talk: talk, exit: exit };
})((window.Iles = window.Iles || {}));
