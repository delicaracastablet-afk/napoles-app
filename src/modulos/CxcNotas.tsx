import {useState} from 'react';
import {useTable, useValue} from 'tinybase/ui-react';
import type {LineaAsiento} from '../store';
import {store, money, red, hoy, siguienteNumero} from '../store';
import {imprimirRecibo} from '../impresion';

const METODOS = ['Efectivo Bs', 'Transferencia / Pago móvil Bs', 'Divisas (IGTF)'];

export default function CxcNotas() {
  const pedidos = useTable('pedidos', store);
  const clientes = useTable('clientes', store);
  const zonas = useTable('zonas', store);
  const cobros = useTable('cobrosNotas', store);
  const tasa = Number(useValue('tasaBCV', store) ?? 1);
  const igtfPct = Number(useValue('igtf', store) ?? 3);

  const [cobroDe, setCobroDe] = useState('');
  const [monto, setMonto] = useState('');
  const [metodo, setMetodo] = useState(METODOS[0]);
  const [referencia, setReferencia] = useState('');
  const [observacion, setObservacion] = useState('');
  const [busqueda, setBusqueda] = useState('');

  const nombreZona = (id: string) => (id && zonas[id] ? String(zonas[id].nombre) : '');

  const notas = Object.entries(pedidos)
    .filter(([, p]) => String(p.notaNumero ?? '') !== '' && String(p.estado) !== 'Anulado')
    .map(([id, p]) => ({id, p, saldo: red(Number(p.total) - Number(p.cobradoNota ?? 0))}))
    .sort((a, b) => Number(b.p.creado ?? 0) - Number(a.p.creado ?? 0));

  const q = busqueda.trim().toLowerCase();
  const notasFiltradas = q
    ? notas.filter(
        ({p}) =>
          String(p.clienteNombre).toLowerCase().includes(q) ||
          String(p.notaNumero ?? '').toLowerCase().includes(q) ||
          String(p.numero).toLowerCase().includes(q),
      )
    : notas;

  const porCobrar = red(
    notas
      .filter((n) => String(n.p.estado) !== 'Facturado')
      .reduce((s, n) => s + Math.max(n.saldo, 0), 0),
  );

  const grupos = new Map<string, {zona: string; n: number; saldo: number}>();
  for (const {p, saldo} of notasFiltradas) {
    const v = String(p.vendedorNombre || 'Sin vendedor');
    const z = nombreZona(String(p.zonaId ?? ''));
    const g = grupos.get(v) ?? {zona: z, n: 0, saldo: 0};
    g.n += 1;
    g.saldo = red(g.saldo + Math.max(saldo, 0));
    if (!g.zona && z) g.zona = z;
    grupos.set(v, g);
  }

  const registrarCobro = (id: string, saldo: number) => {
    const p = pedidos[id];
    const m = red(Number(monto));
    if (!p || !(m > 0) || m > saldo) {
      alert('Monto inválido: debe ser mayor que cero y menor o igual al saldo.');
      return;
    }
    const igtf = metodo === 'Divisas (IGTF)' ? red((m * igtfPct) / 100) : 0;
    store.addRow('cobrosNotas', {
      notaNumero: String(p.notaNumero),
      pedidoId: id,
      fecha: hoy(),
      monto: m,
      igtf,
      metodo,
      referencia,
      observacion,
      reciboNumero: siguienteNumero('seqRecibo', 'RC'),
      creado: Date.now(),
    });
    store.setCell('pedidos', id, 'cobradoNota', red(Number(p.cobradoNota ?? 0) + m));
    const lineas: LineaAsiento[] = [
      {cuenta: '1101', debe: red(m + igtf), haber: 0},
      {cuenta: '4101', debe: 0, haber: m},
    ];
    if (igtf > 0) lineas.push({cuenta: '2102', debe: 0, haber: igtf});
    store.addRow('asientos', {
      numero: siguienteNumero('seqAsiento', 'A'),
      fecha: hoy(),
      descripcion: `Cobro nota ${p.notaNumero} — ${p.clienteNombre} (${metodo})`,
      lineas: JSON.stringify(lineas),
      origen: 'Automático',
      creado: Date.now(),
    });
    setCobroDe(''); setMonto(''); setReferencia(''); setObservacion('');
    alert('✅ Cobro registrado y asiento generado. Puedes imprimir el recibo en el historial de abajo.');
  };

  const imprimirReciboDe = (m: Record<string, unknown>) => {
    const ped = pedidos[String(m.pedidoId ?? '')] ??
      Object.values(pedidos).find((x) => String(x.notaNumero) === String(m.notaNumero));
    const cli = ped ? clientes[String(ped.clienteId ?? '')] : undefined;
    const zid = ped ? String(ped.zonaId ?? '') : '';
    imprimirRecibo({
      numero: String(m.reciboNumero ?? ''),
      fecha: String(m.fecha),
      clienteNombre: ped ? String(ped.clienteNombre) : '—',
      clienteRif: cli ? String(cli.rif) : '',
      clienteDireccion: cli ? String(cli.direccion) : '',
      clienteTelefono: cli ? String(cli.telefono) : '',
      vendedor: ped ? String(ped.vendedorNombre ?? '') : '',
      zona: zid ? nombreZona(zid) : '',
      documento: 'Nota de entrega ' + String(m.notaNumero),
      monto: Number(m.monto),
      igtf: Number(m.igtf ?? 0),
      metodo: String(m.metodo),
      referencia: String(m.referencia ?? ''),
      observacion: String(m.observacion ?? ''),
      tasa: Number(store.getValue('tasaBCV') ?? 1),
    });
  };

  const historial = Object.entries(cobros).sort(
    (a, b) => Number(b[1].creado ?? 0) - Number(a[1].creado ?? 0),
  );

  return (
    <>
      <section className="tarjeta" style={{marginBottom: 14}}>
        <h2>💰 Por cobrar en notas de entrega (total general)</h2>
        <p style={{fontSize: '1.6rem', margin: 0}}><b>${money(porCobrar)}</b></p>
        <p className="nota">≈ Bs {money(red(porCobrar * tasa))} · No incluye notas ya facturadas (esas se cobran en Fiscal).</p>
      </section>

      <section className="tarjeta">
        <h2>👥 Resumen por vendedor {q && <span className="badge pendiente">🔎 filtro activo</span>}</h2>
        <div style={{display: 'flex', gap: 12, flexWrap: 'wrap'}}>
          {[...grupos.entries()].map(([vendedor, g]) => (
            <section key={vendedor} className="tarjeta" style={{flex: '1 1 220px', marginBottom: 0}}>
              <h2>👤 {vendedor}</h2>
              {g.zona && <p className="nota">🗺️ {g.zona}</p>}
              <p style={{margin: '6px 0'}}>📄 Notas: <b>{g.n}</b></p>
              <p style={{fontSize: '1.3rem', margin: '6px 0'}}><b>${money(g.saldo)}</b></p>
              <p className="nota">≈ Bs {money(red(g.saldo * tasa))} por cobrar</p>
            </section>
          ))}
          {grupos.size === 0 && (
            <p className="vacio">
              {q ? 'Ninguna nota coincide con la búsqueda.' : 'Aún no hay notas de entrega registradas.'}
            </p>
          )}
        </div>
      </section>

      <section className="tarjeta">
        <h2>📄 Cuentas por cobrar — Notas de entrega ({notasFiltradas.length}{q ? ` de ${notas.length}` : ''})</h2>
        <div className="formulario">
          <input
            placeholder="🔎 Buscar por cliente, Nº de nota o Nº de pedido… (ej. jose, NE-000003, P-000012)"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            style={{flex: 3}}
          />
          {q && (
            <button className="peligro" onClick={() => setBusqueda('')}>✕ Limpiar</button>
          )}
        </div>
        {notasFiltradas.length === 0 && (
          <p className="vacio">
            {q
              ? 'Sin coincidencias. Prueba con otro nombre o número, o pulsa ✕ Limpiar.'
              : 'Aún no hay notas de entrega. Se generan al pulsar 🖨️ Nota entrega en la pestaña Pedidos.'}
          </p>
        )}
        {notasFiltradas.map(({id, p, saldo}) => {
          const facturado = String(p.estado) === 'Facturado';
          return (
            <div key={id}>
              <div className="fila-pedido">
                <div>
                  <b>{String(p.notaNumero)}</b> · {String(p.fecha)} · {String(p.clienteNombre)}
                  <span className={'badge ' + (saldo <= 0 ? 'facturado' : 'pendiente')}>
                    {saldo <= 0 ? 'Cobrada' : 'Pendiente'}
                  </span>
                  {facturado && <span className="badge facturado">Facturada</span>}
                  <span className="badge pendiente">👤 {String(p.vendedorNombre || '—')}</span>
                  <div className="nota">
                    Pedido {String(p.numero)} · Total ${money(Number(p.total))} · Cobrado ${money(Number(p.cobradoNota ?? 0))}
                  </div>
                </div>
                <div style={{whiteSpace: 'nowrap'}}>
                  <b>Saldo ${money(saldo)}</b>
                  {!facturado && saldo > 0 && (
                    <button className="exito" style={{marginLeft: 8}} onClick={() => {setCobroDe(id); setMonto(String(saldo)); setReferencia(''); setObservacion('');}}>
                      Cobrar
                    </button>
                  )}
                </div>
              </div>
              {cobroDe === id && (
                <div className="formulario" style={{marginTop: 8}}>
                  <input type="number" min="0" step="0.01" value={monto} onChange={(e) => setMonto(e.target.value)} placeholder="Monto $" />
                  <select value={metodo} onChange={(e) => setMetodo(e.target.value)}>
                    {METODOS.map((m) => <option key={m} value={m}>{m}</option>)}
                  </select>
                  <input placeholder="Referencia bancaria (ej. últ. 8 dígitos o Nº de operación)" value={referencia} onChange={(e) => setReferencia(e.target.value)} style={{flex: 2}} />
                  <input placeholder="Observación (ej. pago parcial, cheque N°…)" value={observacion} onChange={(e) => setObservacion(e.target.value)} style={{flex: 2}} />
                  <button className="exito" onClick={() => registrarCobro(id, saldo)}>Confirmar cobro</button>
                  <button className="peligro" onClick={() => setCobroDe('')}>Cancelar</button>
                  {metodo === 'Divisas (IGTF)' && (
                    <span className="nota">+ IGTF {igtfPct}% = ${money(red((Number(monto) || 0) * igtfPct / 100))}</span>
                  )}
                </div>
              )}
            </div>
          );
        })}
        <p className="nota">
          El buscador filtra al instante por cliente, número de nota o número de pedido, y las tarjetas por vendedor
          se recalculan con lo filtrado. El total general de arriba siempre muestra toda la cartera.
        </p>
      </section>

      <section className="tarjeta">
        <h2>🧾 Historial de cobros de notas</h2>
        <table>
          <thead><tr><th>Recibo</th><th>Nota</th><th>Fecha</th><th>Monto $</th><th>Método</th><th>Referencia</th><th></th></tr></thead>
          <tbody>
            {historial.map(([id, m]) => (
              <tr key={id}>
                <td><b>{String(m.reciboNumero ?? '') || '—'}</b></td>
                <td>{String(m.notaNumero)}</td>
                <td>{String(m.fecha)}</td>
                <td className="num">{money(Number(m.monto))}</td>
                <td>{String(m.metodo)}</td>
                <td className="nota">{String(m.referencia ?? '') || '—'}</td>
                <td>
                  <button className="primario" style={{padding: '6px 10px'}} onClick={() => imprimirReciboDe(m)}>
                    🖨️ Recibo
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {historial.length === 0 && <p className="vacio">Aún no hay cobros registrados.</p>}
      </section>
    </>
  );
}