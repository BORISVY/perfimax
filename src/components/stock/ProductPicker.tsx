import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { PAINT_COLORS } from '@/lib/stockColors';

export interface PickedProduct {
  catalog_item_id: string | null;
  item_name: string;
  size_meters: number;
  color: string;
}

interface CatalogItem { id: string; name: string; item_sizes: { id: string; size_meters: number }[] }

export function useCatalogItems() {
  const [items, setItems] = useState<CatalogItem[]>([]);
  useEffect(() => {
    supabase.from('items_catalog').select('id, name, item_sizes(id, size_meters)').order('name')
      .then(({ data }) => setItems((data as any) || []));
  }, []);
  return items;
}

export default function ProductPicker({ value, onChange, disabled }: {
  value: Partial<PickedProduct>;
  onChange: (v: Partial<PickedProduct>) => void;
  disabled?: boolean;
}) {
  const items = useCatalogItems();
  const [search, setSearch] = useState(value.item_name || '');
  const [open, setOpen] = useState(false);

  useEffect(() => { setSearch(value.item_name || ''); }, [value.item_name]);

  const selected = useMemo(() => items.find(i => i.name === value.item_name), [items, value.item_name]);
  const suggestions = useMemo(() => {
    if (search.length < 1) return [];
    return items.filter(i => i.name.toLowerCase().includes(search.toLowerCase())).slice(0, 8);
  }, [items, search]);

  const sizes = useMemo(() => {
    const list = (selected?.item_sizes || []).map(s => Number(s.size_meters));
    return Array.from(new Set(list)).sort((a, b) => a - b);
  }, [selected]);

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
      <div className="space-y-1 relative">
        <Label>Perfil</Label>
        <Input
          value={search} disabled={disabled} placeholder="Buscar perfil..."
          onChange={e => { setSearch(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
        />
        {open && suggestions.length > 0 && (
          <div className="absolute z-50 top-full left-0 right-0 mt-1 bg-popover border rounded-md shadow-md max-h-56 overflow-auto">
            {suggestions.map(s => (
              <button key={s.id} type="button"
                className="w-full text-left px-3 py-2 text-sm hover:bg-accent"
                onMouseDown={() => {
                  setSearch(s.name); setOpen(false);
                  onChange({ ...value, catalog_item_id: s.id, item_name: s.name, size_meters: undefined });
                }}>
                {s.name}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-1">
        <Label>Comprimento</Label>
        <Select disabled={disabled || !selected} value={value.size_meters != null ? String(value.size_meters) : ''}
          onValueChange={v => onChange({ ...value, size_meters: Number(v) })}>
          <SelectTrigger><SelectValue placeholder={selected ? 'Selecione' : 'Escolha o perfil'} /></SelectTrigger>
          <SelectContent>
            {sizes.map(s => <SelectItem key={s} value={String(s)}>{s.toFixed(2)}m</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1">
        <Label>Cor</Label>
        <Select disabled={disabled} value={value.color || ''} onValueChange={v => onChange({ ...value, color: v })}>
          <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
          <SelectContent>
            {PAINT_COLORS.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
