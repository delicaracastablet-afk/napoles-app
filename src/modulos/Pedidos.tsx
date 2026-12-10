import {useState} from 'react';
import {useTable, useValue} from 'tinybase/ui-react';
import type {ItemPedido, Sesion} from '../store';
import {store, money, red, hoy, siguienteNumero} from '../store';
import {imprimirDocumento, datosEmpresa} from '../impresion';

export default function Pedidos({sesion}: {sesion: Sesion}) {
  const productos = useTable('productos', store);
  const clientes = useTable('clientes', store);
  const pedidos = useTable('pedidos', store);
  const usuarios = useTable('usuarios', store);
  const zonas = useTable('zonas', store);
  const tasa = Number(useValue('tasaBCV', store) ?? 1);

  const esVendedor = sesion.rol !== 'master';
  const miZona = String(usuarios[sesion.id]?.zonaId ?? '');
  const nombreZona = (id: string) => (id && zonas[id] ? String(zonas[id].nombre) : '—');

  const [clienteId, setClienteId] = useState('');
  const [productoId, setProductoId] = useState('');
  const [cantidad, setCantidad] = useState('1');
  const [items, setItems] = useState<ItemPedido[]>([]);
  const [filtroZona, setFiltroZona] = useState('');
  const [filtroVendedor, setFiltroVendedor] = useState('');

  const total = red(items.reduce((s, i) => s + i.precio * i.cantidad, 0));

  const clientesOpciones = Object.entries(clientes).filter(
    ([, c]) => !esVendedor || !miZona || String(c.zonaId ?? '') === miZona,
  );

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
    store.addRow('pedidos', {
      numero: siguienteNumero('seqPedido', 'P'),
      fecha: hoy(),
      clienteId,
      clienteNombre: cliente ? String(cliente.nombre) : 'Consumidor final',
      items: JSON.stringify(items),
      total,
      estado: 'Pendiente',
      vendedorId: sesion.id,
      vendedorNombre: sesion.nombre,
      zonaId: cliente ? String(cliente.zonaId ?? '') : miZona,
      creado: Date.now(),
    });
    setItems([]);
    setClienteId('');
    alert('✅ Pedido guardado. Se sincroniza solo cuando haya internet.');
  };

  const datosCliente = (p: Record<string, unknown>) => {
    const c = clientes[String(p.clienteId ?? '')] ??
      Object.values(clientes).find((x) => String(x.nombre) === String(p.clienteNombre));
    return {
      clienteNombre: String(p.clienteNombre ?? 'Consumidor final'),
      clienteRif: c ? String(c.rif) : '',
      clienteDireccion: c ? String(c.direccion) : '',
      clienteTelefono: c ? String(c.telefono) : '',
    };
  };

  const datosVenta = (p: Record<string, unknown>) => {
    const zid = String(p.zonaId ?? '');
    return {
      vendedor: String(p.vendedorNombre ?? ''),
      zona: zid && zonas[zid] ? String(zonas[zid].nombre) : '',
    };
  };

  const imprimirPedido = (p: Record<string, unknown>) => {
    const it = JSON.parse(String(p.items)) as ItemPedido[];
    const t = Number(p.total);
    imprimirDocumento({
      ...datosEmpresa(),
      titulo: 'PEDIDO',
      numero: String(p.numero),
      fecha: String(p.fecha),
      ...datosCliente(p),
      ...datosVenta(p),
      items: it,
      tasa: Number(store.getValue('tasaBCV') ?? 1),
      alicuota: Number(store.getValue('iva') ?? 16),
      base: t, iva: 0, igtf: 0, total: t,
      condicion: 'Pedido / Proforma',
      leyenda: 'Documento NO fiscal. Pedido sujeto a confirmación de disponibilidad y precio.',
      conPrecios: true,
      conFirma: false,
    });
  };

  const imprimirNota = (id: string, p: Record<string, unknown>) => {
    let nota = String(p.notaNumero ?? '');
    if (!nota) {
      nota = siguienteNumero('seqNota', 'NE');
      store.setCell('pedidos', id, 'notaNumero', nota);
    }
    store.setCell('pedidos', id, 'notaImpresiones', Number(p.notaImpresiones ?? 0) + 1);
    if (!String(p.notaImpresaFecha ?? '')) {
      store.setCell('pedidos', id, 'notaImpresaFecha', new Date().toISOString().slice(0, 16).replace('T', ' '));
    }
    const it = JSON.parse(String(p.items)) as ItemPedido[];
    const t = Number(p.total);
    imprimirDocumento({
      ...datosEmpresa(),
      titulo: 'NOTA DE ENTREGA',
      numero: nota,
      fecha: hoy(),
      ...datosCliente(p),
      ...datosVenta(p),
      items: it,
      tasa: Number(store.getValue('tasaBCV') ?? 1),
      alicuota: 0,
      base: t, iva: 0, igtf: 0, total: t,
      condicion: 'Entrega de mercancía',
      leyenda: 'Nota de Entrega. La mercancía descrita se entrega conforme. Documento no fiscal.',
      conPrecios: true,
      conFirma: true,
      soloUSD: true,
    });
  };

  let lista = Object.entries(pedidos).sort(
    (a, b) => Number(b[1].creado ?? 0) - Number(a[1].creado ?? 0),
  );
  if (esVendedor) {
    lista = lista.filter(([, p]) => String(p.vendedorId ?? '') === sesion.id);
  } else {
    if (filtroZona) lista = lista.filter(([, p]) => String(p.zonaId ?? '') === filtroZona);
    if (filtroVendedor) lista = lista.filter(([, p]) => String(p.vendedorId ?? '') === filtroVendedor);
  }
  const totalVista = red(
    lista.reduce((s, [, p]) => (String(p.estado) !== 'Anulado' ? s + Number(p.total) : s), 0),
  );

  return (
    <>
      <section className="tarjeta">
        <h2>📝 Nuevo pedido</h2>
        {esVendedor && miZona && (
          <p className="nota">🗺️ Tu zona: <b>{nombreZona(miZona)}</b> — solo se muestran los clientes de tu zona.</p>
        )}
        <div className="formulario">
          <select value={clienteId} onChange={(e) => setClienteId(e.target.value)}>
            <option value="">Consumidor final</option>
            {clientesOpciones.map(([id, c]) => (
              <option key={id} value={id}>{String(c.nombre)}</option>
            ))}
          </select>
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
        <p><b>Total: ${money(total)} ≈ Bs {money(red(total * tasa))}</b></p>
        <button className="exito" onClick={guardar}>💾 Guardar pedido</button>
        <p className="nota">El precio llega desde el producto, pero puedes escribir otro precio en cada línea (ofertas, precios especiales). El total se recalcula solo.</p>
      </section>

      <section className="tarjeta">
        <h2>📋 Pedidos ({lista.length}) · Total ${money(totalVista)} ≈ Bs {money(red(totalVista * tasa))}</h2>
        {!esVendedor && (
          <div className="formulario">
            <select value={filtroZona} onChange={(e) => setFiltroZona(e.target.value)}>
              <option value="">Todas las zonas</option>
              {Object.entries(zonas).map(([id, z]) => (
                <option key={id} value={id}>{String(z.nombre)}</option>
              ))}
            </select>
            <select value={filtroVendedor} onChange={(e) => setFiltroVendedor(e.target.value)}>
              <option value="">Todos los vendedores</option>
              {Object.entries(usuarios).filter(([, u]) => String(u.rol) === 'vendedor').map(([id, u]) => (
                <option key={id} value={id}>{String(u.nombre)}</option>
              ))}
            </select>
          </div>
        )}
        {lista.length === 0 && <p className="vacio">Todavía no hay pedidos{esVendedor ? ' tuyos' : ''}.</p>}
        {lista.map(([id, p]) => {
          const detalle = (JSON.parse(String(p.items)) as ItemPedido[])
            .map((i) => `${i.cantidad} × ${i.nombre}`).join(', ');
          const estado = String(p.estado);
          const notaImpresa = String(p.notaImpresaFecha ?? '') !== '';
          return (
            <div key={id} className="fila-pedido">
              <div>
                <b>{String(p.numero)}</b> · {String(p.fecha)} · {String(p.clienteNombre)}
                <span className={'badge ' + estado.toLowerCase()}>{estado}</span>
                {notaImpresa
                  ? <span className="badge facturado">📄 NE impresa</span>
                  : <span className="badge pendiente">📄 NE sin imprimir</span>}
                {!esVendedor && (
                  <>
                    <span className="badge pendiente">👤 {String(p.vendedorNombre || '—')}</span>
                    <span className="badge facturado">🗺️ {nombreZona(String(p.zonaId ?? ''))}</span>
                  </>
                )}
                <div className="nota">{detalle}</div>
              </div>
              <div style={{whiteSpace: 'nowrap'}}>
                <b>${money(Number(p.total))}</b>
                <button className="primario" style={{padding: '6px 10px', marginLeft: 8}} onClick={() => imprimirPedido(p)}>🖨️ Pedido</button>
                <button className="primario" style={{padding: '6px 10px', marginLeft: 8}} onClick={() => imprimirNota(id, p)}>🖨️ Nota entrega</button>
                {estado === 'Pendiente' && (
                  <button className="peligro" onClick={() => store.setCell('pedidos', id, 'estado', 'Anulado')}>Anular</button>
                )}
              </div>
            </div>
          );
        })}
        <p className="nota">Para convertir un pedido en factura (con IVA y asiento automático), ve a la pestaña <b>Facturación</b>. El control de notas impresas está en <b>Control Notas</b>.</p>
      </section>
    </>
  );
}