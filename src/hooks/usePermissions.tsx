import { useState, useEffect, createContext, useContext, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import type { PermLevel } from '@/lib/permissions';

interface PermRow { module_key: string; screen_key: string; can_view: boolean; can_edit: boolean; }

interface Ctx {
  loading: boolean;
  perms: PermRow[];
  can: (moduleKey: string, screenKey: string, level: PermLevel) => boolean;
  refresh: () => Promise<void>;
}

const PermissionsContext = createContext<Ctx | null>(null);

export function PermissionsProvider({ children }: { children: React.ReactNode }) {
  const { user, isAdmin } = useAuth();
  const [perms, setPerms] = useState<PermRow[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchPerms = useCallback(async () => {
    if (!user) { setPerms([]); setLoading(false); return; }
    const { data } = await supabase.from('user_permissions' as any)
      .select('module_key, screen_key, can_view, can_edit')
      .eq('user_id', user.id);
    setPerms((data as any) || []);
    setLoading(false);
  }, [user]);

  useEffect(() => { fetchPerms(); }, [fetchPerms]);

  const can = (m: string, s: string, level: PermLevel) => {
    if (isAdmin) return true;
    const row = perms.find(p => p.module_key === m && p.screen_key === s);
    if (!row) return false;
    return level === 'view' ? (row.can_view || row.can_edit) : row.can_edit;
  };

  return (
    <PermissionsContext.Provider value={{ loading, perms, can, refresh: fetchPerms }}>
      {children}
    </PermissionsContext.Provider>
  );
}

export function usePermissions() {
  const ctx = useContext(PermissionsContext);
  if (!ctx) throw new Error('usePermissions must be used within PermissionsProvider');
  return ctx;
}
