// ===== VALIDADOR DE NOMBRES Y APELLIDOS =====
// Devuelve { ok: true, valor } o { ok: false, mensaje }
const PARTICULAS = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'e', 'da', 'di', 'van', 'von', 'san', 'santa', 'mc', 'mac', 'o', 'd', 'l']);

// Palabras que claramente no son nombres
const BLOQUEADAS = new Set(['test', 'prueba', 'nombre', 'nombres', 'apellido', 'apellidos', 'usuario', 'admin', 'null', 'undefined', 'hola', 'ninguno', 'ninguna', 'nadie', 'anonimo', 'anonymous', 'fulano', 'mengano', 'ejemplo', 'example', 'abc', 'xyz', 'xxx']);

const GRUPOS_2 = new Set(('bl br ch cl cr dr fl fr gl gr ll pl pr tr rr ps pt kr kl tw dw sw wr ' +
  'mb mp mn nc nd nf ng nj nk nq ns nt nv nx nz rb rc rd rf rg rj rl rm rn rp rq rs rt rv rz rx rk rw rh rt ' +
  'lb lc ld lf lg lj lm ln lp lq ls lt lv lz lk lx ' +
  'sb sc sf sg sj sk sm sn sp sq st sv sh sl ' +
  'bs bt bd cc ct ck cs cq dm dv dn ds gm gn gs ' +
  'tt tl tm tn tz ts th tc xc xp xt xs xm xl ' +
  'pp pc ph pn ft ff ss mm nn bb gg dd zz kk jh kh zh wh wn ws gh ks sy zm dg hn sr dl zb kc mt dh fh bh').split(' '));

const GRUPOS_3 = new Set(('str spr scr spl ntr nsp nst ndr ngr ngl nbr nfr nfl mbr mpr mpl mbl ltr lbr lch ' +
  'rtr rch rsh sch chr sth thr shr phr tch nch nds nts rts rds lls llc nks ngs nth rth mps rst ctr ldr ndl ' +
  'ntz ltz rtz nsc nsh rsc rtl ncl ncr rgl rgr rbl nkl lsh lfr ffr hnn llp lfs ngh thn thl').split(' '));

function quitarAcentos(t) {
  return t.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

const SECUENCIAS_TECLADO = (() => {
  const filas = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
  const res = [];
  for (const f of filas) {
    for (let i = 0; i + 4 <= f.length; i++) {
      const s = f.slice(i, i + 4);
      res.push(s, s.split('').reverse().join(''));
    }
  }
  return res;
})();

function palabraSospechosa(w) {
  // w: palabra en minúsculas, sin acentos, solo a-z
  if (BLOQUEADAS.has(w)) return 'bloqueada';
  if (w.length < 2) return 'corta';
  if (!/[aeiouy]/.test(w)) return 'sin_vocales';
  if (/(.)\1\1/.test(w)) return 'letra_repetida';
  if (/(.{3,})\1/.test(w) && w.length >= 6) return 'patron_repetido';
  if (/(..)\1{2,}/.test(w)) return 'patron_repetido';
  if (w.length >= 4 && new Set(w).size <= 2 && !/(.)\1/.test(w)) return 'pocas_letras';
  if (w.length >= 7 && new Set(w).size / w.length <= 0.4) return 'poca_variedad';
  if (/[aeiouy]{4,}/.test(w)) return 'vocales';
  if (SECUENCIAS_TECLADO.some(s => w.includes(s))) return 'teclado';

  const grupos = w.match(/[^aeiouy]{2,}/g) || [];
  for (const g of grupos) {
    if (g.length >= 4 && g !== 'schw') return 'consonantes';
    if (g.length === 2 && !GRUPOS_2.has(g)) return 'consonantes';
    if (g.length === 3 && !GRUPOS_3.has(g)) return 'consonantes';
  }
  return null;
}

function validarNombrePersona(texto, etiqueta = 'nombre', maxPalabras = 4) {
  const valor = (texto || '').trim().replace(/\s+/g, ' ');
  if (!valor) return { ok: false, mensaje: `Ingresa tu ${etiqueta}.` };
  if (valor.length > 60) return { ok: false, mensaje: `Tu ${etiqueta} es demasiado largo.` };

  if (!/^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+(?:[ '\-][A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+)*$/.test(valor)) {
    return { ok: false, mensaje: `Tu ${etiqueta} solo puede tener letras (sin números ni símbolos).` };
  }

  const palabras = quitarAcentos(valor).toLowerCase().split(/[ '\-]/).filter(Boolean);
  if (palabras.length > maxPalabras) return { ok: false, mensaje: `Demasiadas palabras en tu ${etiqueta}.` };

  for (const w of palabras) {
    if (PARTICULAS.has(w)) continue;
    if (palabraSospechosa(w)) {
      return { ok: false, mensaje: `Revisa tu ${etiqueta}: "${w}" no parece un nombre real.` };
    }
  }
  if (palabras.every(w => PARTICULAS.has(w))) return { ok: false, mensaje: `Ingresa un ${etiqueta} válido.` };

  return { ok: true, valor: formatearNombre(valor) };
}

// "maría josé de la cruz" → "María José de la Cruz"
function formatearNombre(valor) {
  const minusculas = valor.toLowerCase().replace(/(^|[ '\-])([a-záéíóúüñ])/g, (m, sep, letra) => sep + letra.toUpperCase());
  return minusculas.split(' ').map((p, i) => (i > 0 && PARTICULAS.has(quitarAcentos(p).toLowerCase())) ? p.toLowerCase() : p).join(' ');
}

function validarNombreCompleto(texto) {
  const r = validarNombrePersona(texto, 'nombre completo', 8);
  if (!r.ok) return r;
  const reales = quitarAcentos(r.valor).toLowerCase().split(/[ '\-]/).filter(w => w && !PARTICULAS.has(w));
  if (reales.length < 2) return { ok: false, mensaje: 'Escribe tu nombre y al menos un apellido.' };
  return r;
}

function validarNombreYApellido(nombres, apellidos) {
  const n = validarNombrePersona(nombres, 'nombre');
  if (!n.ok) return n;
  const a = validarNombrePersona(apellidos, 'apellido');
  if (!a.ok) return a;
  if (quitarAcentos(n.valor).toLowerCase() === quitarAcentos(a.valor).toLowerCase()) {
    return { ok: false, mensaje: 'Tus nombres y apellidos no pueden ser iguales.' };
  }
  return { ok: true, nombres: n.valor, apellidos: a.valor };
}

export { validarNombrePersona, validarNombreYApellido, validarNombreCompleto, formatearNombre };