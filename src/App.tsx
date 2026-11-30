import {useEffect, useState} from 'react';
import type {EstadoNube} from './store';
import {iniciarApp} from './store';
import Configuracion from './modulos/Configuracion';
import Productos from './modulos/Productos';
import Clientes from './modulos/Clientes';
import Proveedores from './modulos/Proveedores';
import Pedidos from './modulos/Pedidos';
import Facturacion from './modulos/Facturacion';
import Tesoreria from './modulos/Tesoreria';
import Contabilidad from './modulos/Contabilidad';

const PESTANAS = ['Pedidos', 'Facturación', 'Tesorería', 'Productos', 'Clientes', 'Proveedores', 'Contabilidad', 'Configuración'] as const;
type Pestana = (typeof PESTANAS)[number];

const ETIQUETAS: Record<EstadoNube, string> = {
  'solo-local': '⚪ Solo local (sin nube configurada)',
  conectando: '🟡 Conectando a la nube…',
  'en-linea': '🟢 En línea — sincronizando',
  'sin-conexion': '🔴 Sin conexión — guardando en este equipo',
};

export default function App() {
  const [pestana, setPestana] = useState<Pestana>('Pedidos');
  const [estado, setEstado] = useState<EstadoNube>('conectando');

  useEffect(() => {
    iniciarApp(setEstado);
  }, []);

  return (
    <div className="app">
      <header className="cabecera">
        <h1>🟠 Nápoles <span>Administrativo</span></h1>
        <div className="estado">{ETIQUETAS[estado]}</div>
      </header>
      <nav className="menu">
        {PESTANAS.map((p) => (
          <button key={p} className={p === pestana ? 'activo' : ''} onClick={() => setPestana(p)}>
            {p}
          </button>
        ))}
      </nav>
      <main>
        {pestana === 'Pedidos' && <Pedidos />}
        {pestana === 'Facturación' && <Facturacion />}
        {pestana === 'Tesorería' && <Tesoreria />}
        {pestana === 'Productos' && <Productos />}
        {pestana === 'Clientes' && <Clientes />}
        {pestana === 'Proveedores' && <Proveedores />}
        {pestana === 'Contabilidad' && <Contabilidad />}
        {pestana === 'Configuración' && <Configuracion />}
      </main>
      <footer>Los datos viven en cada dispositivo · Sincronización automática entre celulares y PC</footer>
    </div>
  );
}