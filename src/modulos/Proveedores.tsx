import {useState} from 'react';
import {useTable} from 'tinybase/ui-react';
import {store} from '../store';

export default function Proveedores() {
  const proveedores = useTable('proveedores', store);
  const [rif, setRif] = useState('');
  const [nombre, setNombre] = useState('');
  const [telefono, setTelefono] = useState('');
  const [direccion, setDireccion] = useState('');
  const [email, setEmail] = useState('');
  const [editandoId, setEditandoId] = useState('');

  const limpiar = () => {
    setRif(''); setNombre(''); setTelefono(''); setDireccion(''); setEmail(''); setEditandoId('');
  };

  const guardar = () => {
    if (!rif || !nombre) {
      alert('Completa RIF y nombre.');
      return;
    }
    const datos = {rif, nombre, telefono, direccion, email};
    if (editandoId) {
      store.setRow('proveedores', editandoId, datos);
    } else {
      store.addRow('proveedores', datos);
    }
    limpiar();
  };

  const editar = (id: string) => {
    const p = proveedores[id];
    if (!p) return;
    setRif(String(p.rif)); setNombre(String(p.nombre)); setTelefono(String(p.telefono));
    setDireccion(String(p.direccion)); setEmail(String(p.email)); setEditandoId(id);
  };

  const borrar = (id: string) => {
    if (confirm('¿Borrar este proveedor?')) store.delRow('proveedores', id);
  };

  return (
    <section className="tarjeta">
      <h2>🏭 Proveedores {editandoId && <span className="badge pendiente">Editando</span>}</h2>
      <div className="formulario">
        <input placeholder="RIF (ej. J-12345678-9)" value={rif} onChange={(e) => setRif(e.target.value)} />
        <input placeholder="Nombre o razón social" value={nombre} onChange={(e) => setNombre(e.target.value)} />
        <input placeholder="Teléfono" value={telefono} onChange={(e) => setTelefono(e.target.value)} />
        <input placeholder="Correo electrónico" value={email} onChange={(e) => setEmail(e.target.value)} />
        <input placeholder="Dirección completa" value={direccion} onChange={(e) => setDireccion(e.target.value)} style={{flexBasis: '100%'}} />
        <button className="exito" onClick={guardar}>{editandoId ? '💾 Guardar cambios' : 'Añadir'}</button>
        {editandoId && <button className="peligro" onClick={limpiar}>Cancelar</button>}
      </div>
      <table>
        <thead><tr><th>RIF</th><th>Nombre</th><th>Teléfono</th><th>Dirección</th><th>Email</th><th></th></tr></thead>
        <tbody>
          {Object.entries(proveedores).map(([id, p]) => (
            <tr key={id}>
              <td>{String(p.rif)}</td>
              <td>{String(p.nombre)}</td>
              <td>{String(p.telefono)}</td>
              <td>{String(p.direccion)}</td>
              <td>{String(p.email)}</td>
              <td style={{whiteSpace: 'nowrap'}}>
                <button className="primario" style={{padding: '6px 10px'}} onClick={() => editar(id)}>Editar</button>
                <button className="peligro" onClick={() => borrar(id)}>Borrar</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {Object.keys(proveedores).length === 0 && <p className="vacio">Aún no hay proveedores. Regístralos para usarlos en Cuentas por Pagar.</p>}
    </section>
  );
}