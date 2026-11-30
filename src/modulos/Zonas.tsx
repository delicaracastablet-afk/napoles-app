import {useState} from 'react';
import {useTable, useValue} from 'tinybase/ui-react';
import {store, money, red} from '../store';

export default function Zonas() {
  const zonas = useTable('zonas', store);
  const clientes = useTable('clientes', store);
  const usuarios = useTable('usuarios', store);
  const pedidos = useTable('pedidos', store);
  const tasa = Number(useValue('tasaBCV', store) ?? 1);

  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [editandoId, setEditandoId] = useState('');

  const limpiar = () => {
    setNombre(''); setDescripcion(''); setEditandoId('');
  };

  const guardar = () => {
    if (!nombre) {
      alert('Escribe el nombre de la zona.');
      return;
    }
    const datos = {nombre, descripcion, creado: Date.now()};
    if (editandoId) {
      store.setRow('zonas', editandoId, {...datos, creado: Number(zonas[editandoId]?.creado ?? Date.now())});
    } else {
      store.addRow('zonas', datos);
    }
    limpiar();
  };

  const editar = (id: string) => {
    const z = zonas[id];
    if (!z) return;
    setNombre(String(z.nombre)); setDescripcion(String(z.descripcion)); setEditandoId(id);
  };

  const borrar = (id: string) => {
    if (!confirm('¿Borrar esta zona? Los clientes y vendedores que la tengan quedarán sin zona.')) return;
    for (const [cid, c] of Object.entries(clientes)) {
      if (String(c.zonaId ?? '') === id) store.setCell('clientes', cid, 'zonaId', '');
    }
    for (const [uid, u] of Object.entries(usuarios)) {
      if (String(u.zonaId ?? '') === id) store.setCell('usuarios', uid, 'zonaId', '');
    }
    store.delRow('zonas', id);
    if (editandoId === id) limpiar();
  };

  const estadisticas = (zonaId: string) => {
    const nClientes = Object.values(clientes).filter((c) => String(c.zonaId ?? '') === zonaId).length;
    const nVendedores = Object.values(usuarios).filter((u) => String(u.rol) === 'vendedor' && String(u.zonaId ?? '') === zonaId).length;
    const peds = Object.values(pedidos).filter((p) => String(p.zonaId ?? '') === zonaId && String(p.estado) !== 'Anulado');
    const total = red(peds.reduce((s, p) => s + Number(p.total), 0));
    return {nClientes, nVendedores, nPedidos: peds.length, total};
  };

  const tarjetaZona = (id: string, titulo: string, descripcion: string, conBotones: boolean) => {
    const e = estadisticas(id);
    return (
      <section key={id || 'sin'} className="tarjeta" style={{flex: '1 1 240px', marginBottom: 0}}>
        <h2>{titulo}</h2>
        {descripcion && <p className="nota">{descripcion}</p>}
        <p style={{margin: '6px 0'}}>👥 Clientes: <b>{e.nClientes}</b> · 🧑‍💼 Vendedores: <b>{e.nVendedores}</b></p>
        <p style={{margin: '6px 0'}}>📝 Pedidos: <b>{e.nPedidos}</b></p>
        <p style={{fontSize: '1.3rem', margin: '6px 0'}}><b>${money(e.total)}</b></p>
        <p className="nota">≈ Bs {money(red(e.total * tasa))}</p>
        {conBotones && (
          <div style={{whiteSpace: 'nowrap'}}>
            <button className="primario" style={{padding: '6px 10px'}} onClick={() => editar(id)}>Editar</button>
            <button className="peligro" onClick={() => borrar(id)}>Borrar</button>
          </div>
        )}
      </section>
    );
  };

  return (
    <>
      <section className="tarjeta">
        <h2>🗺️ Zonas de venta {editandoId && <span className="badge pendiente">Editando</span>}</h2>
        <div className="formulario">
          <input placeholder="Nombre de la zona (ej. Zona Norte / Valencia)" value={nombre} onChange={(e) => setNombre(e.target.value)} />
          <input placeholder="Descripción (ej. parroquias, municipios, ruta)" value={descripcion} onChange={(e) => setDescripcion(e.target.value)} />
          <button className="exito" onClick={guardar}>{editandoId ? '💾 Guardar cambios' : 'Crear zona'}</button>
          {editandoId && <button className="peligro" onClick={limpiar}>Cancelar</button>}
        </div>
        <p className="nota">Luego asigna la zona a cada vendedor en <b>Usuarios</b> y a cada cliente en <b>Clientes</b>. El vendedor solo verá los clientes de su zona y sus propios pedidos.</p>
      </section>
      <div style={{display: 'flex', gap: 12, flexWrap: 'wrap'}}>
        {Object.entries(zonas).map(([id, z]) => tarjetaZona(id, '🗺️ ' + String(z.nombre), String(z.descripcion), true))}
        {tarjetaZona('', '⚪ Sin zona asignada', 'Clientes, vendedores y pedidos sin zona.', false)}
      </div>
    </>
  );
}