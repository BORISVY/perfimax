import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
import { CheckCircle, XCircle, Shield, User, History, Filter, X, Lock } from 'lucide-react';
import UserPermissionsDialog from '@/components/UserPermissionsDialog';

export default function UsersManagement() {
  const { isAdmin } = useAuth();
  const [profiles, setProfiles] = useState<any[]>([]);
  const [roles, setRoles] = useState<any[]>([]);
  const [activityLogs, setActivityLogs] = useState<any[]>([]);
  const [permsDialog, setPermsDialog] = useState<{ open: boolean; userId: string | null; name?: string }>({ open: false, userId: null });

  // Activity log filters
  const [logSearch, setLogSearch] = useState('');
  const [logScreen, setLogScreen] = useState('');
  const [logUser, setLogUser] = useState('');
  const [logDateFrom, setLogDateFrom] = useState('');
  const [logDateTo, setLogDateTo] = useState('');
  const [showLogFilters, setShowLogFilters] = useState(false);

  useEffect(() => {
    if (isAdmin) { fetchProfiles(); fetchRoles(); fetchActivityLogs(); }
  }, [isAdmin]);

  const fetchProfiles = async () => {
    const { data } = await supabase.from('profiles').select('*').order('created_at', { ascending: false });
    if (data) setProfiles(data);
  };

  const fetchRoles = async () => {
    const { data } = await supabase.from('user_roles').select('*');
    if (data) setRoles(data);
  };

  const fetchActivityLogs = async () => {
    const { data } = await supabase.from('activity_logs').select('*').order('created_at', { ascending: false }).limit(500);
    if (data) setActivityLogs(data);
  };

  const getUserRole = (userId: string) => roles.find(r => r.user_id === userId)?.role || 'user';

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

  if (!isAdmin) return <div className="flex items-center justify-center h-64 text-muted-foreground">Acesso restrito a administradores.</div>;

  const pendingUsers = profiles.filter(p => !p.approved);
  const approvedUsers = profiles.filter(p => p.approved);

  const uniqueScreens = [...new Set(activityLogs.map(l => l.screen))];
  const uniqueUsers = [...new Set(activityLogs.map(l => l.user_name).filter(Boolean))];

  const filteredLogs = activityLogs.filter(log => {
    if (logSearch) {
      const s = logSearch.toLowerCase();
      if (!log.details?.toLowerCase().includes(s) && !log.user_name?.toLowerCase().includes(s) && !log.action?.toLowerCase().includes(s)) return false;
    }
    if (logScreen && log.screen !== logScreen) return false;
    if (logUser && log.user_name !== logUser) return false;
    if (logDateFrom && new Date(log.created_at) < new Date(logDateFrom)) return false;
    if (logDateTo && new Date(log.created_at) > new Date(logDateTo + 'T23:59:59')) return false;
    return true;
  });

  const hasLogFilters = logSearch || logScreen || logUser || logDateFrom || logDateTo;

  const getActionBadge = (action: string) => {
    if (action === 'Criou') return <Badge className="bg-green-500/10 text-green-700 border-green-300">{action}</Badge>;
    if (action === 'Editou') return <Badge className="bg-blue-500/10 text-blue-700 border-blue-300">{action}</Badge>;
    if (action === 'Excluiu') return <Badge variant="destructive">{action}</Badge>;
    if (action === 'Recebeu') return <Badge className="bg-emerald-500/10 text-emerald-700 border-emerald-300">{action}</Badge>;
    if (action === 'Sucateou') return <Badge className="bg-orange-500/10 text-orange-700 border-orange-300">{action}</Badge>;
    return <Badge variant="secondary">{action}</Badge>;
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div><h1 className="text-2xl font-bold text-foreground">Gerenciamento de Usuários</h1><p className="text-muted-foreground">Aprove, gerencie acessos e acompanhe movimentações</p></div>

      <Tabs defaultValue="users" className="space-y-4">
        <TabsList>
          <TabsTrigger value="users"><User className="h-4 w-4 mr-1" />Usuários</TabsTrigger>
          <TabsTrigger value="history"><History className="h-4 w-4 mr-1" />Histórico de Atividades</TabsTrigger>
        </TabsList>

        <TabsContent value="users" className="space-y-6">
          {pendingUsers.length > 0 && (
            <Card className="border-status-andamento/30">
              <CardHeader><CardTitle className="text-lg text-status-andamento">Usuários Pendentes de Aprovação ({pendingUsers.length})</CardTitle></CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader><TableRow><TableHead>Nome</TableHead><TableHead>Email</TableHead><TableHead>Data de Cadastro</TableHead><TableHead className="text-right">Ações</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {pendingUsers.map(p => (
                      <TableRow key={p.id}>
                        <TableCell className="font-medium">{p.full_name || 'Sem nome'}</TableCell>
                        <TableCell>{p.email}</TableCell>
                        <TableCell>{new Date(p.created_at).toLocaleDateString('pt-BR')}</TableCell>
                        <TableCell className="text-right"><Button size="sm" onClick={() => handleApprove(p.user_id)} className="mr-2"><CheckCircle className="h-4 w-4 mr-1" />Aprovar</Button></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader><CardTitle className="text-lg">Todos os Usuários</CardTitle></CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader><TableRow><TableHead>Nome</TableHead><TableHead>Email</TableHead><TableHead>Status</TableHead><TableHead>Papel</TableHead><TableHead className="text-right">Ações</TableHead></TableRow></TableHeader>
                <TableBody>
                  {profiles.map(p => (
                    <TableRow key={p.id}>
                      <TableCell className="font-medium">{p.full_name || 'Sem nome'}</TableCell>
                      <TableCell>{p.email}</TableCell>
                      <TableCell><Badge className={p.approved ? 'status-recebida' : 'status-andamento'}>{p.approved ? 'Aprovado' : 'Pendente'}</Badge></TableCell>
                      <TableCell>
                        <Badge variant={getUserRole(p.user_id) === 'admin' ? 'default' : 'secondary'}>
                          {getUserRole(p.user_id) === 'admin' ? <><Shield className="h-3 w-3 mr-1" />Admin</> : <><User className="h-3 w-3 mr-1" />Usuário</>}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right space-x-1">
                        {!p.approved ? <Button size="sm" variant="outline" onClick={() => handleApprove(p.user_id)}><CheckCircle className="h-4 w-4 mr-1" />Aprovar</Button> : <Button size="sm" variant="outline" onClick={() => handleReject(p.user_id)}><XCircle className="h-4 w-4 mr-1" />Revogar</Button>}
                        <Button size="sm" variant="ghost" onClick={() => handleToggleAdmin(p.user_id)}><Shield className="h-4 w-4 mr-1" />{getUserRole(p.user_id) === 'admin' ? 'Remover Admin' : 'Tornar Admin'}</Button>
                        <Button size="sm" variant="secondary" onClick={() => setPermsDialog({ open: true, userId: p.user_id, name: p.full_name || p.email })}><Lock className="h-4 w-4 mr-1" />Permissões</Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="history" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex justify-between items-center">
                <CardTitle className="text-lg">Histórico de Movimentações</CardTitle>
                <div className="flex gap-2">
                  {hasLogFilters && <Button variant="ghost" size="sm" onClick={() => { setLogSearch(''); setLogScreen(''); setLogUser(''); setLogDateFrom(''); setLogDateTo(''); }}><X className="h-4 w-4 mr-1" />Limpar</Button>}
                  <Button variant="outline" size="sm" onClick={() => setShowLogFilters(!showLogFilters)}><Filter className="h-4 w-4 mr-1" />Filtros {hasLogFilters && <Badge variant="secondary" className="ml-1 text-xs">Ativo</Badge>}</Button>
                </div>
              </div>
            </CardHeader>
            {showLogFilters && (
              <CardContent className="pt-0 pb-4">
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                  <div className="space-y-1"><Label className="text-xs">Buscar</Label><Input placeholder="Detalhes, usuário..." value={logSearch} onChange={e => setLogSearch(e.target.value)} /></div>
                  <div className="space-y-1">
                    <Label className="text-xs">Tela</Label>
                    <Select value={logScreen} onValueChange={v => setLogScreen(v === '__all' ? '' : v)}>
                      <SelectTrigger><SelectValue placeholder="Todas" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__all">Todas</SelectItem>
                        {uniqueScreens.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Usuário</Label>
                    <Select value={logUser} onValueChange={v => setLogUser(v === '__all' ? '' : v)}>
                      <SelectTrigger><SelectValue placeholder="Todos" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__all">Todos</SelectItem>
                        {uniqueUsers.map(u => <SelectItem key={u} value={u}>{u}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1"><Label className="text-xs">Data Início</Label><Input type="date" value={logDateFrom} onChange={e => setLogDateFrom(e.target.value)} /></div>
                  <div className="space-y-1"><Label className="text-xs">Data Fim</Label><Input type="date" value={logDateTo} onChange={e => setLogDateTo(e.target.value)} /></div>
                </div>
              </CardContent>
            )}
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Data / Hora</TableHead><TableHead>Usuário</TableHead><TableHead>Tela</TableHead><TableHead>Ação</TableHead><TableHead>Detalhes</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredLogs.length === 0 ? (
                      <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">Nenhuma atividade registrada</TableCell></TableRow>
                    ) : filteredLogs.map(log => (
                      <TableRow key={log.id}>
                        <TableCell className="whitespace-nowrap">{new Date(log.created_at).toLocaleDateString('pt-BR')} {new Date(log.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</TableCell>
                        <TableCell>
                          <div><p className="font-medium text-sm">{log.user_name || 'N/A'}</p><p className="text-xs text-muted-foreground">{log.user_email}</p></div>
                        </TableCell>
                        <TableCell><Badge variant="outline">{log.screen}</Badge></TableCell>
                        <TableCell>{getActionBadge(log.action)}</TableCell>
                        <TableCell className="max-w-xs truncate text-sm text-muted-foreground" title={log.details}>{log.details}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <UserPermissionsDialog open={permsDialog.open} userId={permsDialog.userId} userName={permsDialog.name} onClose={() => setPermsDialog({ open: false, userId: null })} />
    </div>
  );
}
