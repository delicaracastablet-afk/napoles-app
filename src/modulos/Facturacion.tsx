import {useState} from 'react';
import {useTable, useValue} from 'tinybase/ui-react';
import type {ItemPedido, LineaAsiento} from '../store';
import {store, money, red, hoy, numeroDoc} from '../store';

const FORMAS = ['Crédito (por cobrar)', 'Contado en Bs', 'Contado en divisas (IGTF)'];

export default function Facturacion() {
  const pedidos = useTable('pedidos', store);
  const facturas = useTable('facturas', store);
  const tasa = Number(useValue('tasaBCV', store) ?? 1);
  const ivaPct = Number(useValue('iva', store) ?? 16);
  const igtfPct = Number(useValue('igtf', store) ?? 3);
  const [formas, setFormas] = useState<Record<string, string>>({});

  const facturar = (id: string) => {
    const ped = pedidos[id];
    if (!ped || ped.estado !== 'Pendiente') return;
    const forma = formas[id] ?? FORMAS[0];
    const base = red(Number(ped.total));
    const iva = red((base * ivaPct) / 100);
    const igtf = forma === 'Contado en divisas (IGTF)' ? red((base * igtfPct) / 100) : 0;
    const total = red(base + iva + igtf);

    // Regla de integración: la factura genera el asiento contable automático
    const lineas: LineaAsiento[] = [
      {cuenta: forma.startsWith('Crédito') ? '1102' : '1101', debe: total, haber: 0},
      {cuenta: '4101', debe: 0, haber: base},
      {cuenta: '2101', debe: 0, haber: iva},
    ];
    if (igtf > 0) lineas.push({cuenta: '2102', debe: 0, haber: igtf});

    const numero = numeroDoc('F');
    store.addRow('asientos', {
      numero: numeroDoc('A'),
      fecha: hoy(),
      descripcion: `Factura ${numero} — ${ped.clienteNombre}`,
      lineas: JSON.stringify(lineas),
      origen: 'Automático',
      creado: Date.now(),
    });
    store.addRow('facturas', {
      numero, fecha: hoy(), pedido: String(ped.numero), clienteNombre: String(ped.clienteNombre),
      base, iva, igtf, total, tasa, formaPago: forma, creado: Date.now(),
    });

    // Descontar inventario
    const items = JSON.parse(String(ped.items)) as ItemPedido[];
    for (const it of items) {
      if (store.hasRow('productos', it.productoId)) {
        const actual = Number(store.getCell('productos', it.productoId, 'stock') ?? 0);
        store.setCell('productos', it.productoId, 'stock', red(actual - it.cantidad));
      }
    }
    store.setCell('pedidos', id, 'estado', 'Facturado');
    alert(`✅ Factura ${numero} emitida. Asiento contable generado e inventario actualizado.`);
  };

  const pendientes = Object.entries(pedidos).filter(([, p]) => p.estado === 'Pendiente');
  const lista = Object.entries(facturas).sort(
    (a, b) => Number(b[1].creado ?? 0) - Number(a[1].creado ?? 0),
  );

  return (
    <>
      <section className="tarjeta">
        <h2>🧾 Facturar pedidos pendientes</h2>
        {pendientes.length === 0 && <p className="vacio">No hay pedidos pendientes. Crea uno en la pestaña Pedidos.</p>}
        {pendientes.map(([id, p]) => (
          <div key={id} className="fila-pedido">
            <div>
              <b>{String(p.numero)}</b> · {String(p.clienteNombre)} · <b>${money(Number(p.total))}</b>
              <div className="nota">IVA {ivaPct}% = ${money(red((Number(p.total) * ivaPct) / 100))}</div>
            </div>
            <div className="formulario" style={{marginBottom: 0}}>
              <select
                value={formas[id] ?? FORMAS[0]}
                onChange={(e) => setFormas({...formas, [id]: e.target.value})}
              >
                {FORMAS.map((f) => <option key={f} value={f}>{f}</option>)}
              </select>
              <button className="exito" onClick={() => facturar(id)}>Facturar</button>
            </div>
          </div>
        ))}
        <p className="nota">El IGTF ({igtfPct}%) se aplica solo cuando el pago es en divisas. Facturar descuenta el inventario y genera el asiento automático en Contabilidad.</p>
      </section>

      <section className="tarjeta">
        <h2>📚 Facturas emitidas ({lista.length})</h2>
        <table>
          <thead><tr><th>Número</th><th>Fecha</th><th>Cliente</th><th>Base $</th><th>IVA $</th><th>IGTF $</th><th>Total $</th><th>Total Bs</th><th>Pago</th></tr></thead>
          <tbody>
            {lista.map(([id, f]) => (
              <tr key={id}>
                <td>{f.numero}</td>
                <td>{f.fecha}</td>
                <td>{f.clienteNombre}</td>
                <td className="num">{money(Number(f.base))}</td>
                <td className="num">{money(Number(f.iva))}</td>
                <td className="num">{money(Number(f.igtf))}</td>
                <td className="num"><b>{money(Number(f.total))}</b></td>
                <td className="num">{money(red(Number(f.total) * Number(f.tasa)))}</td>
                <td>{f.formaPago}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {lista.length === 0 && <p className="vacio">Todavía no hay facturas.</p>}
      </section>
    </>
  );
}