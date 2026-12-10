/*
 * Commandes de l'interface (inventaire, artisanat, coffres) : une seule voie pour le jeu solo, l'hôte et les invités.
 * run(état, idJoueur, commande, événements) valide tout : en coop, c'est l'hôte qui l'exécute pour le compte de l'invité.
 */
(function (I) {
  const C = I.config;
  const BAD = { ok: false, reason: 'bad' };
  const idx = function (v, max) { return Number.isInteger(v) && v >= 0 && v < max; };

  function nearBench(state, p, type) {
    for (const o of state.world.objectsIn(p.x - 100, p.y - 100, p.x + 100, p.y + 100)) {
      if (o.type === (type || 'workbench') && Math.hypot(o.x - p.x, o.y - p.y) < 100) return true;
    }
    return false;
  }

  function run(state, pid, cmd, ev) {
    const p = state.players[pid];
    if (!p || !cmd || typeof cmd !== 'object') return BAD;
    const inv = p.inv, w = state.world;
    switch (cmd.t) {
      case 'move': if (!idx(cmd.a, inv.size) || !idx(cmd.b, inv.size)) return BAD; inv.move(cmd.a, cmd.b); return { ok: true };
      case 'sort': inv.sort(C.HOTBAR_SIZE); return { ok: true };
      case 'shopBuy': return I.town.buy(state, p, cmd, ev);
      case 'barn': return I.barn.run(state, p, cmd, ev);
      case 'calc': return I.calc.run(state, p, cmd, ev);
      case 'tl': return I.talents.run(state, p, cmd, ev);
      case 'petRelease': return { ok: I.pets.release(state, p, cmd.i | 0) };
      case 'throw': if (!idx(cmd.i, inv.size)) return BAD; if (inv.slots[cmd.i] && I.ITEMS[inv.slots[cmd.i].id] && I.ITEMS[inv.slots[cmd.i].id].bound) { ev.push({ type: 'msg', pid: p.id, text: I.COLLECTOR.BOUND }); return { ok: false, reason: 'bound' }; } if (inv.slots[cmd.i] && inv.slots[cmd.i].k) { ev.push({ type: 'msg', pid: p.id, text: 'Pose ce coffre au lieu de le jeter : son contenu serait perdu.' }); return { ok: false, reason: 'packed' }; } return { ok: !!I.harvest.throwStack(w, p, cmd.i) };
      case 'sel': if (!idx(cmd.n, C.HOTBAR_SIZE)) return BAD; p.sel = cmd.n; return { ok: true };
      case 'avatar': if (I.story.on(state)) return BAD; p.av = I.avatar.sanitize(cmd.av); return { ok: true };
      case 'char': return I.story.setChar(state, p, String(cmd.c));
      case 'sagaStart': return I.saga.start(state, p, cmd, ev);
      case 'sagaPick': return I.saga.pick(state, p, cmd, ev);
      case 'sagaWoman': return I.saga.woman(state, p, cmd);
      case 'sagaDone': return I.saga.done(state, p, cmd.id);
      case 'dest': return I.story.destCommand(state, p, cmd.v === 'rand' ? 'rand' : (cmd.v | 0), ev);
      case 'spare': return I.story.spareCommand(state, p, cmd.v === 'feed' ? 'feed' : 'slay', ev);
      case 'rbGo': return { ok: I.reelboss.enter(state, p, ev) }; // fin du dialogue-piège : l'Homme t'emmène dans l'arène
      case 'rbStart': return { ok: !!(state.world.rb && I.reelboss.start(state, ev)) }; // fin de son discours : le combat commence
      case 'rbNext': return { ok: !!(state.world.rb && I.reelboss.resume(state, ev)) }; // fin d'un dialogue de pause : le combat reprend
      case 'introDone': { const b = (state.world.mobs || []).filter(function (m) { return m.boss && m.intro > 0; })[0]; if (b) b.intro = Math.min(b.intro, 0.3); return { ok: true }; }
      case 'enchant': case 'disenchant': return I.enchant.run(state, p, cmd, ev);
      case 'astro': return I.dungeon.travelCommand(state, p, cmd.seed, ev);
      case 'equip': if (!idx(cmd.i, inv.size)) return BAD; return I.armor.equip(p, cmd.i);
      case 'unequip': return I.ARMOR.SLOTS.includes(cmd.s) ? I.armor.unequip(p, cmd.s) : BAD;
      case 'unlock': I.crafting.checkUnlocks(state, p, ev); return { ok: true };
      case 'craft': {
        const id = String(cmd.id), station = cmd.station === 'bench' ? 'bench' : cmd.station === 'house' ? 'house' : 'hand';
        if (!I.crafting.BY_ID[id]) return BAD;
        if (station === 'bench' && !nearBench(state, p)) return { ok: false, reason: 'station' };
        if (station === 'house' && !nearBench(state, p, 'house_table')) return { ok: false, reason: 'station' };
        const c = cmd.c === undefined ? 0 : cmd.c;
        if (!idx(c, I.COLORS.length + 1)) return BAD;
        return I.crafting.craft(state, p, id, station, ev, c);
      }
      case 'forge': {
        const o = w.byId.get(String(cmd.id));
        if (!o || o.type !== 'forge_table' || Math.hypot(p.x - o.x, p.y - o.y) > I.FORGE.REACH) return o ? { ok: false, reason: 'far' } : BAD;
        return I.forge.craft(state, p, String(cmd.model), cmd.slots, ev);
      }
      case 'house': { // plan de maison (Table de maison) : modèle, trois matériaux (échantillons), cases de l'intérieur en hexadécimal
        const o = w.byId.get(String(cmd.id));
        if (!o || o.type !== 'house_table' || Math.hypot(p.x - o.x, p.y - o.y) > I.HOUSE.REACH) return o ? { ok: false, reason: 'far' } : BAD;
        return I.houses.craft(state, p, String(cmd.model), cmd.mats, String(cmd.cells), ev);
      }
      case 'cook': case 'repro': return I.cooking.run(state, p, cmd, ev);
      case 'link': { // relais lunaire : relier / délier un super-coffre
        const o = w.byId.get(String(cmd.id));
        if (!o || o.type !== 'moon_relay' || !o.data) return BAD;
        return I.containers.toggleLink(w, p, o, cmd.chest);
      }
      case 'put': case 'take': {
        const o = w.byId.get(String(cmd.id));
        if (!o || !o.data) return BAD;
        if (cmd.t === 'put') return idx(cmd.i, inv.size) ? I.containers.put(p, o, cmd.i, w) : BAD;
        const where = cmd.where;
        if (typeof where !== 'number' && where !== 'input' && where !== 'fuel' && where !== 'output') return BAD;
        return I.containers.take(p, o, where);
      }
    }
    return BAD;
  }

  I.commands = { run: run };
})((window.Iles = window.Iles || {}));
