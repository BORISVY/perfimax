import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from 'sonner';

export default function Login() {
  const [isSignUp, setIsSignUp] = useState(false);
  const [isRecovery, setIsRecovery] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [loading, setLoading] = useState(false);
  const { signIn, signUp } = useAuth();
  const navigate = useNavigate();

  // Se o link de recuperação cair nesta tela, encaminha para a definição de nova senha
  useEffect(() => {
    const search = window.location.search;
    const hash = window.location.hash;
    const isRecoveryLink =
      hash.includes('type=recovery') ||
      search.includes('type=recovery') ||
      search.includes('token_hash=') ||
      search.includes('code=');
    if (isRecoveryLink) {
      navigate(`/reset-password${search}${hash}`, { replace: true });
    }
  }, [navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    if (isRecovery) {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) {
        toast.error('Não foi possível enviar o e-mail de recuperação. Confira o endereço informado.');
      } else {
        toast.success('Enviamos um link de recuperação para o seu e-mail. Verifique a caixa de entrada e o spam.');
        setIsRecovery(false);
      }
    } else if (isSignUp) {
      const { error } = await signUp(email, password, fullName);
      if (error) {
        toast.error(error.message);
      } else {
        toast.success('Conta criada! Aguarde a aprovação do administrador para acessar o sistema.');
        setIsSignUp(false);
      }
    } else {
      const { error } = await signIn(email, password);
      if (error) {
        toast.error('Email ou senha incorretos.');
      } else {
        navigate('/notas');
      }
    }
    setLoading(false);
  };

  const modeTitle = isRecovery
    ? 'Informe seu e-mail para receber o link de recuperação'
    : isSignUp
      ? 'Crie sua conta para acessar o sistema'
      : 'Faça login para acessar o sistema';

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md animate-fade-in">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl font-bold text-primary">PerfMax</CardTitle>
          <CardDescription>{modeTitle}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {isSignUp && !isRecovery && (
              <div className="space-y-2">
                <Label htmlFor="fullName">Nome Completo</Label>
                <Input id="fullName" value={fullName} onChange={(e) => setFullName(e.target.value)} required placeholder="Seu nome completo" />
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="seu@email.com" />
            </div>
            {!isRecovery && (
              <div className="space-y-2">
                <Label htmlFor="password">Senha</Label>
                <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required placeholder="••••••••" minLength={6} />
                {!isSignUp && (
                  <button
                    type="button"
                    onClick={() => { setIsRecovery(true); setIsSignUp(false); }}
                    className="text-xs text-primary hover:underline"
                  >
                    Esqueci minha senha
                  </button>
                )}
              </div>
            )}
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? 'Aguarde...' : isRecovery ? 'Enviar link de recuperação' : isSignUp ? 'Criar Conta' : 'Entrar'}
            </Button>
          </form>
          <div className="mt-4 text-center space-y-2">
            {isRecovery ? (
              <button type="button" onClick={() => setIsRecovery(false)}
                className="text-sm text-primary hover:underline">
                Voltar para o login
              </button>
            ) : (
              <button type="button" onClick={() => setIsSignUp(!isSignUp)}
                className="text-sm text-primary hover:underline">
                {isSignUp ? 'Já tem conta? Faça login' : 'Não tem conta? Cadastre-se'}
              </button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
