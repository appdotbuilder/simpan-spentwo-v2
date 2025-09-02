import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { trpc } from '@/utils/trpc';

// Import type-only schemas
import type { 
  User, 
  StudentDashboard as StudentDashboardType, 
  StudentHope, 
  CreateStudentHopeInput,
  SavingsTransaction 
} from '../../../server/src/schema';

interface StudentDashboardProps {
  user: User;
  onLogout: () => void;
  onNavigate: (page: 'home' | 'login' | 'dashboard') => void;
}

const StudentDashboard = ({ user, onLogout }: StudentDashboardProps) => {
  const [dashboardData, setDashboardData] = useState<StudentDashboardType | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [isAddingHope, setIsAddingHope] = useState(false);
  const [newHope, setNewHope] = useState<CreateStudentHopeInput>({
    student_id: user.student_id || 0,
    title: '',
    description: null,
    target_amount: null
  });

  const loadDashboardData = useCallback(async () => {
    if (!user.student_id) return;
    
    setIsLoading(true);
    try {
      const dashData = await trpc.getStudentDashboard.query(user.student_id);
      setDashboardData(dashData);
    } catch (error) {
      console.error('Failed to load dashboard data:', error);
    } finally {
      setIsLoading(false);
    }
  }, [user.student_id]);

  const handleAddHope = async () => {
    try {
      await trpc.createStudentHope.mutate(newHope);
      setNewHope({
        student_id: user.student_id || 0,
        title: '',
        description: null,
        target_amount: null
      });
      setIsAddingHope(false);
      loadDashboardData(); // Refresh data
    } catch (error) {
      console.error('Failed to add hope:', error);
    }
  };

  const handleMarkHopeAchieved = async (hopeId: number) => {
    try {
      await trpc.markHopeAsAchieved.mutate(hopeId);
      loadDashboardData(); // Refresh data
    } catch (error) {
      console.error('Failed to mark hope as achieved:', error);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-green-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">Memuat dashboard siswa...</p>
        </div>
      </div>
    );
  }

  if (!dashboardData) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-green-50 flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-xl font-semibold text-red-800 mb-2">Data tidak ditemukan</h2>
          <p className="text-red-600">Silakan hubungi administrator.</p>
        </div>
      </div>
    );
  }

  const getStreakIcon = (streak: number) => {
    if (streak >= 30) return '🔥';
    if (streak >= 14) return '⭐';
    if (streak >= 7) return '💫';
    if (streak >= 3) return '✨';
    return '';
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-green-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-gradient-to-r from-blue-500 to-green-500 rounded-lg flex items-center justify-center">
                <span className="text-white font-bold text-lg">👨‍🎓</span>
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Dashboard Siswa</h1>
                <p className="text-sm text-gray-600">Kelola tabungan dan harapanmu</p>
              </div>
            </div>
            
            <div className="flex items-center space-x-4">
              <Badge variant="secondary" className="bg-blue-100 text-blue-800">
                SISWA
              </Badge>
              <span className="text-sm text-gray-700">
                Halo, <span className="font-semibold">{dashboardData.student_info.name}</span>
              </span>
              <Button 
                onClick={onLogout}
                variant="outline"
                className="text-red-600 border-red-200 hover:bg-red-50"
              >
                Keluar
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="overview">📊 Ringkasan</TabsTrigger>
            <TabsTrigger value="savings">💰 Tabungan Saya</TabsTrigger>
            <TabsTrigger value="hopes">🌟 Harapanku</TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-6">
            {/* Student Info Card */}
            <Card className="bg-gradient-to-r from-blue-500 to-green-500 text-white">
              <CardHeader>
                <CardTitle className="text-2xl">
                  Selamat datang, {dashboardData.student_info.name}! 👋
                </CardTitle>
                <CardDescription className="text-blue-100">
                  Mari kita lihat perkembangan tabunganmu
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="text-center">
                    <div className="text-3xl font-bold">
                      Rp {dashboardData.student_info.balance.toLocaleString('id-ID')}
                    </div>
                    <p className="text-sm opacity-90">Total Saldo</p>
                  </div>
                  
                  <div className="text-center">
                    <div className="text-3xl font-bold flex items-center justify-center space-x-2">
                      <span>{dashboardData.student_info.savings_streak}</span>
                      <span>{getStreakIcon(dashboardData.student_info.savings_streak)}</span>
                    </div>
                    <p className="text-sm opacity-90">Streak Menabung (hari)</p>
                  </div>
                  
                  <div className="text-center">
                    <div className="text-3xl font-bold">
                      {dashboardData.recent_transactions.length}
                    </div>
                    <p className="text-sm opacity-90">Total Transaksi</p>
                  </div>
                </div>
                
                {dashboardData.student_info.last_savings_date && (
                  <div className="text-center text-sm opacity-90">
                    Terakhir menabung: {new Date(dashboardData.student_info.last_savings_date).toLocaleDateString('id-ID')}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Streak Information */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <span>🔥</span>
                  <span>Status Streak Menabung</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                    <div>
                      <p className="font-semibold text-lg">
                        {dashboardData.student_info.savings_streak} hari berturut-turut
                      </p>
                      <p className="text-sm text-gray-600">
                        {dashboardData.student_info.savings_streak >= 30 ? 'Luar biasa! Kamu konsisten sekali! 🔥' :
                         dashboardData.student_info.savings_streak >= 14 ? 'Hebat! Terus pertahankan! ⭐' :
                         dashboardData.student_info.savings_streak >= 7 ? 'Bagus! Kamu di jalan yang tepat! 💫' :
                         dashboardData.student_info.savings_streak >= 3 ? 'Mulai konsisten! Teruskan! ✨' :
                         'Ayo mulai menabung rutin! 💪'}
                      </p>
                    </div>
                    <div className="text-4xl">
                      {getStreakIcon(dashboardData.student_info.savings_streak) || '💪'}
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
                    <div className={`p-3 rounded-lg ${dashboardData.student_info.savings_streak >= 3 ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-500'}`}>
                      <div className="text-2xl">✨</div>
                      <p className="text-xs font-medium">3+ hari</p>
                      <p className="text-xs">Pemula</p>
                    </div>
                    <div className={`p-3 rounded-lg ${dashboardData.student_info.savings_streak >= 7 ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-500'}`}>
                      <div className="text-2xl">💫</div>
                      <p className="text-xs font-medium">7+ hari</p>
                      <p className="text-xs">Konsisten</p>
                    </div>
                    <div className={`p-3 rounded-lg ${dashboardData.student_info.savings_streak >= 14 ? 'bg-yellow-100 text-yellow-800' : 'bg-gray-100 text-gray-500'}`}>
                      <div className="text-2xl">⭐</div>
                      <p className="text-xs font-medium">14+ hari</p>
                      <p className="text-xs">Champion</p>
                    </div>
                    <div className={`p-3 rounded-lg ${dashboardData.student_info.savings_streak >= 30 ? 'bg-red-100 text-red-800' : 'bg-gray-100 text-gray-500'}`}>
                      <div className="text-2xl">🔥</div>
                      <p className="text-xs font-medium">30+ hari</p>
                      <p className="text-xs">Legend</p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Monthly Savings Chart */}
            {dashboardData.monthly_savings.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>📈 Tabungan Bulanan Saya</CardTitle>
                  <CardDescription>
                    Perkembangan tabunganmu dari bulan ke bulan
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {dashboardData.monthly_savings.map((data, index) => (
                      <div key={index} className="flex items-center space-x-4">
                        <div className="w-20 text-sm font-medium">{data.month}</div>
                        <div className="flex-1 bg-gray-200 rounded-full h-3">
                          <div 
                            className="bg-gradient-to-r from-blue-500 to-green-500 h-3 rounded-full"
                            style={{
                              width: `${Math.max((data.amount / Math.max(...dashboardData.monthly_savings.map(d => d.amount))) * 100, 5)}%`
                            }}
                          ></div>
                        </div>
                        <div className="w-32 text-sm text-right">
                          Rp {data.amount.toLocaleString('id-ID')}
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Savings Tab */}
          <TabsContent value="savings" className="space-y-6">
            {/* Digital Savings Card */}
            <Card className="bg-gradient-to-r from-green-500 to-blue-500 text-white">
              <CardHeader>
                <CardTitle className="text-xl">💳 Kartu Tabungan Digital</CardTitle>
                <CardDescription className="text-green-100">
                  {dashboardData.student_info.name} • {dashboardData.student_info.nis || 'NIS: -'}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold mb-2">
                  Rp {dashboardData.student_info.balance.toLocaleString('id-ID')}
                </div>
                <p className="text-sm opacity-90">Saldo Tabungan</p>
              </CardContent>
            </Card>

            {/* Recent Transactions */}
            <Card>
              <CardHeader>
                <CardTitle>📋 Riwayat Transaksi Terbaru</CardTitle>
                <CardDescription>
                  10 transaksi terakhir dari tabunganmu
                </CardDescription>
              </CardHeader>
              <CardContent>
                {dashboardData.recent_transactions.length > 0 ? (
                  <div className="space-y-3">
                    {dashboardData.recent_transactions.map((transaction: SavingsTransaction) => (
                      <div key={transaction.id} className="flex items-center justify-between p-4 border rounded-lg">
                        <div>
                          <div className="flex items-center space-x-2">
                            <p className="font-semibold text-green-600">
                              + Rp {transaction.amount.toLocaleString('id-ID')}
                            </p>
                            <Badge 
                              variant={
                                transaction.status === 'verified_bank' ? 'default' :
                                transaction.status === 'verified_sekolah' ? 'secondary' :
                                transaction.status === 'pending' ? 'outline' :
                                'destructive'
                              }
                              className={
                                transaction.status === 'verified_bank' ? 'bg-green-100 text-green-800' :
                                transaction.status === 'verified_sekolah' ? 'bg-blue-100 text-blue-800' :
                                transaction.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                                'bg-red-100 text-red-800'
                              }
                            >
                              {transaction.status === 'verified_bank' ? 'Terverifikasi' :
                               transaction.status === 'verified_sekolah' ? 'Menunggu Bank' :
                               transaction.status === 'pending' ? 'Menunggu' :
                               'Ditolak'}
                            </Badge>
                          </div>
                          <p className="text-sm text-gray-500">
                            {new Date(transaction.transaction_date).toLocaleDateString('id-ID')} • 
                            {transaction.payment_method === 'tunai' ? ' Tunai' :
                             transaction.payment_method === 'transfer' ? ' Transfer' :
                             ' E-Wallet'}
                          </p>
                          {transaction.notes && (
                            <p className="text-sm text-gray-600 mt-1">
                              💬 {transaction.notes}
                            </p>
                          )}
                        </div>
                        <div className="text-right">
                          <p className="text-sm text-gray-500">
                            {new Date(transaction.created_at).toLocaleTimeString('id-ID', {
                              hour: '2-digit',
                              minute: '2-digit'
                            })}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <div className="text-4xl mb-4">📊</div>
                    <p className="text-gray-500">Belum ada transaksi</p>
                    <p className="text-sm text-gray-400 mt-2">
                      Mulai menabung untuk melihat riwayat transaksi
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Hopes Tab */}
          <TabsContent value="hopes" className="space-y-6">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="text-lg font-semibold">🌟 Harapan dan Cita-citaku</h3>
                <p className="text-sm text-gray-600">Tulis harapanmu untuk memotivasi diri menabung</p>
              </div>
              <Dialog open={isAddingHope} onOpenChange={setIsAddingHope}>
                <DialogTrigger asChild>
                  <Button className="bg-green-600 hover:bg-green-700">
                    + Tambah Harapan
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-md">
                  <DialogHeader>
                    <DialogTitle>✨ Tambah Harapan Baru</DialogTitle>
                    <DialogDescription>
                      Ceritakan apa yang ingin kamu beli atau capai dengan menabung
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 py-4">
                    <div className="space-y-2">
                      <Label htmlFor="title">Judul Harapan</Label>
                      <Input
                        id="title"
                        placeholder="Contoh: Beli laptop untuk sekolah"
                        value={newHope.title}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                          setNewHope((prev: CreateStudentHopeInput) => ({ ...prev, title: e.target.value }))
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="description">Deskripsi (opsional)</Label>
                      <Textarea
                        id="description"
                        placeholder="Ceritakan lebih detail tentang harapanmu..."
                        value={newHope.description || ''}
                        onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                          setNewHope((prev: CreateStudentHopeInput) => ({ 
                            ...prev, 
                            description: e.target.value || null 
                          }))
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="target">Target Jumlah (opsional)</Label>
                      <Input
                        id="target"
                        type="number"
                        placeholder="Contoh: 2000000"
                        value={newHope.target_amount || ''}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                          setNewHope((prev: CreateStudentHopeInput) => ({ 
                            ...prev, 
                            target_amount: parseFloat(e.target.value) || null 
                          }))
                        }
                      />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setIsAddingHope(false)}>
                      Batal
                    </Button>
                    <Button 
                      onClick={handleAddHope}
                      disabled={!newHope.title}
                      className="bg-green-600 hover:bg-green-700"
                    >
                      Tambah Harapan
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>

            {/* Hopes List */}
            {dashboardData.hopes.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {dashboardData.hopes.map((hope: StudentHope) => (
                  <Card key={hope.id} className={hope.is_achieved ? 'bg-green-50 border-green-200' : 'border-gray-200'}>
                    <CardHeader className="pb-3">
                      <CardTitle className="flex items-start justify-between">
                        <span className="flex items-center space-x-2">
                          <span>{hope.is_achieved ? '✅' : '🎯'}</span>
                          <span className={hope.is_achieved ? 'line-through text-gray-500' : ''}>{hope.title}</span>
                        </span>
                        {!hope.is_achieved && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleMarkHopeAchieved(hope.id)}
                            className="text-xs bg-green-50 border-green-200 text-green-700 hover:bg-green-100"
                          >
                            ✓ Tercapai
                          </Button>
                        )}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {hope.description && (
                        <p className="text-sm text-gray-600">
                          {hope.description}
                        </p>
                      )}
                      
                      {hope.target_amount && (
                        <div className="space-y-2">
                          <div className="flex justify-between text-sm">
                            <span>Target:</span>
                            <span className="font-semibold">
                              Rp {hope.target_amount.toLocaleString('id-ID')}
                            </span>
                          </div>
                          <div className="flex justify-between text-sm">
                            <span>Saldo saat ini:</span>
                            <span className="font-semibold">
                              Rp {dashboardData.student_info.balance.toLocaleString('id-ID')}
                            </span>
                          </div>
                          <div className="w-full bg-gray-200 rounded-full h-2">
                            <div
                              className="bg-gradient-to-r from-green-500 to-blue-500 h-2 rounded-full"
                              style={{
                                width: `${Math.min((dashboardData.student_info.balance / hope.target_amount) * 100, 100)}%`
                              }}
                            ></div>
                          </div>
                          <p className="text-xs text-center text-gray-500">
                            {((dashboardData.student_info.balance / hope.target_amount) * 100).toFixed(1)}% tercapai
                          </p>
                        </div>
                      )}

                      <div className="text-xs text-gray-400 pt-2 border-t">
                        Dibuat: {new Date(hope.created_at).toLocaleDateString('id-ID')}
                        {hope.is_achieved && (
                          <span className="text-green-600 font-medium ml-2">• Tercapai! 🎉</span>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <Card>
                <CardContent className="text-center py-12">
                  <div className="text-6xl mb-4">🌟</div>
                  <h3 className="text-xl font-semibold mb-2">Belum Ada Harapan</h3>
                  <p className="text-gray-600 mb-6">
                    Yuk tulis harapanmu untuk memotivasi diri menabung lebih rajin!
                  </p>
                  <Button
                    onClick={() => setIsAddingHope(true)}
                    className="bg-green-600 hover:bg-green-700"
                  >
                    ✨ Tambah Harapan Pertama
                  </Button>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
};

export default StudentDashboard;