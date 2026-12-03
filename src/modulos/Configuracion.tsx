import {useState} from 'react';
import {store, money} from '../store';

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

const SEQ_INFO: {clave: string; prefijo: string; etiqueta: string}[] = [
  {clave: 'seqFactura', prefijo: 'F', etiqueta: 'Facturas'},
  {clave: 'seqPedido', prefijo: 'P', etiqueta: 'Pedidos'},
  {clave: 'seqNota', prefijo: 'NE', etiqueta: 'Notas de entrega'},
  {clave: 'seqCotizacion', prefijo: 'C', etiqueta: 'Cotizaciones'},
  {clave: 'seqDevolucion', prefijo: 'D', etiqueta: 'Devoluciones'},
  {clave: 'seqAsiento', prefijo: 'A', etiqueta: 'Asientos'},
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
  const [tasa, setTasa] = useState(String(store.getValue('tasaBCV') ?? 1));
  const [iva, setIva] = useState(String(store.getValue('iva') ?? 16));
  const [igtf, setIgtf] = useState(String(store.getValue('igtf') ?? 3));
  const [mensaje, setMensaje] = useState('');
  const [seqs, setSeqs] = useState<Record<string, number>>(() => {
    const o: Record<string, number> = {};
    for (const s of SEQ_INFO) o[s.clave] = Number(store.getValue(s.clave) ?? 0);
    return o;
  });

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
      tasaBCV: Number(tasa) || 1,
      iva: Number(iva) || 0,
      igtf: Number(igtf) || 0,
    });
    setMensaje('✅ Configuración guardada y sincronizada.');
  };

  const guardarSeqs = () => {
    const vals: Record<string, number> = {};
    for (const s of SEQ_INFO) vals[s.clave] = Math.max(0, Math.floor(seqs[s.clave] || 0));
    store.setValues(vals);
    setSeqs(vals);
    setMensaje('✅ Numeración actualizada y sincronizada en todos los dispositivos.');
  };

  const actualizarBCV = async () => {
    setMensaje('Consultando la tasa oficial…');
    try {
      const r = await fetch('https://ve.dolarapi.com/v1/dolares/oficial');
      const d = await r.json();
      if (d && typeof d.promedio === 'number') {
        store.setValue('tasaBCV', d.promedio);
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
        <h2>🏢 Empresa</h2>
        <div className="formulario">
          <input placeholder="Nombre de la empresa" value={empresa} onChange={(e) => setEmpresa(e.target.value)} />
          <input placeholder="RIF de la empresa" value={rif} onChange={(e) => setRif(e.target.value)} />
          <input placeholder="Teléfono de la empresa" value={telefono} onChange={(e) => setTelefono(e.target.value)} />
          <input placeholder="Dirección fiscal de la empresa" value={direccion} onChange={(e) => setDireccion(e.target.value)} style={{flexBasis: '100%'}} />
        </div>
        <p className="nota">Estos datos se imprimen como encabezado en pedidos, notas de entrega, cotizaciones y notas de crédito.</p>
      </section>

      <section className="tarjeta">
        <h2>🔢 Numeración de documentos (series fiscales)</h2>
        <p className="nota">
          Cada contador guarda el <b>último número usado</b>; el próximo documento será ese número + 1.
          Para inicializar tu serie fiscal, escribe el número de tu último documento impreso:
          por ejemplo, si tu última factura física es la 50, escribe <b>50</b> en Facturas y la próxima será <b>F-000051</b>.
        </p>
        <div className="formulario" style={{alignItems: 'flex-start'}}>
          {SEQ_INFO.map((s) => (
            <label key={s.clave} className="nota" style={{flex: 1, minWidth: 150}}>
              {s.etiqueta}
              <input
                type="number" min="0" step="1"
                value={seqs[s.clave]}
                onChange={(e) => setSeqs({...seqs, [s.clave]: Number(e.target.value) || 0})}
              />
              <span className="nota">
                próximo: {s.prefijo}-{String(Math.floor(seqs[s.clave] || 0) + 1).padStart(6, '0')}
              </span>
            </label>
          ))}
        </div>
        <div className="formulario">
          <button className="exito" onClick={guardarSeqs}>💾 Guardar numeración</button>
        </div>
        <p className="nota">
          ⚠️ Modifica estos contadores solo para <b>inicializar la serie</b> o corregir saltos: la numeración fiscal
          debe ser estrictamente consecutiva (Providencia Administrativa SNAT/2011/0071).
          Los documentos ya emitidos conservan su número original.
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
        </div>
        <p className="nota">
          El encabezado se omite <b>únicamente en la factura</b>, porque tu forma media carta ya trae impreso el nombre,
          RIF, dirección y teléfono de la empresa. Los demás documentos siempre imprimen el encabezado completo.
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