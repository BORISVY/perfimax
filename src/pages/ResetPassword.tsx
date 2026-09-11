import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from 'sonner';

export default function ResetPassword() {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [valid, setValid] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      const url = new URL(window.location.href);
      const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));

      // 1) Formato antigo: tokens no hash (#access_token=...&type=recovery)
      const accessToken = hashParams.get('access_token');
      const refreshToken = hashParams.get('refresh_token');
      if (accessToken && refreshToken) {
        const { error } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });
        if (!cancelled) setValid(!error);
        window.history.replaceState({}, '', '/reset-password');
        return;
      }

      // 2) Formato PKCE: ?code=...
      const code = url.searchParams.get('code');
      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (!cancelled) setValid(!error);
        window.history.replaceState({}, '', '/reset-password');
        return;
      }

      // 3) Formato token_hash: ?token_hash=...&type=recovery
      const tokenHash = url.searchParams.get('token_hash') || hashParams.get('token_hash');
      if (tokenHash) {
        const { error } = await supabase.auth.verifyOtp({ type: 'recovery', token_hash: tokenHash });
        if (!cancelled) setValid(!error);
        window.history.replaceState({}, '', '/reset-password');
        return;
      }

      // 4) Sessão de recuperação já ativa
      const { data } = await supabase.auth.getSession();
      if (data.session) {
        if (!cancelled) setValid(true);
        return;
      }

      if (!cancelled) setValid(false);
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') setValid(true);
    });

    run();

    return () => { cancelled = true; subscription.unsubscribe(); };
  }, []);


  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirm) { toast.error('As senhas não coincidem.'); return; }
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (error) { toast.error('Não foi possível alterar a senha. Tente solicitar um novo link.'); return; }
    toast.success('Senha alterada com sucesso! Faça login com a nova senha.');
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md animate-fade-in">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl font-bold text-primary">PerfMax</CardTitle>
          <CardDescription>Defina sua nova senha de acesso</CardDescription>
        </CardHeader>
        <CardContent>
          {valid === null ? (
            <p className="text-center text-muted-foreground py-4">Verificando link...</p>
          ) : valid === false ? (
            <div className="text-center space-y-4">
              <p className="text-muted-foreground">Link inválido ou expirado. Solicite uma nova recuperação de senha na tela de login.</p>
              <Button variant="outline" className="w-full" onClick={() => navigate('/login')}>Voltar ao login</Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="password">Nova senha</Label>
                <Input id="password" type="password" value={password} onChange={e => setPassword(e.target.value)} required placeholder="••••••••" minLength={6} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirm">Confirmar nova senha</Label>
                <Input id="confirm" type="password" value={confirm} onChange={e => setConfirm(e.target.value)} required placeholder="••••••••" minLength={6} />
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? 'Aguarde...' : 'Salvar nova senha'}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
