import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import JsBarcode from 'jsbarcode';
import { colorLabel } from '@/lib/stockColors';

export default function StockLabelsPrint() {
  const [params] = useSearchParams();
  const [pkgs, setPkgs] = useState<any[]>([]);
  const printed = useRef(false);

  useEffect(() => {
    const ids = (params.get('ids') || '').split(',').filter(Boolean);
    if (!ids.length) return;
    (async () => {
      const { data } = await supabase.from('stock_packages' as any).select('*').in('id', ids);
      if (data) setPkgs(data as any);
    })();
  }, [params]);

  useEffect(() => {
    if (!pkgs.length) return;
    pkgs.forEach(p => {
      const el = document.getElementById(`bc-${p.id}`);
      if (el) {
        try { JsBarcode(el, p.barcode, { format: 'CODE128', displayValue: false, height: 50, margin: 0, width: 1.6 }); } catch {}
      }
    });
    if (!printed.current) {
      printed.current = true;
      setTimeout(() => window.print(), 400);
    }
  }, [pkgs]);

  return (
    <div className="labels-root">
      <style>{`
        @page { size: 80mm 50mm; margin: 0; }
        @media print {
          body { margin: 0; }
          .labels-root { background: white; }
          .label { page-break-after: always; }
        }
        body, html { background: #f5f5f5; }
        .labels-root { padding: 8px; }
        .label {
          width: 80mm; height: 50mm; box-sizing: border-box;
          padding: 2mm 3mm; border: 1px solid #000; background: white;
          margin: 0 auto 4mm; display: flex; flex-direction: column;
          font-family: Arial, sans-serif; color: #000; font-size: 9pt; line-height: 1.15;
        }
        .label .head { display: flex; justify-content: space-between; font-weight: bold; font-size: 10pt; }
        .label .item { font-size: 11pt; font-weight: bold; margin-top: 1mm; }
        .label .row { display: flex; justify-content: space-between; }
        .label .barcode-wrap { text-align: center; margin-top: 1mm; }
        .label .barcode-wrap svg { width: 100%; height: 12mm; }
        .label .code { text-align: center; font-family: monospace; font-size: 8pt; letter-spacing: 1px; }
        .label .foot { font-size: 7pt; color: #333; margin-top: auto; }
      `}</style>
      {pkgs.map(p => (
        <div key={p.id} className="label">
          <div className="head">
            <span>{p.company}</span>
            <span>PERFMAX</span>
          </div>
          <div className="item">{p.item_name} • {Number(p.size_meters).toFixed(3)}m</div>
          <div className="row">
            <span><b>Cor:</b> {colorLabel(p.color)}</span>
            <span><b>Barras:</b> {p.bars_quantity}</span>
          </div>
          <div className="row">
            <span><b>End.:</b> {p.location || '___________'}</span>
            <span><b>NF:</b> {p.invoice_number}</span>
          </div>
          <div className="barcode-wrap"><svg id={`bc-${p.id}`} /></div>
          <div className="code">{p.barcode}</div>
          <div className="foot">
            Pintura: {p.painting_company} • NF Remessa: {p.shipment_invoice_number || '-'} • Receb.: {new Date(p.received_at).toLocaleDateString('pt-BR')}
          </div>
        </div>
      ))}
    </div>
  );
}
