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
  const [editandoId, setEditandoId] = useState('');

  const limpiar = () => {
    setCodigo(''); setNombre(''); setPrecio(''); setStock(''); setEditandoId('');
  };

  const guardar = () => {
    if (!codigo || !nombre || !precio) {
      alert('Completa código, nombre y precio.');
      return;
    }
    const datos = {codigo, nombre, precio: red(Number(precio)), stock: Number(stock) || 0};
    if (editandoId) {
      store.setRow('productos', editandoId, datos);
    } else {
      store.addRow('productos', datos);
    }
    limpiar();
  };

  const editar = (id: string) => {
    const p = productos[id];
    if (!p) return;
    setCodigo(String(p.codigo)); setNombre(String(p.nombre));
    setPrecio(String(p.precio)); setStock(String(p.stock)); setEditandoId(id);
  };

  const borrar = (id: string) => {
    if (confirm('¿Borrar este producto?')) store.delRow('productos', id);
  };

  return (
    <section className="tarjeta">
      <h2>📦 Productos e Inventario {editandoId && <span className="badge pendiente">Editando</span>}</h2>
      <div className="formulario">
        <input placeholder="Código" value={codigo} onChange={(e) => setCodigo(e.target.value)} />
        <input placeholder="Nombre del producto" value={nombre} onChange={(e) => setNombre(e.target.value)} />
        <input placeholder="Precio USD" type="number" min="0" step="0.01" value={precio} onChange={(e) => setPrecio(e.target.value)} />
        <input placeholder="Existencia" type="number" min="0" value={stock} onChange={(e) => setStock(e.target.value)} />
        <button className="exito" onClick={guardar}>{editandoId ? '💾 Guardar cambios' : 'Añadir'}</button>
        {editandoId && <button className="peligro" onClick={limpiar}>Cancelar</button>}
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
              <td style={{whiteSpace: 'nowrap'}}>
                <button className="primario" style={{padding: '6px 10px'}} onClick={() => editar(id)}>Editar</button>
                <button className="peligro" onClick={() => borrar(id)}>Borrar</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {Object.keys(productos).length === 0 && <p className="vacio">Aún no hay productos. Añade el primero arriba.</p>}
    </section>
  );
}