import {useState} from 'react';
import type {Content} from 'tinybase';
import {store, money, hoy, validarLicencia, licenciaVigente, espejarConfig} from '../store';

const estiloArea: React.CSSProperties = {
  width: '100%',
  background: '#0f172a',
  color: '#e2e8f0',
  border: '1px solid #475569',
  borderRadius: 8,
  padding: 10,
  fontSize: '0.85rem',
  fontFamily: 'inherit',
  marginTop: 4,
};

const SEQ_INFO: {prefijo: string; etiqueta: string}[] = [
  {prefijo: 'F', etiqueta: 'Facturas'},
  {prefijo: 'P', etiqueta: 'Pedidos'},
  {prefijo: 'NE', etiqueta: 'Notas de entrega'},
  {prefijo: 'C', etiqueta: 'Cotizaciones'},
  {prefijo: 'D', etiqueta: 'Devoluciones'},
  {prefijo: 'A', etiqueta: 'Asientos'},
  {prefijo: 'R', etiqueta: 'Rutas de despacho'},
];

export default function Configuracion() {
  const [empresa, setEmpresa] = useState(String(store.getValue('empresa') ?? ''));
  const [rif, setRif] = useState(String(store.getValue('rifEmpresa') ?? ''));
  const [direccion, setDireccion] = useState(String(store.getValue('direccionEmpresa') ?? ''));
  const [telefono, setTelefono] = useState(String(store.getValue('telefonoEmpresa') ?? ''));
  const [pagoTransferencia, setPagoTransferencia] = useState(String(store.getValue('pagoTransferencia') ?? ''));
  const [pagoMovil, setPagoMovil] = useState(String(store.getValue('pagoMovil') ?? ''));
  const [mensajePie, setMensajePie] = useState(String(store.getValue('mensajePie') ?? 'Gracias por su compra.'));
  const [papel, setPapel] = useState(String(store.getValue('papel') ?? 'carta'));
  const [preimpresa, setPreimpresa] = useState(String(store.getValue('facturaPreimpresa') ?? 'si'));
  const [pagoEnFactura, setPagoEnFactura] = useState(String(store.getValue('pagoEnFactura') ?? 'no'));
  const [tasa, setTasa] = useState(String(store.getValue('tasaBCV') ?? 1));
  const [iva, setIva] = useState(String(store.getValue('iva') ?? 16));
  const [igtf, setIgtf] = useState(String(store.getValue('igtf') ?? 3));
  const [mensaje, setMensaje] = useState('');
  const [tick, setTick] = useState(0);
  const [licCodigo, setLicCodigo] = useState('');
  const [licError, setLicError] = useState('');
  const [licProcesando, setLicProcesando] = useState(false);
  const [seqs, setSeqs] = useState<Record<string, number>>(() => {
    const o: Record<string, number> = {};
    for (const s of SEQ_INFO) o[s.prefijo] = Number(store.getCell('series', s.prefijo, 'ultimo') ?? 0);
    return o;
  });

  void tick;
  const licRif = String(store.getValue('licenciaRif') ?? '');
  const licVence = String(store.getValue('licenciaVence') ?? '');
  const licPlan = String(store.getValue('licenciaPlan') ?? '');

  const guardar = () => {
    store.setValues({
      empresa,
      rifEmpresa: rif,
      direccionEmpresa: direccion,
      telefonoEmpresa: telefono,
      pagoTransferencia,
      pagoMovil,
      mensajePie,
      papel,
      facturaPreimpresa: preimpresa,
      pagoEnFactura,
      tasaBCV: Number(tasa) || 1,
      iva: Number(iva) || 0,
      igtf: Number(igtf) || 0,
    });
    espejarConfig();
    setMensaje('✅ Configuración guardada, espejada y sincronizada.');
    setTick((t) => t + 1);
  };

  const activarLicencia = async () => {
    const partes = licCodigo.trim().split('|');
    if (partes.length !== 4) {
      setLicError('El código debe tener 4 partes separadas por |  ejemplo: J-12345678-9|2027-12-31|Anual|AB12-CD34-EF56');
      return;
    }
    const [r, v, p, c] = partes.map((x) => x.trim());
    setLicProcesando(true);
    setLicError('');
    const ok = await validarLicencia(r, v, p, c);
    setLicProcesando(false);
    if (!ok) {
      setLicError('⚠️ Código inválido para esos datos. Verifica con tu distribuidor.');
      return;
    }
    if (!licenciaVigente(v)) {
      setLicError('⚠️ Esa licencia está vencida. Genera una renovación en la página #dist.');
      return;
    }
    store.setValues({
      licenciaRif: r.toUpperCase(),
      licenciaVence: v,
      licenciaPlan: p,
      licenciaClave: c.toUpperCase(),
    });
    espejarConfig();
    setLicCodigo('');
    setMensaje('✅ Licencia activada, espejada y sincronizada con todos los dispositivos.');
    setTick((t) => t + 1);
  };

  const guardarSeqs = () => {
    const nuevos: Record<string, number> = {};
    for (const s of SEQ_INFO) {
      const v = Math.max(0, Math.floor(seqs[s.prefijo] || 0));
      store.setCell('series', s.prefijo, 'ultimo', v);
      nuevos[s.prefijo] = v;
    }
    setSeqs(nuevos);
    setMensaje('✅ Numeración fiscal guardada y sincronizada en todos los dispositivos.');
  };

  const exportarRespaldo = () => {
    const datos = {
      app: 'Nápoles',
      version: 1,
      fecha: new Date().toISOString(),
      empresa: String(store.getValue('empresa') ?? ''),
      tablas: store.getTables(),
      valores: store.getValues(),
    };
    const blob = new Blob([JSON.stringify(datos, null, 2)], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `napoles-respaldo-${hoy()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setMensaje('✅ Respaldo descargado. Guárdalo en un lugar seguro (Drive, correo, USB).');
  };

  const importarRespaldo = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const datos = JSON.parse(String(reader.result));
        if (!datos || typeof datos !== 'object' || !datos.tablas || !datos.valores) {
          throw new Error('formato');
        }
        if (
          !confirm(
            '⚠️ RESTAURAR RESPALDO\n\nEsto reemplazará TODOS los datos actuales (de este dispositivo y de la nube) por los del archivo de respaldo.\n\n¿Deseas continuar?',
          )
        ) return;
        store.setContent([datos.tablas, datos.valores] as unknown as Content);
        espejarConfig();
        setMensaje('✅ Respaldo restaurado. Se sincronizará con los demás dispositivos.');
        alert('✅ Respaldo restaurado correctamente.');
      } catch {
        alert('⚠️ El archivo no es un respaldo válido de Nápoles.');
      }
    };
    reader.readAsText(file);
  };

  const actualizarBCV = async () => {
    setMensaje('Consultando la tasa oficial…');
    try {
      const r = await fetch('https://ve.dolarapi.com/v1/dolares/oficial');
      const d = await r.json();
      if (d && typeof d.promedio === 'number') {
        store.setValue('tasaBCV', d.promedio);
        espejarConfig();
        setTasa(String(d.promedio));
        setMensaje('✅ Tasa BCV actualizada y guardada: Bs ' + money(d.promedio) + ' por USD.');
      } else {
        throw new Error('respuesta inválida');
      }
    } catch {
      setMensaje('⚠️ No se pudo consultar la tasa. Escríbela manualmente y pulsa Guardar.');
    }
  };

  const urlNube = import.meta.env.VITE_WS_URL as string | undefined;

  return (
    <>
      <section className="tarjeta">
        <h2>🔑 Licencia</h2>
        {licRif ? (
          <>
            <p style={{margin: '4px 0'}}>
              <b>Plan:</b> {licPlan || '—'} · <b>RIF licenciado:</b> {licRif}
            </p>
            <p style={{margin: '4px 0'}}>
              <b>Vence:</b> {licVence}{' '}
              {licenciaVigente(licVence)
                ? <span className="badge facturado">Vigente</span>
                : <span className="badge anulado">Vencida</span>}
            </p>
          </>
        ) : (
          <p className="nota">⚠️ Sin licencia activada en este dispositivo.</p>
        )}
        <label className="nota" style={{display: 'block', marginTop: 10}}>
          Activar / reactivar licencia (pega el código de 4 partes)
          <textarea
            rows={2}
            value={licCodigo}
            onChange={(e) => setLicCodigo(e.target.value)}
            placeholder="RIF|AAAA-MM-DD|Plan|CLAVE"
            style={estiloArea}
          />
        </label>
        {licError && <p style={{color: '#fb7185', fontSize: '0.85rem', margin: '8px 0 0'}}>{licError}</p>}
        <div className="formulario" style={{marginTop: 10}}>
          <button className="exito" disabled={licProcesando} onClick={activarLicencia}>
            {licProcesando ? 'Verificando…' : '🔑 Activar licencia aquí'}
          </button>
        </div>
        <p className="nota">
          La licencia y toda la configuración quedan espejadas en una tabla de datos (el mecanismo más resistente del
          sistema): sobreviven reinicios, cierres de pestaña y cambios de red, y se sincronizan con todos los
          dispositivos de la empresa, incluidos los celulares de los vendedores.
        </p>
      </section>

      <section className="tarjeta">
        <h2>🏢 Empresa</h2>
        <div className="formulario">
          <input placeholder="Nombre de la empresa" value={empresa} onChange={(e) => setEmpresa(e.target.value)} />
          <input placeholder="RIF de la empresa" value={rif} onChange={(e) => setRif(e.target.value)} />
          <input placeholder="Teléfono de la empresa" value={telefono} onChange={(e) => setTelefono(e.target.value)} />
          <input placeholder="Dirección fiscal de la empresa" value={direccion} onChange={(e) => setDireccion(e.target.value)} style={{flexBasis: '100%'}} />
        </div>
        <p className="nota">Estos datos se imprimen como encabezado en pedidos, notas de entrega, cotizaciones, notas de crédito y rutas.</p>
      </section>

      <section className="tarjeta">
        <h2>💾 Respaldo y restauración</h2>
        <div className="formulario">
          <button className="primario" onClick={exportarRespaldo}>⬇️ Descargar respaldo completo</button>
          <label className="nota" style={{flex: 1, minWidth: 220, cursor: 'pointer'}}>⬆️ Restaurar desde archivo
            <input
              type="file"
              accept=".json,application/json"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) importarRespaldo(f);
                e.target.value = '';
              }}
              style={{...estiloArea, cursor: 'pointer'}}
            />
          </label>
        </div>
        <p className="nota">
          El respaldo incluye TODO: clientes, proveedores, productos, zonas, usuarios, pedidos, rutas, cotizaciones,
          facturas, devoluciones, cobros, pagos, compras, asientos, contadores fiscales, licencia y configuración.
          <br />
          📅 Recomendado: descarga un respaldo al cierre de cada mes y antes de hacer cambios grandes.
        </p>
      </section>

      <section className="tarjeta">
        <h2>🔢 Numeración fiscal (series consecutivas)</h2>
        <p className="nota">
          Cada contador guarda el <b>último número usado</b>; el próximo documento será ese número + 1.
          Para inicializar tu serie: si tu última factura impresa es la 50, escribe <b>50</b> en Facturas y la próxima será <b>F-000051</b>.
        </p>
        <div className="formulario" style={{alignItems: 'flex-start'}}>
          {SEQ_INFO.map((s) => (
            <label key={s.prefijo} className="nota" style={{flex: 1, minWidth: 150}}>
              {s.etiqueta}
              <input
                type="number" min="0" step="1"
                value={seqs[s.prefijo]}
                onChange={(e) => setSeqs({...seqs, [s.prefijo]: Number(e.target.value) || 0})}
              />
              <span className="nota">
                próximo: {s.prefijo}-{String(Math.floor(seqs[s.prefijo] || 0) + 1).padStart(6, '0')}
              </span>
            </label>
          ))}
        </div>
        <div className="formulario">
          <button className="exito" onClick={guardarSeqs}>💾 Guardar numeración</button>
        </div>
        <p className="nota">
          ⚠️ Modifícalos solo para inicializar la serie o corregir saltos: la numeración fiscal debe ser estrictamente
          consecutiva (Providencia Administrativa SNAT/2011/0071). Los documentos ya emitidos conservan su número.
        </p>
      </section>

      <section className="tarjeta">
        <h2>🖨️ Impresión</h2>
        <div className="formulario">
          <label className="nota">Tamaño de papel (forma libre)
            <select value={papel} onChange={(e) => setPapel(e.target.value)}>
              <option value="carta">Carta completa (8.5 × 11 in)</option>
              <option value="media">Media carta (5.5 × 8.5 in) — forma libre</option>
            </select>
          </label>
          <label className="nota">La FACTURA se imprime en forma preimpresa
            <select value={preimpresa} onChange={(e) => setPreimpresa(e.target.value)}>
              <option value="si">Sí: la factura sale SIN encabezado (la forma ya lo trae)</option>
              <option value="no">No: imprimir la factura CON encabezado (hoja en blanco)</option>
            </select>
          </label>
          <label className="nota">Datos de pago en la FACTURA
            <select value={pagoEnFactura} onChange={(e) => setPagoEnFactura(e.target.value)}>
              <option value="no">NO imprimir en factura (solo en notas de entrega)</option>
              <option value="si">SÍ imprimir también en la factura</option>
            </select>
          </label>
        </div>
        <p className="nota">
          Por ahora el recuadro <b>DATOS PARA PAGO</b> sale únicamente en las <b>notas de entrega</b>.
          Cuando quieras regresarlo a la factura, cambia el selector a "SÍ" y guarda.
        </p>
      </section>

      <section className="tarjeta">
        <h2>🏦 Datos de pago (se imprimen en dos columnas)</h2>
        <div className="formulario" style={{alignItems: 'flex-start'}}>
          <label className="nota" style={{flex: 1, minWidth: 240}}>Transferencia bancaria
            <textarea rows={6} value={pagoTransferencia} onChange={(e) => setPagoTransferencia(e.target.value)} style={estiloArea} />
          </label>
          <label className="nota" style={{flex: 1, minWidth: 240}}>Pago móvil
            <textarea rows={6} value={pagoMovil} onChange={(e) => setPagoMovil(e.target.value)} style={estiloArea} />
          </label>
        </div>
        <label className="nota" style={{display: 'block', marginTop: 12}}>Mensaje de cierre
          <input value={mensajePie} onChange={(e) => setMensajePie(e.target.value)} style={{width: '100%', marginTop: 4}} />
        </label>
        <div className="formulario" style={{marginTop: 12}}>
          <button className="exito" onClick={guardar}>💾 Guardar configuración</button>
        </div>
      </section>

      <section className="tarjeta">
        <h2>💱 Tasa e impuestos (tablas de configuración)</h2>
        <div className="formulario">
          <label className="nota">Tasa BCV (Bs por USD)
            <input type="number" min="0" step="0.01" value={tasa} onChange={(e) => setTasa(e.target.value)} />
          </label>
          <label className="nota">IVA %
            <input type="number" min="0" step="0.01" value={iva} onChange={(e) => setIva(e.target.value)} />
          </label>
          <label className="nota">IGTF %
            <input type="number" min="0" step="0.01" value={igtf} onChange={(e) => setIgtf(e.target.value)} />
          </label>
        </div>
        <div className="formulario">
          <button className="primario" onClick={actualizarBCV}>🔄 Traer tasa BCV oficial</button>
          <button className="exito" onClick={guardar}>💾 Guardar configuración</button>
        </div>
        {mensaje && <p className="nota">{mensaje}</p>}
        <p className="nota">Cuando el SENIAT cambie una alícuota, solo cambias el número aquí. No hay que tocar el código.</p>
      </section>

      <section className="tarjeta">
        <h2>☁️ Nube</h2>
        <p className="nota">
          {urlNube
            ? '🟢 Nube configurada: ' + urlNube
            : '⚪ Sin nube configurada todavía.'}
        </p>
      </section>
    </>
  );
}