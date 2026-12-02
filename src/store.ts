import {createMergeableStore} from 'tinybase';
import {createLocalPersister} from 'tinybase/persisters/persister-browser';
import {createWsSynchronizer} from 'tinybase/synchronizers/synchronizer-ws-client';
import ReconnectingWebSocket from 'reconnecting-websocket';

export type ItemPedido = {productoId: string; nombre: string; precio: number; cantidad: number};
export type LineaAsiento = {cuenta: string; debe: number; haber: number};
export type EstadoNube = 'solo-local' | 'conectando' | 'en-linea' | 'sin-conexion';
export type Sesion = {id: string; nombre: string; rol: string};

export const hashClave = async (clave: string) => {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(clave));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
};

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
      direccion: {type: 'string', default: ''},
      email: {type: 'string', default: ''},
      zonaId: {type: 'string', default: ''},
    },
    proveedores: {
      rif: {type: 'string'},
      nombre: {type: 'string'},
      telefono: {type: 'string', default: ''},
      direccion: {type: 'string', default: ''},
      email: {type: 'string', default: ''},
    },
    zonas: {
      nombre: {type: 'string'},
      descripcion: {type: 'string', default: ''},
      creado: {type: 'number', default: 0},
    },
    pedidos: {
      numero: {type: 'string'},
      fecha: {type: 'string'},
      clienteId: {type: 'string', default: ''},
      clienteNombre: {type: 'string', default: 'Consumidor final'},
      items: {type: 'string', default: '[]'},
      total: {type: 'number', default: 0},
      estado: {type: 'string', default: 'Pendiente'},
      notaNumero: {type: 'string', default: ''},
      vendedorId: {type: 'string', default: ''},
      vendedorNombre: {type: 'string', default: ''},
      zonaId: {type: 'string', default: ''},
      cobradoNota: {type: 'number', default: 0},
      creado: {type: 'number', default: 0},
    },
    cotizaciones: {
      numero: {type: 'string'},
      fecha: {type: 'string'},
      clienteId: {type: 'string', default: ''},
      clienteNombre: {type: 'string', default: 'Consumidor final'},
      items: {type: 'string', default: '[]'},
      total: {type: 'number', default: 0},
      estado: {type: 'string', default: 'Abierta'},
      validoHasta: {type: 'string', default: ''},
      comentario: {type: 'string', default: ''},
      vendedorId: {type: 'string', default: ''},
      vendedorNombre: {type: 'string', default: ''},
      zonaId: {type: 'string', default: ''},
      creado: {type: 'number', default: 0},
    },
    facturas: {
      numero: {type: 'string'},
      fecha: {type: 'string'},
      pedido: {type: 'string', default: ''},
      clienteNombre: {type: 'string', default: ''},
      clienteRif: {type: 'string', default: ''},
      clienteDireccion: {type: 'string', default: ''},
      clienteTelefono: {type: 'string', default: ''},
      vendedorNombre: {type: 'string', default: ''},
      zonaNombre: {type: 'string', default: ''},
      items: {type: 'string', default: '[]'},
      base: {type: 'number', default: 0},
      iva: {type: 'number', default: 0},
      igtf: {type: 'number', default: 0},
      total: {type: 'number', default: 0},
      tasa: {type: 'number', default: 0},
      formaPago: {type: 'string', default: ''},
      cobrado: {type: 'number', default: 0},
      devuelto: {type: 'number', default: 0},
      creado: {type: 'number', default: 0},
    },
    devoluciones: {
      numero: {type: 'string'},
      fecha: {type: 'string'},
      facturaNumero: {type: 'string', default: ''},
      clienteNombre: {type: 'string', default: ''},
      items: {type: 'string', default: '[]'},
      base: {type: 'number', default: 0},
      iva: {type: 'number', default: 0},
      total: {type: 'number', default: 0},
      motivo: {type: 'string', default: ''},
      creado: {type: 'number', default: 0},
    },
    compras: {
      numero: {type: 'string'},
      fecha: {type: 'string'},
      proveedorNombre: {type: 'string', default: ''},
      descripcion: {type: 'string', default: ''},
      base: {type: 'number', default: 0},
      iva: {type: 'number', default: 0},
      igtf: {type: 'number', default: 0},
      total: {type: 'number', default: 0},
      tasa: {type: 'number', default: 0},
      formaPago: {type: 'string', default: 'Crédito'},
      pagado: {type: 'number', default: 0},
      creado: {type: 'number', default: 0},
    },
    cobros: {
      facturaNumero: {type: 'string', default: ''},
      fecha: {type: 'string', default: ''},
      monto: {type: 'number', default: 0},
      igtf: {type: 'number', default: 0},
      metodo: {type: 'string', default: ''},
      creado: {type: 'number', default: 0},
    },
    cobrosNotas: {
      notaNumero: {type: 'string', default: ''},
      pedidoId: {type: 'string', default: ''},
      fecha: {type: 'string', default: ''},
      monto: {type: 'number', default: 0},
      igtf: {type: 'number', default: 0},
      metodo: {type: 'string', default: ''},
      creado: {type: 'number', default: 0},
    },
    pagos: {
      compraNumero: {type: 'string', default: ''},
      fecha: {type: 'string', default: ''},
      monto: {type: 'number', default: 0},
      metodo: {type: 'string', default: ''},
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
    usuarios: {
      usuario: {type: 'string'},
      nombre: {type: 'string'},
      rol: {type: 'string', default: 'vendedor'},
      clave: {type: 'string', default: ''},
      zonaId: {type: 'string', default: ''},
      creado: {type: 'number', default: 0},
    },
  })
  .setValuesSchema({
    empresa: {type: 'string', default: 'Mi Empresa, C.A.'},
    rifEmpresa: {type: 'string', default: 'J-00000000-0'},
    direccionEmpresa: {type: 'string', default: ''},
    telefonoEmpresa: {type: 'string', default: ''},
    datosPago: {type: 'string', default: ''},
    pagoTransferencia: {type: 'string', default: ''},
    pagoMovil: {type: 'string', default: ''},
    mensajePie: {type: 'string', default: 'Gracias por su compra.'},
    papel: {type: 'string', default: 'carta'},
    facturaPreimpresa: {type: 'string', default: 'si'},
    tasaBCV: {type: 'number', default: 1},
    iva: {type: 'number', default: 16},
    igtf: {type: 'number', default: 3},
    seqPedido: {type: 'number', default: 0},
    seqCotizacion: {type: 'number', default: 0},
    seqFactura: {type: 'number', default: 0},
    seqNota: {type: 'number', default: 0},
    seqDevolucion: {type: 'number', default: 0},
    seqAsiento: {type: 'number', default: 0},
  });

export const red = (n: number) => Math.round(n * 100) / 100;
export const money = (n: number) =>
  new Intl.NumberFormat('es-VE', {minimumFractionDigits: 2, maximumFractionDigits: 2}).format(n);
export const hoy = () => new Date().toISOString().slice(0, 10);
export const numeroDoc = (prefijo: string) => prefijo + '-' + Date.now().toString().slice(-8);
export const siguienteNumero = (clave: string, prefijo: string) => {
  const n = Number(store.getValue(clave) ?? 0) + 1;
  store.setValue(clave, n);
  return prefijo + '-' + String(n).padStart(6, '0');
};

const CUENTAS_BASE = [
  ['1101', 'Caja y Bancos', 'Activo'],
  ['1102', 'Clientes por Cobrar', 'Activo'],
  ['1103', 'Inventario', 'Activo'],
  ['1104', 'IVA Crédito Fiscal', 'Activo'],
  ['2101', 'IVA Débito Fiscal (por pagar)', 'Pasivo'],
  ['2102', 'IGTF por Pagar', 'Pasivo'],
  ['2103', 'Proveedores por Pagar', 'Pasivo'],
  ['4101', 'Ventas', 'Ingreso'],
  ['6101', 'IGTF Soportado (Gasto)', 'Gasto'],
];

let promesaInicio: Promise<void> | null = null;
export function iniciarApp(avisaEstado: (e: EstadoNube) => void): Promise<void> {
  if (!promesaInicio) {
    promesaInicio = (async () => {
      const persister = createLocalPersister(store, 'napoles-db');
      await persister.startAutoLoad();
      await persister.startAutoSave();

      for (const [codigo, nombre, tipo] of CUENTAS_BASE) {
        if (!store.hasRow('cuentas', codigo)) {
          store.setRow('cuentas', codigo, {codigo, nombre, tipo});
        }
      }
      if (!store.hasRow('usuarios', 'admin')) {
        store.setRow('usuarios', 'admin', {
          usuario: 'admin',
          nombre: 'Administrador',
          rol: 'master',
          clave: await hashClave('admin123'),
          creado: Date.now(),
        });
      }

      const viejoPago = String(store.getValue('datosPago') ?? '').trim();
      if (
        viejoPago &&
        !String(store.getValue('pagoTransferencia') ?? '').trim() &&
        !String(store.getValue('pagoMovil') ?? '').trim()
      ) {
        store.setValue('pagoTransferencia', viejoPago);
        store.setValue('datosPago', '');
      }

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
    })();
  }
  return promesaInicio;
}