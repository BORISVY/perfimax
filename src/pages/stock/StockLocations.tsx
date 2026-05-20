import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';
import { Trash2 } from 'lucide-react';

export default function StockLocations() {
  const [locs, setLocs] = useState<any[]>([]);
  const [code, setCode] = useState('');
  const [desc, setDesc] = useState('');

  useEffect(() => { fetch(); }, []);
  const fetch = async () => {
    const { data } = await supabase.from('stock_locations' as any).select('*').order('code');
    if (data) setLocs(data as any);
  };

  const add = async () => {
    if (!code.trim()) { toast.error('Informe o código'); return; }
    const { error } = await supabase.from('stock_locations' as any).insert({ code: code.trim(), description: desc.trim() });
    if (error) { toast.error(error.message); return; }
    toast.success('Endereço cadastrado');
    setCode(''); setDesc(''); fetch();
  };

  const del = async (id: string) => {
    if (!confirm('Excluir este endereço?')) return;
    await supabase.from('stock_locations' as any).delete().eq('id', id);
    fetch();
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div><h1 className="text-2xl font-bold">Endereçamentos</h1><p className="text-muted-foreground">Cadastro de locais para o estoque (ex: A-2 Góndola)</p></div>

      <Card>
        <CardHeader><CardTitle className="text-lg">Novo Endereço</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <Input placeholder="Código (ex: A-2)" value={code} onChange={e => setCode(e.target.value)} />
          <Input placeholder="Descrição" value={desc} onChange={e => setDesc(e.target.value)} />
          <Button onClick={add}>Adicionar</Button>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader><TableRow><TableHead>Código</TableHead><TableHead>Descrição</TableHead><TableHead></TableHead></TableRow></TableHeader>
            <TableBody>
              {locs.length === 0 ? <TableRow><TableCell colSpan={3} className="text-center py-6 text-muted-foreground">Nenhum endereço</TableCell></TableRow>
              : locs.map((l: any) => (
                <TableRow key={l.id}>
                  <TableCell className="font-mono">{l.code}</TableCell>
                  <TableCell>{l.description}</TableCell>
                  <TableCell><Button variant="ghost" size="icon" onClick={() => del(l.id)} className="text-destructive"><Trash2 className="h-4 w-4" /></Button></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
