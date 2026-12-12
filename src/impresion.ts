import type {ItemPedido} from './store';
import {store, money, red} from './store';

export type DatosDocumento = {
  empresa: string; rifEmpresa: string; direccionEmpresa: string; telefonoEmpresa: string;
  titulo: string; numero: string; fecha: string;
  clienteNombre: string; clienteRif: string; clienteDireccion: string; clienteTelefono: string;
  vendedor?: string; zona?: string;
  comentario?: string;
  marcaAgua?: string;
  items: ItemPedido[]; tasa: number; alicuota: number;
  base: number; iva: number; igtf: number; total: number;
  condicion: string; leyenda: string; conPrecios: boolean; conFirma: boolean;
  conPago?: boolean;
  soloUSD?: boolean;
};

export type RutaParada = {
  numero: string; fecha: string; cliente: string; direccion: string; telefono: string; zona: string;
  items: ItemPedido[]; total: number; cajas: number;
};
export type RutaGrupo = {vendedor: string; zona: string; paradas: RutaParada[]; total: number; cajas: number};
export type DatosRuta = {numero: string; fecha: string; grupos: RutaGrupo[]; total: number; cajas: number};

export type DatosRecibo = {
  numero: string; fecha: string;
  clienteNombre: string; clienteRif: string; clienteDireccion: string; clienteTelefono: string;
  vendedor: string; zona: string;
  documento: string;
  monto: number; igtf: number; metodo: string;
  referencia: string; observacion: string;
  tasa: number;
};

export type FilaCobranza = {
  origen: string; documento: string; recibo: string; fecha: string;
  cliente: string; clienteRif: string; vendedor: string; zona: string;
  metodo: string; referencia: string; observacion: string;
  monto: number; igtf: number; creado: number;
};
export type GrupoCobranza = {vendedor: string; zona: string; filas: FilaCobranza[]; total: number; igtf: number};
export type DatosReporteCobranzas = {
  fechaEmision: string; periodo: string; filtros: string;
  grupos: GrupoCobranza[]; total: number; igtf: number; tasa: number;
};

export const datosEmpresa = () => ({
  empresa: String(store.getValue('empresa') ?? ''),
  rifEmpresa: String(store.getValue('rifEmpresa') ?? ''),
  direccionEmpresa: String(store.getValue('direccionEmpresa') ?? ''),
  telefonoEmpresa: String(store.getValue('telefonoEmpresa') ?? ''),
});

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function imprimirDocumento(d: DatosDocumento) {
  const bs = (n: number) => money(red(n * d.tasa));
  const pt = String(store.getValue('pagoTransferencia') ?? '').trim();
  const pm = String(store.getValue('pagoMovil') ?? '').trim();
  const msgPie = String(store.getValue('mensajePie') ?? '').trim();
  const media = String(store.getValue('papel') ?? 'carta') === 'media';
  const facturaPreimpresa = String(store.getValue('facturaPreimpresa') ?? 'si') === 'si';
  const pagoEnFactura = String(store.getValue('pagoEnFactura') ?? 'no') === 'si';
  const conEncabezado = !(d.titulo === 'FACTURA' && facturaPreimpresa);
  const comentario = (d.comentario ?? '').trim();

  const mostrarPago =
    d.conPago !== false &&
    (pt || pm) &&
    (d.titulo !== 'FACTURA' || pagoEnFactura);

  const filas = d.items
    .map(
      (i) => `<tr>
        <td class="c">${i.cantidad}</td>
        <td>${esc(i.nombre)}</td>
        ${d.conPrecios ? `<td class="r">${money(i.precio)}</td><td class="r">${money(red(i.precio * i.cantidad))}</td>` : ''}
      </tr>`,
    )
    .join('');

  const totales = d.conPrecios
    ? d.soloUSD
      ? `<table class="tot">
          <tr class="gran"><td>TOTAL (USD)</td><td class="r">$ ${money(d.total)}</td></tr>
        </table>`
      : `<table class="tot">
          <tr><th>Concepto</th><th>USD</th><th>Bs</th></tr>
          <tr><td>Base imponible</td><td class="r">$ ${money(d.base)}</td><td class="r">${bs(d.base)}</td></tr>
          ${d.iva > 0 ? `<tr><td>IVA ${d.alicuota}%</td><td class="r">$ ${money(d.iva)}</td><td class="r">${bs(d.iva)}</td></tr>` : ''}
          ${d.igtf > 0 ? `<tr><td>IGTF</td><td class="r">$ ${money(d.igtf)}</td><td class="r">${bs(d.igtf)}</td></tr>` : ''}
          <tr class="gran"><td>TOTAL</td><td class="r">$ ${money(d.total)}</td><td class="r">${bs(d.total)}</td></tr>
          <tr><td colspan="2">Tasa BCV (Bs/USD)</td><td class="r">${money(d.tasa)}</td></tr>
        </table>`
    : '';

  const pago = mostrarPago
    ? `<div class="pago"><div class="ptit">DATOS PARA PAGO</div><div class="pagoCols">${pt ? `<pre>${esc(pt)}</pre>` : ''}${pm ? `<pre>${esc(pm)}</pre>` : ''}</div></div>`
    : '';

  const comentarioHtml = comentario
    ? `<div class="comentario"><div class="ptit">OBSERVACIONES</div><pre>${esc(comentario)}</pre></div>`
    : '';

  const firma = d.conFirma
    ? `<div class="firma">
        <div><span></span>Recibido por (nombre y firma)</div>
        <div><span></span>Cédula</div>
        <div><span></span>Fecha de recepción</div>
      </div>`
    : '';

  const mensaje = msgPie ? `<div class="msg">${esc(msgPie)}</div>` : '';

  const marca = d.marcaAgua
    ? `<div class="marca">${esc(d.marcaAgua)}</div>`
    : '';

  const lineaVendedor = d.vendedor || d.zona
    ? `<div><b>VENDEDOR:</b> ${esc(d.vendedor || '—')} &nbsp;&nbsp; <b>ZONA:</b> ${esc(d.zona || '—')}</div>`
    : '';

  const emisor = conEncabezado
    ? `<div class="emisor">
        <div class="nom">${esc(d.empresa)}</div>
        <div><b>RIF:</b> ${esc(d.rifEmpresa)}</div>
        <div>${esc(d.direccionEmpresa)}</div>
        <div>${d.telefonoEmpresa ? 'Tel: ' + esc(d.telefonoEmpresa) : ''}</div>
      </div>`
    : '';

  const cuerpo = `
    ${marca}
    <div class="cab${conEncabezado ? '' : ' cabsolo'}">
      ${emisor}
      <div class="docbox">
        <div class="tit">${esc(d.titulo)}</div>
        <div><b>Nº:</b> ${esc(d.numero)}</div>
        <div><b>Fecha:</b> ${esc(d.fecha)}</div>
      </div>
    </div>
    <div class="cliente">
      <div><b>CLIENTE:</b> ${esc(d.clienteNombre)}</div>
      <div><b>RIF/C.I.:</b> ${esc(d.clienteRif || '—')}</div>
      <div><b>DIRECCIÓN:</b> ${esc(d.clienteDireccion || '—')}</div>
      <div><b>TELÉFONO:</b> ${esc(d.clienteTelefono || '—')} &nbsp;&nbsp; <b>CONDICIÓN:</b> ${esc(d.condicion)}</div>
      ${lineaVendedor}
    </div>
    <table class="items">
      <thead><tr>
        <th>Cant.</th><th>Descripción</th>
        ${d.conPrecios ? '<th>P. Unit $</th><th>Total $</th>' : ''}
      </tr></thead>
      <tbody>${filas || '<tr><td colspan="4" class="c">—</td></tr>'}</tbody>
    </table>
    ${totales}
    ${pago}
    ${comentarioHtml}
    ${firma}
    ${mensaje}
    <div class="ley">${esc(d.leyenda)}</div>`;

  imprimirHTML(d.titulo + ' ' + d.numero, cuerpo, media);
}

export function imprimirRuta(d: DatosRuta) {
  const media = String(store.getValue('papel') ?? 'carta') === 'media';
  const tasa = Number(store.getValue('tasaBCV') ?? 1);
  const e = datosEmpresa();

  const gruposHtml = d.grupos
    .map(
      (g) => `
      <div class="rutatit">VENDEDOR: ${esc(g.vendedor)}${g.zona ? ' · ZONA: ' + esc(g.zona) : ''}</div>
      <table class="items">
        <thead><tr><th>Pedido</th><th>Cliente / Dirección / Teléfono</th><th>Detalle de mercancía</th><th>Cajas</th><th>Total $</th></tr></thead>
        <tbody>
          ${g.paradas
            .map(
              (p) => `<tr>
                <td class="c"><b>${esc(p.numero)}</b><br>${esc(p.fecha)}</td>
                <td><b>${esc(p.cliente)}</b><br>${esc(p.direccion || 'Sin dirección')}<br>Tel: ${esc(p.telefono || '—')}</td>
                <td>${p.items.map((i) => `${i.cantidad} × ${esc(i.nombre)}`).join('<br>')}</td>
                <td class="c"><b>${p.cajas}</b></td>
                <td class="r"><b>${money(p.total)}</b></td>
              </tr>`,
            )
            .join('')}
          <tr class="gran"><td colspan="3">Subtotal vendedor</td><td class="c">${g.cajas}</td><td class="r">${money(g.total)}</td></tr>
        </tbody>
      </table>`,
    )
    .join('');

  const cuerpo = `
    <div class="cab">
      <div class="emisor">
        <div class="nom">${esc(e.empresa)}</div>
        <div><b>RIF:</b> ${esc(e.rifEmpresa)}</div>
        <div>${esc(e.direccionEmpresa)}</div>
        <div>${e.telefonoEmpresa ? 'Tel: ' + esc(e.telefonoEmpresa) : ''}</div>
      </div>
      <div class="docbox">
        <div class="tit">RUTA DE DESPACHO</div>
        <div><b>Nº:</b> ${esc(d.numero)}</div>
        <div><b>Fecha:</b> ${esc(d.fecha)}</div>
      </div>
    </div>
    ${gruposHtml}
    <table class="tot">
      <tr class="gran"><td>TOTAL RUTA</td><td>Cajas: ${d.cajas}</td><td class="r">$ ${money(d.total)}</td></tr>
      <tr><td colspan="2">Equivalente en Bs (tasa ${money(tasa)})</td><td class="r">${money(red(d.total * tasa))}</td></tr>
    </table>
    <div class="ley">Documento interno de despacho y control de mercancía en tránsito. No es un documento fiscal.</div>`;

  imprimirHTML('RUTA DE DESPACHO ' + d.numero, cuerpo, media);
}

export function imprimirRecibo(d: DatosRecibo) {
  const media = String(store.getValue('papel') ?? 'carta') === 'media';
  const e = datosEmpresa();
  const bs = (n: number) => money(red(n * d.tasa));

  const cuerpo = `
    <div class="cab">
      <div class="emisor">
        <div class="nom">${esc(e.empresa)}</div>
        <div><b>RIF:</b> ${esc(e.rifEmpresa)}</div>
        <div>${esc(e.direccionEmpresa)}</div>
        <div>${e.telefonoEmpresa ? 'Tel: ' + esc(e.telefonoEmpresa) : ''}</div>
      </div>
      <div class="docbox">
        <div class="tit">RECIBO DE COBRO</div>
        <div><b>Nº:</b> ${esc(d.numero)}</div>
        <div><b>Fecha:</b> ${esc(d.fecha)}</div>
      </div>
    </div>
    <div class="cliente">
      <div><b>RECIBIMOS DE:</b> ${esc(d.clienteNombre)}</div>
      <div><b>RIF/C.I.:</b> ${esc(d.clienteRif || '—')}</div>
      <div><b>DIRECCIÓN:</b> ${esc(d.clienteDireccion || '—')} &nbsp;&nbsp; <b>TELÉFONO:</b> ${esc(d.clienteTelefono || '—')}</div>
      <div><b>VENDEDOR:</b> ${esc(d.vendedor || '—')} &nbsp;&nbsp; <b>ZONA:</b> ${esc(d.zona || '—')}</div>
    </div>
    <table class="tot" style="width: 100%;">
      <tr class="gran"><td>MONTO RECIBIDO (USD)</td><td class="r">$ ${money(d.monto)}</td></tr>
      <tr><td>Equivalente en Bs (tasa ${money(d.tasa)})</td><td class="r">${bs(d.monto)}</td></tr>
      ${d.igtf > 0 ? `<tr><td>IGTF aplicado</td><td class="r">$ ${money(d.igtf)} · ${bs(d.igtf)}</td></tr>` : ''}
      <tr><td>Método de pago</td><td class="r">${esc(d.metodo)}</td></tr>
      <tr><td>Referencia bancaria</td><td class="r">${esc(d.referencia || '—')}</td></tr>
      <tr><td>Aplicado al documento</td><td class="r">${esc(d.documento)}</td></tr>
    </table>
    ${d.observacion ? `<div class="comentario"><div class="ptit">OBSERVACIONES</div><pre>${esc(d.observacion)}</pre></div>` : ''}
    <div class="firma">
      <div><span></span>Entregó (cliente)</div>
      <div><span></span>Recibió (${esc(d.vendedor || e.empresa)})</div>
    </div>
    <div class="ley">Comprobante interno de cobro. No es un documento fiscal.</div>`;

  imprimirHTML('RECIBO DE COBRO ' + d.numero, cuerpo, media);
}

export function imprimirReporteCobranzas(d: DatosReporteCobranzas) {
  const media = String(store.getValue('papel') ?? 'carta') === 'media';
  const e = datosEmpresa();
  const bs = (n: number) => money(red(n * d.tasa));

  const gruposHtml = d.grupos
    .map(
      (g) => `
      <div class="rutatit">VENDEDOR: ${esc(g.vendedor)}${g.zona ? ' · ZONA: ' + esc(g.zona) : ''} · Cobros: ${g.filas.length} · Total $ ${money(g.total)}</div>
      <table class="items">
        <thead><tr><th>Fecha</th><th>Recibo</th><th>Doc.</th><th>Cliente</th><th>Método / Referencia</th><th>Monto $</th><th>IGTF $</th><th>Bs</th></tr></thead>
        <tbody>
          ${g.filas
            .map(
              (f) => `<tr>
                <td class="c">${esc(f.fecha)}</td>
                <td class="c">${esc(f.recibo || '—')}</td>
                <td class="c">${esc(f.origen === 'Factura' ? 'F' : 'NE')}-${esc(f.documento)}</td>
                <td>${esc(f.cliente)}</td>
                <td>${esc(f.metodo)}${f.referencia ? '<br>Ref: ' + esc(f.referencia) : ''}</td>
                <td class="r"><b>${money(f.monto)}</b></td>
                <td class="r">${f.igtf ? money(f.igtf) : '—'}</td>
                <td class="r">${bs(f.monto)}</td>
              </tr>`,
            )
            .join('')}
          <tr class="gran"><td colspan="5">Subtotal vendedor</td><td class="r">${money(g.total)}</td><td class="r">${g.igtf ? money(g.igtf) : '—'}</td><td class="r">${bs(g.total)}</td></tr>
        </tbody>
      </table>`,
    )
    .join('');

  const cuerpo = `
    <div class="cab">
      <div class="emisor">
        <div class="nom">${esc(e.empresa)}</div>
        <div><b>RIF:</b> ${esc(e.rifEmpresa)}</div>
        <div>${esc(e.direccionEmpresa)}</div>
        <div>${e.telefonoEmpresa ? 'Tel: ' + esc(e.telefonoEmpresa) : ''}</div>
      </div>
      <div class="docbox">
        <div class="tit">REPORTE DE COBRANZAS</div>
        <div><b>Emisión:</b> ${esc(d.fechaEmision)}</div>
      </div>
    </div>
    <div class="cliente">
      <div><b>PERÍODO:</b> ${esc(d.periodo)}</div>
      ${d.filtros ? `<div><b>FILTROS:</b> ${esc(d.filtros)}</div>` : ''}
      <div><b>TASA BCV:</b> ${money(d.tasa)} Bs/USD</div>
    </div>
    ${gruposHtml}
    <table class="tot">
      <tr class="gran"><td>TOTAL COBRADO</td><td class="r">$ ${money(d.total)}</td><td class="r">${bs(d.total)}</td></tr>
      <tr><td>IGTF aplicado</td><td class="r">$ ${money(d.igtf)}</td><td class="r">${bs(d.igtf)}</td></tr>
    </table>
    <div class="ley">Reporte interno de cobranzas (facturas y notas de entrega). Montos en Bs calculados a la tasa BCV vigente al momento de emisión.</div>`;

  imprimirHTML('REPORTE DE COBRANZAS ' + d.fechaEmision, cuerpo, media);
}

function imprimirHTML(titulo: string, cuerpo: string, media: boolean) {
  const iframe = document.createElement('iframe');
  iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
  document.body.appendChild(iframe);
  const doc = iframe.contentWindow?.document;
  if (!doc) return;
  doc.open();
  doc.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(titulo)}</title><style>
    @page {${media ? 'size: 5.5in 8.5in; margin: 6mm;' : 'size: letter; margin: 12mm;'}}
    * {box-sizing: border-box;}
    body {font-family: Arial, Helvetica, sans-serif; font-size: 12px; color: #000; margin: 0; padding: 8px; position: relative;}
    .marca {position: absolute; top: 36%; left: 50%; transform: translate(-50%, -50%) rotate(-22deg); font-size: 54px; font-weight: bold; color: rgba(180, 0, 0, 0.30); border: 5px solid rgba(180, 0, 0, 0.30); border-radius: 10px; padding: 8px 34px; letter-spacing: 6px; pointer-events: none; z-index: 10;}
    .cab {display: flex; justify-content: space-between; gap: 16px; margin-bottom: 10px;}
    .cab.cabsolo {justify-content: flex-end;}
    .emisor {flex: 1;}
    .emisor .nom {font-size: 16px; font-weight: bold; margin-bottom: 4px;}
    .docbox {border: 2px solid #000; border-radius: 6px; padding: 8px 14px; min-width: 200px; text-align: center;}
    .docbox .tit {font-size: 15px; font-weight: bold; letter-spacing: 1px; margin-bottom: 4px;}
    .cliente {border: 1px solid #000; border-radius: 6px; padding: 8px; margin-bottom: 10px; line-height: 1.6;}
    table {width: 100%; border-collapse: collapse;}
    .items th, .items td {border: 1px solid #000; padding: 5px 6px;}
    .items th {background: #e8e8e8; text-align: left;}
    .items tr.gran td {background: #e8e8e8; font-weight: bold;}
    .c {text-align: center;} .r {text-align: right;}
    .rutatit {font-weight: bold; margin: 10px 0 4px; font-size: 13px; background: #e8e8e8; border: 1px solid #000; border-radius: 4px; padding: 4px 8px;}
    .tot {width: 420px; margin-left: auto; margin-top: 8px;}
    .tot td, .tot th {border: 1px solid #000; padding: 4px 6px;}
    .tot th {background: #e8e8e8; text-align: left;}
    .tot .gran td {font-weight: bold; font-size: 13px; background: #e8e8e8;}
    .pago {border: 1px solid #000; border-radius: 6px; padding: 8px 10px; margin-top: 10px;}
    .pago .ptit, .comentario .ptit {font-weight: bold; margin-bottom: 4px; letter-spacing: 0.5px;}
    .pagoCols {display: flex; gap: 12px;}
    .pagoCols pre {flex: 1; margin: 0; font-family: Arial, Helvetica, sans-serif; font-size: 10.5px; white-space: pre-wrap; line-height: 1.45;}
    .comentario {border: 1px solid #000; border-radius: 6px; padding: 6px 8px; margin-top: 8px;}
    .comentario pre {margin: 0; font-family: Arial, Helvetica, sans-serif; font-size: 10.5px; white-space: pre-wrap; line-height: 1.4;}
    .firma {display: flex; gap: 32px; margin-top: 56px;}
    .firma div {flex: 1; text-align: center; font-size: 11px;}
    .firma span {display: block; border-top: 1px solid #000; margin-bottom: 4px;}
    .msg {text-align: center; font-weight: bold; font-size: 12px; margin-top: 12px;}
    .ley {margin-top: 12px; font-size: 10px; color: #333; border-top: 1px solid #999; padding-top: 6px;}
    body.media {font-size: 9px; padding: 0;}
    body.media .marca {font-size: 34px; padding: 5px 20px; letter-spacing: 4px; border-width: 3px;}
    body.media .cab {gap: 5px; margin-bottom: 4px;}
    body.media .emisor {line-height: 1.25;}
    body.media .emisor .nom {font-size: 11.5px; margin-bottom: 1px;}
    body.media .docbox {min-width: 120px; padding: 3px 6px; border-width: 1.5px;}
    body.media .docbox .tit {font-size: 10.5px; margin-bottom: 1px; letter-spacing: 0.5px;}
    body.media .cliente {padding: 3px 5px; margin-bottom: 4px; line-height: 1.3;}
    body.media .items th, body.media .items td {padding: 1.5px 3px;}
    body.media .rutatit {font-size: 10px; margin: 6px 0 3px; padding: 2px 5px;}
    body.media .tot {width: 100%; margin-top: 4px; page-break-inside: avoid;}
    body.media .tot td, body.media .tot th {padding: 1.5px 4px;}
    body.media .tot .gran td {font-size: 9.5px;}
    body.media .pago {padding: 3px 5px; margin-top: 4px; page-break-inside: avoid;}
    body.media .pago .ptit, body.media .comentario .ptit {margin-bottom: 2px; font-size: 9px;}
    body.media .pagoCols {gap: 8px;}
    body.media .pagoCols pre {font-size: 7.5px; line-height: 1.3;}
    body.media .comentario {padding: 3px 5px; margin-top: 4px; page-break-inside: avoid;}
    body.media .comentario pre {font-size: 8px; line-height: 1.3;}
    body.media .firma {gap: 10px; margin-top: 26px;}
    body.media .firma div {font-size: 8px;}
    body.media .msg {font-size: 9px; margin-top: 4px;}
    body.media .ley {font-size: 7px; margin-top: 4px; padding-top: 2px; page-break-inside: avoid;}
  </style></head><body class="${media ? 'media' : ''}">${cuerpo}</body></html>`);
  doc.close();
  const win = iframe.contentWindow;
  if (!win) return;
  const limpiar = () => iframe.remove();
  win.addEventListener('afterprint', limpiar);
  setTimeout(() => {
    win.focus();
    win.print();
    setTimeout(limpiar, 120000);
  }, 150);
}