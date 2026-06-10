import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { MODULES } from '@/lib/permissions';
import { toast } from 'sonner';

type State = Record<string, { enabled: boolean; screens: Record<string, { view: boolean; edit: boolean }> }>;

interface Props { open: boolean; onClose: () => void; userId: string | null; userName?: string; }

export default function UserPermissionsDialog({ open, onClose, userId, userName }: Props) {
  const [state, setState] = useState<State>({});
  const [openMods, setOpenMods] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !userId) return;
    (async () => {
      const { data } = await supabase.from('user_permissions' as any)
        .select('module_key, screen_key, can_view, can_edit')
        .eq('user_id', userId);
      const init: State = {};
      MODULES.forEach(m => {
        init[m.key] = { enabled: false, screens: {} };
        m.screens.forEach(s => { init[m.key].screens[s.key] = { view: false, edit: false }; });
      });
      (data as any[] | null)?.forEach((p) => {
        if (init[p.module_key]?.screens[p.screen_key]) {
          init[p.module_key].screens[p.screen_key] = { view: p.can_view, edit: p.can_edit };
          if (p.can_view || p.can_edit) init[p.module_key].enabled = true;
        }
      });
      setState(init);
    })();
  }, [open, userId]);

  const toggleModule = (mk: string, checked: boolean) => {
    setState(s => ({ ...s, [mk]: { ...s[mk], enabled: checked } }));
    setOpenMods(o => ({ ...o, [mk]: checked }));
    if (!checked) {
      // Disable all screens
      setState(s => {
        const screens: any = {};
        Object.keys(s[mk].screens).forEach(k => { screens[k] = { view: false, edit: false }; });
        return { ...s, [mk]: { enabled: false, screens } };
      });
    }
  };
  const toggleScreen = (mk: string, sk: string, level: 'view' | 'edit', checked: boolean) => {
    setState(s => {
      const cur = { ...s[mk].screens[sk], [level]: checked };
      // If edit is on, view auto-on
      if (level === 'edit' && checked) cur.view = true;
      // If view turned off, edit also off
      if (level === 'view' && !checked) cur.edit = false;
      return { ...s, [mk]: { ...s[mk], screens: { ...s[mk].screens, [sk]: cur } } };
    });
  };

  const handleSave = async () => {
    if (!userId) return;
    setSaving(true);
    try {
      // Delete then insert fresh
      await supabase.from('user_permissions' as any).delete().eq('user_id', userId);
      const rows: any[] = [];
      MODULES.forEach(m => {
        m.screens.forEach(s => {
          const cur = state[m.key]?.screens[s.key];
          if (cur && (cur.view || cur.edit)) {
            rows.push({ user_id: userId, module_key: m.key, screen_key: s.key, can_view: cur.view, can_edit: cur.edit });
          }
        });
      });
      if (rows.length > 0) {
        const { error } = await supabase.from('user_permissions' as any).insert(rows);
        if (error) throw error;
      }
      toast.success('Permissões salvas!');
      onClose();
    } catch (e: any) {
      toast.error(e.message || 'Erro ao salvar permissões');
    } finally { setSaving(false); }
  };

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Permissões — {userName || ''}</DialogTitle></DialogHeader>
        <div className="space-y-2">
          {MODULES.map(m => {
            const mod = state[m.key];
            if (!mod) return null;
            const isOpen = openMods[m.key] ?? mod.enabled;
            return (
              <Card key={m.key} className="p-3">
                <div className="flex items-center gap-2">
                  <Checkbox checked={mod.enabled} onCheckedChange={v => toggleModule(m.key, !!v)} />
                  <button onClick={() => setOpenMods(o => ({ ...o, [m.key]: !isOpen }))} className="flex-1 flex items-center gap-2 text-left">
                    {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                    <span className="font-semibold">{m.label}</span>
                  </button>
                </div>
                {isOpen && mod.enabled && (
                  <div className="mt-3 ml-6 space-y-2">
                    {m.screens.map(s => {
                      const cur = mod.screens[s.key] || { view: false, edit: false };
                      return (
                        <div key={s.key} className="flex items-center justify-between gap-2 border-l-2 border-muted pl-3">
                          <span className="text-sm">{s.label}</span>
                          <div className="flex items-center gap-4">
                            <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                              <Checkbox checked={cur.view} onCheckedChange={v => toggleScreen(m.key, s.key, 'view', !!v)} />
                              Visualização
                            </label>
                            <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                              <Checkbox checked={cur.edit} onCheckedChange={v => toggleScreen(m.key, s.key, 'edit', !!v)} />
                              Edição
                            </label>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>
            );
          })}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={onClose}>Cancelar</Button>
            <Button onClick={handleSave} disabled={saving}>{saving ? 'Salvando...' : 'Salvar'}</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
