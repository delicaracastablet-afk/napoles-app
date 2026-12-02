import {useState} from 'react';
import {useTable, useValue} from 'tinybase/ui-react';
import type {ItemPedido, Sesion} from '../store';
import {store, money, red, hoy, siguienteNumero} from '../store';
import {imprimirDocumento, datosEmpresa} from '../impresion';

export default function Cotizaciones({sesion}: {sesion: Sesion}) {
  const productos = useTable('productos', store);
  const clientes = useTable('clientes', store);
  const cotizaciones = useTable('cotizaciones', store);
  const zonas = useTable('zonas', store);
  const tasa = Number(useValue('tasaBCV', store) ?? 1);

  const [clienteId, setClienteId] = useState('');
  const [productoId, setProductoId] = useState('');
  const [cantidad, setCantidad] = useState('1');
  const [validoHasta, setValidoHasta] = useState(() => new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10));
  const [items, setItems] = useState<ItemPedido[]>([]);

  const total = red(items.reduce((s, i) => s + i.precio * i.cantidad, 0));

  const agregarItem = () => {
    const p = productos[productoId];
    const cant = Number(cantidad);
    if (!p || !(cant > 0)) {
      alert('Elige un producto y una cantidad mayor que cero.');
      return;
    }
    setItems([...items, {productoId, nombre: String(p.nombre), precio: Number(p.precio), cantidad: cant}]);
    setProductoId('');
    setCantidad('1');
  };

  const guardar = () => {
    if (items.length === 0) {
      alert('Agrega al menos un producto.');
      return;
    }
    const cliente = clientes[clienteId];
    store.addRow('cotizaciones', {
      numero: siguienteNumero('seqCotizacion', 'C'),
      fecha: hoy(),
      clienteId,
      clienteNombre: cliente ? String(cliente.nombre) : 'Consumidor final',
      items: JSON.stringify(items),
      total,
      estado: 'Abierta',
      validoHasta,
      vendedorId: sesion.id,
      vendedorNombre: sesion.nombre,
      zonaId: cliente ? String(cliente.zonaId ?? '') : '',
      creado: Date.now(),
    });
    setItems([]);
    setClienteId('');
    alert('✅ Cotización guardada.');
  };

  const datosCliente = (c: Record<string, unknown>) => {
    const cl = clientes[String(c.clienteId ?? '')] ??
      Object.values(clientes).find((x) => String(x.nombre) === String(c.clienteNombre));
    return {
      clienteNombre: String(c.clienteNombre ?? 'Consumidor final'),
      clienteRif: cl ? String(cl.rif) : '',
      clienteDireccion: cl ? String(cl.direccion) : '',
      clienteTelefono: cl ? String(cl.telefono) : '',
    };
  };

  const imprimir = (c: Record<string, unknown>) => {
    const zid = String(c.zonaId ?? '');
    imprimirDocumento({
      ...datosEmpresa(),
      titulo: 'COTIZACIÓN',
      numero: String(c.numero),
      fecha: String(c.fecha),
      ...datosCliente(c),
      vendedor: String(c.vendedorNombre ?? ''),
      zona: zid && zonas[zid] ? String(zonas[zid].nombre) : '',
      items: JSON.parse(String(c.items)) as ItemPedido[],
      tasa: Number(store.getValue('tasaBCV') ?? 1),
      alicuota: 0,
      base: Number(c.total), iva: 0, igtf: 0, total: Number(c.total),
      condicion: 'Validez hasta ' + String(c.validoHasta || '—'),
      leyenda: 'Cotización NO fiscal. Precios sujetos a variación sin previo aviso. No constituye compromiso de entrega.',
      conPrecios: true,
      conFirma: false,
    });
  };

  const convertir = (id: string) => {
    const c = cotizaciones[id];
    if (!c || c.estado !== 'Abierta') return;
    store.addRow('pedidos', {
      numero: siguienteNumero('seqPedido', 'P'),
      fecha: hoy(),
      clienteId: String(c.clienteId ?? ''),
      clienteNombre: String(c.clienteNombre),
      items: String(c.items),
      total: Number(c.total),
      estado: 'Pendiente',
      vendedorId: String(c.vendedorId ?? ''),
      vendedorNombre: String(c.vendedorNombre ?? ''),
      zonaId: String(c.zonaId ?? ''),
      creado: Date.now(),
    });
    store.setCell('cotizaciones', id, 'estado', 'Aceptada');
    alert('✅ Cotización convertida en pedido. Continúa en la pestaña Pedidos / Facturación.');
  };

  const rechazar = (id: string) => {
    if (confirm('¿Rechazar esta cotización?')) store.setCell('cotizaciones', id, 'estado', 'Rechazada');
  };

  const lista = Object.entries(cotizaciones).sort(
    (a, b) => Number(b[1].creado ?? 0) - Number(a[1].creado ?? 0),
  );

  return (
    <>
      <section className="tarjeta">
        <h2>📑 Nueva cotización</h2>
        <div className="formulario">
          <select value={clienteId} onChange={(e) => setClienteId(e.target.value)}>
            <option value="">Consumidor final</option>
            {Object.entries(clientes).map(([id, c]) => (
              <option key={id} value={id}>{String(c.nombre)}</option>
            ))}
          </select>
          <label className="nota">Válida hasta
            <input type="date" value={validoHasta} onChange={(e) => setValidoHasta(e.target.value)} />
          </label>
        </div>
        <div className="formulario">
          <select value={productoId} onChange={(e) => setProductoId(e.target.value)}>
            <option value="">— Elige un producto —</option>
            {Object.entries(productos).map(([id, p]) => (
              <option key={id} value={id}>{String(p.nombre)} (${money(Number(p.precio))})</option>
            ))}
          </select>
          <input type="number" min="1" value={cantidad} onChange={(e) => setCantidad(e.target.value)} style={{maxWidth: 90}} />
          <button className="primario" onClick={agregarItem}>Agregar</button>
        </div>
        {items.length > 0 && (
          <table>
            <thead><tr><th>Producto</th><th>Cant.</th><th>Precio $</th><th>Subtotal $</th><th></th></tr></thead>
            <tbody>
              {items.map((i, n) => (
                <tr key={n}>
                  <td>{i.nombre}</td>
                  <td className="num">{i.cantidad}</td>
                  <td className="num">{money(i.precio)}</td>
                  <td className="num">{money(red(i.precio * i.cantidad))}</td>
                  <td><button className="peligro" onClick={() => setItems(items.filter((_, x) => x !== n))}>✕</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p><b>Total: ${money(total)} ≈ Bs {money(red(total * tasa))}</b></p>
        <button className="exito" onClick={guardar}>💾 Guardar cotización</button>
        <p className="nota">La cotización no toca inventario ni contabilidad. Al aceptarla, se convierte en pedido con un clic.</p>
      </section>

      <section className="tarjeta">
        <h2>📋 Cotizaciones ({lista.length})</h2>
        {lista.length === 0 && <p className="vacio">Todavía no hay cotizaciones.</p>}
        {lista.map(([id, c]) => {
          const estado = String(c.estado);
          const detalle = (JSON.parse(String(c.items)) as ItemPedido[])
            .map((i) => `${i.cantidad} × ${i.nombre}`).join(', ');
          return (
            <div key={id} className="fila-pedido">
              <div>
                <b>{String(c.numero)}</b> · {String(c.fecha)} · {String(c.clienteNombre)}
                <span className={'badge ' + (estado === 'Abierta' ? 'pendiente' : estado === 'Aceptada' ? 'facturado' : 'anulado')}>{estado}</span>
                <div className="nota">Válida hasta {String(c.validoHasta)} · {detalle}</div>
              </div>
              <div style={{whiteSpace: 'nowrap'}}>
                <b>${money(Number(c.total))}</b>
                <button className="primario" style={{padding: '6px 10px', marginLeft: 8}} onClick={() => imprimir(c)}>🖨️ Cotización</button>
                {estado === 'Abierta' && (
                  <>
                    <button className="exito" style={{marginLeft: 8}} onClick={() => convertir(id)}>✅ Aceptar → pedido</button>
                    <button className="peligro" onClick={() => rechazar(id)}>Rechazar</button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </section>
    </>
  );
}