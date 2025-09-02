import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { trpc } from '@/utils/trpc';

// Import type-only schemas
import type { 
  User, 
  AdminBankDashboard as AdminBankDashboardType,
  BankDeposit,
  SavingsTransaction
} from '../../../server/src/schema';

interface AdminBankDashboardProps {
  user: User;
  onLogout: () => void;
  onNavigate: (page: 'home' | 'login' | 'dashboard') => void;
}

const AdminBankDashboard = ({ user, onLogout }: AdminBankDashboardProps) => {
  const [dashboardData, setDashboardData] = useState<AdminBankDashboardType | null>(null);
  const [pendingTransactions, setPendingTransactions] = useState<SavingsTransaction[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [selectedDeposit, setSelectedDeposit] = useState<BankDeposit | null>(null);
  const [isVerifyingDeposit, setIsVerifyingDeposit] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');

  const loadDashboardData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [dashData, transactions] = await Promise.all([
        trpc.getAdminBankDashboard.query(),
        trpc.getSavingsTransactions.query({ status: 'verified_sekolah' })
      ]);
      
      setDashboardData(dashData);
      setPendingTransactions(transactions);
    } catch (error) {
      console.error('Failed to load dashboard data:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const handleVerifyDeposit = async (depositId: number, action: 'approve' | 'reject') => {
    try {
      await trpc.verifyBankDepositByBank.mutate({
        depositId,
        verifiedBy: user.id,
        action,
        rejectionReason: action === 'reject' ? rejectionReason : undefined
      });
      
      setIsVerifyingDeposit(false);
      setSelectedDeposit(null);
      setRejectionReason('');
      loadDashboardData(); // Refresh data
    } catch (error) {
      console.error('Failed to verify deposit:', error);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-orange-50 to-red-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-orange-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">Memuat dashboard admin bank...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 to-red-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-gradient-to-r from-orange-500 to-red-500 rounded-lg flex items-center justify-center">
                <span className="text-white font-bold text-lg">🏦</span>
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Dashboard Admin Bank</h1>
                <p className="text-sm text-gray-600">Kelola verifikasi dan dana tabungan</p>
              </div>
            </div>
            
            <div className="flex items-center space-x-4">
              <Badge variant="secondary" className="bg-orange-100 text-orange-800">
                ADMIN BANK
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
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="overview">📊 Ringkasan</TabsTrigger>
            <TabsTrigger value="verification">✅ Verifikasi</TabsTrigger>
            <TabsTrigger value="reports">📋 Laporan</TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-6">
            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total Dana Dikelola</CardTitle>
                  <div className="text-2xl">💰</div>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">
                    Rp {(dashboardData?.total_managed_savings || 0).toLocaleString('id-ID')}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Dana tabungan siswa
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Menunggu Verifikasi</CardTitle>
                  <div className="text-2xl">⏰</div>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">
                    {dashboardData?.pending_verifications || 0}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Setoran dari sekolah
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Setoran Bulan Ini</CardTitle>
                  <div className="text-2xl">📈</div>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">
                    {dashboardData?.recent_deposits?.length || 0}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Transaksi setoran
                  </p>
                </CardContent>
              </Card>
            </div>

            {/* Urgent Actions */}
            {dashboardData && dashboardData.pending_verifications > 0 && (
              <Alert className="border-orange-200 bg-orange-50">
                <AlertDescription className="text-orange-800">
                  ⚠️ Ada <strong>{dashboardData.pending_verifications}</strong> setoran yang menunggu verifikasi Anda.
                  <Button 
                    variant="link" 
                    className="p-0 ml-2 text-orange-800 underline"
                    onClick={() => setActiveTab('verification')}
                  >
                    Lihat sekarang →
                  </Button>
                </AlertDescription>
              </Alert>
            )}

            {/* Recent Deposits */}
            <Card>
              <CardHeader>
                <CardTitle>📋 Setoran Terbaru</CardTitle>
                <CardDescription>
                  Riwayat setoran dari sekolah-sekolah
                </CardDescription>
              </CardHeader>
              <CardContent>
                {dashboardData?.recent_deposits && dashboardData.recent_deposits.length > 0 ? (
                  <div className="space-y-3">
                    {dashboardData.recent_deposits.slice(0, 5).map((deposit: BankDeposit) => (
                      <div key={deposit.id} className="flex items-center justify-between p-4 border rounded-lg">
                        <div className="space-y-1">
                          <div className="flex items-center space-x-2">
                            <p className="font-semibold">
                              Rp {deposit.total_amount.toLocaleString('id-ID')}
                            </p>
                            <Badge 
                              variant={
                                deposit.status === 'verified' ? 'default' :
                                deposit.status === 'pending_bank' ? 'secondary' :
                                deposit.status === 'rejected' ? 'destructive' :
                                'outline'
                              }
                              className={
                                deposit.status === 'verified' ? 'bg-green-100 text-green-800' :
                                deposit.status === 'pending_bank' ? 'bg-yellow-100 text-yellow-800' :
                                deposit.status === 'rejected' ? 'bg-red-100 text-red-800' :
                                'bg-gray-100 text-gray-800'
                              }
                            >
                              {deposit.status === 'verified' ? 'Terverifikasi' :
                               deposit.status === 'pending_bank' ? 'Menunggu Verifikasi' :
                               deposit.status === 'rejected' ? 'Ditolak' :
                               deposit.status}
                            </Badge>
                          </div>
                          <p className="text-sm text-gray-500">
                            {new Date(deposit.deposit_date).toLocaleDateString('id-ID')}
                          </p>
                          {deposit.notes && (
                            <p className="text-sm text-gray-600">
                              💬 {deposit.notes}
                            </p>
                          )}
                        </div>
                        <div className="text-right">
                          <p className="text-sm text-gray-500">
                            ID: {deposit.id}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <div className="text-4xl mb-4">📊</div>
                    <p className="text-gray-500">Belum ada setoran</p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Monthly Deposits Chart */}
            {dashboardData?.monthly_deposits && dashboardData.monthly_deposits.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>📈 Grafik Setoran Bulanan</CardTitle>
                  <CardDescription>
                    Total setoran yang diterima per bulan
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {dashboardData.monthly_deposits.map((data, index) => (
                      <div key={index} className="flex items-center space-x-4">
                        <div className="w-20 text-sm font-medium">{data.month}</div>
                        <div className="flex-1 bg-gray-200 rounded-full h-3">
                          <div 
                            className="bg-gradient-to-r from-orange-500 to-red-500 h-3 rounded-full"
                            style={{
                              width: `${Math.max((data.amount / Math.max(...dashboardData.monthly_deposits.map(d => d.amount))) * 100, 5)}%`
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

          {/* Verification Tab */}
          <TabsContent value="verification" className="space-y-6">
            <Alert>
              <AlertDescription>
                ✅ <strong>Verifikasi Setoran:</strong> Periksa dan verifikasi setoran yang sudah disetujui oleh sekolah.
              </AlertDescription>
            </Alert>

            {/* Pending Deposits */}
            <Card>
              <CardHeader>
                <CardTitle>⏰ Setoran Menunggu Verifikasi</CardTitle>
                <CardDescription>
                  Setoran yang sudah diverifikasi sekolah dan menunggu verifikasi bank
                </CardDescription>
              </CardHeader>
              <CardContent>
                {dashboardData?.recent_deposits?.filter(deposit => deposit.status === 'pending_bank').length ? (
                  <div className="space-y-4">
                    {dashboardData.recent_deposits
                      .filter((deposit: BankDeposit) => deposit.status === 'pending_bank')
                      .map((deposit: BankDeposit) => (
                        <div key={deposit.id} className="border rounded-lg p-4 space-y-3">
                          <div className="flex items-start justify-between">
                            <div className="space-y-2">
                              <div className="flex items-center space-x-2">
                                <h4 className="font-semibold text-lg">
                                  Rp {deposit.total_amount.toLocaleString('id-ID')}
                                </h4>
                                <Badge className="bg-yellow-100 text-yellow-800">
                                  Menunggu Verifikasi
                                </Badge>
                              </div>
                              <p className="text-sm text-gray-600">
                                📅 Tanggal setoran: {new Date(deposit.deposit_date).toLocaleDateString('id-ID')}
                              </p>
                              <p className="text-sm text-gray-600">
                                🏫 ID Sekolah: {deposit.school_id}
                              </p>
                              {deposit.notes && (
                                <p className="text-sm text-gray-600">
                                  💬 Catatan: {deposit.notes}
                                </p>
                              )}
                              <p className="text-xs text-gray-500">
                                ID Verifikator Sekolah: {deposit.verified_by_sekolah || '-'}
                              </p>
                            </div>
                            <div className="space-x-2">
                              <Button
                                size="sm"
                                className="bg-green-600 hover:bg-green-700"
                                onClick={() => handleVerifyDeposit(deposit.id, 'approve')}
                              >
                                ✅ Setujui
                              </Button>
                              <Button
                                size="sm"
                                variant="destructive"
                                onClick={() => {
                                  setSelectedDeposit(deposit);
                                  setIsVerifyingDeposit(true);
                                }}
                              >
                                ❌ Tolak
                              </Button>
                            </div>
                          </div>
                        </div>
                      ))}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <div className="text-4xl mb-4">✅</div>
                    <p className="text-gray-500">Tidak ada setoran yang menunggu verifikasi</p>
                    <p className="text-sm text-gray-400 mt-2">
                      Semua setoran sudah diproses
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Rejection Dialog */}
            <Dialog open={isVerifyingDeposit} onOpenChange={setIsVerifyingDeposit}>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>❌ Tolak Setoran</DialogTitle>
                  <DialogDescription>
                    Masukkan alasan penolakan setoran dari sekolah
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  {selectedDeposit && (
                    <div className="p-3 bg-gray-50 rounded-lg">
                      <p className="font-medium">Rp {selectedDeposit.total_amount.toLocaleString('id-ID')}</p>
                      <p className="text-sm text-gray-600">
                        Sekolah ID: {selectedDeposit.school_id} • 
                        {new Date(selectedDeposit.deposit_date).toLocaleDateString('id-ID')}
                      </p>
                    </div>
                  )}
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Alasan Penolakan</label>
                    <Textarea
                      placeholder="Contoh: Jumlah setoran tidak sesuai dengan catatan bank..."
                      value={rejectionReason}
                      onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setRejectionReason(e.target.value)}
                      rows={3}
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button 
                    variant="outline" 
                    onClick={() => {
                      setIsVerifyingDeposit(false);
                      setSelectedDeposit(null);
                      setRejectionReason('');
                    }}
                  >
                    Batal
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={() => selectedDeposit && handleVerifyDeposit(selectedDeposit.id, 'reject')}
                    disabled={!rejectionReason.trim()}
                  >
                    Tolak Setoran
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            {/* Pending Transactions Info */}
            {pendingTransactions.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>📊 Transaksi Siap Verifikasi</CardTitle>
                  <CardDescription>
                    Transaksi yang sudah diverifikasi sekolah dan siap untuk disetorkan
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between p-3 bg-blue-50 rounded-lg">
                      <div>
                        <p className="font-semibold">
                          {pendingTransactions.length} transaksi
                        </p>
                        <p className="text-sm text-gray-600">
                          Total: Rp {pendingTransactions
                            .reduce((sum: number, t: SavingsTransaction) => sum + t.amount, 0)
                            .toLocaleString('id-ID')}
                        </p>
                      </div>
                      <Badge className="bg-blue-100 text-blue-800">
                        Siap Setor
                      </Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Reports Tab */}
          <TabsContent value="reports" className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Card className="hover:shadow-lg transition-shadow cursor-pointer">
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <span>📊</span>
                    <span>Laporan Bulanan</span>
                  </CardTitle>
                  <CardDescription>
                    Download laporan setoran dan verifikasi bulanan
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button className="w-full" variant="outline">
                    Download Laporan Bulanan
                  </Button>
                </CardContent>
              </Card>

              <Card className="hover:shadow-lg transition-shadow cursor-pointer">
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <span>📈</span>
                    <span>Laporan Tahunan</span>
                  </CardTitle>
                  <CardDescription>
                    Download laporan komprehensif tahunan
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button className="w-full" variant="outline">
                    Download Laporan Tahunan
                  </Button>
                </CardContent>
              </Card>

              <Card className="hover:shadow-lg transition-shadow cursor-pointer">
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <span>🏫</span>
                    <span>Laporan Per Sekolah</span>
                  </CardTitle>
                  <CardDescription>
                    Download laporan berdasarkan sekolah
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button className="w-full" variant="outline">
                    Pilih Sekolah
                  </Button>
                </CardContent>
              </Card>

              <Card className="hover:shadow-lg transition-shadow cursor-pointer">
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <span>💰</span>
                    <span>Rekap Dana</span>
                  </CardTitle>
                  <CardDescription>
                    Download rekap total dana yang dikelola
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button className="w-full" variant="outline">
                    Download Rekap
                  </Button>
                </CardContent>
              </Card>
            </div>

            <Alert>
              <AlertDescription>
                📋 <strong>Catatan:</strong> Semua laporan akan berisi data lengkap verifikasi, setoran, dan status dana yang dikelola bank.
              </AlertDescription>
            </Alert>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
};

export default AdminBankDashboard;