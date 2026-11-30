import {useState} from 'react';
import {useTable} from 'tinybase/ui-react';
import type {Sesion} from '../store';
import {store, hashClave} from '../store';

export default function Login({onEntrar}: {onEntrar: (s: Sesion) => void}) {
  const usuarios = useTable('usuarios', store);
  const [usuario, setUsuario] = useState('');
  const [clave, setClave] = useState('');
  const [ver, setVer] = useState(false);
  const [error, setError] = useState('');
  const [entrando, setEntrando] = useState(false);

  const entrar = async () => {
    const id = usuario.trim().toLowerCase();
    if (!id || !clave) {
      setError('Escribe usuario y clave.');
      return;
    }
    setEntrando(true);
    setError('');
    const h = await hashClave(clave);
    const u = usuarios[id];
    if (u && String(u.clave) === h) {
      localStorage.setItem('napoles-sesion', id);
      onEntrar({id, nombre: String(u.nombre), rol: String(u.rol)});
    } else {
      setError('Usuario o clave incorrectos.');
      setEntrando(false);
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      display: 'grid',
      placeItems: 'center',
      padding: 16,
      background: 'radial-gradient(600px 400px at 20% 0%, rgba(249,115,22,0.18), transparent 60%), radial-gradient(700px 500px at 90% 100%, rgba(14,165,233,0.14), transparent 60%), #0f172a',
    }}>
      <form
        onSubmit={(e) => {e.preventDefault(); entrar();}}
        style={{
          width: 'min(420px, 94vw)',
          background: '#1e293b',
          border: '1px solid #334155',
          borderRadius: 18,
          padding: 28,
          boxShadow: '0 24px 60px rgba(0,0,0,0.45)',
        }}
      >
        <div style={{textAlign: 'center', marginBottom: 18}}>
          <div style={{
            width: 64, height: 64, margin: '0 auto 10px', borderRadius: 18,
            display: 'grid', placeItems: 'center', fontSize: '2rem',
            background: 'linear-gradient(135deg, #f97316, #ea580c)',
            boxShadow: '0 10px 30px rgba(249,115,22,0.35)',
          }}>🟠</div>
          <h1 style={{margin: 0, fontSize: '1.5rem'}}>Nápoles</h1>
          <p className="nota" style={{margin: '4px 0 0'}}>Administrativo · Pedidos en la nube</p>
        </div>

        <label className="nota">Usuario
          <input
            value={usuario}
            onChange={(e) => setUsuario(e.target.value)}
            placeholder="ej. admin"
            autoFocus
            style={{width: '100%', marginTop: 4}}
          />
        </label>
        <label className="nota" style={{display: 'block', marginTop: 12}}>Clave
          <div style={{display: 'flex', gap: 6, marginTop: 4}}>
            <input
              type={ver ? 'text' : 'password'}
              value={clave}
              onChange={(e) => setClave(e.target.value)}
              placeholder="••••••••"
              style={{flex: 1}}
            />
            <button type="button" className="primario" style={{padding: '10px 12px'}} onClick={() => setVer(!ver)}>
              {ver ? '🙈' : '👁️'}
            </button>
          </div>
        </label>

        {error && <p style={{color: '#fb7185', fontSize: '0.85rem', margin: '12px 0 0'}}>⚠️ {error}</p>}

        <button className="exito" type="submit" disabled={entrando} style={{width: '100%', marginTop: 18, padding: 12}}>
          {entrando ? 'Verificando…' : '🔐 Entrar'}
        </button>

        <p className="nota" style={{textAlign: 'center', marginTop: 14}}>
          Primera vez: usuario <b>admin</b> · clave <b>admin123</b><br />
          Cámbiala en la pestaña Usuarios.
        </p>
      </form>
    </div>
  );
}