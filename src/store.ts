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

const LICENCIA_SAL = 'NAPOLES-2026-V1';
const LIC_LS = 'napoles-licencia-v1';

export type LicenciaLocal = {rif: string; vence: string; plan: string; clave: string};

export const generarClaveLicencia = async (rif: string, vence: string, plan: string) => {
  const h = await hashClave(`${rif.trim().toUpperCase()}|${vence}|${plan}|${LICENCIA_SAL}`);
  const c = h.slice(0, 12).toUpperCase();
  return `${c.slice(0, 4)}-${c.slice(4, 8)}-${c.slice(8, 12)}`;
};

export const validarLicencia = async (rif: string, vence: string, plan: string, clave: string) => {
  const esperada = await generarClaveLicencia(rif, vence, plan);
  return esperada === clave.trim().toUpperCase();
};

export const licenciaVigente = (vence: string) => {
  const v = new Date(vence + 'T23:59:59');
  return !isNaN(v.getTime()) && v.getTime() >= Date.now();
};

export const leerLicenciaLocal = (): LicenciaLocal | null => {
  try {
    const s = localStorage.getItem(LIC_LS);
    if (!s) return null;
    const d = JSON.parse(s);
    if (d && d.rif && d.vence && d.clave) return d as LicenciaLocal;
    return null;
  } catch {
    return null;
  }
};

export const guardarLicenciaLocal = (l: LicenciaLocal) => {
  try {
    localStorage.setItem(LIC_LS, JSON.stringify(l));
  } catch {
    /* sin almacenamiento disponible */
  }
};

export const store = createMergeableStore()
  .setTablesSchema({
    configv: {
      clave: {type: 'string'},
      valor: {type: 'string', default: ''},
    },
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
    series: {
      prefijo: {type: 'string'},
      nombre: {type: 'string'},
      ultimo: {type: 'number', default: 0},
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
      notaImpresaFecha: {type: 'string', default: ''},
      notaImpresiones: {type: 'number', default: 0},
      vendedorId: {type: 'string', default: ''},
      vendedorNombre: {type: 'string', default: ''},
      zonaId: {type: 'string', default: ''},
      cobradoNota: {type: 'number', default: 0},
      rutaNumero: {type: 'string', default: ''},
      creado: {type: 'number', default: 0},
    },
    rutas: {
      numero: {type: 'string'},
      fecha: {type: 'string'},
      resumen: {type: 'string', default: ''},
      contenido: {type: 'string', default: ''},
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
      estado: {type: 'string', default: 'Activa'},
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
      referencia: {type: 'string', default: ''},
      observacion: {type: 'string', default: ''},
      reciboNumero: {type: 'string', default: ''},
      creado: {type: 'number', default: 0},
    },
    cobrosNotas: {
      notaNumero: {type: 'string', default: ''},
      pedidoId: {type: 'string', default: ''},
      fecha: {type: 'string', default: ''},
      monto: {type: 'number', default: 0},
      igtf: {type: 'number', default: 0},
      metodo: {type: 'string', default: ''},
      referencia: {type: 'string', default: ''},
      observacion: {type: 'string', default: ''},
      reciboNumero: {type: 'string', default: ''},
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
    empresa: {type: 'string'},
    rifEmpresa: {type: 'string'},
    direccionEmpresa: {type: 'string'},
    telefonoEmpresa: {type: 'string'},
    datosPago: {type: 'string'},
    pagoTransferencia: {type: 'string'},
    pagoMovil: {type: 'string'},
    mensajePie: {type: 'string'},
    papel: {type: 'string'},
    facturaPreimpresa: {type: 'string'},
    pagoEnFactura: {type: 'string'},
    licenciaRif: {type: 'string'},
    licenciaVence: {type: 'string'},
    licenciaPlan: {type: 'string'},
    licenciaClave: {type: 'string'},
    tasaBCV: {type: 'number'},
    iva: {type: 'number'},
    igtf: {type: 'number'},
    seqPedido: {type: 'number'},
    seqCotizacion: {type: 'number'},
    seqFactura: {type: 'number'},
    seqNota: {type: 'number'},
    seqDevolucion: {type: 'number'},
    seqAsiento: {type: 'number'},
    seqRuta: {type: 'number'},
    seqRecibo: {type: 'number'},
  });

export const red = (n: number) => Math.round(n * 100) / 100;
export const money = (n: number) =>
  new Intl.NumberFormat('es-VE', {minimumFractionDigits: 2, maximumFractionDigits: 2}).format(n);
export const hoy = () => new Date().toISOString().slice(0, 10);
export const numeroDoc = (prefijo: string) => prefijo + '-' + Date.now().toString().slice(-8);

export const siguienteNumero = (_clave: string, prefijo: string) => {
  const actual = Number(store.getCell('series', prefijo, 'ultimo') ?? 0);
  const n = actual + 1;
  store.setCell('series', prefijo, 'ultimo', n);
  return prefijo + '-' + String(n).padStart(6, '0');
};

const CONFIG_KEYS = [
  'empresa', 'rifEmpresa', 'direccionEmpresa', 'telefonoEmpresa',
  'datosPago', 'pagoTransferencia', 'pagoMovil', 'mensajePie',
  'papel', 'facturaPreimpresa', 'pagoEnFactura',
  'licenciaRif', 'licenciaVence', 'licenciaPlan', 'licenciaClave',
  'tasaBCV', 'iva', 'igtf',
];
const CONFIG_NUM = new Set(['tasaBCV', 'iva', 'igtf']);

export const restaurarConfig = () => {
  for (const k of CONFIG_KEYS) {
    if (store.getValue(k) === undefined) {
      const m = store.getCell('configv', k, 'valor');
      if (m !== undefined && String(m) !== '') {
        store.setValue(k, CONFIG_NUM.has(k) ? Number(m) : String(m));
      }
    }
  }
  const ll = leerLicenciaLocal();
  if (ll && String(store.getValue('licenciaClave') ?? '') !== ll.clave) {
    store.setValues({
      licenciaRif: ll.rif,
      licenciaVence: ll.vence,
      licenciaPlan: ll.plan,
      licenciaClave: ll.clave,
    });
  }
};

export const espejarConfig = () => {
  for (const k of CONFIG_KEYS) {
    const v = store.getValue(k);
    if (v !== undefined) {
      const s = String(v);
      if (String(store.getCell('configv', k, 'valor') ?? '') !== s) {
        store.setCell('configv', k, 'valor', s);
      }
    }
  }
};

export const asentarLicencia = (rif: string, vence: string, plan: string, clave: string) => {
  store.setValues({
    licenciaRif: rif.toUpperCase(),
    licenciaVence: vence,
    licenciaPlan: plan,
    licenciaClave: clave.toUpperCase(),
  });
  guardarLicenciaLocal({rif: rif.toUpperCase(), vence, plan, clave: clave.toUpperCase()});
  espejarConfig();
};

export const estadoLicencia = async (): Promise<'ok' | 'falta' | 'invalida' | 'vencida'> => {
  let l = leerLicenciaLocal();
  if (!l) {
    const rif = String(store.getValue('licenciaRif') ?? '');
    const vence = String(store.getValue('licenciaVence') ?? '');
    const plan = String(store.getValue('licenciaPlan') ?? '');
    const clave = String(store.getValue('licenciaClave') ?? '');
    if (rif && vence && clave) {
      l = {rif, vence, plan, clave};
      guardarLicenciaLocal(l);
    }
  }
  if (!l) return 'falta';
  const ok = await validarLicencia(l.rif, l.vence, l.plan, l.clave);
  if (!ok) return 'invalida';
  if (!licenciaVigente(l.vence)) return 'vencida';
  return 'ok';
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

const SERIES_BASE: [string, string, string][] = [
  ['F', 'Facturas', 'seqFactura'],
  ['P', 'Pedidos', 'seqPedido'],
  ['NE', 'Notas de entrega', 'seqNota'],
  ['C', 'Cotizaciones', 'seqCotizacion'],
  ['D', 'Devoluciones', 'seqDevolucion'],
  ['A', 'Asientos', 'seqAsiento'],
  ['R', 'Rutas de despacho', 'seqRuta'],
  ['RC', 'Recibos de cobro', 'seqRecibo'],
];

let promesaInicio: Promise<void> | null = null;
export function iniciarApp(avisaEstado: (e: EstadoNube) => void): Promise<void> {
  if (!promesaInicio) {
    promesaInicio = (async () => {
      const persister = createLocalPersister(store, 'napoles-db');
      await persister.startAutoLoad();
      await persister.startAutoSave();

      const guardarAhora = () => {
        persister.save().catch(() => {});
      };
      window.addEventListener('beforeunload', guardarAhora);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') guardarAhora();
      });

      const url = import.meta.env.VITE_WS_URL as string | undefined;
      if (url) {
        avisaEstado('conectando');
        const ws = new ReconnectingWebSocket(url, [], {connectionTimeout: 10000});
        ws.addEventListener('open', () => avisaEstado('en-linea'));
        ws.addEventListener('close', () => avisaEstado('sin-conexion'));
        try {
          const sync = await createWsSynchronizer(store, ws as unknown as WebSocket, 10);
          await sync.startSync();
        } catch {
          avisaEstado('sin-conexion');
        }
      } else {
        avisaEstado('solo-local');
      }

      restaurarConfig();

      if (!store.hasRow('usuarios', 'admin')) {
        store.setRow('usuarios', 'admin', {
          usuario: 'admin',
          nombre: 'Administrador',
          rol: 'master',
          clave: await hashClave('admin123'),
          creado: Date.now(),
        });
      }
      for (const [codigo, nombre, tipo] of CUENTAS_BASE) {
        if (!store.hasRow('cuentas', codigo)) {
          store.setRow('cuentas', codigo, {codigo, nombre, tipo});
        }
      }
      for (const [prefijo, nombre, claveValor] of SERIES_BASE) {
        if (!store.hasRow('series', prefijo)) {
          store.setRow('series', prefijo, {
            prefijo,
            nombre,
            ultimo: Number(store.getValue(claveValor) ?? 0),
          });
        }
      }
      if (!store.hasValue('empresa')) {
        store.setValues({
          empresa: 'Mi Empresa, C.A.',
          rifEmpresa: 'J-00000000-0',
          mensajePie: 'Gracias por su compra.',
          papel: 'carta',
          facturaPreimpresa: 'si',
          tasaBCV: 1,
          iva: 16,
          igtf: 3,
        });
      }
      espejarConfig();
      guardarAhora();
    })();
  }
  return promesaInicio;
}