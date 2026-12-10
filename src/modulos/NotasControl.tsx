import {useState} from 'react';
import {useTable} from 'tinybase/ui-react';
import type {ItemPedido} from '../store';
import {store, money, hoy, siguienteNumero} from '../store';
import {imprimirDocumento, datosEmpresa} from '../impresion';

export default function NotasControl() {
  const pedidos = useTable('pedidos', store);
  const clientes = useTable('clientes', store);
  const usuarios = useTable('usuarios', store);
  const zonas = useTable('zonas', store);

  const [filtroVendedor, setFiltroVendedor] = useState('');
  const [filtroZona, setFiltroZona] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('todas');

  const nombreZona = (id: string) => (id && zonas[id] ? String(zonas[id].nombre) : '—');
  const impresa = (p: Record<string, unknown>) => String(p.notaImpresaFecha ?? '') !== '';

  let lista = Object.entries(pedidos)
    .filter(([, p]) => String(p.estado) !== 'Anulado')
    .sort((a, b) => Number(b[1].creado ?? 0) - Number(a[1].creado ?? 0));
  if (filtroVendedor) lista = lista.filter(([, p]) => String(p.vendedorId ?? '') === filtroVendedor);
  if (filtroZona) lista = lista.filter(([, p]) => String(p.zonaId ?? '') === filtroZona);
  if (filtroEstado === 'impresas') lista = lista.filter(([, p]) => impresa(p));
  if (filtroEstado === 'pendientes') lista = lista.filter(([, p]) => !impresa(p));

  const nImpresas = lista.filter(([, p]) => impresa(p)).length;
  const nPendientes = lista.length - nImpresas;

  const imprimirNota = (id: string, p: Record<string, unknown>) => {
    let nota = String(p.notaNumero ?? '');
    if (!nota) {
      nota = siguienteNumero('seqNota', 'NE');
      store.setCell('pedidos', id, 'notaNumero', nota);
    }
    store.setCell('pedidos', id, 'notaImpresiones', Number(p.notaImpresiones ?? 0) + 1);
    if (!impresa(p)) {
      store.setCell('pedidos', id, 'notaImpresaFecha', new Date().toISOString().slice(0, 16).replace('T', ' '));
    }
    const c = clientes[String(p.clienteId ?? '')] ??
      Object.values(clientes).find((x) => String(x.nombre) === String(p.clienteNombre));
    const zid = String(p.zonaId ?? '');
    const it = JSON.parse(String(p.items)) as ItemPedido[];
    const t = Number(p.total);
    imprimirDocumento({
      ...datosEmpresa(),
      titulo: 'NOTA DE ENTREGA',
      numero: nota,
      fecha: hoy(),
      clienteNombre: String(p.clienteNombre ?? 'Consumidor final'),
      clienteRif: c ? String(c.rif) : '',
      clienteDireccion: c ? String(c.direccion) : '',
      clienteTelefono: c ? String(c.telefono) : '',
      vendedor: String(p.vendedorNombre ?? ''),
      zona: zid && zonas[zid] ? String(zonas[zid].nombre) : '',
      items: it,
      tasa: Number(store.getValue('tasaBCV') ?? 1),
      alicuota: 0,
      base: t, iva: 0, igtf: 0, total: t,
      condicion: 'Entrega de mercancía',
      leyenda: 'Nota de Entrega. La mercancía descrita se entrega conforme. Documento no fiscal.',
      conPrecios: true,
      conFirma: true,
      soloUSD: true,
    });
  };

  return (
    <>
      <section className="tarjeta">
        <h2>📄 Control de notas de entrega</h2>
        <div style={{display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 12}}>
          <span className="badge facturado">✅ Impresas: {nImpresas}</span>
          <span className="badge pendiente">⏳ Sin imprimir: {nPendientes}</span>
          <span className="badge anulado">Total en filtro: {lista.length}</span>
        </div>
        <div className="formulario">
          <select value={filtroVendedor} onChange={(e) => setFiltroVendedor(e.target.value)}>
            <option value="">Todos los vendedores</option>
            {Object.entries(usuarios)
              .filter(([, u]) => String(u.rol) === 'vendedor')
              .map(([id, u]) => (
                <option key={id} value={id}>{String(u.nombre)}</option>
              ))}
          </select>
          <select value={filtroZona} onChange={(e) => setFiltroZona(e.target.value)}>
            <option value="">Todas las zonas</option>
            {Object.entries(zonas).map(([id, z]) => (
              <option key={id} value={id}>{String(z.nombre)}</option>
            ))}
          </select>
          <select value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value)}>
            <option value="todas">Todas</option>
            <option value="pendientes">⏳ Sin imprimir</option>
            <option value="impresas">✅ Impresas</option>
          </select>
        </div>
        <table>
          <thead>
            <tr>
              <th>Nota</th><th>Pedido</th><th>Fecha</th><th>Cliente</th><th>Vendedor</th><th>Zona</th><th>Estado</th><th>Impresiones</th><th></th>
            </tr>
          </thead>
          <tbody>
            {lista.map(([id, p]) => (
              <tr key={id}>
                <td><b>{String(p.notaNumero ?? '') || '—'}</b></td>
                <td>{String(p.numero)}</td>
                <td>{String(p.fecha)}</td>
                <td>{String(p.clienteNombre)}</td>
                <td>{String(p.vendedorNombre || '—')}</td>
                <td>{nombreZona(String(p.zonaId ?? ''))}</td>
                <td>
                  {impresa(p)
                    ? <span className="badge facturado">✅ {String(p.notaImpresaFecha)}</span>
                    : <span className="badge pendiente">⏳ Sin imprimir</span>}
                </td>
                <td className="num">{String(p.notaImpresiones ?? 0)}</td>
                <td>
                  <button className="primario" style={{padding: '6px 10px'}} onClick={() => imprimirNota(id, p)}>
                    🖨️ {impresa(p) ? 'Reimprimir' : 'Imprimir'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {lista.length === 0 && <p className="vacio">No hay notas que coincidan con el filtro.</p>}
        <p className="nota">
          El estado se marca solo: la primera vez que se imprime la nota (desde aquí o desde la pestaña Pedidos)
          queda registrada la fecha y la hora; cada reprinta suma al contador de impresiones.
          Usa los filtros para revisar, por ejemplo, "qué notas faltan por imprimir de la Zona Norte" o
          "qué imprimió María esta semana".
        </p>
      </section>
    </>
  );
}