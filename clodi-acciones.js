// ═══ Clodi · precargas de Compras (1-dic-2026, JP: «que Clodi te pueda ayudar con todas las precargas de los módulos») ═══
// Guía y contrato: C:\CRM_Adorno\_shared\ACCIONES_CLODI.md. Regla de oro: Clodi PREPARA (completa el formulario del módulo)
// y la persona ENVÍA. El Enviar corre la misma función de guardar del módulo, con su sesión y sus permisos del Hub
// (si la función está en «Pide permiso», aparece la ventana Autorizar igual que a mano).
// Acá NO hay nada de pagar, emitir, aprobar, enviar ni borrar: el pedido se guarda como BORRADOR.
(function () {
  const espera = ms => new Promise(r => setTimeout(r, ms));
  const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();
  const dig = s => String(s || '').replace(/\D/g, '');
  const ISO = /^\d{4}-\d{2}-\d{2}$/;
  const resaltar = el => { if (!el) return; el.classList.add('asist-resalta'); setTimeout(() => el.classList.remove('asist-resalta'), 6000); };
  // true si el perfil tiene la función habilitada o en «pide permiso» (oculta = no se ofrece)
  const puede = f => { try { return typeof sb !== 'undefined' && !!sb && (_HUB[f] || 'a') !== 'o'; } catch (_) { return false; } };
  // Las funciones de guardar del módulo avisan con alert(): acá se juntan esos avisos para devolvérselos a Clodi.
  async function sinAlertas(fn) {
    const a0 = window.alert, msgs = [];
    window.alert = m => { msgs.push(String(m)); };
    try { await fn(); } catch (e) { msgs.push((e && e.message) || String(e)); } finally { window.alert = a0; }
    return msgs;
  }
  async function esperar(cond, ms) { const t0 = Date.now(); while (!cond() && Date.now() - t0 < (ms || 6000)) await espera(100); return !!cond(); }

  // ── 1. Armar un pedido a proveedor (queda como borrador) ─────────────────────────────────────────────
  async function buscarProveedor(txt) {
    const q = norm(txt), c = dig(txt);
    const elegir = L => {
      let m = (L || []).filter(p => (c.length === 11 && p.cuit_norm === c) || norm(p.nombre) === q || norm(p.codigo) === q);
      if (!m.length && q.length >= 3) m = (L || []).filter(p => norm(p.nombre).includes(q));
      return m;
    };
    PED_PROVS_TODOS = false; let m = elegir(await _pedProvs());
    if (!m.length) { PED_PROVS_TODOS = true; m = elegir(await _pedProvs()); }   // no es de mercadería: se busca entre todos
    return m;
  }
  const armarPedido = {
    nombre: 'armar_pedido_proveedor',
    descripcion: 'Prepara un pedido NUEVO a un proveedor en la pestaña Pedidos de Compras: elige el proveedor y carga los artículos con sus cantidades '
      + '(por código nuestro, SKU), o todo lo que está por debajo del mínimo de ese proveedor. La persona lo revisa y con Enviar se GUARDA COMO BORRADOR: '
      + 'no se le manda al proveedor ni se marca como enviado (eso lo hace la persona después, desde el pedido). No sirve para modificar un pedido que ya existe ni para recibir mercadería.',
    parametros: { type: 'object', properties: {
        proveedor: { type: 'string', description: 'Nombre o CUIT del proveedor, como lo dijo la persona' },
        articulos: { type: 'array', description: 'Artículos a pedir. Vacío si se pide «lo que falta».', items: { type: 'object', properties: {
            codigo: { type: 'string', description: 'Código nuestro del artículo (SKU)' },
            cantidad: { type: 'number', description: 'Cantidad en unidades' } }, required: ['codigo', 'cantidad'] } },
        lo_que_falta: { type: 'boolean', description: 'true para agregar todos los artículos del proveedor que están por debajo de su mínimo, con la cantidad que falta' },
        entrega_estimada: { type: 'string', description: 'Fecha estimada de entrega, formato AAAA-MM-DD (opcional)' },
        notas: { type: 'string', description: 'Notas para el proveedor, salen en el pedido (opcional)' } },
      required: ['proveedor'] },
    disponible: () => puede('compras.pedidos') && typeof pedNuevo === 'function',
    async preparar(p) {
      const arts = (Array.isArray(p.articulos) ? p.articulos : []).filter(a => a && String(a.codigo || '').trim());
      if (!String(p.proveedor || '').trim()) return { ok: false, error: 'falta decir a qué proveedor es el pedido' };
      if (!arts.length && !p.lo_que_falta) return { ok: false, error: 'falta decir qué artículos pedir (o pedir «lo que falta»)' };
      if (arts.length > 40) return { ok: false, error: 'son más de 40 artículos: armalo en dos pedidos o cargalo desde el catálogo' };
      if (arts.some(a => !(Number(a.cantidad) > 0))) return { ok: false, error: 'hay artículos sin cantidad' };
      if (p.entrega_estimada && !ISO.test(p.entrega_estimada)) return { ok: false, error: 'no entendí la fecha de entrega' };
      if (document.getElementById('ped-overlay') && pedEd && pedEd.lineas.length)
        return { ok: false, error: 'hay un pedido abierto sin guardar: guardalo o cerralo primero' };
      const m = await buscarProveedor(p.proveedor);
      if (!m.length) return { ok: false, error: `no encontré el proveedor «${p.proveedor}». Si es nuevo, primero hay que darlo de alta` };
      if (m.length > 1) return { ok: false, error: `hay ${m.length} proveedores parecidos (${m.slice(0, 5).map(x => x.nombre).join(', ')}${m.length > 5 ? '…' : ''}): decime cuál` };
      const pr = m[0];
      if (tabActual !== 'pedidos') irA('pedidos');
      await pedNuevo();
      pedEd.proveedor_codigo = pr.codigo; pedEd.proveedor_cuit = pr.cuit_norm || ''; pedEd.proveedor_nombre = pr.nombre;
      if (p.entrega_estimada) pedEd.entrega_estimada = p.entrega_estimada;
      if (p.notas) pedEd.notas = String(p.notas).slice(0, 300);
      const noEsta = [], ajustes = [];
      const linea = (a, cant) => {
        const pk = _pedPk(a);
        let n = Number(cant);
        if (pk > 1 && n % pk !== 0) { const n2 = Math.ceil(n / pk) * pk; ajustes.push(`${a.sku}: ${n2} (pack de ${pk})`); n = n2; }
        const ex = pedEd.lineas.find(l => norm(l.sku) === norm(a.sku));
        if (ex) ex.cantidad = Number(ex.cantidad) + n;
        else pedEd.lineas.push({ id: null, sku: a.sku, codigo_proveedor: a.codigo_proveedor || '', descripcion: a.descripcion || a.sku, cantidad: n,
          precio_unitario: a.precio_compra ?? null, recibido: 0, cancelado: 0, pack: pk, descripcion_proveedor: a.descripcion_proveedor || '' });
      };
      const cat = (busca, todos) => sb.rpc('compras_pedido_catalogo', { p_cuit: pr.cuit_norm || null, p_nombre: pr.nombre, p_busca: busca,
        p_todos: todos, p_prueba: MODO_PRUEBA, p_meses: PED_MESES, p_discontinuados: false });
      for (const a of arts) {
        const cod = norm(a.codigo);
        const { data, error } = await cat(cod, true);
        if (error) return { ok: false, error: 'no pude leer el catálogo: ' + error.message };
        const f = (data || []).find(x => norm(x.sku) === cod);
        if (f) linea(f, a.cantidad); else noEsta.push(String(a.codigo).trim());
      }
      let nFalta = 0;
      if (p.lo_que_falta) {
        const { data, error } = await cat(null, false);
        if (error) return { ok: false, error: 'no pude leer el catálogo: ' + error.message };
        pedCat = data || [];
        for (const a of pedCat) { const f = _pedFalta(a); if (f > 0 && !a.discontinuado && !pedEd.lineas.some(l => norm(l.sku) === norm(a.sku))) { linea(a, f); nFalta++; } }
      }
      _pedEditor();
      pedBuscarCat();
      if (!pedEd.lineas.length) return { ok: false, error: noEsta.length
        ? `no encontré ${noEsta.length === 1 ? 'el código' : 'los códigos'} ${noEsta.join(', ')} (o ${noEsta.length === 1 ? 'está discontinuado' : 'están discontinuados'}). Te dejé el pedido abierto con el proveedor elegido`
        : 'ese proveedor no tiene artículos por debajo del mínimo. Te dejé el pedido abierto con el proveedor elegido' };
      resaltar(document.querySelector('#ped-overlay .c-pie button[onclick="pedGuardar(false)"]'));
      const u = pedEd.lineas.reduce((t, l) => t + Number(l.cantidad || 0), 0), imp = pedEd.lineas.reduce((t, l) => t + Number(l.cantidad || 0) * Number(l.precio_unitario || 0), 0);
      return { ok: true, resumen: `Pedido a ${pr.nombre}: ${pedEd.lineas.length} renglón(es), ${_pedN(u)} unidades${imp ? ', ' + plata(imp) + ' sin IVA' : ''}.`
        + (nFalta ? ` Incluye ${nFalta} artículo(s) bajo mínimo.` : '')
        + (ajustes.length ? ` Redondeé a packs enteros: ${ajustes.join('; ')}.` : '')
        + (noEsta.length ? ` NO encontré (o están discontinuados): ${noEsta.join(', ')}.` : '')
        + ' Con Enviar queda guardado como borrador; no se le manda al proveedor.' };
    },
    async confirmar() {
      if (!document.getElementById('ped-overlay') || !pedEd) return { ok: false, error: 'el pedido ya no está abierto: pedímelo de nuevo' };
      const prov = pedEd.proveedor_nombre;
      const msgs = await sinAlertas(() => pedGuardar(false));
      if (msgs.length || document.getElementById('ped-overlay')) return { ok: false, error: msgs.join(' ') || 'no se guardó (¿faltó la autorización?)' };
      const nro = (typeof pedDet !== 'undefined' && pedDet && pedDet.pedido && pedDet.pedido.numero) ? ' Nº ' + _pedNro(pedDet.pedido.numero) : '';
      return { ok: true, mensaje: `Listo, quedó guardado el pedido${nro} a ${prov} como borrador. Para mandárselo al proveedor, abrilo y marcalo como enviado.` };
    },
  };

  // ── 2. Cargar un gasto sin factura ───────────────────────────────────────────────────────────────────
  const gastoSinFactura = {
    nombre: 'cargar_gasto_sin_factura',
    descripcion: 'Prepara la carga de un GASTO SIN FACTURA en Compras (comprobante interno: un gasto real del negocio que no tiene comprobante fiscal; '
      + 'no entra al Libro IVA). Completa detalle, fecha, importe total, tipo, concepto y, si lo dijo, el proveedor. La persona revisa (sobre todo el estado de pago) y lo carga con Enviar. '
      + 'NO sirve para facturas, notas de crédito ni remitos: esos entran solos por la Bandeja.',
    parametros: { type: 'object', properties: {
        detalle: { type: 'string', description: 'Qué se pagó y a quién, en una frase' },
        importe: { type: 'number', description: 'Importe total en pesos' },
        fecha: { type: 'string', description: 'Fecha del gasto, formato AAAA-MM-DD. Si no la dijo, hoy.' },
        tipo: { type: 'string', enum: ['gastos', 'mercaderia', 'inversiones', 'no_actividad'], description: 'Tipo de gasto. Si no lo dijo, gastos.' },
        concepto: { type: 'string', description: 'Código o nombre del concepto contable, si lo dijo (opcional)' },
        proveedor: { type: 'string', description: 'Nombre del proveedor o de a quién se le pagó (opcional)' },
        cuit: { type: 'string', description: 'CUIT, si lo dijo (opcional)' } },
      required: ['detalle', 'importe'] },
    disponible: () => puede('compras.contabilizar') && typeof abrirSinFactura === 'function',
    async preparar(p) {
      const det = String(p.detalle || '').trim(), imp = Number(p.importe);
      if (det.length < 3) return { ok: false, error: 'falta el detalle: qué se pagó y a quién' };
      if (!(imp > 0)) return { ok: false, error: 'falta el importe' };
      if (p.fecha && !ISO.test(p.fecha)) return { ok: false, error: 'no entendí la fecha' };
      if (p.cuit && dig(p.cuit).length !== 11) return { ok: false, error: 'el CUIT tiene que tener 11 dígitos' };
      let con = null, avisoCon = '';
      if (p.concepto) {
        const q = norm(p.concepto), L = (typeof CONCEPTOS !== 'undefined' && CONCEPTOS) || [];
        let m = L.filter(c => norm(c.codigo) === q);
        if (!m.length) m = L.filter(c => norm(c.descripcion) === q);
        if (!m.length && q.length >= 3) m = L.filter(c => norm(c.descripcion).includes(q));
        if (m.length === 1) con = m[0];
        else avisoCon = m.length ? ` Hay ${m.length} conceptos parecidos a «${p.concepto}»: elegilo vos.` : ` No encontré el concepto «${p.concepto}»: elegilo vos.`;
      }
      if (tabActual !== 'facturas') irA('facturas');
      abrirSinFactura();
      if (!await esperar(() => document.getElementById('sf-detalle'))) return { ok: false, error: 'no pude abrir la carga de gasto sin factura' };
      const g = id => document.getElementById(id), pone = (id, v) => { const el = g(id); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); };
      pone('sf-detalle', det.slice(0, 300));
      if (p.fecha) pone('sf-fecha', p.fecha);
      wireImporte(g('sf-total')); pone('sf-total', imp.toFixed(2).replace('.', ','));
      if (p.tipo && TIPOS[p.tipo]) pone('sf-tipo', p.tipo);
      if (con) pone('sf-concepto', con.codigo);
      if (p.proveedor) pone('sf-prov', String(p.proveedor).trim().slice(0, 120));
      if (p.cuit) pone('sf-cuit', dig(p.cuit));
      if (Math.abs(nmParse(g('sf-total').value) - imp) > 0.005) return { ok: false, error: 'no pude escribir bien el importe: cargalo a mano' };
      resaltar(document.querySelector('#sf-overlay .c-pie button[onclick="guardarSinFactura()"]'));
      return { ok: true, resumen: `Gasto sin factura: «${det}», ${plata(imp)}, fecha ${fechaCorta(g('sf-fecha').value)}, tipo ${TIPOS[g('sf-tipo').value]}`
        + (con ? `, concepto ${con.codigo} (${con.descripcion || ''})` : ', SIN concepto') + `. Estado: ${g('sf-estado').selectedOptions[0].textContent} (revisalo).` + avisoCon
        + ' No entra al Libro IVA.' };
    },
    async confirmar() {
      if (!document.getElementById('sf-overlay')) return { ok: false, error: 'la carga ya no está abierta: pedímela de nuevo' };
      if (!(document.getElementById('sf-concepto').value || '').trim()) return { ok: false, error: 'falta elegir el concepto contable en el formulario' };
      let fallo = '';
      const av0 = window.avisoError; window.avisoError = m => { fallo = String(m); };
      let msgs; try { msgs = await sinAlertas(() => guardarSinFactura()); } finally { window.avisoError = av0; }
      if (fallo || msgs.length || document.getElementById('sf-overlay')) return { ok: false, error: fallo || msgs.join(' ') || 'no se cargó (¿faltó la autorización?)' };
      return { ok: true, mensaje: 'Listo, quedó cargado el gasto sin factura. Lo ves en Comprobantes.' };
    },
  };

  // ── 3. Alta de proveedor (argentino, con CUIT: ARCA completa los datos) ──────────────────────────────
  const altaProv = {
    nombre: 'alta_proveedor',
    descripcion: 'Prepara el alta de un proveedor NUEVO de Argentina en Compras a partir de su CUIT: abre «Proveedor nuevo», consulta ARCA y completa razón social, '
      + 'condición de IVA y domicilio. La persona revisa y lo crea con Enviar. Solo para proveedores que no existen todavía; teléfonos, condición de pago y cuenta de cobro '
      + 'se cargan después en la ficha. No sirve para proveedores del exterior (esos se dan de alta a mano) ni para editar una ficha.',
    parametros: { type: 'object', properties: {
        cuit: { type: 'string', description: 'CUIT del proveedor, 11 dígitos' },
        nombre: { type: 'string', description: 'Nombre o razón social, solo si la persona lo dijo (si no, lo trae ARCA)' } },
      required: ['cuit'] },
    disponible: () => puede('compras.proveedores_editar') && typeof altaProveedor === 'function',
    async preparar(p) {
      const c = dig(p.cuit);
      if (c.length !== 11) return { ok: false, error: 'el CUIT tiene que tener 11 dígitos' };
      const { data: ya } = await sb.from('tesoreria_proveedores').select('codigo,nombre').eq('cuit_norm', c).limit(1);
      if (ya && ya.length) return { ok: false, error: `ese CUIT ya es un proveedor: ${ya[0].nombre} (código ${ya[0].codigo}). No hace falta darlo de alta` };
      if (tabActual !== 'proveedores') irA('proveedores');
      await altaProveedor();
      if (!await esperar(() => document.getElementById('pa-cuit'))) return { ok: false, error: 'no pude abrir «Proveedor nuevo»' };
      const g = id => document.getElementById(id);
      g('pa-cuit').value = c;
      if (p.nombre) g('pa-nombre').value = String(p.nombre).trim().slice(0, 120);
      const arca = await validarAltaArca();
      if (!arca) return { ok: false, error: 'ARCA no validó ese CUIT, y sin esa validación no se da de alta. Te dejé la ventana abierta para que lo revises' };
      resaltar(g('pa-crear'));
      return { ok: true, resumen: `Proveedor nuevo: ${g('pa-nombre').value || '(sin nombre)'}, CUIT ${c}, IVA ${g('pa-iva').selectedOptions[0].textContent}`
        + (g('pa-dom').value ? `, ${g('pa-dom').value}` : '') + (arca.vigente === true ? '.' : `. OJO: ARCA lo informa ${arca.estado_clave || 'sin estado'}, NO vigente.`) };
    },
    async confirmar() {
      if (!document.getElementById('pa-crear')) return { ok: false, error: 'la ventana de alta ya no está abierta: pedímela de nuevo' };
      const nombre = document.getElementById('pa-nombre').value;
      let fallo = '';
      const av0 = window.avisoError; window.avisoError = m => { fallo = String(m); };
      window._altaProvUltima = null;
      let msgs; try { msgs = await sinAlertas(() => confirmarAltaProveedor()); } finally { window.avisoError = av0; }
      const hecho = window._altaProvUltima;   // lo deja confirmarAltaProveedor cuando la base lo creó
      if (!hecho || !hecho.ok) return { ok: false, error: fallo || msgs.join(' ').replace(/\s+/g, ' ') || 'no se creó (¿faltó la autorización?)' };
      // (4-dic-2026, JP) desde el 1-ene el alta queda pendiente hasta que la firme JP en Tesorería
      return { ok: true, mensaje: hecho.pendiente
        ? `Listo, ${nombre} quedó cargado, pendiente de la autorización de JP. Mientras tanto se pueden cargar sus facturas; la orden de pago y la cuenta de cobro quedan para cuando lo autorice.`
        : `Listo, quedó creado el proveedor ${nombre}. Completá en su ficha teléfonos, condición de pago y la cuenta de cobro.` };
    },
  };

  window.ADORNO_ACCIONES = (window.ADORNO_ACCIONES || []).concat([armarPedido, gastoSinFactura, altaProv]);
})();
