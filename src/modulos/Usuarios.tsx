import {useState} from 'react';
import {useTable} from 'tinybase/ui-react';
import type {Sesion} from '../store';
import {store, hashClave} from '../store';

export default function Usuarios({sesion}: {sesion: Sesion}) {
  const usuarios = useTable('usuarios', store);
  const zonas = useTable('zonas', store);
  const [usuario, setUsuario] = useState('');
  const [nombre, setNombre] = useState('');
  const [rol, setRol] = useState('vendedor');
  const [clave, setClave] = useState('');
  const [zonaId, setZonaId] = useState('');
  const [editandoId, setEditandoId] = useState('');
  const [mensaje, setMensaje] = useState('');

  const masters = Object.values(usuarios).filter((u) => String(u.rol) === 'master').length;
  const nombreZona = (id: string) => (id && zonas[id] ? String(zonas[id].nombre) : '—');

  const limpiar = () => {
    setUsuario(''); setNombre(''); setRol('vendedor'); setClave(''); setZonaId(''); setEditandoId(''); setMensaje('');
  };

  const guardar = async () => {
    const id = usuario.trim().toLowerCase();
    if (!/^[a-z0-9._-]{3,20}$/.test(id)) {
      alert('Usuario: 3 a 20 caracteres, solo letras minúsculas, números, punto, guion o guion bajo.');
      return;
    }
    if (!nombre) {
      alert('Escribe el nombre de la persona.');
      return;
    }
    if (editandoId) {
      const actual = usuarios[editandoId];
      if (!actual) return;
      if (editandoId === sesion.id && rol !== 'master') {
        alert('No puedes quitarte el rol Master a ti mismo.');
        return;
      }
      if (String(actual.rol) === 'master' && rol !== 'master' && masters <= 1) {
        alert('Debe existir al menos un usuario Master.');
        return;
      }
      const nuevaClave = clave ? await hashClave(clave) : String(actual.clave);
      store.setRow('usuarios', editandoId, {
        usuario: String(actual.usuario),
        nombre,
        rol,
        clave: nuevaClave,
        zonaId,
        creado: Number(actual.creado ?? Date.now()),
      });
      setMensaje('✅ Usuario actualizado.');
    } else {
      if (store.hasRow('usuarios', id)) {
        alert('Ese usuario ya existe.');
        return;
      }
      if (clave.length < 4) {
        alert('La clave debe tener al menos 4 caracteres.');
        return;
      }
      store.setRow('usuarios', id, {
        usuario: id, nombre, rol, clave: await hashClave(clave), zonaId, creado: Date.now(),
      });
      setMensaje('✅ Usuario creado. Ya puede entrar desde cualquier dispositivo.');
    }
    limpiar();
  };

  const editar = (id: string) => {
    const u = usuarios[id];
    if (!u) return;
    setUsuario(String(u.usuario)); setNombre(String(u.nombre)); setRol(String(u.rol));
    setClave(''); setZonaId(String(u.zonaId ?? '')); setEditandoId(id); setMensaje('');
  };

  const borrar = (id: string) => {
    const u = usuarios[id];
    if (!u) return;
    if (id === sesion.id) {
      alert('No puedes borrarte a ti mismo.');
      return;
    }
    if (String(u.rol) === 'master' && masters <= 1) {
      alert('Debe existir al menos un usuario Master.');
      return;
    }
    if (confirm('¿Borrar este usuario?')) store.delRow('usuarios', id);
  };

  return (
    <section className="tarjeta">
      <h2>🔐 Usuarios y accesos {editandoId && <span className="badge pendiente">Editando</span>}</h2>
      <div className="formulario">
        <input
          placeholder="Usuario (ej. maria)"
          value={usuario}
          onChange={(e) => setUsuario(e.target.value)}
          disabled={!!editandoId}
        />
        <input placeholder="Nombre de la persona" value={nombre} onChange={(e) => setNombre(e.target.value)} />
        <select value={rol} onChange={(e) => setRol(e.target.value)}>
          <option value="vendedor">Vendedor (solo Pedidos)</option>
          <option value="master">Master (todo el sistema)</option>
        </select>
        <select value={zonaId} onChange={(e) => setZonaId(e.target.value)}>
          <option value="">— Sin zona —</option>
          {Object.entries(zonas).map(([id, z]) => (
            <option key={id} value={id}>{String(z.nombre)}</option>
          ))}
        </select>
        <input
          type="password"
          placeholder={editandoId ? 'Nueva clave (vacío = no cambiar)' : 'Clave (mín. 4 caracteres)'}
          value={clave}
          onChange={(e) => setClave(e.target.value)}
        />
        <button className="exito" onClick={guardar}>{editandoId ? '💾 Guardar cambios' : 'Crear usuario'}</button>
        {editandoId && <button className="peligro" onClick={limpiar}>Cancelar</button>}
      </div>
      {mensaje && <p className="nota">{mensaje}</p>}
      <table>
        <thead><tr><th>Usuario</th><th>Nombre</th><th>Rol</th><th>Zona</th><th></th></tr></thead>
        <tbody>
          {Object.entries(usuarios).map(([id, u]) => (
            <tr key={id}>
              <td>{String(u.usuario)} {id === sesion.id && <span className="nota">(tú)</span>}</td>
              <td>{String(u.nombre)}</td>
              <td>
                <span className={'badge ' + (String(u.rol) === 'master' ? 'facturado' : 'pendiente')}>
                  {String(u.rol) === 'master' ? 'Master' : 'Vendedor'}
                </span>
              </td>
              <td>{nombreZona(String(u.zonaId ?? ''))}</td>
              <td style={{whiteSpace: 'nowrap'}}>
                <button className="primario" style={{padding: '6px 10px'}} onClick={() => editar(id)}>Editar</button>
                <button className="peligro" onClick={() => borrar(id)} disabled={id === sesion.id}>Borrar</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="nota">Crea aquí tus 10 vendedores con su zona. Cada uno entra desde su celular y solo ve el módulo Pedidos con los clientes de su zona.</p>
    </section>
  );
}