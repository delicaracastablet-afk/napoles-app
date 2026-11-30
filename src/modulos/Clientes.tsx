import {useState} from 'react';
import {useTable} from 'tinybase/ui-react';
import {store} from '../store';

export default function Clientes() {
  const clientes = useTable('clientes', store);
  const zonas = useTable('zonas', store);
  const [rif, setRif] = useState('');
  const [nombre, setNombre] = useState('');
  const [telefono, setTelefono] = useState('');
  const [direccion, setDireccion] = useState('');
  const [email, setEmail] = useState('');
  const [zonaId, setZonaId] = useState('');
  const [editandoId, setEditandoId] = useState('');

  const nombreZona = (id: string) => (id && zonas[id] ? String(zonas[id].nombre) : '—');

  const limpiar = () => {
    setRif(''); setNombre(''); setTelefono(''); setDireccion(''); setEmail(''); setZonaId(''); setEditandoId('');
  };

  const guardar = () => {
    if (!rif || !nombre) {
      alert('Completa RIF y nombre.');
      return;
    }
    const datos = {rif, nombre, telefono, direccion, email, zonaId};
    if (editandoId) {
      store.setRow('clientes', editandoId, datos);
    } else {
      store.addRow('clientes', datos);
    }
    limpiar();
  };

  const editar = (id: string) => {
    const c = clientes[id];
    if (!c) return;
    setRif(String(c.rif)); setNombre(String(c.nombre)); setTelefono(String(c.telefono));
    setDireccion(String(c.direccion)); setEmail(String(c.email)); setZonaId(String(c.zonaId ?? ''));
    setEditandoId(id);
  };

  const borrar = (id: string) => {
    if (confirm('¿Borrar este cliente?')) store.delRow('clientes', id);
  };

  return (
    <section className="tarjeta">
      <h2>👥 Clientes {editandoId && <span className="badge pendiente">Editando</span>}</h2>
      <div className="formulario">
        <input placeholder="RIF / C.I. (ej. V-12345678-9)" value={rif} onChange={(e) => setRif(e.target.value)} />
        <input placeholder="Nombre o razón social" value={nombre} onChange={(e) => setNombre(e.target.value)} />
        <input placeholder="Teléfono" value={telefono} onChange={(e) => setTelefono(e.target.value)} />
        <input placeholder="Correo electrónico" value={email} onChange={(e) => setEmail(e.target.value)} />
        <select value={zonaId} onChange={(e) => setZonaId(e.target.value)}>
          <option value="">— Sin zona —</option>
          {Object.entries(zonas).map(([id, z]) => (
            <option key={id} value={id}>{String(z.nombre)}</option>
          ))}
        </select>
        <input placeholder="Dirección fiscal completa (aparece en facturas y notas de entrega)" value={direccion} onChange={(e) => setDireccion(e.target.value)} style={{flexBasis: '100%'}} />
        <button className="exito" onClick={guardar}>{editandoId ? '💾 Guardar cambios' : 'Añadir'}</button>
        {editandoId && <button className="peligro" onClick={limpiar}>Cancelar</button>}
      </div>
      <table>
        <thead><tr><th>RIF</th><th>Nombre</th><th>Teléfono</th><th>Dirección</th><th>Zona</th><th></th></tr></thead>
        <tbody>
          {Object.entries(clientes).map(([id, c]) => (
            <tr key={id}>
              <td>{String(c.rif)}</td>
              <td>{String(c.nombre)}</td>
              <td>{String(c.telefono)}</td>
              <td>{String(c.direccion)}</td>
              <td>{nombreZona(String(c.zonaId ?? ''))}</td>
              <td style={{whiteSpace: 'nowrap'}}>
                <button className="primario" style={{padding: '6px 10px'}} onClick={() => editar(id)}>Editar</button>
                <button className="peligro" onClick={() => borrar(id)}>Borrar</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {Object.keys(clientes).length === 0 && <p className="vacio">Aún no hay clientes.</p>}
    </section>
  );
}