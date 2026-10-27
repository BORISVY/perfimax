import { useState } from 'react';
import { Input } from '@/components/ui/input';

export interface CatalogOption {
  id: string;
  name: string;
  theoretical_weight?: number | string | null;
}

interface ItemSearchInputProps {
  catalogItems: CatalogOption[];
  selectedId: string;
  onSelect: (item: CatalogOption) => void;
  onClear?: () => void;
  placeholder?: string;
}

export function ItemSearchInput({
  catalogItems,
  selectedId,
  onSelect,
  onClear,
  placeholder = 'Buscar perfil...',
}: ItemSearchInputProps) {
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);

  const selected = catalogItems.find(c => c.id === selectedId);
  const results = catalogItems.filter(c =>
    c.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="relative">
      <Input
        placeholder={placeholder}
        value={selected ? selected.name : search}
        onChange={e => {
          setSearch(e.target.value);
          setOpen(true);
          if (selectedId) onClear?.();
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 200)}
      />
      {open && !selectedId && search.length > 0 && results.length > 0 && (
        <div className="absolute z-10 w-full mt-1 bg-card border rounded-md shadow-lg max-h-40 overflow-y-auto">
          {results.map(cat => (
            <button
              type="button"
              key={cat.id}
              className="w-full text-left px-3 py-2 text-sm hover:bg-accent"
              onClick={() => {
                onSelect(cat);
                setSearch('');
                setOpen(false);
              }}
            >
              {cat.name}
              {cat.theoretical_weight != null ? ` - ${cat.theoretical_weight} kg/m` : ''}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}