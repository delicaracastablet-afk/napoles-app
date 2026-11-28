import {useState} from 'react';
import {useTable} from 'tinybase/ui-react';
import type {LineaAsiento} from '../store';
import {store, money, red, hoy, numeroDoc} from '../store';

export default function Contabilidad() {
  const cuentas = useTable('cuentas', store);
  const asientos = useTable('asientos', store);

  const [codigo, setCodigo] = useState('');
  const [nombre, setNombre] = useState('');
  const [tipo, setTipo] = useState('Activo');

  const [descripcion, setDescripcion] = useState('');
  const [cuentaSel, setCuentaSel] = useState('');
  const [debe, setDebe] = useState('');
  const [haber, setHaber] = useState('');
  const [lineas, setLineas] = useState<LineaAsiento[]>([]);

  const nombreCuenta = (cod: string) => {
    const fila = Object.values(cuentas).find((c) => c.codigo === cod);
    return fila ? String(fila.nombre) : '(cuenta ' + cod + ')';
  };

  const agregarCuenta = () => {
    if (!codigo || !nombre) {
      alert('Completa código y nombre.');
      return;
    }
    if (Object.values(cuentas).some((c) => c.codigo === codigo)) {
      alert('Ese código ya existe.');
      return;
    }
    store.setRow('cuentas', codigo, {codigo, nombre, tipo});
    setCodigo(''); setNombre('');
  };

  const agregarLinea = () => {
    const d = red(Number(debe) || 0);
    const h = red(Number(haber) || 0);
    if (!cuentaSel || (d <= 0 && h <= 0)) {
      alert('Elige una cuenta y coloca un monto en Debe o Haber.');
      return;
    }
    setLineas([...lineas, {cuenta: cuentaSel, debe: d, haber: h}]);
    setDebe(''); setHaber('');
  };

  const totalDebe = red(lineas.reduce((s, l) => s + l.debe, 0));
  const totalHaber = red(lineas.reduce((s, l) => s + l.haber, 0));
  const cuadrado = lineas.length >= 2 && totalDebe > 0 && Math.abs(totalDebe - totalHaber) < 0.005;

  const guardarAsiento = () => {
    if (!descripcion) {
      alert('Escribe una descripción.');
      return;
    }
    store.addRow('asientos', {
      numero: numeroDoc('A'), fecha: hoy(), descripcion,
      lineas: JSON.stringify(lineas), origen: 'Manual', creado: Date.now(),
    });
    setDescripcion(''); setLineas([]);
  };

  const ordenados = Object.entries(asientos).sort(
    (a, b) => Number(b[1].creado ?? 0) - Number(a[1].creado ?? 0),
  );

  return (
    <>
      <section className="tarjeta">
        <h2>📒 Catálogo de cuentas</h2>
        <div className="formulario">
          <input placeholder="Código" value={codigo} onChange={(e) => setCodigo(e.target.value)} />
          <input placeholder="Nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} />
          <select value={tipo} onChange={(e) => setTipo(e.target.value)}>
            {['Activo', 'Pasivo', 'Patrimonio', 'Ingreso', 'Costo', 'Gasto'].map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
          <button className="primario" onClick={agregarCuenta}>Añadir</button>
        </div>
        <table>
          <thead><tr><th>Código</th><th>Nombre</th><th>Tipo</th><th></th></tr></thead>
          <tbody>
            {Object.entries(cuentas).map(([id, c]) => (
              <tr key={id}>
                <td>{String(c.codigo)}</td>
                <td>{String(c.nombre)}</td>
                <td>{String(c.tipo)}</td>
                <td><button className="peligro" onClick={() => store.delRow('cuentas', id)}>Borrar</button></td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="nota">⚠️ No borres las cuentas 1101, 1102, 2101, 2102 y 4101: las usa la facturación automática.</p>
      </section>

      <section className="tarjeta">
        <h2>✍️ Nuevo asiento manual</h2>
        <div className="formulario">
          <input placeholder="Descripción (ej. Pago de alquiler)" value={descripcion} onChange={(e) => setDescripcion(e.target.value)} />
        </div>
        <div className="formulario">
          <select value={cuentaSel} onChange={(e) => setCuentaSel(e.target.value)}>
            <option value="">— Cuenta —</option>
            {Object.values(cuentas).map((c) => (
              <option key={String(c.codigo)} value={String(c.codigo)}>{String(c.codigo)} — {String(c.nombre)}</option>
            ))}
          </select>
          <input placeholder="Debe" type="number" min="0" step="0.01" value={debe} onChange={(e) => setDebe(e.target.value)} />
          <input placeholder="Haber" type="number" min="0" step="0.01" value={haber} onChange={(e) => setHaber(e.target.value)} />
          <button className="primario" onClick={agregarLinea}>Agregar línea</button>
        </div>
        {lineas.length > 0 && (
          <table>
            <thead><tr><th>Cuenta</th><th>Debe</th><th>Haber</th><th></th></tr></thead>
            <tbody>
              {lineas.map((l, n) => (
                <tr key={n}>
                  <td>{l.cuenta} — {nombreCuenta(l.cuenta)}</td>
                  <td className="num">{l.debe ? money(l.debe) : ''}</td>
                  <td className="num">{l.haber ? money(l.haber) : ''}</td>
                  <td><button className="peligro" onClick={() => setLineas(lineas.filter((_, x) => x !== n))}>✕</button></td>
                </tr>
              ))}
              <tr>
                <td><b>{cuadrado ? '✅ Cuadrado' : '⚠️ Descuadrado'}</b></td>
                <td className="num"><b>{money(totalDebe)}</b></td>
                <td className="num"><b>{money(totalHaber)}</b></td>
                <td></td>
              </tr>
            </tbody>
          </table>
        )}
        <button className="exito" onClick={guardarAsiento} disabled={!cuadrado}>Guardar asiento</button>
      </section>

      <section className="tarjeta">
        <h2>📖 Libro de asientos ({ordenados.length})</h2>
        {ordenados.length === 0 && <p className="vacio">Todavía no hay asientos. Factura un pedido y verás la magia aquí.</p>}
        {ordenados.map(([id, a]) => {
          const ls = JSON.parse(String(a.lineas)) as LineaAsiento[];
          const d = red(ls.reduce((s, l) => s + l.debe, 0));
          const h = red(ls.reduce((s, l) => s + l.haber, 0));
          return (
            <div key={id} className="asiento">
              <b>{String(a.numero)}</b> · {String(a.fecha)} · {String(a.descripcion)}
              <span className={'badge ' + (a.origen === 'Automático' ? 'facturado' : 'pendiente')}>{String(a.origen)}</span>
              <table>
                <thead><tr><th>Cuenta</th><th>Debe</th><th>Haber</th></tr></thead>
                <tbody>
                  {ls.map((l, n) => (
                    <tr key={n}>
                      <td>{l.cuenta} — {nombreCuenta(l.cuenta)}</td>
                      <td className="num">{l.debe ? money(l.debe) : ''}</td>
                      <td className="num">{l.haber ? money(l.haber) : ''}</td>
                    </tr>
                  ))}
                  <tr>
                    <td><b>Totales {d === h ? '✅' : '⚠️'}</b></td>
                    <td className="num"><b>{money(d)}</b></td>
                    <td className="num"><b>{money(h)}</b></td>
                  </tr>
                </tbody>
              </table>
            </div>
          );
        })}
      </section>
    </>
  );
}