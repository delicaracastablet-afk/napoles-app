import {useState} from 'react';
import {useTable} from 'tinybase/ui-react';
import {store} from '../store';

export default function Clientes() {
  const clientes = useTable('clientes', store);
  const [rif, setRif] = useState('');
  const [nombre, setNombre] = useState('');
  const [telefono, setTelefono] = useState('');

  const agregar = () => {
    if (!rif || !nombre) {
      alert('Completa RIF y nombre.');
      return;
    }
    store.addRow('clientes', {rif, nombre, telefono});
    setRif(''); setNombre(''); setTelefono('');
  };

  return (
    <section className="tarjeta">
      <h2>👥 Clientes</h2>
      <div className="formulario">
        <input placeholder="RIF (ej. V-12345678-9)" value={rif} onChange={(e) => setRif(e.target.value)} />
        <input placeholder="Nombre o razón social" value={nombre} onChange={(e) => setNombre(e.target.value)} />
        <input placeholder="Teléfono" value={telefono} onChange={(e) => setTelefono(e.target.value)} />
        <button className="primario" onClick={agregar}>Añadir</button>
      </div>
      <table>
        <thead><tr><th>RIF</th><th>Nombre</th><th>Teléfono</th><th></th></tr></thead>
        <tbody>
          {Object.entries(clientes).map(([id, c]) => (
            <tr key={id}>
              <td>{String(c.rif)}</td>
              <td>{String(c.nombre)}</td>
              <td>{String(c.telefono)}</td>
              <td><button className="peligro" onClick={() => store.delRow('clientes', id)}>Borrar</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      {Object.keys(clientes).length === 0 && <p className="vacio">Aún no hay clientes.</p>}
    </section>
  );
}