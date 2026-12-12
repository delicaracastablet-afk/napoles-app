import {useState} from 'react';
import {useTable, useValue} from 'tinybase/ui-react';
import {store, money, red, hoy} from '../store';
import {imprimirReporteCobranzas} from '../impresion';
import type {FilaCobranza, GrupoCobranza} from '../impresion';

export default function Cobranzas() {
  const cobros = useTable('cobros', store);
  const cobrosNotas = useTable('cobrosNotas', store);
  const facturas = useTable('facturas', store);
  const pedidos = useTable('pedidos', store);
  const clientes = useTable('clientes', store);
  const zonas = useTable('zonas', store);
  const tasa = Number(useValue('tasaBCV', store) ?? 1);

  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [vendedor, setVendedor] = useState('');
  const [metodo, setMetodo] = useState('');
  const [q, setQ] = useState('');

  const nombreZona = (id: string) => (id && zonas[id] ? String(zonas[id].nombre) : '');

  const todas: FilaCobranza[] = [
    ...Object.values(cobros).map((m) => {
      const fac = Object.values(facturas).find((f) => String(f.numero) === String(m.facturaNumero));
      return {
        origen: 'Factura',
        documento: String(m.facturaNumero),
        recibo: String(m.reciboNumero ?? ''),
        fecha: String(m.fecha),
        cliente: fac ? String(fac.clienteNombre) : '—',
        clienteRif: fac ? String(fac.clienteRif ?? '') : '',
        vendedor: fac ? String(fac.vendedorNombre ?? '') : '',
        zona: fac ? String(fac.zonaNombre ?? '') : '',
        metodo: String(m.metodo),
        referencia: String(m.referencia ?? ''),
        observacion: String(m.observacion ?? ''),
        monto: Number(m.monto),
        igtf: Number(m.igtf ?? 0),
        creado: Number(m.creado ?? 0),
      };
    }),
    ...Object.values(cobrosNotas).map((m) => {
      const ped =
        pedidos[String(m.pedidoId ?? '')] ??
        Object.values(pedidos).find((p) => String(p.notaNumero) === String(m.notaNumero));
      const cli = ped ? clientes[String(ped.clienteId ?? '')] : undefined;
      const zid = ped ? String(ped.zonaId ?? '') : '';
      return {
        origen: 'Nota',
        documento: String(m.notaNumero),
        recibo: String(m.reciboNumero ?? ''),
        fecha: String(m.fecha),
        cliente: ped ? String(ped.clienteNombre) : '—',
        clienteRif: cli ? String(cli.rif ?? '') : '',
        vendedor: ped ? String(ped.vendedorNombre ?? '') : '',
        zona: zid ? nombreZona(zid) : '',
        metodo: String(m.metodo),
        referencia: String(m.referencia ?? ''),
        observacion: String(m.observacion ?? ''),
        monto: Number(m.monto),
        igtf: Number(m.igtf ?? 0),
        creado: Number(m.creado ?? 0),
      };
    }),
  ];

  let lista = [...todas].sort((a, b) => (a.fecha === b.fecha ? b.creado - a.creado : a.fecha < b.fecha ? 1 : -1));
  if (desde) lista = lista.filter((x) => x.fecha >= desde);
  if (hasta) lista = lista.filter((x) => x.fecha <= hasta);
  if (vendedor) lista = lista.filter((x) => x.vendedor === vendedor);
  if (metodo) lista = lista.filter((x) => x.metodo === metodo);
  const qq = q.trim().toLowerCase();
  if (qq) {
    lista = lista.filter((x) =>
      [x.cliente, x.documento, x.recibo, x.referencia].some((v) => v.toLowerCase().includes(qq)),
    );
  }

  const totalMonto = red(lista.reduce((s, x) => s + x.monto, 0));
  const totalIgtf = red(lista.reduce((s, x) => s + x.igtf, 0));

  const gruposMap = new Map<string, FilaCobranza[]>();
  for (const f of lista) {
    const v = f.vendedor || 'Sin vendedor';
    gruposMap.set(v, [...(gruposMap.get(v) ?? []), f]);
  }
  const grupos: GrupoCobranza[] = [...gruposMap.entries()].map(([v, filas]) => ({
    vendedor: v,
    zona: filas[0]?.zona ?? '',
    filas,
    total: red(filas.reduce((s, x) => s + x.monto, 0)),
    igtf: red(filas.reduce((s, x) => s + x.igtf, 0)),
  }));

  const vendedoresUnicos = Array.from(new Set(todas.map((x) => x.vendedor).filter((v) => v !== '')));
  const metodosUnicos = Array.from(new Set(todas.map((x) => x.metodo).filter((v) => v !== '')));

  const limpiarFiltros = () => {
    setDesde(''); setHasta(''); setVendedor(''); setMetodo(''); setQ('');
  };

  const imprimir = () => {
    if (lista.length === 0) {
      alert('No hay cobranzas que coincidan con los filtros.');
      return;
    }
    imprimirReporteCobranzas({
      fechaEmision: hoy(),
      periodo: `${desde || 'inicio'} — ${hasta || 'hoy'}`,
      filtros: [
        vendedor && 'Vendedor: ' + vendedor,
        metodo && 'Método: ' + metodo,
        qq && 'Búsqueda: ' + q.trim(),
      ]
        .filter(Boolean)
        .join(' · '),
      grupos,
      total: totalMonto,
      igtf: totalIgtf,
      tasa,
    });
  };

  return (
    <>
      <div style={{display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 14}}>
        <section className="tarjeta" style={{flex: 1, minWidth: 200, marginBottom: 0}}>
          <h2>💵 Cobrado (filtro)</h2>
          <p style={{fontSize: '1.5rem', margin: 0}}><b>${money(totalMonto)}</b></p>
          <p className="nota">≈ Bs {money(red(totalMonto * tasa))}</p>
        </section>
        <section className="tarjeta" style={{flex: 1, minWidth: 160, marginBottom: 0}}>
          <h2>🧾 IGTF</h2>
          <p style={{fontSize: '1.5rem', margin: 0}}><b>${money(totalIgtf)}</b></p>
          <p className="nota">≈ Bs {money(red(totalIgtf * tasa))}</p>
        </section>
        <section className="tarjeta" style={{flex: 1, minWidth: 140, marginBottom: 0}}>
          <h2>🔢 Cobros</h2>
          <p style={{fontSize: '1.5rem', margin: 0}}><b>{lista.length}</b></p>
          <p className="nota">de {todas.length} registrados</p>
        </section>
      </div>

      <section className="tarjeta">
        <h2>🔎 Filtros del listado</h2>
        <div className="formulario">
          <label className="nota">Desde
            <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} />
          </label>
          <label className="nota">Hasta
            <input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} />
          </label>
          <select value={vendedor} onChange={(e) => setVendedor(e.target.value)}>
            <option value="">Todos los vendedores</option>
            {vendedoresUnicos.map((v) => <option key={v} value={v}>{v}</option>)}
          </select>
          <select value={metodo} onChange={(e) => setMetodo(e.target.value)}>
            <option value="">Todos los métodos</option>
            {metodosUnicos.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>
        <div className="formulario">
          <input
            placeholder="🔎 Buscar por cliente, recibo, documento o referencia… (ej. jose, RC-000002, F-000051)"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            style={{flex: 3}}
          />
          <button className="primario" onClick={imprimir}>🖨️ Imprimir reporte</button>
          <button className="peligro" onClick={limpiarFiltros}>✕ Limpiar</button>
        </div>
        <p className="nota">
          Combina filtros como quieras: por ejemplo "mes de diciembre + María + Transferencia" para cerrar la
          cobranza de la semana. El reporte impreso sale agrupado por vendedor con subtotales y el total general
          en $ y Bs.
        </p>
      </section>

      <section className="tarjeta">
        <h2>👥 Resumen por vendedor</h2>
        <table>
          <thead><tr><th>Vendedor</th><th>Zona</th><th>Cobros</th><th>Total $</th><th>IGTF $</th><th>Total Bs</th></tr></thead>
          <tbody>
            {grupos.map((g) => (
              <tr key={g.vendedor}>
                <td><b>{g.vendedor}</b></td>
                <td>{g.zona || '—'}</td>
                <td className="num">{g.filas.length}</td>
                <td className="num"><b>{money(g.total)}</b></td>
                <td className="num">{g.igtf ? money(g.igtf) : '—'}</td>
                <td className="num">{money(red(g.total * tasa))}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {grupos.length === 0 && <p className="vacio">Sin cobranzas para los filtros actuales.</p>}
      </section>

      <section className="tarjeta">
        <h2>🧾 Detalle de cobranzas ({lista.length})</h2>
        <table>
          <thead>
            <tr><th>Fecha</th><th>Recibo</th><th>Doc.</th><th>Cliente</th><th>Vendedor</th><th>Método / Referencia</th><th>Monto $</th><th>IGTF $</th><th>Bs</th></tr>
          </thead>
          <tbody>
            {lista.map((f, n) => (
              <tr key={n}>
                <td>{f.fecha}</td>
                <td><b>{f.recibo || '—'}</b></td>
                <td>{f.origen === 'Factura' ? 'F' : 'NE'}-{f.documento}</td>
                <td>
                  {f.cliente}
                  {f.observacion && <div className="nota">💬 {f.observacion}</div>}
                </td>
                <td>{f.vendedor || '—'}</td>
                <td>
                  {f.metodo}
                  {f.referencia && <div className="nota">Ref: {f.referencia}</div>}
                </td>
                <td className="num"><b>{money(f.monto)}</b></td>
                <td className="num">{f.igtf ? money(f.igtf) : '—'}</td>
                <td className="num">{money(red(f.monto * tasa))}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {lista.length === 0 && <p className="vacio">No hay cobranzas registradas con estos filtros.</p>}
      </section>
    </>
  );
}