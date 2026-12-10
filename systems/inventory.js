/* Inventaire : tableau de cases {id, qty} ou null. Les 8 premières cases forment la barre rapide. */
(function (I) {
  class Inventory {
    constructor(size) {
      this.size = size;
      this.slots = new Array(size).fill(null);
      this.rev = 0; // incrémenté à chaque changement, pour que l'interface sache quand se redessiner
      this.qv = 0;  // nombre de cases de carquois : les qv dernières cases ne reçoivent que des flèches (voir content/arrow-data.js)
    }

    isArrow(id) { const it = I.ITEMS[id]; return !!(it && it.arrow); }
    /** Cases de carquois : [size - qv, size). */
    inQuiver(i) { return this.qv > 0 && i >= this.size - this.qv && i < this.size; }
    /** Ordre dans lequel on range un objet : les flèches essaient le carquois d'abord, le reste n'a que le sac. */
    order(id) {
      const end = this.size - this.qv, out = [];
      if (this.isArrow(id)) for (let i = end; i < this.size; i++) out.push(i);
      for (let i = 0; i < end; i++) out.push(i);
      return out;
    }

    stackMax(id) { return I.ITEMS[id] ? I.ITEMS[id].stack : 99; }

    /** Ajoute qty objets ; renvoie ce qui n'a pas pu entrer. */
    add(id, qty) {
      if (!I.ITEMS[id] || !(qty > 0)) return qty;
      const max = this.stackMax(id), ord = this.order(id);
      let left = qty;
      for (const i of ord) {
        if (left <= 0) break;
        const s = this.slots[i];
        if (s && s.id === id && !s.k && s.qty < max) {
          const n = Math.min(max - s.qty, left);
          s.qty += n; left -= n;
        }
      }
      for (const i of ord) {
        if (left <= 0) break;
        if (!this.slots[i]) {
          const n = Math.min(max, left);
          this.slots[i] = { id: id, qty: n }; left -= n;
        }
      }
      if (left !== qty) this.rev++;
      return left;
    }

    /** Pose un coffre « chargé » (avec son contenu `k`, tel que sérialisé) dans une case libre ; false si le sac est plein. Ces cases ne se fusionnent jamais. */
    addPacked(id, k) {
      if (!I.ITEMS[id]) return false;
      for (let i = 0; i < this.size - this.qv; i++) if (!this.slots[i]) { this.slots[i] = { id: id, qty: 1, k: k }; this.rev++; return true; }
      return false;
    }

    /**
     * Agrandit le sac (jamais de rétrécissement : on ne perd pas d'objets). quiverAdd : cases de carquois ajoutées au passage ;
     * les cases de carquois restent toujours les dernières : un agrandissement ultérieur les repousse à la fin.
     */
    resize(n, quiverAdd) {
      const q0 = this.qv, q1 = q0 + (quiverAdd | 0), tail = q0 ? this.slots.splice(this.size - q0, q0) : [];
      while (tail.length < q1) tail.push(null);
      const size = Math.max(this.size, n), normal = size - q1;
      while (this.slots.length < normal) this.slots.push(null);
      for (const t of tail) this.slots.push(t);
      this.size = size; this.qv = q1;
      this.rev++;
    }

    canAdd(id) {
      const max = this.stackMax(id);
      for (const i of this.order(id)) { const s = this.slots[i]; if (!s || (s.id === id && !s.k && s.qty < max)) return true; }
      return false;
    }

    count(id) {
      let n = 0;
      for (const s of this.slots) if (s && s.id === id) n += s.qty;
      return n;
    }

    /** Déplace / fusionne / échange deux cases. */
    move(a, b) {
      if (a === b || a < 0 || b < 0 || a >= this.size || b >= this.size) return;
      const sa = this.slots[a], sb = this.slots[b];
      if (!sa) return;
      if (this.inQuiver(b) && !this.isArrow(sa.id)) return; // le carquois n'accepte que des flèches
      if (this.inQuiver(a) && sb && !this.isArrow(sb.id)) return;
      if (sb && sb.id === sa.id && !sa.k && !sb.k) {
        const n = Math.min(this.stackMax(sa.id) - sb.qty, sa.qty);
        sb.qty += n; sa.qty -= n;
        if (sa.qty <= 0) this.slots[a] = null;
      } else {
        this.slots[a] = sb; this.slots[b] = sa;
      }
      this.rev++;
    }

    /** Retire jusqu'à qty objets de la case ; renvoie le nombre retiré. */
    take(i, qty) {
      const s = this.slots[i];
      if (!s) return 0;
      const n = Math.min(qty, s.qty);
      s.qty -= n;
      if (s.qty <= 0) this.slots[i] = null;
      this.rev++;
      return n;
    }

    /** Fusionne et trie les cases du sac (à partir de `start`, la barre rapide reste intacte). */
    sort(start) {
      const merged = {}, packed = [], end = this.size - this.qv; // le carquois n'est pas trié
      for (let i = start; i < end; i++) {
        const s = this.slots[i];
        if (s && s.k) packed.push(s); // coffres chargés : jamais fusionnés
        else if (s) merged[s.id] = (merged[s.id] || 0) + s.qty;
      }
      for (let i = start; i < end; i++) this.slots[i] = null;
      let k = start;
      for (const id of I.ITEM_ORDER) {
        let left = merged[id] || 0;
        const max = this.stackMax(id);
        while (left > 0 && k < end) {
          const n = Math.min(max, left);
          this.slots[k++] = { id: id, qty: n }; left -= n;
        }
      }
      for (const id of Object.keys(merged)) { // objets hors catalogue (armes forgées) : ajoutés à la suite
        if (I.ITEM_ORDER.indexOf(id) >= 0) continue;
        let left = merged[id];
        while (left > 0 && k < end) { const n = Math.min(this.stackMax(id), left); this.slots[k++] = { id: id, qty: n }; left -= n; }
      }
      for (const s of packed) if (k < end) this.slots[k++] = s;
      this.rev++;
    }

    toJSON() { return this.slots.map(function (s) { return s ? (s.k ? { id: s.id, qty: 1, k: s.k } : { id: s.id, qty: s.qty }) : null; }); }

    /** Cases de carquois d'un sac de cette taille (tailles possibles : 24 / 32 / 44 / 60 plus 4 avec le carquois). */
    static quiverOf(size) { return { 28: 4, 36: 4, 48: 4, 64: 4 }[size] | 0; }

    /** player = true : sac d'un joueur (le carquois se déduit de la taille ; les coffres n'en ont pas). */
    static fromJSON(arr, minSize, player) {
      const n = Array.isArray(arr) ? Math.max(minSize, Math.min(64, arr.length)) : minSize;
      const inv = new Inventory(n), size = n;
      if (player) inv.qv = Inventory.quiverOf(n);
      if (Array.isArray(arr)) {
        for (let i = 0; i < size && i < arr.length; i++) {
          const s = arr[i], sid = s && I.legacyId(s.id);
          if (s && I.ITEMS[sid] && s.qty > 0) {
            inv.slots[i] = Array.isArray(s.k) && s.k.length <= 64 && /^(super_)?chest(~|$)/.test(sid) ? { id: sid, qty: 1, k: s.k } : { id: sid, qty: Math.min(Math.floor(s.qty), inv.stackMax(sid)) };
          }
        }
      }
      return inv;
    }
  }
  I.Inventory = Inventory;
  /** Objets qui n'existent plus : leur ancien id devient celui de leur remplaçant (« four de cuisine » -> « four »), couleur comprise. */
  I.legacyId = function (id) { return typeof id === 'string' && id.indexOf('oven') === 0 && (id.length === 4 || id[4] === '~') ? 'furnace' + id.slice(4) : id; };
  /** Retire n exemplaires d'un objet, où qu'ils soient dans le sac (l'appelant a vérifié qu'il y en a assez). */
  I.inv_takeAny = function (inv, id, n) { for (let pass = 0; pass < 2; pass++) for (let i = 0; i < inv.slots.length && n > 0; i++) { const s = inv.slots[i]; if (s && s.id === id && !!s.k === (pass === 1)) n -= inv.take(i, n); } return n; }; // les coffres chargés ne servent d'ingrédient qu'en dernier
})((window.Iles = window.Iles || {}));
