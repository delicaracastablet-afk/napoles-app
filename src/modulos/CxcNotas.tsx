import {useState} from 'react';
import {useTable, useValue} from 'tinybase/ui-react';
import type {LineaAsiento} from '../store';
import {store, money, red, hoy, siguienteNumero} from '../store';

const METODOS = ['Efectivo Bs', 'Transferencia / Pago móvil Bs', 'Divisas (IGTF)'];

export default function CxcNotas() {
  const pedidos = useTable('pedidos', store);
  const cobros = useTable('cobrosNotas', store);
  const tasa = Number(useValue('tasaBCV', store) ?? 1);
  const igtfPct = Number(useValue('igtf', store) ?? 3);

  const [cobroDe, setCobroDe] = useState('');
  const [monto, setMonto] = useState('');
  const [metodo, setMetodo] = useState(METODOS[0]);

  const notas = Object.entries(pedidos)
    .filter(([, p]) => String(p.notaNumero ?? '') !== '' && String(p.estado) !== 'Anulado')
    .map(([id, p]) => ({id, p, saldo: red(Number(p.total) - Number(p.cobradoNota ?? 0))}))
    .sort((a, b) => Number(b.p.creado ?? 0) - Number(a.p.creado ?? 0));

  const porCobrar = red(
    notas
      .filter((n) => String(n.p.estado) !== 'Facturado')
      .reduce((s, n) => s + Math.max(n.saldo, 0), 0),
  );

  const registrarCobro = (id: string, saldo: number) => {
    const p = pedidos[id];
    const m = red(Number(monto));
    if (!p || !(m > 0) || m > saldo) {
      alert('Monto inválido: debe ser mayor que cero y menor o igual al saldo.');
      return;
    }
    const igtf = metodo === 'Divisas (IGTF)' ? red((m * igtfPct) / 100) : 0;
    store.addRow('cobrosNotas', {
      notaNumero: String(p.notaNumero), pedidoId: id, fecha: hoy(), monto: m, igtf, metodo, creado: Date.now(),
    });
    store.setCell('pedidos', id, 'cobradoNota', red(Number(p.cobradoNota ?? 0) + m));
    const lineas: LineaAsiento[] = [
      {cuenta: '1101', debe: red(m + igtf), haber: 0},
      {cuenta: '4101', debe: 0, haber: m},
    ];
    if (igtf > 0) lineas.push({cuenta: '2102', debe: 0, haber: igtf});
    store.addRow('asientos', {
      numero: siguienteNumero('seqAsiento', 'A'),
      fecha: hoy(),
      descripcion: `Cobro nota ${p.notaNumero} — ${p.clienteNombre} (${metodo})`,
      lineas: JSON.stringify(lineas),
      origen: 'Automático',
      creado: Date.now(),
    });
    setCobroDe(''); setMonto('');
    alert('✅ Cobro registrado y asiento generado.');
  };

  const historial = Object.entries(cobros).sort(
    (a, b) => Number(b[1].creado ?? 0) - Number(a[1].creado ?? 0),
  );

  return (
    <>
      <section className="tarjeta" style={{marginBottom: 14}}>
        <h2>💰 Por cobrar en notas de entrega</h2>
        <p style={{fontSize: '1.6rem', margin: 0}}><b>${money(porCobrar)}</b></p>
        <p className="nota">≈ Bs {money(red(porCobrar * tasa))} · No incluye notas ya facturadas (esas se cobran en Tesorería).</p>
      </section>

      <section className="tarjeta">
        <h2>📄 Cuentas por cobrar — Notas de entrega ({notas.length})</h2>
        {notas.length === 0 && (
          <p className="vacio">Aún no hay notas de entrega. Se generan al pulsar 🖨️ Nota entrega en la pestaña Pedidos.</p>
        )}
        {notas.map(({id, p, saldo}) => {
          const facturado = String(p.estado) === 'Facturado';
          return (
            <div key={id}>
              <div className="fila-pedido">
                <div>
                  <b>{String(p.notaNumero)}</b> · {String(p.fecha)} · {String(p.clienteNombre)}
                  <span className={'badge ' + (saldo <= 0 ? 'facturado' : 'pendiente')}>
                    {saldo <= 0 ? 'Cobrada' : 'Pendiente'}
                  </span>
                  {facturado && <span className="badge facturado">Facturada</span>}
                  <div className="nota">
                    Pedido {String(p.numero)} · Total ${money(Number(p.total))} · Cobrado ${money(Number(p.cobradoNota ?? 0))}
                  </div>
                </div>
                <div style={{whiteSpace: 'nowrap'}}>
                  <b>Saldo ${money(saldo)}</b>
                  {!facturado && saldo > 0 && (
                    <button className="exito" style={{marginLeft: 8}} onClick={() => {setCobroDe(id); setMonto(String(saldo));}}>
                      Cobrar
                    </button>
                  )}
                </div>
              </div>
              {cobroDe === id && (
                <div className="formulario" style={{marginTop: 8}}>
                  <input type="number" min="0" step="0.01" value={monto} onChange={(e) => setMonto(e.target.value)} placeholder="Monto $" />
                  <select value={metodo} onChange={(e) => setMetodo(e.target.value)}>
                    {METODOS.map((m) => <option key={m} value={m}>{m}</option>)}
                  </select>
                  <button className="exito" onClick={() => registrarCobro(id, saldo)}>Confirmar cobro</button>
                  <button className="peligro" onClick={() => setCobroDe('')}>Cancelar</button>
                  {metodo === 'Divisas (IGTF)' && (
                    <span className="nota">+ IGTF {igtfPct}% = ${money(red((Number(monto) || 0) * igtfPct / 100))}</span>
                  )}
                </div>
              )}
            </div>
          );
        })}
        <p className="nota">
          El cobro genera asiento automático: Caja al Debe, Ventas al Haber (y IGTF por pagar si cobras en divisas).
          Si la nota se factura después, su saldo pendiente pasa a manejarse en <b>Tesorería</b> y los cobros de aquí quedan como historial.
        </p>
      </section>

      <section className="tarjeta">
        <h2>🧾 Historial de cobros de notas</h2>
        <table>
          <thead><tr><th>Nota</th><th>Fecha</th><th>Monto $</th><th>IGTF $</th><th>Método</th></tr></thead>
          <tbody>
            {historial.map(([id, m]) => (
              <tr key={id}>
                <td>{String(m.notaNumero)}</td>
                <td>{String(m.fecha)}</td>
                <td className="num">{money(Number(m.monto))}</td>
                <td className="num">{Number(m.igtf) ? money(Number(m.igtf)) : '—'}</td>
                <td>{String(m.metodo)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {historial.length === 0 && <p className="vacio">Aún no hay cobros registrados.</p>}
      </section>
    </>
  );
}