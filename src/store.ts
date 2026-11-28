import {createMergeableStore} from 'tinybase';
import {createLocalPersister} from 'tinybase/persisters/persister-browser';
import {createWsSynchronizer} from 'tinybase/synchronizers/synchronizer-ws-client';
import ReconnectingWebSocket from 'reconnecting-websocket';

// ===== Tipos =====
export type ItemPedido = {productoId: string; nombre: string; precio: number; cantidad: number};
export type LineaAsiento = {cuenta: string; debe: number; haber: number};
export type EstadoNube = 'solo-local' | 'conectando' | 'en-linea' | 'sin-conexion';

// ===== Base de datos local (se sincroniza completa entre dispositivos) =====
export const store = createMergeableStore()
  .setTablesSchema({
    productos: {
      codigo: {type: 'string'},
      nombre: {type: 'string'},
      precio: {type: 'number', default: 0},
      stock: {type: 'number', default: 0},
    },
    clientes: {
      rif: {type: 'string'},
      nombre: {type: 'string'},
      telefono: {type: 'string', default: ''},
    },
    pedidos: {
      numero: {type: 'string'},
      fecha: {type: 'string'},
      clienteNombre: {type: 'string', default: 'Consumidor final'},
      items: {type: 'string', default: '[]'},
      total: {type: 'number', default: 0},
      estado: {type: 'string', default: 'Pendiente'},
      creado: {type: 'number', default: 0},
    },
    facturas: {
      numero: {type: 'string'},
      fecha: {type: 'string'},
      pedido: {type: 'string', default: ''},
      clienteNombre: {type: 'string', default: ''},
      base: {type: 'number', default: 0},
      iva: {type: 'number', default: 0},
      igtf: {type: 'number', default: 0},
      total: {type: 'number', default: 0},
      tasa: {type: 'number', default: 0},
      formaPago: {type: 'string', default: ''},
      creado: {type: 'number', default: 0},
    },
    cuentas: {
      codigo: {type: 'string'},
      nombre: {type: 'string'},
      tipo: {type: 'string'},
    },
    asientos: {
      numero: {type: 'string'},
      fecha: {type: 'string'},
      descripcion: {type: 'string', default: ''},
      lineas: {type: 'string', default: '[]'},
      origen: {type: 'string', default: 'Manual'},
      creado: {type: 'number', default: 0},
    },
  })
  .setValuesSchema({
    empresa: {type: 'string', default: 'Mi Empresa, C.A.'},
    rifEmpresa: {type: 'string', default: 'J-00000000-0'},
    tasaBCV: {type: 'number', default: 1},
    iva: {type: 'number', default: 16},
    igtf: {type: 'number', default: 3},
  });

// ===== Utilidades =====
export const red = (n: number) => Math.round(n * 100) / 100;
export const money = (n: number) =>
  new Intl.NumberFormat('es-VE', {minimumFractionDigits: 2, maximumFractionDigits: 2}).format(n);
export const hoy = () => new Date().toISOString().slice(0, 10);
export const numeroDoc = (prefijo: string) => prefijo + '-' + Date.now().toString().slice(-8);

// ===== Arranque: cargar datos locales + sembrar cuentas + conectar la nube =====
const CUENTAS_BASE = [
  ['1101', 'Caja y Bancos', 'Activo'],
  ['1102', 'Clientes por Cobrar', 'Activo'],
  ['1103', 'Inventario', 'Activo'],
  ['2101', 'IVA Débito Fiscal (por pagar)', 'Pasivo'],
  ['2102', 'IGTF por Pagar', 'Pasivo'],
  ['4101', 'Ventas', 'Ingreso'],
];

let yaInicio = false;
export async function iniciarApp(avisaEstado: (e: EstadoNube) => void) {
  if (yaInicio) return;
  yaInicio = true;

  // 1. Cargar lo guardado en este equipo y seguir guardando automáticamente
  const persister = createLocalPersister(store, 'napoles-db');
  await persister.startAutoLoad();
  await persister.startAutoSave();

  // 2. Sembrar el catálogo de cuentas la primera vez (con Id fijo para no duplicar al sincronizar)
  if (store.getRowCount('cuentas') === 0) {
    for (const [codigo, nombre, tipo] of CUENTAS_BASE) {
      store.setRow('cuentas', codigo, {codigo, nombre, tipo});
    }
  }

  // 3. Conectar con la nube (si está configurada)
  const url = import.meta.env.VITE_WS_URL as string | undefined;
  if (!url) {
    avisaEstado('solo-local');
    return;
  }
  avisaEstado('conectando');
  const ws = new ReconnectingWebSocket(url, [], {connectionTimeout: 10000});
  ws.addEventListener('open', () => avisaEstado('en-linea'));
  ws.addEventListener('close', () => avisaEstado('sin-conexion'));
  const sync = await createWsSynchronizer(store, ws as unknown as WebSocket, 10);
  await sync.startSync();
}