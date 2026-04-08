import { supabase } from '@/integrations/supabase/client';

interface LogActivityParams {
  action: string;
  screen: string;
  details: string;
  referenceId?: string;
}

export async function logActivity({ action, screen, details, referenceId }: LogActivityParams) {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data: profile } = await supabase
      .from('profiles')
      .select('full_name, email')
      .eq('user_id', user.id)
      .single();

    await supabase.from('activity_logs').insert({
      user_id: user.id,
      user_name: profile?.full_name || '',
      user_email: profile?.email || user.email || '',
      action,
      screen,
      details,
      reference_id: referenceId || null,
    } as any);
  } catch (err) {
    console.error('Error logging activity:', err);
  }
}
