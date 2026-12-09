import {useState} from 'react';
import {useTable, useValue} from 'tinybase/ui-react';
import type {ItemPedido} from '../store';
import {store, money, red, hoy, siguienteNumero} from '../store';
import {imprimirRuta} from '../impresion';
import type {DatosRuta, RutaGrupo, RutaParada} from '../impresion';

export default function Rutas() {
  const pedidos = useTable('pedidos', store);
  const clientes = useTable('clientes', store);
  const usuarios = useTable('usuarios', store);
  const zonas = useTable('zonas', store);
  const rutas = useTable('rutas', store);
  const tasa = Number(useValue('tasaBCV', store) ?? 1);

  const [sel, setSel] = useState<Record<string, boolean>>({});
  const [filtroVendedor, setFiltroVendedor] = useState('');
  const [incluirEnRuta, setIncluirEnRuta] = useState(false);

  const cajasDe = (p: Record<string, unknown>) =>
    (JSON.parse(String(p.items ?? '[]')) as ItemPedido[]).reduce((s, i) => s + i.cantidad, 0);

  let opciones = Object.entries(pedidos)
    .filter(([, p]) => String(p.estado) !== 'Anulado')
    .filter(([, p]) => incluirEnRuta || String(p.rutaNumero ?? '') === '')
    .sort(
      (a, b) =>
        String(a[1].vendedorNombre ?? '').localeCompare(String(b[1].vendedorNombre ?? '')) ||
        Number(b[1].creado ?? 0) - Number(a[1].creado ?? 0),
    );
  if (filtroVendedor) {
    opciones = opciones.filter(([, p]) => String(p.vendedorId ?? '') === filtroVendedor);
  }

  const seleccionados = opciones.filter(([id]) => sel[id]);
  const totalSel = red(seleccionados.reduce((s, [, p]) => s + Number(p.total), 0));
  const cajasSel = seleccionados.reduce((s, [, p]) => s + cajasDe(p), 0);

  const generar = () => {
    if (seleccionados.length === 0) {
      alert('Marca al menos un pedido para incluir en la ruta.');
      return;
    }
    const gruposMap = new Map<string, RutaParada[]>();
    for (const [, p] of seleccionados) {
      const v = String(p.vendedorNombre || 'Sin vendedor');
      const c = clientes[String(p.clienteId ?? '')];
      const zid = String(p.zonaId ?? '');
      const parada: RutaParada = {
        numero: String(p.numero),
        fecha: String(p.fecha),
        cliente: String(p.clienteNombre),
        direccion: c ? String(c.direccion) : '',
        telefono: c ? String(c.telefono) : '',
        zona: zid && zonas[zid] ? String(zonas[zid].nombre) : '',
        items: JSON.parse(String(p.items)) as ItemPedido[],
        total: Number(p.total),
        cajas: cajasDe(p),
      };
      gruposMap.set(v, [...(gruposMap.get(v) ?? []), parada]);
    }
    const grupos: RutaGrupo[] = [...gruposMap.entries()].map(([vendedor, paradas]) => ({
      vendedor,
      zona: paradas[0]?.zona ?? '',
      paradas,
      total: red(paradas.reduce((s, x) => s + x.total, 0)),
      cajas: paradas.reduce((s, x) => s + x.cajas, 0),
    }));
    const datos: DatosRuta = {
      numero: siguienteNumero('seqRuta', 'R'),
      fecha: hoy(),
      grupos,
      total: red(grupos.reduce((s, g) => s + g.total, 0)),
      cajas: grupos.reduce((s, g) => s + g.cajas, 0),
    };
    for (const [id] of seleccionados) {
      store.setCell('pedidos', id, 'rutaNumero', datos.numero);
    }
    store.addRow('rutas', {
      numero: datos.numero,
      fecha: hoy(),
      resumen: `${seleccionados.length} pedidos · ${datos.cajas} cajas · $${money(datos.total)} · ${grupos.map((g) => g.vendedor).join(', ')}`,
      contenido: JSON.stringify(datos),
      creado: Date.now(),
    });
    imprimirRuta(datos);
    setSel({});
    alert(`✅ Ruta ${datos.numero} generada: ${datos.cajas} cajas y $${money(datos.total)} en total. Los pedidos quedaron marcados con el número de ruta.`);
  };

  const reimprimir = (r: Record<string, unknown>) => {
    try {
      imprimirRuta(JSON.parse(String(r.contenido)) as DatosRuta);
    } catch {
      alert('No se pudo leer el contenido de esta ruta.');
    }
  };

  const historial = Object.entries(rutas).sort(
    (a, b) => Number(b[1].creado ?? 0) - Number(a[1].creado ?? 0),
  );

  return (
    <>
      <section className="tarjeta">
        <h2>🚚 Armar ruta de despacho</h2>
        <div className="formulario">
          <select value={filtroVendedor} onChange={(e) => setFiltroVendedor(e.target.value)}>
            <option value="">Todos los vendedores</option>
            {Object.entries(usuarios)
              .filter(([, u]) => String(u.rol) === 'vendedor')
              .map(([id, u]) => (
                <option key={id} value={id}>{String(u.nombre)}</option>
              ))}
          </select>
          <label className="nota" style={{whiteSpace: 'nowrap'}}>
            <input
              type="checkbox"
              checked={incluirEnRuta}
              onChange={(e) => setIncluirEnRuta(e.target.checked)}
              style={{width: 'auto', marginRight: 6}}
            />
            Incluir pedidos que ya tienen ruta
          </label>
        </div>
        <table>
          <thead>
            <tr>
              <th>✓</th><th>Pedido</th><th>Cliente</th><th>Vendedor / Zona</th><th>Detalle</th><th>Cajas</th><th>Total $</th><th>Ruta</th>
            </tr>
          </thead>
          <tbody>
            {opciones.map(([id, p]) => (
              <tr key={id}>
                <td className="c">
                  <input
                    type="checkbox"
                    checked={!!sel[id]}
                    onChange={(e) => setSel({...sel, [id]: e.target.checked})}
                    style={{width: 'auto'}}
                  />
                </td>
                <td><b>{String(p.numero)}</b><br /><span className="nota">{String(p.fecha)}</span></td>
                <td>{String(p.clienteNombre)}</td>
                <td>
                  {String(p.vendedorNombre || '—')}
                  <br />
                  <span className="nota">{String(p.zonaId ?? '') && zonas[String(p.zonaId ?? '')] ? String(zonas[String(p.zonaId ?? '')].nombre) : '—'}</span>
                </td>
                <td className="nota">
                  {(JSON.parse(String(p.items)) as ItemPedido[]).map((i) => `${i.cantidad} × ${i.nombre}`).join(', ')}
                </td>
                <td className="num"><b>{cajasDe(p)}</b></td>
                <td className="num"><b>{money(Number(p.total))}</b></td>
                <td>{String(p.rutaNumero ?? '') || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {opciones.length === 0 && <p className="vacio">No hay pedidos disponibles para rutear.</p>}
        <p>
          <b>Selección: {seleccionados.length} pedidos · {cajasSel} cajas · ${money(totalSel)}</b>
          <span className="nota"> ≈ Bs {money(red(totalSel * tasa))}</span>
        </p>
        <button className="exito" onClick={generar}>🚚 Generar e imprimir ruta</button>
        <p className="nota">
          La ruta impresa sale agrupada por vendedor, con dirección y teléfono de cada parada, el detalle de mercancía,
          subtotal de cajas y dinero por vendedor, y el total general. Cada pedido incluido queda marcado con el número
          de ruta (R-000001, R-000002…) para que no se te cuele dos veces.
        </p>
      </section>

      <section className="tarjeta">
        <h2>📋 Historial de rutas ({historial.length})</h2>
        {historial.length === 0 && <p className="vacio">Todavía no hay rutas generadas.</p>}
        {historial.map(([id, r]) => (
          <div key={id} className="fila-pedido">
            <div>
              <b>{String(r.numero)}</b> · {String(r.fecha)}
              <div className="nota">{String(r.resumen)}</div>
            </div>
            <button className="primario" style={{padding: '6px 10px'}} onClick={() => reimprimir(r)}>🖨️ Reimprimir</button>
          </div>
        ))}
      </section>
    </>
  );
}