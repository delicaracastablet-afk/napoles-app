import {useState} from 'react';
import {useTable, useValue} from 'tinybase/ui-react';
import type {ItemPedido, LineaAsiento} from '../store';
import {store, money, red, hoy, siguienteNumero} from '../store';
import {imprimirDocumento, datosEmpresa} from '../impresion';

const FORMAS = ['Crédito (por cobrar)', 'Contado en Bs', 'Contado en divisas (IGTF)'];

export default function Facturacion() {
  const pedidos = useTable('pedidos', store);
  const facturas = useTable('facturas', store);
  const clientes = useTable('clientes', store);
  const zonas = useTable('zonas', store);
  const tasa = Number(useValue('tasaBCV', store) ?? 1);
  const ivaPct = Number(useValue('iva', store) ?? 16);
  const igtfPct = Number(useValue('igtf', store) ?? 3);
  const [formas, setFormas] = useState<Record<string, string>>({});
  const [editPrecios, setEditPrecios] = useState<Record<string, boolean>>({});

  const cambiarPrecioPedido = (id: string, itemsActuales: ItemPedido[], n: number, precio: number) => {
    const arr = itemsActuales.map((x, xi) => (xi === n ? {...x, precio: Math.max(0, precio)} : x));
    const nuevoTotal = red(arr.reduce((s, x) => s + x.precio * x.cantidad, 0));
    store.setCell('pedidos', id, 'items', JSON.stringify(arr));
    store.setCell('pedidos', id, 'total', nuevoTotal);
  };

  const facturar = (id: string) => {
    const ped = pedidos[id];
    if (!ped || ped.estado !== 'Pendiente') return;
    const forma = formas[id] ?? FORMAS[0];
    const base = red(Number(ped.total));
    const iva = red((base * ivaPct) / 100);
    const igtf = forma === 'Contado en divisas (IGTF)' ? red((base * igtfPct) / 100) : 0;
    const total = red(base + iva + igtf);

    const cliente = clientes[String(ped.clienteId ?? '')] ??
      Object.values(clientes).find((c) => String(c.nombre) === String(ped.clienteNombre));
    const zid = String(ped.zonaId ?? '');
    const zonaNombre = zid && zonas[zid] ? String(zonas[zid].nombre) : '';

    const lineas: LineaAsiento[] = [
      {cuenta: forma.startsWith('Crédito') ? '1102' : '1101', debe: total, haber: 0},
      {cuenta: '4101', debe: 0, haber: base},
      {cuenta: '2101', debe: 0, haber: iva},
    ];
    if (igtf > 0) lineas.push({cuenta: '2102', debe: 0, haber: igtf});

    const numero = siguienteNumero('seqFactura', 'F');
    store.addRow('asientos', {
      numero: siguienteNumero('seqAsiento', 'A'),
      fecha: hoy(),
      descripcion: `Factura ${numero} — ${ped.clienteNombre}`,
      lineas: JSON.stringify(lineas),
      origen: 'Automático',
      creado: Date.now(),
    });
    store.addRow('facturas', {
      numero, fecha: hoy(), pedido: String(ped.numero),
      clienteNombre: String(ped.clienteNombre),
      clienteRif: cliente ? String(cliente.rif) : '',
      clienteDireccion: cliente ? String(cliente.direccion) : '',
      clienteTelefono: cliente ? String(cliente.telefono) : '',
      vendedorNombre: String(ped.vendedorNombre ?? ''),
      zonaNombre,
      items: String(ped.items),
      base, iva, igtf, total, tasa, formaPago: forma, cobrado: 0, estado: 'Activa', creado: Date.now(),
    });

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

  const anular = (id: string) => {
    const f = facturas[id];
    if (!f || String(f.estado ?? 'Activa') === 'Anulada') return;
    if (Number(f.cobrado ?? 0) > 0 || Number(f.devuelto ?? 0) > 0) {
      alert('⚠️ No se puede anular: la factura tiene cobros o devoluciones registradas.\nUsa la pestaña Devoluciones para reversos parciales o totales.');
      return;
    }
    if (
      !confirm(
        `¿ANULAR la factura ${f.numero} de ${f.clienteNombre}?\n\n• Se repone el inventario.\n• Se genera el asiento de reverso (Ventas e IVA al Debe).\n• El pedido vuelve a Pendiente para re-facturarlo.\n• El número NO se reutiliza (exigencia fiscal).`,
      )
    ) return;

    const items = JSON.parse(String(f.items ?? '[]')) as ItemPedido[];
    for (const it of items) {
      if (store.hasRow('productos', it.productoId)) {
        const actual = Number(store.getCell('productos', it.productoId, 'stock') ?? 0);
        store.setCell('productos', it.productoId, 'stock', red(actual + it.cantidad));
      }
    }
    const lineas: LineaAsiento[] = [
      {cuenta: '4101', debe: Number(f.base), haber: 0},
      {cuenta: '2101', debe: Number(f.iva), haber: 0},
      {cuenta: String(f.formaPago).startsWith('Crédito') ? '1102' : '1101', debe: 0, haber: Number(f.total)},
    ];
    store.addRow('asientos', {
      numero: siguienteNumero('seqAsiento', 'A'),
      fecha: hoy(),
      descripcion: `ANULACIÓN factura ${f.numero} — ${f.clienteNombre}`,
      lineas: JSON.stringify(lineas),
      origen: 'Automático',
      creado: Date.now(),
    });
    const ped = Object.entries(pedidos).find(([, p]) => String(p.numero) === String(f.pedido));
    if (ped) store.setCell('pedidos', ped[0], 'estado', 'Pendiente');
    store.setCell('facturas', id, 'estado', 'Anulada');
    alert(`✅ Factura ${f.numero} anulada. El consecutivo queda reservado y el pedido está disponible para re-facturar.`);
  };

  const imprimirFactura = (f: Record<string, unknown>) => {
    imprimirDocumento({
      ...datosEmpresa(),
      titulo: 'FACTURA',
      numero: String(f.numero),
      fecha: String(f.fecha),
      clienteNombre: String(f.clienteNombre),
      clienteRif: String(f.clienteRif ?? ''),
      clienteDireccion: String(f.clienteDireccion ?? ''),
      clienteTelefono: String(f.clienteTelefono ?? ''),
      vendedor: String(f.vendedorNombre ?? ''),
      zona: String(f.zonaNombre ?? ''),
      marcaAgua: String(f.estado ?? 'Activa') === 'Anulada' ? 'ANULADA' : undefined,
      items: JSON.parse(String(f.items ?? '[]')) as ItemPedido[],
      tasa: Number(f.tasa) || tasa,
      alicuota: ivaPct,
      base: Number(f.base), iva: Number(f.iva), igtf: Number(f.igtf), total: Number(f.total),
      condicion: String(f.formaPago),
      leyenda: 'Documento emitido conforme a la Providencia Administrativa SNAT/2011/0071. Original: Cliente — Copia: Emisor.',
      conPrecios: true,
      conFirma: false,
    });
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
        {pendientes.map(([id, p]) => {
          const itemsPed = JSON.parse(String(p.items)) as ItemPedido[];
          return (
            <div key={id}>
              <div className="fila-pedido">
                <div>
                  <b>{String(p.numero)}</b> · {String(p.clienteNombre)} · <b>${money(Number(p.total))}</b>
                  <div className="nota">IVA {ivaPct}% = ${money(red((Number(p.total) * ivaPct) / 100))}</div>
                </div>
                <div className="formulario" style={{marginBottom: 0}}>
                  <button
                    className="primario"
                    onClick={() => setEditPrecios({...editPrecios, [id]: !editPrecios[id]})}
                  >
                    ✏️ Precios
                  </button>
                  <select
                    value={formas[id] ?? FORMAS[0]}
                    onChange={(e) => setFormas({...formas, [id]: e.target.value})}
                  >
                    {FORMAS.map((f) => <option key={f} value={f}>{f}</option>)}
                  </select>
                  <button className="exito" onClick={() => facturar(id)}>Facturar</button>
                </div>
              </div>
              {editPrecios[id] && (
                <table style={{marginTop: 8}}>
                  <thead><tr><th>Producto</th><th>Cant.</th><th>Precio $ (editable)</th><th>Subtotal $</th></tr></thead>
                  <tbody>
                    {itemsPed.map((it, n) => (
                      <tr key={n}>
                        <td>{it.nombre}</td>
                        <td className="num">{it.cantidad}</td>
                        <td>
                          <input
                            type="number" min="0" step="0.01"
                            value={it.precio}
                            onChange={(e) => cambiarPrecioPedido(id, itemsPed, n, Number(e.target.value) || 0)}
                            style={{maxWidth: 110, textAlign: 'right'}}
                          />
                        </td>
                        <td className="num">{money(red(it.precio * it.cantidad))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          );
        })}
        <p className="nota">Con ✏️ Precios ajustas el precio de cada línea antes de facturar (el total y el IVA se recalculan solos). El IGTF ({igtfPct}%) se aplica en pagos en divisas. Las facturas a crédito quedan en <b>Tesorería → Cuentas por Cobrar</b>.</p>
      </section>

      <section className="tarjeta">
        <h2>📚 Facturas emitidas ({lista.length})</h2>
        <table>
          <thead><tr><th>Número</th><th>Fecha</th><th>Cliente</th><th>Total $</th><th>Total Bs</th><th>Saldo $</th><th>Pago</th><th></th></tr></thead>
          <tbody>
            {lista.map(([id, f]) => {
              const saldo = red(Number(f.total) - Number(f.cobrado ?? 0));
              const estF = String(f.estado ?? 'Activa');
              return (
                <tr key={id}>
                  <td>
                    {String(f.numero)}
                    {estF === 'Anulada' && <span className="badge anulado" style={{marginLeft: 6}}>ANULADA</span>}
                  </td>
                  <td>{String(f.fecha)}</td>
                  <td>{String(f.clienteNombre)}</td>
                  <td className="num"><b>{money(Number(f.total))}</b></td>
                  <td className="num">{money(red(Number(f.total) * Number(f.tasa)))}</td>
                  <td className="num">{String(f.formaPago).startsWith('Crédito') && estF !== 'Anulada' ? money(saldo) : '—'}</td>
                  <td>{String(f.formaPago)}</td>
                  <td style={{whiteSpace: 'nowrap'}}>
                    <button className="primario" style={{padding: '6px 10px'}} onClick={() => imprimirFactura(f)}>🖨️ Imprimir</button>
                    {estF !== 'Anulada' && (
                      <button className="peligro" style={{padding: '6px 10px', marginLeft: 6}} onClick={() => anular(id)}>Anular</button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {lista.length === 0 && <p className="vacio">Todavía no hay facturas.</p>}
        <p className="nota">
          Anular una factura: repone inventario, genera el asiento de reverso y devuelve el pedido a Pendiente.
          El número anulado <b>no se reutiliza</b> (la serie fiscal debe conservar el hueco, como exige el SENIAT).
          Si la factura ya tiene cobros o devoluciones, el sistema no deja anularla: usa <b>Devoluciones</b>.
        </p>
      </section>
    </>
  );
}