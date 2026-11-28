import {useState} from 'react';
import {useTable, useValue} from 'tinybase/ui-react';
import type {ItemPedido} from '../store';
import {store, money, red, hoy, numeroDoc} from '../store';

export default function Pedidos() {
  const productos = useTable('productos', store);
  const clientes = useTable('clientes', store);
  const pedidos = useTable('pedidos', store);
  const tasa = Number(useValue('tasaBCV', store) ?? 1);

  const [clienteId, setClienteId] = useState('');
  const [productoId, setProductoId] = useState('');
  const [cantidad, setCantidad] = useState('1');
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
    store.addRow('pedidos', {
      numero: numeroDoc('P'),
      fecha: hoy(),
      clienteNombre: cliente ? String(cliente.nombre) : 'Consumidor final',
      items: JSON.stringify(items),
      total,
      estado: 'Pendiente',
      creado: Date.now(),
    });
    setItems([]);
    setClienteId('');
    alert('✅ Pedido guardado. Se sincroniza solo cuando haya internet.');
  };

  const lista = Object.entries(pedidos).sort(
    (a, b) => Number(b[1].creado ?? 0) - Number(a[1].creado ?? 0),
  );

  return (
    <>
      <section className="tarjeta">
        <h2>📝 Nuevo pedido</h2>
        <div className="formulario">
          <select value={clienteId} onChange={(e) => setClienteId(e.target.value)}>
            <option value="">Consumidor final</option>
            {Object.entries(clientes).map(([id, c]) => (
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
        <button className="exito" onClick={guardar}>💾 Guardar pedido</button>
      </section>

      <section className="tarjeta">
        <h2>📋 Pedidos ({lista.length})</h2>
        {lista.length === 0 && <p className="vacio">Todavía no hay pedidos.</p>}
        {lista.map(([id, p]) => {
          const detalle = (JSON.parse(String(p.items)) as ItemPedido[])
            .map((i) => `${i.cantidad} × ${i.nombre}`).join(', ');
          const estado = String(p.estado);
          return (
            <div key={id} className="fila-pedido">
              <div>
                <b>{String(p.numero)}</b> · {String(p.fecha)} · {String(p.clienteNombre)}
                <span className={'badge ' + estado.toLowerCase()}>{estado}</span>
                <div className="nota">{detalle}</div>
              </div>
              <div>
                <b>${money(Number(p.total))}</b>
                {estado === 'Pendiente' && (
                  <button className="peligro" onClick={() => store.setCell('pedidos', id, 'estado', 'Anulado')}>Anular</button>
                )}
              </div>
            </div>
          );
        })}
        <p className="nota">Para convertir un pedido en factura (con IVA y asiento automático), ve a la pestaña <b>Facturación</b>.</p>
      </section>
    </>
  );
}