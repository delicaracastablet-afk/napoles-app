import {useState} from 'react';
import {useTable, useValue} from 'tinybase/ui-react';
import {store, money, red} from '../store';

export default function Productos() {
  const productos = useTable('productos', store);
  const tasa = Number(useValue('tasaBCV', store) ?? 1);
  const [codigo, setCodigo] = useState('');
  const [nombre, setNombre] = useState('');
  const [precio, setPrecio] = useState('');
  const [stock, setStock] = useState('');

  const agregar = () => {
    if (!codigo || !nombre || !precio) {
      alert('Completa código, nombre y precio.');
      return;
    }
    store.addRow('productos', {codigo, nombre, precio: red(Number(precio)), stock: Number(stock) || 0});
    setCodigo(''); setNombre(''); setPrecio(''); setStock('');
  };

  return (
    <section className="tarjeta">
      <h2>📦 Productos e Inventario</h2>
      <div className="formulario">
        <input placeholder="Código" value={codigo} onChange={(e) => setCodigo(e.target.value)} />
        <input placeholder="Nombre del producto" value={nombre} onChange={(e) => setNombre(e.target.value)} />
        <input placeholder="Precio USD" type="number" min="0" step="0.01" value={precio} onChange={(e) => setPrecio(e.target.value)} />
        <input placeholder="Existencia" type="number" min="0" value={stock} onChange={(e) => setStock(e.target.value)} />
        <button className="primario" onClick={agregar}>Añadir</button>
      </div>
      <table>
        <thead><tr><th>Código</th><th>Producto</th><th>Precio $</th><th>Precio Bs</th><th>Stock</th><th></th></tr></thead>
        <tbody>
          {Object.entries(productos).map(([id, p]) => (
            <tr key={id}>
              <td>{String(p.codigo)}</td>
              <td>{String(p.nombre)}</td>
              <td className="num">{money(Number(p.precio))}</td>
              <td className="num">{money(red(Number(p.precio) * tasa))}</td>
              <td className="num">{String(p.stock)}</td>
              <td><button className="peligro" onClick={() => store.delRow('productos', id)}>Borrar</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      {Object.keys(productos).length === 0 && <p className="vacio">Aún no hay productos. Añade el primero arriba.</p>}
    </section>
  );
}