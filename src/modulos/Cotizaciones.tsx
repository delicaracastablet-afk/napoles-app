import {useState} from 'react';
import {useTable, useValue} from 'tinybase/ui-react';
import type {ItemPedido, Sesion} from '../store';
import {store, money, red, hoy, siguienteNumero} from '../store';
import {imprimirDocumento, datosEmpresa} from '../impresion';

const estiloArea: React.CSSProperties = {
  width: '100%',
  background: '#0f172a',
  color: '#e2e8f0',
  border: '1px solid #475569',
  borderRadius: 8,
  padding: 10,
  fontSize: '0.85rem',
  fontFamily: 'inherit',
  marginTop: 4,
};

export default function Cotizaciones({sesion}: {sesion: Sesion}) {
  const productos = useTable('productos', store);
  const clientes = useTable('clientes', store);
  const cotizaciones = useTable('cotizaciones', store);
  const zonas = useTable('zonas', store);
  const tasa = Number(useValue('tasaBCV', store) ?? 1);
  const ivaPct = Number(useValue('iva', store) ?? 16);

  const [clienteId, setClienteId] = useState('');
  const [productoId, setProductoId] = useState('');
  const [cantidad, setCantidad] = useState('1');
  const [validoHasta, setValidoHasta] = useState(() => new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10));
  const [comentario, setComentario] = useState('');
  const [items, setItems] = useState<ItemPedido[]>([]);

  const base = red(items.reduce((s, i) => s + i.precio * i.cantidad, 0));
  const ivaCalc = red((base * ivaPct) / 100);
  const totalConIva = red(base + ivaCalc);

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

  const cambiarPrecio = (n: number, precio: number) => {
    setItems(items.map((x, xi) => (xi === n ? {...x, precio: Math.max(0, precio)} : x)));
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
      total: base,
      estado: 'Abierta',
      validoHasta,
      comentario,
      vendedorId: sesion.id,
      vendedorNombre: sesion.nombre,
      zonaId: cliente ? String(cliente.zonaId ?? '') : '',
      creado: Date.now(),
    });
    setItems([]);
    setClienteId('');
    setComentario('');
    alert('✅ Cotización guardada.');
  };

  const editarComentario = (id: string) => {
    const actual = String(cotizaciones[id]?.comentario ?? '');
    const nuevo = prompt('Comentario / observaciones de la cotización:', actual);
    if (nuevo !== null) store.setCell('cotizaciones', id, 'comentario', nuevo);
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
    const b = Number(c.total);
    const iv = red((b * ivaPct) / 100);
    imprimirDocumento({
      ...datosEmpresa(),
      titulo: 'COTIZACIÓN',
      numero: String(c.numero),
      fecha: String(c.fecha),
      ...datosCliente(c),
      vendedor: String(c.vendedorNombre ?? ''),
      zona: zid && zonas[zid] ? String(zonas[zid].nombre) : '',
      comentario: String(c.comentario ?? ''),
      items: JSON.parse(String(c.items)) as ItemPedido[],
      tasa: Number(store.getValue('tasaBCV') ?? 1),
      alicuota: ivaPct,
      base: b, iva: iv, igtf: 0, total: red(b + iv),
      condicion: 'Validez hasta ' + String(c.validoHasta || '—'),
      leyenda: 'Cotización NO fiscal. Precios sujetos a variación sin previo aviso. No constituye compromiso de entrega.',
      conPrecios: true,
      conFirma: false,
      conPago: false,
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
            <thead><tr><th>Producto</th><th>Cant.</th><th>Precio $ (editable)</th><th>Subtotal $</th><th></th></tr></thead>
            <tbody>
              {items.map((i, n) => (
                <tr key={n}>
                  <td>{i.nombre}</td>
                  <td className="num">{i.cantidad}</td>
                  <td>
                    <input
                      type="number" min="0" step="0.01"
                      value={i.precio}
                      onChange={(e) => cambiarPrecio(n, Number(e.target.value) || 0)}
                      style={{maxWidth: 110, textAlign: 'right'}}
                    />
                  </td>
                  <td className="num">{money(red(i.precio * i.cantidad))}</td>
                  <td><button className="peligro" onClick={() => setItems(items.filter((_, x) => x !== n))}>✕</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <label className="nota" style={{display: 'block', marginTop: 10}}>Comentario / observaciones (se imprime solo en la cotización)
          <textarea rows={3} value={comentario} onChange={(e) => setComentario(e.target.value)} style={estiloArea} />
        </label>
        <p>
          <b>Base: ${money(base)} + IVA {ivaPct}%: ${money(ivaCalc)} = Total: ${money(totalConIva)}</b>
          <span className="nota"> ≈ Bs {money(red(totalConIva * tasa))}</span>
        </p>
        <button className="exito" onClick={guardar}>💾 Guardar cotización</button>
        <p className="nota">Puedes ajustar el precio de cada línea (negociación, descuentos). La cotización no toca inventario ni contabilidad.</p>
      </section>

      <section className="tarjeta">
        <h2>📋 Cotizaciones ({lista.length})</h2>
        {lista.length === 0 && <p className="vacio">Todavía no hay cotizaciones.</p>}
        {lista.map(([id, c]) => {
          const estado = String(c.estado);
          const b = Number(c.total);
          const conIva = red(b * (1 + ivaPct / 100));
          const detalle = (JSON.parse(String(c.items)) as ItemPedido[])
            .map((i) => `${i.cantidad} × ${i.nombre}`).join(', ');
          return (
            <div key={id} className="fila-pedido">
              <div>
                <b>{String(c.numero)}</b> · {String(c.fecha)} · {String(c.clienteNombre)}
                <span className={'badge ' + (estado === 'Abierta' ? 'pendiente' : estado === 'Aceptada' ? 'facturado' : 'anulado')}>{estado}</span>
                <div className="nota">Válida hasta {String(c.validoHasta)} · Base ${money(b)} + IVA {ivaPct}% · {detalle}</div>
                {String(c.comentario ?? '') && <div className="nota">💬 {String(c.comentario)}</div>}
              </div>
              <div style={{whiteSpace: 'nowrap'}}>
                <b>${money(conIva)}</b>
                <button className="primario" style={{padding: '6px 10px', marginLeft: 8}} onClick={() => imprimir(c)}>🖨️ Cotización</button>
                <button className="primario" style={{padding: '6px 10px', marginLeft: 8}} onClick={() => editarComentario(id)}>✏️ Comentario</button>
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