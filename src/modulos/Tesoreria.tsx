import {useState} from 'react';
import {useTable, useValue} from 'tinybase/ui-react';
import type {LineaAsiento} from '../store';
import {store, money, red, hoy, siguienteNumero} from '../store';
import {imprimirRecibo} from '../impresion';

const METODOS = ['Efectivo Bs', 'Transferencia / Pago móvil Bs', 'Divisas (IGTF)'];
const CONDICIONES = ['Crédito', 'Contado en Bs', 'Contado en divisas (IGTF)'];

export default function Tesoreria() {
  const facturas = useTable('facturas', store);
  const compras = useTable('compras', store);
  const cobros = useTable('cobros', store);
  const pagos = useTable('pagos', store);
  const proveedores = useTable('proveedores', store);
  const tasa = Number(useValue('tasaBCV', store) ?? 1);
  const ivaPct = Number(useValue('iva', store) ?? 16);
  const igtfPct = Number(useValue('igtf', store) ?? 3);

  const [cobroDe, setCobroDe] = useState('');
  const [montoCobro, setMontoCobro] = useState('');
  const [metodoCobro, setMetodoCobro] = useState(METODOS[0]);
  const [refCobro, setRefCobro] = useState('');
  const [obsCobro, setObsCobro] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [pagoDe, setPagoDe] = useState('');
  const [montoPago, setMontoPago] = useState('');
  const [metodoPago, setMetodoPago] = useState(METODOS[0]);

  const [provId, setProvId] = useState('');
  const [numCompra, setNumCompra] = useState('');
  const [descCompra, setDescCompra] = useState('');
  const [baseCompra, setBaseCompra] = useState('');
  const [condCompra, setCondCompra] = useState(CONDICIONES[0]);

  const asiento = (descripcion: string, lineas: LineaAsiento[]) => {
    store.addRow('asientos', {
      numero: siguienteNumero('seqAsiento', 'A'),
      fecha: hoy(),
      descripcion,
      lineas: JSON.stringify(lineas),
      origen: 'Automático',
      creado: Date.now(),
    });
  };

  const porCobrar = Object.entries(facturas)
    .filter(([, f]) => String(f.formaPago).startsWith('Crédito') && String(f.estado ?? 'Activa') !== 'Anulada')
    .map(([id, f]) => ({id, f, saldo: red(Number(f.total) - Number(f.cobrado ?? 0))}));
  const porPagar = Object.entries(compras)
    .filter(([, c]) => String(c.formaPago) === 'Crédito')
    .map(([id, c]) => ({id, c, saldo: red(Number(c.total) - Number(c.pagado ?? 0))}));
  const totalCxC = red(porCobrar.reduce((s, x) => s + Math.max(x.saldo, 0), 0));
  const totalCxP = red(porPagar.reduce((s, x) => s + Math.max(x.saldo, 0), 0));

  const q = busqueda.trim().toLowerCase();
  const porCobrarFiltrada = q
    ? porCobrar.filter(
        ({f}) =>
          String(f.numero).toLowerCase().includes(q) ||
          String(f.clienteNombre).toLowerCase().includes(q),
      )
    : porCobrar;

  const registrarCobro = (id: string, saldo: number) => {
    const f = facturas[id];
    const monto = red(Number(montoCobro));
    if (!f || !(monto > 0) || monto > saldo) {
      alert('Monto inválido: debe ser mayor que cero y menor o igual al saldo.');
      return;
    }
    const igtf = metodoCobro === 'Divisas (IGTF)' ? red((monto * igtfPct) / 100) : 0;
    store.addRow('cobros', {
      facturaNumero: String(f.numero),
      fecha: hoy(),
      monto,
      igtf,
      metodo: metodoCobro,
      referencia: refCobro,
      observacion: obsCobro,
      reciboNumero: siguienteNumero('seqRecibo', 'RC'),
      creado: Date.now(),
    });
    store.setCell('facturas', id, 'cobrado', red(Number(f.cobrado ?? 0) + monto));
    const lineas: LineaAsiento[] = [
      {cuenta: '1101', debe: red(monto + igtf), haber: 0},
      {cuenta: '1102', debe: 0, haber: monto},
    ];
    if (igtf > 0) lineas.push({cuenta: '2102', debe: 0, haber: igtf});
    asiento(`Cobro factura ${f.numero} (${metodoCobro})`, lineas);
    setCobroDe(''); setMontoCobro(''); setRefCobro(''); setObsCobro('');
    alert('✅ Cobro registrado y asiento generado. Imprime el recibo en "Últimos movimientos".');
  };

  const imprimirReciboDe = (m: Record<string, unknown>) => {
    const fac = Object.values(facturas).find((f) => String(f.numero) === String(m.facturaNumero));
    imprimirRecibo({
      numero: String(m.reciboNumero ?? ''),
      fecha: String(m.fecha),
      clienteNombre: fac ? String(fac.clienteNombre) : '—',
      clienteRif: fac ? String(fac.clienteRif ?? '') : '',
      clienteDireccion: fac ? String(fac.clienteDireccion ?? '') : '',
      clienteTelefono: fac ? String(fac.clienteTelefono ?? '') : '',
      vendedor: fac ? String(fac.vendedorNombre ?? '') : '',
      zona: fac ? String(fac.zonaNombre ?? '') : '',
      documento: 'Factura ' + String(m.facturaNumero),
      monto: Number(m.monto),
      igtf: Number(m.igtf ?? 0),
      metodo: String(m.metodo),
      referencia: String(m.referencia ?? ''),
      observacion: String(m.observacion ?? ''),
      tasa: Number(store.getValue('tasaBCV') ?? 1),
    });
  };

  const registrarCompra = () => {
    const prov = proveedores[provId];
    const base = red(Number(baseCompra));
    if (!prov || !numCompra || !(base > 0)) {
      alert('Elige proveedor, número de factura y monto base mayor que cero.');
      return;
    }
    const iva = red((base * ivaPct) / 100);
    const igtf = condCompra === 'Contado en divisas (IGTF)' ? red((base * igtfPct) / 100) : 0;
    const total = red(base + iva + igtf);
    const esCredito = condCompra === 'Crédito';
    store.addRow('compras', {
      numero: numCompra, fecha: hoy(), proveedorNombre: String(prov.nombre),
      descripcion: descCompra, base, iva, igtf, total, tasa,
      formaPago: condCompra, pagado: esCredito ? 0 : total, creado: Date.now(),
    });
    const lineas: LineaAsiento[] = [
      {cuenta: '1103', debe: base, haber: 0},
      {cuenta: '1104', debe: iva, haber: 0},
      {cuenta: esCredito ? '2103' : '1101', debe: 0, haber: total},
    ];
    if (igtf > 0) lineas.splice(2, 0, {cuenta: '6101', debe: igtf, haber: 0});
    asiento(`Compra ${numCompra} — ${prov.nombre}`, lineas);
    setProvId(''); setNumCompra(''); setDescCompra(''); setBaseCompra('');
    alert('✅ Compra registrada y asiento generado.');
  };

  const registrarPago = (id: string, saldo: number) => {
    const c = compras[id];
    const monto = red(Number(montoPago));
    if (!c || !(monto > 0) || monto > saldo) {
      alert('Monto inválido: debe ser mayor que cero y menor o igual al saldo.');
      return;
    }
    const igtf = metodoPago === 'Divisas (IGTF)' ? red((monto * igtfPct) / 100) : 0;
    store.addRow('pagos', {
      compraNumero: String(c.numero), fecha: hoy(), monto, metodo: metodoPago, creado: Date.now(),
    });
    store.setCell('compras', id, 'pagado', red(Number(c.pagado ?? 0) + monto));
    const lineas: LineaAsiento[] = [{cuenta: '2103', debe: monto, haber: 0}];
    if (igtf > 0) lineas.push({cuenta: '6101', debe: igtf, haber: 0});
    lineas.push({cuenta: '1101', debe: 0, haber: red(monto + igtf)});
    asiento(`Pago compra ${c.numero} (${metodoPago})`, lineas);
    setPagoDe(''); setMontoPago('');
    alert('✅ Pago registrado y asiento generado.');
  };

  const ultimosCobros = Object.entries(cobros).sort((a, b) => Number(b[1].creado ?? 0) - Number(a[1].creado ?? 0));
  const ultimosPagos = Object.entries(pagos).sort((a, b) => Number(b[1].creado ?? 0) - Number(a[1].creado ?? 0));

  return (
    <>
      <div style={{display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 14}}>
        <section className="tarjeta" style={{flex: 1, minWidth: 220, marginBottom: 0}}>
          <h2>💰 Por cobrar</h2>
          <p style={{fontSize: '1.6rem', margin: 0}}><b>${money(totalCxC)}</b></p>
          <p className="nota">≈ Bs {money(red(totalCxC * tasa))}</p>
        </section>
        <section className="tarjeta" style={{flex: 1, minWidth: 220, marginBottom: 0}}>
          <h2>💸 Por pagar</h2>
          <p style={{fontSize: '1.6rem', margin: 0}}><b>${money(totalCxP)}</b></p>
          <p className="nota">≈ Bs {money(red(totalCxP * tasa))}</p>
        </section>
      </div>

      <section className="tarjeta">
        <h2>📥 Cuentas por Cobrar (facturas a crédito) ({porCobrarFiltrada.length}{q ? ` de ${porCobrar.length}` : ''})</h2>
        <div className="formulario">
          <input
            placeholder="🔎 Buscar por Nº de factura o cliente… (ej. F-000051, jose)"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            style={{flex: 3}}
          />
          {q && (
            <button className="peligro" onClick={() => setBusqueda('')}>✕ Limpiar</button>
          )}
        </div>
        {porCobrarFiltrada.length === 0 && (
          <p className="vacio">
            {q
              ? 'Sin coincidencias. Prueba con otro número o nombre, o pulsa ✕ Limpiar.'
              : 'No hay facturas a crédito. Emite una en Facturación con condición "Crédito".'}
          </p>
        )}
        {porCobrarFiltrada.map(({id, f, saldo}) => (
          <div key={id}>
            <div className="fila-pedido">
              <div>
                <b>{String(f.numero)}</b> · {String(f.fecha)} · {String(f.clienteNombre)}
                <span className={'badge ' + (saldo <= 0 ? 'facturado' : 'pendiente')}>{saldo <= 0 ? 'Cobrada' : 'Pendiente'}</span>
                <div className="nota">Total ${money(Number(f.total))} · Cobrado ${money(Number(f.cobrado ?? 0))}</div>
              </div>
              <div style={{whiteSpace: 'nowrap'}}>
                <b>Saldo ${money(saldo)}</b>
                {saldo > 0 && (
                  <button className="exito" style={{marginLeft: 8}} onClick={() => {setCobroDe(id); setMontoCobro(String(saldo)); setRefCobro(''); setObsCobro('');}}>Cobrar</button>
                )}
              </div>
            </div>
            {cobroDe === id && (
              <div className="formulario" style={{marginTop: 8}}>
                <input type="number" min="0" step="0.01" value={montoCobro} onChange={(e) => setMontoCobro(e.target.value)} placeholder="Monto $" />
                <select value={metodoCobro} onChange={(e) => setMetodoCobro(e.target.value)}>
                  {METODOS.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
                <input placeholder="Referencia bancaria" value={refCobro} onChange={(e) => setRefCobro(e.target.value)} style={{flex: 2}} />
                <input placeholder="Observación" value={obsCobro} onChange={(e) => setObsCobro(e.target.value)} style={{flex: 2}} />
                <button className="exito" onClick={() => registrarCobro(id, saldo)}>Confirmar cobro</button>
                <button className="peligro" onClick={() => setCobroDe('')}>Cancelar</button>
                {metodoCobro === 'Divisas (IGTF)' && (
                  <span className="nota">+ IGTF {igtfPct}% = ${money(red((Number(montoCobro) || 0) * igtfPct / 100))}</span>
                )}
              </div>
            )}
          </div>
        ))}
      </section>

      <section className="tarjeta">
        <h2>📤 Cuentas por Pagar (compras)</h2>
        <div className="formulario">
          <select value={provId} onChange={(e) => setProvId(e.target.value)}>
            <option value="">— Proveedor —</option>
            {Object.entries(proveedores).map(([id, p]) => (
              <option key={id} value={id}>{String(p.nombre)}</option>
            ))}
          </select>
          <input placeholder="Nº factura del proveedor" value={numCompra} onChange={(e) => setNumCompra(e.target.value)} />
          <input placeholder="Descripción (ej. mercancía)" value={descCompra} onChange={(e) => setDescCompra(e.target.value)} />
          <input placeholder="Monto base $" type="number" min="0" step="0.01" value={baseCompra} onChange={(e) => setBaseCompra(e.target.value)} />
          <select value={condCompra} onChange={(e) => setCondCompra(e.target.value)}>
            {CONDICIONES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <button className="exito" onClick={registrarCompra}>Registrar compra</button>
        </div>
        <p className="nota">IVA {ivaPct}% se calcula solo. Las compras a crédito quedan como deuda hasta registrar el pago.</p>
        {porPagar.map(({id, c, saldo}) => (
          <div key={id}>
            <div className="fila-pedido">
              <div>
                <b>{String(c.numero)}</b> · {String(c.fecha)} · {String(c.proveedorNombre)}
                <span className={'badge ' + (saldo <= 0 ? 'facturado' : 'anulado')}>{saldo <= 0 ? 'Pagada' : 'Debe'}</span>
                <div className="nota">{String(c.descripcion)} · Total ${money(Number(c.total))} · Pagado ${money(Number(c.pagado ?? 0))}</div>
              </div>
              <div style={{whiteSpace: 'nowrap'}}>
                <b>Saldo ${money(saldo)}</b>
                {saldo > 0 && (
                  <button className="exito" style={{marginLeft: 8}} onClick={() => {setPagoDe(id); setMontoPago(String(saldo));}}>Pagar</button>
                )}
              </div>
            </div>
            {pagoDe === id && (
              <div className="formulario" style={{marginTop: 8}}>
                <input type="number" min="0" step="0.01" value={montoPago} onChange={(e) => setMontoPago(e.target.value)} placeholder="Monto $" />
                <select value={metodoPago} onChange={(e) => setMetodoPago(e.target.value)}>
                  {METODOS.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
                <button className="exito" onClick={() => registrarPago(id, saldo)}>Confirmar pago</button>
                <button className="peligro" onClick={() => setPagoDe('')}>Cancelar</button>
              </div>
            )}
          </div>
        ))}
        {Object.entries(compras).filter(([, c]) => String(c.formaPago) !== 'Crédito').map(([id, c]) => (
          <div key={id} className="fila-pedido">
            <div>
              <b>{String(c.numero)}</b> · {String(c.fecha)} · {String(c.proveedorNombre)}
              <span className="badge facturado">Contado</span>
              <div className="nota">{String(c.descripcion)}</div>
            </div>
            <b>${money(Number(c.total))}</b>
          </div>
        ))}
      </section>

      <section className="tarjeta">
        <h2>🧾 Últimos movimientos</h2>
        <table>
          <thead><tr><th>Tipo</th><th>Documento</th><th>Recibo</th><th>Fecha</th><th>Monto $</th><th>Método</th><th>Referencia</th><th></th></tr></thead>
          <tbody>
            {ultimosCobros.map(([id, m]) => (
              <tr key={'c' + id}>
                <td>📥 Cobro</td>
                <td>{String(m.facturaNumero)}</td>
                <td><b>{String(m.reciboNumero ?? '') || '—'}</b></td>
                <td>{String(m.fecha)}</td>
                <td className="num">{money(Number(m.monto))}</td>
                <td>{String(m.metodo)}</td>
                <td className="nota">{String(m.referencia ?? '') || '—'}</td>
                <td>
                  <button className="primario" style={{padding: '6px 10px'}} onClick={() => imprimirReciboDe(m)}>🖨️ Recibo</button>
                </td>
              </tr>
            ))}
            {ultimosPagos.map(([id, m]) => (
              <tr key={'p' + id}>
                <td>📤 Pago</td>
                <td>{String(m.compraNumero)}</td>
                <td>—</td>
                <td>{String(m.fecha)}</td>
                <td className="num">{money(Number(m.monto))}</td>
                <td>{String(m.metodo)}</td>
                <td>—</td>
                <td></td>
              </tr>
            ))}
          </tbody>
        </table>
        {ultimosCobros.length + ultimosPagos.length === 0 && <p className="vacio">Aún no hay cobros ni pagos.</p>}
      </section>
    </>
  );
}