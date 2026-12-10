import {useEffect, useState} from 'react';
import type {EstadoNube, Sesion} from './store';
import {iniciarApp, store, validarLicencia, licenciaVigente} from './store';
import Login from './modulos/Login';
import {Activacion, Generador} from './modulos/Licencias';
import Configuracion from './modulos/Configuracion';
import Productos from './modulos/Productos';
import Clientes from './modulos/Clientes';
import Proveedores from './modulos/Proveedores';
import Zonas from './modulos/Zonas';
import Pedidos from './modulos/Pedidos';
import NotasControl from './modulos/NotasControl';
import Rutas from './modulos/Rutas';
import Cotizaciones from './modulos/Cotizaciones';
import Facturacion from './modulos/Facturacion';
import Devoluciones from './modulos/Devoluciones';
import Tesoreria from './modulos/Tesoreria';
import CxcNotas from './modulos/CxcNotas';
import Contabilidad from './modulos/Contabilidad';
import Usuarios from './modulos/Usuarios';

const PESTANAS_MASTER = ['Pedidos', 'Control Notas', 'Rutas', 'Cotizaciones', 'Facturación', 'Devoluciones', 'Tesorería', 'CxC Notas', 'Productos', 'Clientes', 'Proveedores', 'Zonas', 'Contabilidad', 'Usuarios', 'Configuración'] as const;
type Pestana = (typeof PESTANAS_MASTER)[number];

const ETIQUETAS: Record<EstadoNube, string> = {
  'solo-local': '⚪ Solo local',
  conectando: '🟡 Conectando…',
  'en-linea': '🟢 En línea',
  'sin-conexion': '🔴 Sin conexión',
};

type LicEstado = 'revisando' | 'ok' | 'falta' | 'invalida' | 'vencida';

export default function App() {
  const [pestana, setPestana] = useState<Pestana>('Pedidos');
  const [estado, setEstado] = useState<EstadoNube>('conectando');
  const [listo, setListo] = useState(false);
  const [sesion, setSesion] = useState<Sesion | null>(null);
  const [licEstado, setLicEstado] = useState<LicEstado>('revisando');
  const [esDist] = useState(() => window.location.hash === '#dist');

  useEffect(() => {
    iniciarApp(setEstado).then(async () => {
      const id = localStorage.getItem('napoles-sesion') ?? '';
      const u = id ? store.getRow('usuarios', id) : null;
      if (u && u.nombre) {
        setSesion({id, nombre: String(u.nombre), rol: String(u.rol)});
      }
      setListo(true);

      const rif = String(store.getValue('licenciaRif') ?? '');
      const vence = String(store.getValue('licenciaVence') ?? '');
      const plan = String(store.getValue('licenciaPlan') ?? '');
      const clave = String(store.getValue('licenciaClave') ?? '');
      if (!rif || !vence || !clave) {
        setLicEstado('falta');
        return;
      }
      const ok = await validarLicencia(rif, vence, plan, clave);
      if (!ok) {
        setLicEstado('invalida');
        return;
      }
      if (!licenciaVigente(vence)) {
        setLicEstado('vencida');
        return;
      }
      setLicEstado('ok');
    });
  }, []);

  const salir = () => {
    localStorage.removeItem('napoles-sesion');
    setSesion(null);
    setPestana('Pedidos');
  };

  if (esDist) {
    return <Generador />;
  }

  if (!listo || licEstado === 'revisando') {
    return (
      <div style={{minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#0f172a'}}>
        <div style={{textAlign: 'center'}}>
          <div style={{fontSize: '3rem'}}>🟠</div>
          <p style={{color: '#94a3b8'}}>Cargando Nápoles…</p>
        </div>
      </div>
    );
  }

  if (licEstado !== 'ok') {
    return <Activacion estado={licEstado} onOk={() => setLicEstado('ok')} />;
  }

  if (!sesion) {
    return <Login onEntrar={setSesion} />;
  }

  const esMaster = sesion.rol === 'master';
  const permitidas: readonly Pestana[] = esMaster ? PESTANAS_MASTER : ['Pedidos'];
  const activa: Pestana = permitidas.includes(pestana) ? pestana : 'Pedidos';

  return (
    <div className="app">
      <header className="cabecera">
        <h1>🟠 Nápoles <span>Administrativo</span></h1>
        <div style={{display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap'}}>
          <div className="estado">{ETIQUETAS[estado]}</div>
          <div className="estado">
            👤 {sesion.nombre}
            <span className={'badge ' + (esMaster ? 'facturado' : 'pendiente')} style={{marginLeft: 6}}>
              {esMaster ? 'Master' : 'Vendedor'}
            </span>
          </div>
          <button className="peligro" style={{marginLeft: 0}} onClick={salir}>Salir</button>
        </div>
      </header>
      <nav className="menu">
        {permitidas.map((p) => (
          <button key={p} className={p === activa ? 'activo' : ''} onClick={() => setPestana(p)}>
            {p}
          </button>
        ))}
      </nav>
      <main>
        {activa === 'Pedidos' && <Pedidos sesion={sesion} />}
        {esMaster && activa === 'Control Notas' && <NotasControl />}
        {esMaster && activa === 'Rutas' && <Rutas />}
        {esMaster && activa === 'Cotizaciones' && <Cotizaciones sesion={sesion} />}
        {esMaster && activa === 'Facturación' && <Facturacion />}
        {esMaster && activa === 'Devoluciones' && <Devoluciones />}
        {esMaster && activa === 'Tesorería' && <Tesoreria />}
        {esMaster && activa === 'CxC Notas' && <CxcNotas />}
        {esMaster && activa === 'Productos' && <Productos />}
        {esMaster && activa === 'Clientes' && <Clientes />}
        {esMaster && activa === 'Proveedores' && <Proveedores />}
        {esMaster && activa === 'Zonas' && <Zonas />}
        {esMaster && activa === 'Contabilidad' && <Contabilidad />}
        {esMaster && activa === 'Usuarios' && <Usuarios sesion={sesion} />}
        {esMaster && activa === 'Configuración' && <Configuracion />}
      </main>
      <footer>Los datos viven en cada dispositivo · Sincronización automática entre celulares y PC</footer>
    </div>
  );
}