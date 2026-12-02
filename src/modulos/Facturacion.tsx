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
      base, iva, igtf, total, tasa, formaPago: forma, cobrado: 0, creado: Date.now(),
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
              return (
                <tr key={id}>
                  <td>{String(f.numero)}</td>
                  <td>{String(f.fecha)}</td>
                  <td>{String(f.clienteNombre)}</td>
                  <td className="num"><b>{money(Number(f.total))}</b></td>
                  <td className="num">{money(red(Number(f.total) * Number(f.tasa)))}</td>
                  <td className="num">{String(f.formaPago).startsWith('Crédito') ? money(saldo) : '—'}</td>
                  <td>{String(f.formaPago)}</td>
                  <td><button className="primario" style={{padding: '6px 10px'}} onClick={() => imprimirFactura(f)}>🖨️ Imprimir</button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {lista.length === 0 && <p className="vacio">Todavía no hay facturas.</p>}
      </section>
    </>
  );
}