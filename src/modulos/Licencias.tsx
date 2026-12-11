import {useState} from 'react';
import {store, validarLicencia, generarClaveLicencia, licenciaVigente, espejarConfig} from '../store';

const PLANES = ['Mensual', 'Trimestral', 'Anual', 'Vitalicia'];

export function Activacion({estado, onOk}: {estado: 'falta' | 'invalida' | 'vencida'; onOk: () => void}) {
  const [codigo, setCodigo] = useState('');
  const [error, setError] = useState('');
  const [procesando, setProcesando] = useState(false);

  const activar = async () => {
    const partes = codigo.trim().split('|');
    if (partes.length !== 4) {
      setError('El código debe tener 4 partes separadas por |  ejemplo: J-12345678-9|2027-12-31|Anual|AB12-CD34-EF56');
      return;
    }
    const [rif, vence, plan, clave] = partes.map((x) => x.trim());
    setProcesando(true);
    setError('');
    const ok = await validarLicencia(rif, vence, plan, clave);
    setProcesando(false);
    if (!ok) {
      setError('⚠️ Código inválido para esos datos. Verifica con tu distribuidor autorizado.');
      return;
    }
    if (!licenciaVigente(vence)) {
      setError('⚠️ Esa licencia está vencida. Contacta a tu distribuidor para renovarla.');
      return;
    }
    store.setValues({
      licenciaRif: rif.toUpperCase(),
      licenciaVence: vence,
      licenciaPlan: plan,
      licenciaClave: clave.toUpperCase(),
    });
    espejarConfig();
    onOk();
  };

  const titulos = {
    falta: '🔑 Activación requerida',
    invalida: '⚠️ Licencia inválida',
    vencida: '⏰ Licencia vencida',
  };

  return (
    <div style={{
      minHeight: '100vh',
      display: 'grid',
      placeItems: 'center',
      padding: 16,
      background: 'radial-gradient(600px 400px at 20% 0%, rgba(249,115,22,0.18), transparent 60%), #0f172a',
    }}>
      <div style={{
        width: 'min(480px, 94vw)',
        background: '#1e293b',
        border: '1px solid #334155',
        borderRadius: 18,
        padding: 28,
        boxShadow: '0 24px 60px rgba(0,0,0,0.45)',
      }}>
        <div style={{textAlign: 'center', marginBottom: 16}}>
          <div style={{
            width: 64, height: 64, margin: '0 auto 10px', borderRadius: 18,
            display: 'grid', placeItems: 'center', fontSize: '2rem',
            background: 'linear-gradient(135deg, #f97316, #ea580c)',
          }}>🟠</div>
          <h1 style={{margin: 0, fontSize: '1.4rem'}}>Nápoles Administrativo</h1>
          <p className="nota" style={{margin: '6px 0 0'}}>{titulos[estado]}</p>
        </div>
        {estado === 'vencida' && (
          <p className="nota" style={{textAlign: 'center'}}>
            Tu licencia venció el {String(store.getValue('licenciaVence') ?? '—')}.
            Pega abajo tu nuevo código de activación para continuar.
          </p>
        )}
        {estado === 'falta' && (
          <p className="nota" style={{textAlign: 'center'}}>
            Esta copia de Nápoles requiere una licencia. Pega el código de activación que te entregó tu distribuidor.
          </p>
        )}
        <label className="nota">Código de activación
          <textarea
            rows={3}
            value={codigo}
            onChange={(e) => setCodigo(e.target.value)}
            placeholder="RIF|AAAA-MM-DD|Plan|CLAVE"
            style={{
              width: '100%', marginTop: 4, background: '#0f172a', color: '#e2e8f0',
              border: '1px solid #475569', borderRadius: 8, padding: 10,
              fontSize: '0.85rem', fontFamily: 'inherit',
            }}
          />
        </label>
        {error && <p style={{color: '#fb7185', fontSize: '0.85rem', margin: '10px 0 0'}}>{error}</p>}
        <button className="exito" style={{width: '100%', marginTop: 16, padding: 12}} disabled={procesando} onClick={activar}>
          {procesando ? 'Verificando…' : '✅ Activar licencia'}
        </button>
        <p className="nota" style={{textAlign: 'center', marginTop: 12}}>
          La licencia queda vinculada al RIF de tu empresa y se sincroniza con todos tus dispositivos.
        </p>
      </div>
    </div>
  );
}

export function Generador() {
  const [rif, setRif] = useState('');
  const [vence, setVence] = useState('');
  const [plan, setPlan] = useState('Anual');
  const [resultado, setResultado] = useState('');

  const generar = async () => {
    if (!rif || !vence) {
      alert('Completa el RIF del cliente y la fecha de vencimiento.');
      return;
    }
    const clave = await generarClaveLicencia(rif, vence, plan);
    setResultado(`${rif.trim().toUpperCase()}|${vence}|${plan}|${clave}`);
  };

  return (
    <div style={{
      minHeight: '100vh',
      display: 'grid',
      placeItems: 'center',
      padding: 16,
      background: '#0f172a',
    }}>
      <div style={{
        width: 'min(520px, 94vw)',
        background: '#1e293b',
        border: '1px solid #334155',
        borderRadius: 18,
        padding: 28,
      }}>
        <h1 style={{margin: '0 0 4px', fontSize: '1.3rem'}}>🏭 Generador de licencias</h1>
        <p className="nota" style={{margin: '0 0 16px'}}>
          ⚠️ Página privada del distribuidor. No compartas esta dirección (#dist).
        </p>
        <div className="formulario">
          <input placeholder="RIF del cliente (ej. J-12345678-9)" value={rif} onChange={(e) => setRif(e.target.value)} />
          <label className="nota">Vencimiento
            <input type="date" value={vence} onChange={(e) => setVence(e.target.value)} />
          </label>
          <select value={plan} onChange={(e) => setPlan(e.target.value)}>
            {PLANES.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </div>
        <button className="exito" onClick={generar}>🔑 Generar código de activación</button>
        {resultado && (
          <>
            <p className="nota" style={{marginTop: 14}}>Copia esto y envíaselo al cliente (WhatsApp o correo):</p>
            <textarea
              rows={3}
              readOnly
              value={resultado}
              onFocus={(e) => e.target.select()}
              style={{
                width: '100%', background: '#0f172a', color: '#86efac',
                border: '1px solid #475569', borderRadius: 8, padding: 10,
                fontSize: '0.85rem', fontFamily: 'monospace',
              }}
            />
            <p className="nota">Para licencias vitalicias usa vencimiento 9999-12-31.</p>
          </>
        )}
      </div>
    </div>
  );
}