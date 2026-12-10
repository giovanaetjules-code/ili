/*
 * Artefacts de gardien : butin unique d'un boss de donjon, effet passif tant qu'il est dans le sac (données : content/dungeon-data.js, ART).
 * Chaque sorte ne compte qu'une fois. Tout est calculé par l'hôte à partir de l'inventaire du joueur : rien à sauvegarder ni à synchroniser en plus.
 */
(function (I) {
  function has(p, id) { const s = p && p.inv && p.inv.slots; if (!s) return false; for (let i = 0; i < s.length; i++) if (s[i] && s[i].id === id) return true; return false; }
  const val = function (p, id, v, d) { return has(p, id) ? v : d; };

  /** L'artefact d'un donjon : fixé par la dimension et la place de l'entrée (même donjon = même artefact, chez tous les joueurs). */
  function kindOf(world) {
    const gid = I.story && I.story.guardianOf(world); if (gid) return I.STORY.GUARD[gid].art; // la relique d'un gardien de l'histoire est fixe
    const O = I.DUNGEON.ART_ORDER, g = world.dg && world.dg.gate ? world.dg.gate : { tx: 0, ty: 0 };
    return O[Math.floor(I.rng.hash2(world.D.seed, g.tx * 7 + 1, g.ty * 13 + 5) * O.length) % O.length];
  }

  I.artifacts = {
    kindOf: kindOf, has: has,
    dmgMul: function (p) { return val(p, 'art_fang', 1.2, 1) * I.pets.dmgMul(p) * I.talents.dmgMul(p); },
    takenMul: function (p) { return val(p, 'art_heart', 0.8, 1) * I.pets.takenMul(p) * I.talents.takenMul(p); },
    dashMul: function (p) { return val(p, 'art_wind', 1.5, 1) * I.talents.dashMul(p); },
    dashCdMul: function (p) { return val(p, 'art_wind', 0.65, 1) * I.talents.dashCdMul(p); },
    speedMul: function (p) { return val(p, 'art_swift', 1.15, 1) * I.pets.speedMul(p) * I.talents.speedMul(p); },
    ember: function (p) { return has(p, 'art_ember'); },
    regen: function (p) { return (has(p, 'art_life') ? 1 : 0) + I.pets.regen(p) + I.talents.regen(p); },
  };
})((window.Iles = window.Iles || {}));
