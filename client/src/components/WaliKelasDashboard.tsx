import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { trpc } from '@/utils/trpc';

// Import type-only schemas
import type { 
  User, 
  WaliKelasDashboard as WaliKelasDashboardType, 
  Student,
  CreateSavingsTransactionInput,
  PaymentMethod
} from '../../../server/src/schema';

interface WaliKelasDashboardProps {
  user: User;
  onLogout: () => void;
  onNavigate: (page: 'home' | 'login' | 'dashboard') => void;
}

const WaliKelasDashboard = ({ user, onLogout }: WaliKelasDashboardProps) => {
  const [dashboardData, setDashboardData] = useState<WaliKelasDashboardType | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [isAddingTransaction, setIsAddingTransaction] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  
  const [newTransaction, setNewTransaction] = useState<CreateSavingsTransactionInput>({
    student_id: 0,
    amount: 0,
    payment_method: 'tunai' as PaymentMethod,
    notes: null
  });

  const loadDashboardData = useCallback(async () => {
    if (!user.teacher_id) return;
    
    setIsLoading(true);
    try {
      const [dashData, studentsData] = await Promise.all([
        trpc.getWaliKelasDashboard.query(user.teacher_id),
        trpc.getStudents.query(undefined) // Will get filtered by teacher's class
      ]);
      
      setDashboardData(dashData);
      setStudents(studentsData);
    } catch (error) {
      console.error('Failed to load dashboard data:', error);
    } finally {
      setIsLoading(false);
    }
  }, [user.teacher_id]);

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
      <div className="min-h-screen bg-gradient-to-br from-green-50 to-blue-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-green-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">Memuat dashboard wali kelas...</p>
        </div>
      </div>
    );
  }

  if (!dashboardData) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 to-blue-50 flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-xl font-semibold text-red-800 mb-2">Data tidak ditemukan</h2>
          <p className="text-red-600">Silakan hubungi administrator.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 to-blue-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-gradient-to-r from-green-500 to-blue-500 rounded-lg flex items-center justify-center">
                <span className="text-white font-bold text-lg">👨‍🏫</span>
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Dashboard Wali Kelas</h1>
                <p className="text-sm text-gray-600">{dashboardData.class_info.name} - Kelas {dashboardData.class_info.grade}</p>
              </div>
            </div>
            
            <div className="flex items-center space-x-4">
              <Badge variant="secondary" className="bg-green-100 text-green-800">
                WALI KELAS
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
            <TabsTrigger value="students">👥 Data Siswa</TabsTrigger>
            <TabsTrigger value="hopes">🌟 Harapan Siswa</TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-6">
            {/* Class Info Card */}
            <Card className="bg-gradient-to-r from-green-500 to-blue-500 text-white">
              <CardHeader>
                <CardTitle className="text-2xl">
                  {dashboardData.class_info.name} 📚
                </CardTitle>
                <CardDescription className="text-green-100">
                  Kelas {dashboardData.class_info.grade} - Tahun Ajaran 2024/2025
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="text-center">
                    <div className="text-3xl font-bold">
                      {dashboardData.total_students}
                    </div>
                    <p className="text-sm opacity-90">Total Siswa</p>
                  </div>
                  
                  <div className="text-center">
                    <div className="text-3xl font-bold">
                      Rp {dashboardData.class_total_savings.toLocaleString('id-ID')}
                    </div>
                    <p className="text-sm opacity-90">Total Tabungan Kelas</p>
                  </div>
                  
                  <div className="text-center">
                    <div className="text-3xl font-bold">
                      {dashboardData.active_savers}
                    </div>
                    <p className="text-sm opacity-90">Siswa Aktif Menabung</p>
                  </div>
                </div>
                
                <div className="text-center text-sm opacity-90">
                  Rata-rata tabungan per siswa: Rp {(dashboardData.class_total_savings / dashboardData.total_students || 0).toLocaleString('id-ID')}
                </div>
              </CardContent>
            </Card>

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
                  <Dialog open={isAddingTransaction} onOpenChange={setIsAddingTransaction}>
                    <DialogTrigger asChild>
                      <Button className="w-full bg-green-600 hover:bg-green-700">
                        + Tambah Transaksi
                      </Button>
                    </DialogTrigger>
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
                            <div className="p-2 bg-green-50 rounded border border-green-200">
                              <div className="font-medium text-green-800">{selectedStudent.name}</div>
                              <div className="text-sm text-green-600">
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
                          className="bg-green-600 hover:bg-green-700"
                        >
                          Simpan Transaksi
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                </CardContent>
              </Card>

              <Card className="hover:shadow-lg transition-shadow cursor-pointer">
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <span>📋</span>
                    <span>Riwayat Transaksi</span>
                  </CardTitle>
                  <CardDescription>
                    Lihat semua transaksi kelas
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button 
                    className="w-full" 
                    variant="outline"
                    onClick={() => setActiveTab('transactions')}
                  >
                    Lihat Riwayat
                  </Button>
                </CardContent>
              </Card>

              <Card className="hover:shadow-lg transition-shadow cursor-pointer">
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <span>📊</span>
                    <span>Laporan Kelas</span>
                  </CardTitle>
                  <CardDescription>
                    Download laporan tabungan kelas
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
            {dashboardData.monthly_class_savings.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>📈 Grafik Tabungan Kelas Bulanan</CardTitle>
                  <CardDescription>
                    Perkembangan total tabungan kelas dari bulan ke bulan
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {dashboardData.monthly_class_savings.map((data, index) => (
                      <div key={index} className="flex items-center space-x-4">
                        <div className="w-20 text-sm font-medium">{data.month}</div>
                        <div className="flex-1 bg-gray-200 rounded-full h-3">
                          <div 
                            className="bg-gradient-to-r from-green-500 to-blue-500 h-3 rounded-full"
                            style={{
                              width: `${Math.max((data.amount / Math.max(...dashboardData.monthly_class_savings.map(d => d.amount))) * 100, 5)}%`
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
                💡 <strong>Tips:</strong> Pada tab ini Anda dapat melihat semua transaksi siswa di kelas Anda dan mengelolanya.
              </AlertDescription>
            </Alert>
            
            <Card>
              <CardHeader>
                <CardTitle>📋 Riwayat Transaksi Kelas</CardTitle>
                <CardDescription>
                  Transaksi tabungan siswa di {dashboardData.class_info.name}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-center py-8">
                  <div className="text-4xl mb-4">⚙️</div>
                  <p className="text-gray-500">Fitur ini sedang dalam pengembangan</p>
                  <p className="text-sm text-gray-400 mt-2">
                    Akan menampilkan daftar lengkap transaksi dengan filter dan pencarian
                  </p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Students Tab */}
          <TabsContent value="students" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>👥 Data Siswa Kelas</CardTitle>
                <CardDescription>
                  Daftar siswa di {dashboardData.class_info.name} beserta informasi tabungan
                </CardDescription>
              </CardHeader>
              <CardContent>
                {students.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {students.map((student: Student) => (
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
                            <span className="font-semibold text-green-600">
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

          {/* Hopes Tab */}
          <TabsContent value="hopes" className="space-y-6">
            <Alert>
              <AlertDescription>
                🌟 <strong>Fitur Harapanku:</strong> Di sini Anda dapat melihat dan mengelola harapan-harapan siswa sebagai motivasi menabung.
              </AlertDescription>
            </Alert>
            
            <Card>
              <CardHeader>
                <CardTitle>🌟 Harapan Siswa Kelas</CardTitle>
                <CardDescription>
                  Daftar harapan dan cita-cita siswa dari tabungan mereka
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-center py-8">
                  <div className="text-4xl mb-4">⚙️</div>
                  <p className="text-gray-500">Fitur ini sedang dalam pengembangan</p>
                  <p className="text-sm text-gray-400 mt-2">
                    Akan menampilkan harapan siswa dan membantu memotivasi mereka menabung
                  </p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
};

export default WaliKelasDashboard;