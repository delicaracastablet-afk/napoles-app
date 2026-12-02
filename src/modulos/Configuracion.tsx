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

export default function Configuracion() {
  const [empresa, setEmpresa] = useState(String(store.getValue('empresa') ?? ''));
  const [rif, setRif] = useState(String(store.getValue('rifEmpresa') ?? ''));
  const [direccion, setDireccion] = useState(String(store.getValue('direccionEmpresa') ?? ''));
  const [telefono, setTelefono] = useState(String(store.getValue('telefonoEmpresa') ?? ''));
  const [pagoTransferencia, setPagoTransferencia] = useState(String(store.getValue('pagoTransferencia') ?? ''));
  const [pagoMovil, setPagoMovil] = useState(String(store.getValue('pagoMovil') ?? ''));
  const [mensajePie, setMensajePie] = useState(String(store.getValue('mensajePie') ?? 'Gracias por su compra.'));
  const [papel, setPapel] = useState(String(store.getValue('papel') ?? 'carta'));
  const [tasa, setTasa] = useState(String(store.getValue('tasaBCV') ?? 1));
  const [iva, setIva] = useState(String(store.getValue('iva') ?? 16));
  const [igtf, setIgtf] = useState(String(store.getValue('igtf') ?? 3));
  const [mensaje, setMensaje] = useState('');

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
      tasaBCV: Number(tasa) || 1,
      iva: Number(iva) || 0,
      igtf: Number(igtf) || 0,
    });
    setMensaje('✅ Configuración guardada y sincronizada.');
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
        <h2>🏢 Empresa (estos datos salen en los documentos impresos)</h2>
        <div className="formulario">
          <input placeholder="Nombre de la empresa" value={empresa} onChange={(e) => setEmpresa(e.target.value)} />
          <input placeholder="RIF de la empresa" value={rif} onChange={(e) => setRif(e.target.value)} />
          <input placeholder="Teléfono de la empresa" value={telefono} onChange={(e) => setTelefono(e.target.value)} />
          <input placeholder="Dirección fiscal de la empresa" value={direccion} onChange={(e) => setDireccion(e.target.value)} style={{flexBasis: '100%'}} />
        </div>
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
        </div>
        <p className="nota">En media carta todo se imprime compacto para caber en la forma de 5.5 × 8.5 pulgadas.</p>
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
        <p className="nota">
          Al imprimir, la transferencia sale a la izquierda y el pago móvil a la derecha dentro del recuadro "DATOS PARA PAGO", aprovechando el ancho de la hoja.
          Si tenías un bloque único antiguo, se movió solo al cuadro de Transferencia: repártelo entre los dos cuadros como prefieras.
        </p>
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