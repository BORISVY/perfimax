import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { CheckCircle, XCircle, Shield, User } from 'lucide-react';

export default function UsersManagement() {
  const { isAdmin } = useAuth();
  const [profiles, setProfiles] = useState<any[]>([]);
  const [roles, setRoles] = useState<any[]>([]);

  useEffect(() => {
    if (isAdmin) {
      fetchProfiles();
      fetchRoles();
    }
  }, [isAdmin]);

  const fetchProfiles = async () => {
    const { data } = await supabase.from('profiles').select('*').order('created_at', { ascending: false });
    if (data) setProfiles(data);
  };

  const fetchRoles = async () => {
    const { data } = await supabase.from('user_roles').select('*');
    if (data) setRoles(data);
  };

  const getUserRole = (userId: string) => {
    const role = roles.find(r => r.user_id === userId);
    return role?.role || 'user';
  };

  const handleApprove = async (userId: string) => {
    await supabase.from('profiles').update({ approved: true }).eq('user_id', userId);
    toast.success('Usuário aprovado!');
    fetchProfiles();
  };

  const handleReject = async (userId: string) => {
    await supabase.from('profiles').update({ approved: false }).eq('user_id', userId);
    toast.success('Acesso do usuário revogado.');
    fetchProfiles();
  };

  const handleToggleAdmin = async (userId: string) => {
    const currentRole = getUserRole(userId);
    if (currentRole === 'admin') {
      await supabase.from('user_roles').update({ role: 'user' as any }).eq('user_id', userId);
      toast.success('Permissão de admin removida.');
    } else {
      await supabase.from('user_roles').update({ role: 'admin' as any }).eq('user_id', userId);
      toast.success('Usuário promovido a admin!');
    }
    fetchRoles();
  };

  if (!isAdmin) {
    return <div className="flex items-center justify-center h-64 text-muted-foreground">Acesso restrito a administradores.</div>;
  }

  const pendingUsers = profiles.filter(p => !p.approved);
  const approvedUsers = profiles.filter(p => p.approved);

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Gerenciamento de Usuários</h1>
        <p className="text-muted-foreground">Aprove e gerencie os acessos ao sistema</p>
      </div>

      {pendingUsers.length > 0 && (
        <Card className="border-status-andamento/30">
          <CardHeader>
            <CardTitle className="text-lg text-status-andamento">Usuários Pendentes de Aprovação ({pendingUsers.length})</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Data de Cadastro</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pendingUsers.map(p => (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium">{p.full_name || 'Sem nome'}</TableCell>
                    <TableCell>{p.email}</TableCell>
                    <TableCell>{new Date(p.created_at).toLocaleDateString('pt-BR')}</TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" onClick={() => handleApprove(p.user_id)} className="mr-2">
                        <CheckCircle className="h-4 w-4 mr-1" />Aprovar
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Todos os Usuários</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nome</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Papel</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {profiles.map(p => (
                <TableRow key={p.id}>
                  <TableCell className="font-medium">{p.full_name || 'Sem nome'}</TableCell>
                  <TableCell>{p.email}</TableCell>
                  <TableCell>
                    <Badge className={p.approved ? 'status-recebida' : 'status-andamento'}>
                      {p.approved ? 'Aprovado' : 'Pendente'}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={getUserRole(p.user_id) === 'admin' ? 'default' : 'secondary'}>
                      {getUserRole(p.user_id) === 'admin' ? (
                        <><Shield className="h-3 w-3 mr-1" />Admin</>
                      ) : (
                        <><User className="h-3 w-3 mr-1" />Usuário</>
                      )}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right space-x-1">
                    {!p.approved ? (
                      <Button size="sm" variant="outline" onClick={() => handleApprove(p.user_id)}>
                        <CheckCircle className="h-4 w-4 mr-1" />Aprovar
                      </Button>
                    ) : (
                      <Button size="sm" variant="outline" onClick={() => handleReject(p.user_id)}>
                        <XCircle className="h-4 w-4 mr-1" />Revogar
                      </Button>
                    )}
                    <Button size="sm" variant="ghost" onClick={() => handleToggleAdmin(p.user_id)}>
                      <Shield className="h-4 w-4 mr-1" />
                      {getUserRole(p.user_id) === 'admin' ? 'Remover Admin' : 'Tornar Admin'}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
