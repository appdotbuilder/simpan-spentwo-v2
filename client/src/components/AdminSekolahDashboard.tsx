import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { trpc } from '@/utils/trpc';

// Import type-only schemas
import type { 
  User, 
  SuperAdminDashboard,
  Student,
  CreateSavingsTransactionInput,
  CreateBankDepositInput,
  PaymentMethod
} from '../../../server/src/schema';

interface AdminSekolahDashboardProps {
  user: User;
  onLogout: () => void;
  onNavigate: (page: 'home' | 'login' | 'dashboard') => void;
}

const AdminSekolahDashboard = ({ user, onLogout }: AdminSekolahDashboardProps) => {
  const [dashboardData, setDashboardData] = useState<SuperAdminDashboard | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [isAddingTransaction, setIsAddingTransaction] = useState(false);
  const [isCreatingDeposit, setIsCreatingDeposit] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  
  const [newTransaction, setNewTransaction] = useState<CreateSavingsTransactionInput>({
    student_id: 0,
    amount: 0,
    payment_method: 'tunai' as PaymentMethod,
    notes: null
  });

  const [newDeposit, setNewDeposit] = useState<CreateBankDepositInput>({
    school_id: user.school_id || 0,
    total_amount: 0,
    deposit_date: new Date(),
    notes: null
  });

  const loadDashboardData = useCallback(async () => {
    if (!user.school_id) return;
    
    setIsLoading(true);
    try {
      const [dashData, studentsData] = await Promise.all([
        trpc.getAdminSekolahDashboard.query(user.school_id),
        trpc.getStudents.query(undefined) // Will get filtered by school
      ]);
      
      setDashboardData(dashData);
      setStudents(studentsData);
    } catch (error) {
      console.error('Failed to load dashboard data:', error);
    } finally {
      setIsLoading(false);
    }
  }, [user.school_id]);

  const handleAddTransaction = async () => {
    try {
      await trpc.createSavingsTransaction.mutate({
        transaction: newTransaction,
        createdBy: user.id
      });
      
      // Reset form
      setNewTransaction({
        student_id: 0,
        amount: 0,
        payment_method: 'tunai',
        notes: null
      });
      setSelectedStudent(null);
      setIsAddingTransaction(false);
      loadDashboardData(); // Refresh data
    } catch (error) {
      console.error('Failed to add transaction:', error);
    }
  };

  const handleCreateDeposit = async () => {
    try {
      await trpc.createBankDeposit.mutate(newDeposit);
      
      // Reset form
      setNewDeposit({
        school_id: user.school_id || 0,
        total_amount: 0,
        deposit_date: new Date(),
        notes: null
      });
      setIsCreatingDeposit(false);
      loadDashboardData(); // Refresh data
    } catch (error) {
      console.error('Failed to create deposit:', error);
    }
  };

  const filteredStudents = students.filter((student: Student) =>
    student.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (student.nis && student.nis.includes(searchQuery)) ||
    (student.nisn && student.nisn.includes(searchQuery))
  );

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-teal-50 to-cyan-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-teal-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">Memuat dashboard admin sekolah...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-teal-50 to-cyan-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-gradient-to-r from-teal-500 to-cyan-500 rounded-lg flex items-center justify-center">
                <span className="text-white font-bold text-lg">🏫</span>
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Dashboard Admin Sekolah</h1>
                <p className="text-sm text-gray-600">Kelola transaksi dan verifikasi sekolah</p>
              </div>
            </div>
            
            <div className="flex items-center space-x-4">
              <Badge variant="secondary" className="bg-teal-100 text-teal-800">
                ADMIN SEKOLAH
              </Badge>
              <span className="text-sm text-gray-700">
                Halo, <span className="font-semibold">{user.username}</span>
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
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="overview">📊 Ringkasan</TabsTrigger>
            <TabsTrigger value="transactions">💰 Transaksi</TabsTrigger>
            <TabsTrigger value="deposits">🏦 Setoran Bank</TabsTrigger>
            <TabsTrigger value="students">👥 Data Siswa</TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-6">
            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total Siswa</CardTitle>
                  <div className="text-2xl">👥</div>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">
                    {dashboardData?.total_students || 0}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Siswa terdaftar
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total Guru</CardTitle>
                  <div className="text-2xl">👨‍🏫</div>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">
                    {dashboardData?.total_teachers || 0}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Guru aktif
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total Tabungan</CardTitle>
                  <div className="text-2xl">💰</div>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">
                    Rp {(dashboardData?.total_savings || 0).toLocaleString('id-ID')}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Dana terkumpul
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Transaksi Pending</CardTitle>
                  <div className="text-2xl">⏰</div>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">
                    {dashboardData?.pending_transactions || 0}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Menunggu verifikasi
                  </p>
                </CardContent>
              </Card>
            </div>

            {/* Pending Transactions Alert */}
            {dashboardData && dashboardData.pending_transactions > 0 && (
              <Alert className="border-yellow-200 bg-yellow-50">
                <AlertDescription className="text-yellow-800">
                  ⚠️ Ada <strong>{dashboardData.pending_transactions}</strong> transaksi yang menunggu verifikasi sekolah.
                  <Button 
                    variant="link" 
                    className="p-0 ml-2 text-yellow-800 underline"
                    onClick={() => setActiveTab('transactions')}
                  >
                    Lihat sekarang →
                  </Button>
                </AlertDescription>
              </Alert>
            )}

            {/* Quick Actions */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <Card className="hover:shadow-lg transition-shadow cursor-pointer">
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <span>💰</span>
                    <span>Input Transaksi</span>
                  </CardTitle>
                  <CardDescription>
                    Tambah transaksi tabungan siswa
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button 
                    className="w-full bg-teal-600 hover:bg-teal-700"
                    onClick={() => setIsAddingTransaction(true)}
                  >
                    + Tambah Transaksi
                  </Button>
                </CardContent>
              </Card>

              <Card className="hover:shadow-lg transition-shadow cursor-pointer">
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <span>🏦</span>
                    <span>Setoran Bank</span>
                  </CardTitle>
                  <CardDescription>
                    Buat setoran ke bank untuk verifikasi
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button 
                    className="w-full bg-cyan-600 hover:bg-cyan-700"
                    onClick={() => setIsCreatingDeposit(true)}
                  >
                    + Buat Setoran
                  </Button>
                </CardContent>
              </Card>

              <Card className="hover:shadow-lg transition-shadow cursor-pointer">
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <span>📋</span>
                    <span>Laporan Sekolah</span>
                  </CardTitle>
                  <CardDescription>
                    Download laporan tabungan sekolah
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button className="w-full" variant="outline">
                    Download Laporan
                  </Button>
                </CardContent>
              </Card>
            </div>

            {/* Monthly Savings Chart */}
            {dashboardData?.monthly_savings && dashboardData.monthly_savings.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>📈 Grafik Tabungan Sekolah Bulanan</CardTitle>
                  <CardDescription>
                    Perkembangan total tabungan sekolah dari bulan ke bulan
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {dashboardData.monthly_savings.map((data, index) => (
                      <div key={index} className="flex items-center space-x-4">
                        <div className="w-20 text-sm font-medium">{data.month}</div>
                        <div className="flex-1 bg-gray-200 rounded-full h-3">
                          <div 
                            className="bg-gradient-to-r from-teal-500 to-cyan-500 h-3 rounded-full"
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

          {/* Transactions Tab */}
          <TabsContent value="transactions" className="space-y-6">
            <Alert>
              <AlertDescription>
                💡 <strong>Manajemen Transaksi:</strong> Kelola semua transaksi tabungan siswa di sekolah Anda.
              </AlertDescription>
            </Alert>
            
            <Card>
              <CardHeader>
                <CardTitle>📋 Daftar Transaksi Terbaru</CardTitle>
                <CardDescription>
                  Transaksi tabungan siswa yang perlu diverifikasi
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-center py-8">
                  <div className="text-4xl mb-4">⚙️</div>
                  <p className="text-gray-500">Fitur ini sedang dalam pengembangan</p>
                  <p className="text-sm text-gray-400 mt-2">
                    Akan menampilkan daftar lengkap transaksi dengan status verifikasi
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Add Transaction Dialog */}
            <Dialog open={isAddingTransaction} onOpenChange={setIsAddingTransaction}>
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle>💰 Tambah Transaksi Baru</DialogTitle>
                  <DialogDescription>
                    Input transaksi tabungan untuk siswa
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label>Cari Siswa</Label>
                    <Input
                      placeholder="Ketik nama atau NIS siswa..."
                      value={searchQuery}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchQuery(e.target.value)}
                    />
                    {searchQuery && filteredStudents.length > 0 && (
                      <div className="max-h-32 overflow-y-auto border rounded-md">
                        {filteredStudents.slice(0, 5).map((student: Student) => (
                          <div
                            key={student.id}
                            className="p-2 hover:bg-gray-100 cursor-pointer text-sm"
                            onClick={() => {
                              setSelectedStudent(student);
                              setNewTransaction((prev: CreateSavingsTransactionInput) => ({
                                ...prev,
                                student_id: student.id
                              }));
                              setSearchQuery('');
                            }}
                          >
                            <div className="font-medium">{student.name}</div>
                            <div className="text-gray-500">{student.nis || 'NIS: -'}</div>
                          </div>
                        ))}
                      </div>
                    )}
                    {selectedStudent && (
                      <div className="p-2 bg-teal-50 rounded border border-teal-200">
                        <div className="font-medium text-teal-800">{selectedStudent.name}</div>
                        <div className="text-sm text-teal-600">
                          Saldo: Rp {selectedStudent.balance.toLocaleString('id-ID')}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="amount">Jumlah Tabungan</Label>
                    <Input
                      id="amount"
                      type="number"
                      placeholder="Contoh: 10000"
                      value={newTransaction.amount || ''}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        setNewTransaction((prev: CreateSavingsTransactionInput) => ({
                          ...prev,
                          amount: parseFloat(e.target.value) || 0
                        }))
                      }
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Metode Pembayaran</Label>
                    <Select 
                      value={newTransaction.payment_method}
                      onValueChange={(value: PaymentMethod) =>
                        setNewTransaction((prev: CreateSavingsTransactionInput) => ({
                          ...prev,
                          payment_method: value
                        }))
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Pilih metode pembayaran" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="tunai">💵 Tunai</SelectItem>
                        <SelectItem value="transfer">🏦 Transfer Bank</SelectItem>
                        <SelectItem value="e_wallet">📱 E-Wallet</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="notes">Catatan (opsional)</Label>
                    <Input
                      id="notes"
                      placeholder="Contoh: Tabungan rutin mingguan"
                      value={newTransaction.notes || ''}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        setNewTransaction((prev: CreateSavingsTransactionInput) => ({
                          ...prev,
                          notes: e.target.value || null
                        }))
                      }
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button 
                    variant="outline" 
                    onClick={() => {
                      setIsAddingTransaction(false);
                      setSelectedStudent(null);
                      setSearchQuery('');
                    }}
                  >
                    Batal
                  </Button>
                  <Button 
                    onClick={handleAddTransaction}
                    disabled={!selectedStudent || !newTransaction.amount}
                    className="bg-teal-600 hover:bg-teal-700"
                  >
                    Simpan Transaksi
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </TabsContent>

          {/* Deposits Tab */}
          <TabsContent value="deposits" className="space-y-6">
            <Alert>
              <AlertDescription>
                🏦 <strong>Setoran Bank:</strong> Kelola setoran dana tabungan siswa ke bank untuk verifikasi.
              </AlertDescription>
            </Alert>
            
            <Card>
              <CardHeader>
                <CardTitle>🏦 Riwayat Setoran ke Bank</CardTitle>
                <CardDescription>
                  Daftar setoran yang telah dibuat dan statusnya
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-center py-8">
                  <div className="text-4xl mb-4">⚙️</div>
                  <p className="text-gray-500">Fitur ini sedang dalam pengembangan</p>
                  <p className="text-sm text-gray-400 mt-2">
                    Akan menampilkan riwayat setoran dan status verifikasi bank
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Create Deposit Dialog */}
            <Dialog open={isCreatingDeposit} onOpenChange={setIsCreatingDeposit}>
              <DialogTrigger asChild>
                <Button className="bg-cyan-600 hover:bg-cyan-700">
                  + Buat Setoran Baru
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle>🏦 Buat Setoran Bank</DialogTitle>
                  <DialogDescription>
                    Buat setoran dana tabungan siswa ke bank untuk verifikasi
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label htmlFor="deposit_amount">Total Jumlah Setoran</Label>
                    <Input
                      id="deposit_amount"
                      type="number"
                      placeholder="Contoh: 5000000"
                      value={newDeposit.total_amount || ''}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        setNewDeposit((prev: CreateBankDepositInput) => ({
                          ...prev,
                          total_amount: parseFloat(e.target.value) || 0
                        }))
                      }
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="deposit_date">Tanggal Setoran</Label>
                    <Input
                      id="deposit_date"
                      type="date"
                      value={newDeposit.deposit_date.toISOString().split('T')[0]}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        setNewDeposit((prev: CreateBankDepositInput) => ({
                          ...prev,
                          deposit_date: new Date(e.target.value)
                        }))
                      }
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="deposit_notes">Catatan (opsional)</Label>
                    <Textarea
                      id="deposit_notes"
                      placeholder="Contoh: Setoran rutin bulanan tabungan siswa..."
                      value={newDeposit.notes || ''}
                      onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                        setNewDeposit((prev: CreateBankDepositInput) => ({
                          ...prev,
                          notes: e.target.value || null
                        }))
                      }
                      rows={3}
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setIsCreatingDeposit(false)}>
                    Batal
                  </Button>
                  <Button 
                    onClick={handleCreateDeposit}
                    disabled={!newDeposit.total_amount}
                    className="bg-cyan-600 hover:bg-cyan-700"
                  >
                    Buat Setoran
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </TabsContent>

          {/* Students Tab */}
          <TabsContent value="students" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>👥 Data Siswa Sekolah</CardTitle>
                <CardDescription>
                  Daftar siswa di sekolah beserta informasi tabungan
                </CardDescription>
              </CardHeader>
              <CardContent>
                {students.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {students.slice(0, 12).map((student: Student) => (
                      <Card key={student.id} className="border-gray-200">
                        <CardHeader className="pb-3">
                          <CardTitle className="text-lg">{student.name}</CardTitle>
                          <CardDescription>
                            {student.nis ? `NIS: ${student.nis}` : 'NIS: -'}
                            {student.nisn && ` • NISN: ${student.nisn}`}
                          </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-2">
                          <div className="flex justify-between items-center">
                            <span className="text-sm text-gray-600">Saldo:</span>
                            <span className="font-semibold text-teal-600">
                              Rp {student.balance.toLocaleString('id-ID')}
                            </span>
                          </div>
                          
                          <div className="flex justify-between items-center">
                            <span className="text-sm text-gray-600">Streak:</span>
                            <Badge 
                              variant="secondary" 
                              className={
                                student.savings_streak >= 7 ? 'bg-green-100 text-green-800' :
                                student.savings_streak >= 3 ? 'bg-yellow-100 text-yellow-800' :
                                'bg-gray-100 text-gray-800'
                              }
                            >
                              {student.savings_streak >= 30 ? '🔥' :
                               student.savings_streak >= 14 ? '⭐' :
                               student.savings_streak >= 7 ? '💫' :
                               student.savings_streak >= 3 ? '✨' : '💪'} {student.savings_streak} hari
                            </Badge>
                          </div>

                          {student.last_savings_date && (
                            <div className="text-xs text-gray-500">
                              Terakhir menabung: {new Date(student.last_savings_date).toLocaleDateString('id-ID')}
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <div className="text-4xl mb-4">👥</div>
                    <p className="text-gray-500">Belum ada data siswa</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
};

export default AdminSekolahDashboard;