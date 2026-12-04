import {useState} from 'react';
import {useTable, useValue} from 'tinybase/ui-react';
import type {ItemPedido, LineaAsiento} from '../store';
import {store, money, red, hoy, siguienteNumero} from '../store';
import {imprimirDocumento, datosEmpresa} from '../impresion';

export default function Devoluciones() {
  const facturas = useTable('facturas', store);
  const devoluciones = useTable('devoluciones', store);
  const tasa = Number(useValue('tasaBCV', store) ?? 1);

  const [facturaId, setFacturaId] = useState('');
  const [cants, setCants] = useState<Record<string, number>>({});
  const [precios, setPrecios] = useState<Record<string, number>>({});
  const [motivo, setMotivo] = useState('');

  const factura = facturas[facturaId];
  const itemsFactura = factura ? (JSON.parse(String(factura.items ?? '[]')) as ItemPedido[]) : [];
  const precioDe = (n: number, original: number) => precios[String(n)] ?? original;
  const devItems = itemsFactura
    .map((it, n) => ({...it, precio: precioDe(n, it.precio), dev: cants[String(n)] ?? 0}))
    .filter((x) => x.dev > 0);
  const base = red(devItems.reduce((s, i) => s + i.precio * i.dev, 0));
  const iva = factura && Number(factura.base) > 0 ? red((base * Number(factura.iva)) / Number(factura.base)) : 0;
  const total = red(base + iva);

  const cambiarFactura = (id: string) => {
    setFacturaId(id);
    setCants({});
    setPrecios({});
  };

  const registrar = () => {
    if (!factura) {
      alert('Elige la factura de origen.');
      return;
    }
    if (devItems.length === 0) {
      alert('Indica las cantidades a devolver.');
      return;
    }
    if (!motivo) {
      alert('Escribe el motivo de la devolución.');
      return;
    }
    const numero = siguienteNumero('seqDevolucion', 'D');
    store.addRow('devoluciones', {
      numero,
      fecha: hoy(),
      facturaNumero: String(factura.numero),
      clienteNombre: String(factura.clienteNombre),
      items: JSON.stringify(devItems.map((i) => ({productoId: i.productoId, nombre: i.nombre, precio: i.precio, cantidad: i.dev}))),
      base, iva, total, motivo, creado: Date.now(),
    });
    for (const i of devItems) {
      if (store.hasRow('productos', i.productoId)) {
        const actual = Number(store.getCell('productos', i.productoId, 'stock') ?? 0);
        store.setCell('productos', i.productoId, 'stock', red(actual + i.dev));
      }
    }
    const lineas: LineaAsiento[] = [
      {cuenta: '4101', debe: base, haber: 0},
      {cuenta: '2101', debe: iva, haber: 0},
      {cuenta: String(factura.formaPago).startsWith('Crédito') ? '1102' : '1101', debe: 0, haber: total},
    ];
    store.addRow('asientos', {
      numero: siguienteNumero('seqAsiento', 'A'),
      fecha: hoy(),
      descripcion: `Devolución ${numero} — factura ${factura.numero} (${motivo})`,
      lineas: JSON.stringify(lineas),
      origen: 'Automático',
      creado: Date.now(),
    });
    store.setCell('facturas', facturaId, 'devuelto', red(Number(factura.devuelto ?? 0) + total));
    setFacturaId(''); setCants({}); setPrecios({}); setMotivo('');
    alert(`✅ Devolución ${numero} registrada: inventario repuesto y asiento de reverso generado. Imprime la nota de crédito abajo.`);
  };

  const imprimirNC = (d: Record<string, unknown>) => {
    const fac = Object.values(facturas).find((f) => String(f.numero) === String(d.facturaNumero));
    imprimirDocumento({
      ...datosEmpresa(),
      titulo: 'NOTA DE CRÉDITO',
      numero: String(d.numero),
      fecha: String(d.fecha),
      clienteNombre: String(d.clienteNombre),
      clienteRif: fac ? String(fac.clienteRif ?? '') : '',
      clienteDireccion: fac ? String(fac.clienteDireccion ?? '') : '',
      clienteTelefono: fac ? String(fac.clienteTelefono ?? '') : '',
      items: JSON.parse(String(d.items)) as ItemPedido[],
      tasa: Number(store.getValue('tasaBCV') ?? 1),
      alicuota: Number(store.getValue('iva') ?? 16),
      base: Number(d.base), iva: Number(d.iva), igtf: 0, total: Number(d.total),
      condicion: 'Reverso de factura ' + String(d.facturaNumero),
      leyenda: 'Nota de Crédito emitida conforme a la Providencia Administrativa SNAT/2011/0071. Anula montos de la factura referida. Motivo: ' + String(d.motivo),
      conPrecios: true,
      conFirma: false,
      conPago: false,
    });
  };

  const lista = Object.entries(devoluciones).sort(
    (a, b) => Number(b[1].creado ?? 0) - Number(a[1].creado ?? 0),
  );
  const opcionesFactura = Object.entries(facturas)
    .filter(([, f]) => String(f.estado ?? 'Activa') !== 'Anulada')
    .sort((a, b) => Number(b[1].creado ?? 0) - Number(a[1].creado ?? 0));

  return (
    <>
      <section className="tarjeta">
        <h2>↩️ Registrar devolución</h2>
        <div className="formulario">
          <select value={facturaId} onChange={(e) => cambiarFactura(e.target.value)}>
            <option value="">— Elige la factura de origen —</option>
            {opcionesFactura.map(([id, f]) => (
              <option key={id} value={id}>
                {String(f.numero)} · {String(f.fecha)} · {String(f.clienteNombre)} · ${money(Number(f.total))}
              </option>
            ))}
          </select>
        </div>
        {factura && (
          <>
            <table>
              <thead><tr><th>Producto</th><th>Vendido</th><th>Precio $ (editable)</th><th>Cantidad a devolver</th></tr></thead>
              <tbody>
                {itemsFactura.map((it, n) => (
                  <tr key={n}>
                    <td>{it.nombre}</td>
                    <td className="num">{it.cantidad}</td>
                    <td>
                      <input
                        type="number" min="0" step="0.01"
                        value={precioDe(n, it.precio)}
                        onChange={(e) => setPrecios({...precios, [String(n)]: Math.max(0, Number(e.target.value) || 0)})}
                        style={{maxWidth: 110, textAlign: 'right'}}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        min="0"
                        max={it.cantidad}
                        value={cants[String(n)] ?? 0}
                        onChange={(e) => setCants({...cants, [String(n)]: Math.max(0, Math.min(Number(e.target.value) || 0, it.cantidad))})}
                        style={{maxWidth: 110}}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="formulario" style={{marginTop: 10}}>
              <input placeholder="Motivo (ej. producto dañado, error de despacho)" value={motivo} onChange={(e) => setMotivo(e.target.value)} style={{flex: 2}} />
            </div>
            <p>
              <b>Reverso: base ${money(base)} + IVA ${money(iva)} = ${money(total)}</b> ≈ Bs {money(red(total * tasa))}
            </p>
            <button className="exito" onClick={registrar}>↩️ Registrar devolución</button>
            <p className="nota">El precio viene de la factura, pero puedes ajustarlo por línea (por ejemplo, devolución con precio negociado). Al registrar: el inventario se repone, se genera el asiento de reverso y queda lista la nota de crédito.</p>
          </>
        )}
      </section>

      <section className="tarjeta">
        <h2>📋 Devoluciones ({lista.length})</h2>
        {lista.length === 0 && <p className="vacio">Todavía no hay devoluciones.</p>}
        {lista.map(([id, d]) => {
          const detalle = (JSON.parse(String(d.items)) as ItemPedido[])
            .map((i) => `${i.cantidad} × ${i.nombre}`).join(', ');
          return (
            <div key={id} className="fila-pedido">
              <div>
                <b>{String(d.numero)}</b> · {String(d.fecha)} · {String(d.clienteNombre)}
                <span className="badge anulado">Factura {String(d.facturaNumero)}</span>
                <div className="nota">{String(d.motivo)} · {detalle}</div>
              </div>
              <div style={{whiteSpace: 'nowrap'}}>
                <b>-${money(Number(d.total))}</b>
                <button className="primario" style={{padding: '6px 10px', marginLeft: 8}} onClick={() => imprimirNC(d)}>🖨️ Nota de crédito</button>
              </div>
            </div>
          );
        })}
      </section>
    </>
  );
}