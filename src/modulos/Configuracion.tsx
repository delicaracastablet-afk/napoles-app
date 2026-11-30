import {useState} from 'react';
import {store, money} from '../store';

export default function Configuracion() {
  const [empresa, setEmpresa] = useState(String(store.getValue('empresa') ?? ''));
  const [rif, setRif] = useState(String(store.getValue('rifEmpresa') ?? ''));
  const [direccion, setDireccion] = useState(String(store.getValue('direccionEmpresa') ?? ''));
  const [telefono, setTelefono] = useState(String(store.getValue('telefonoEmpresa') ?? ''));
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