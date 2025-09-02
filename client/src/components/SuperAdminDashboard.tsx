import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { trpc } from '@/utils/trpc';

// Import type-only schemas
import type { User, SuperAdminDashboard as SuperAdminDashboardType, LeaderboardResponse } from '../../../server/src/schema';

interface SuperAdminDashboardProps {
  user: User;
  onLogout: () => void;
  onNavigate: (page: 'home' | 'login' | 'dashboard') => void;
}

const SuperAdminDashboard = ({ user, onLogout }: SuperAdminDashboardProps) => {
  const [dashboardData, setDashboardData] = useState<SuperAdminDashboardType | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');

  const loadDashboardData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [dashData, leaderData] = await Promise.all([
        trpc.getSuperAdminDashboard.query(),
        trpc.getLeaderboard.query()
      ]);
      
      setDashboardData(dashData);
      setLeaderboard(leaderData);
    } catch (error) {
      console.error('Failed to load dashboard data:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">Memuat dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-gradient-to-r from-purple-500 to-pink-500 rounded-lg flex items-center justify-center">
                <span className="text-white font-bold text-lg">👑</span>
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Super Admin Dashboard</h1>
                <p className="text-sm text-gray-600">Kelola seluruh sistem tabungan</p>
              </div>
            </div>
            
            <div className="flex items-center space-x-4">
              <Badge variant="secondary" className="bg-purple-100 text-purple-800">
                {user.role.replace('_', ' ').toUpperCase()}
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
            <TabsTrigger value="management">⚙️ Manajemen</TabsTrigger>
            <TabsTrigger value="transactions">💰 Transaksi</TabsTrigger>
            <TabsTrigger value="leaderboard">🏆 Leaderboard</TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-6">
            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total Sekolah</CardTitle>
                  <div className="text-2xl">🏫</div>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">
                    {dashboardData?.total_schools || 0}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Sekolah terdaftar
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
                    Guru terdaftar
                  </p>
                </CardContent>
              </Card>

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
            </div>

            {/* Pending Transactions Alert */}
            {dashboardData && dashboardData.pending_transactions > 0 && (
              <Alert className="border-yellow-200 bg-yellow-50">
                <AlertDescription className="text-yellow-800">
                  ⚠️ Ada <strong>{dashboardData.pending_transactions}</strong> transaksi yang menunggu verifikasi
                </AlertDescription>
              </Alert>
            )}

            {/* Monthly Savings Chart */}
            {dashboardData?.monthly_savings && dashboardData.monthly_savings.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>📈 Grafik Tabungan Bulanan</CardTitle>
                  <CardDescription>
                    Total tabungan yang terkumpul per bulan
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {dashboardData.monthly_savings.map((data, index) => (
                      <div key={index} className="flex items-center space-x-4">
                        <div className="w-20 text-sm font-medium">{data.month}</div>
                        <div className="flex-1 bg-gray-200 rounded-full h-3">
                          <div 
                            className="bg-gradient-to-r from-green-500 to-blue-500 h-3 rounded-full"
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

          {/* Management Tab */}
          <TabsContent value="management" className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <Card className="hover:shadow-lg transition-shadow cursor-pointer">
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <span>🏫</span>
                    <span>Data Sekolah</span>
                  </CardTitle>
                  <CardDescription>
                    Kelola informasi sekolah yang terdaftar
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button className="w-full">
                    Kelola Sekolah
                  </Button>
                </CardContent>
              </Card>

              <Card className="hover:shadow-lg transition-shadow cursor-pointer">
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <span>👨‍🏫</span>
                    <span>Data Guru</span>
                  </CardTitle>
                  <CardDescription>
                    Kelola data guru dan wali kelas
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button className="w-full">
                    Kelola Guru
                  </Button>
                </CardContent>
              </Card>

              <Card className="hover:shadow-lg transition-shadow cursor-pointer">
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <span>🏛️</span>
                    <span>Data Kelas</span>
                  </CardTitle>
                  <CardDescription>
                    Kelola kelas dan penugasan wali kelas
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button className="w-full">
                    Kelola Kelas
                  </Button>
                </CardContent>
              </Card>

              <Card className="hover:shadow-lg transition-shadow cursor-pointer">
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <span>👥</span>
                    <span>Data Siswa</span>
                  </CardTitle>
                  <CardDescription>
                    Kelola data siswa dan tabungan mereka
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button className="w-full">
                    Kelola Siswa
                  </Button>
                </CardContent>
              </Card>

              <Card className="hover:shadow-lg transition-shadow cursor-pointer">
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <span>🔐</span>
                    <span>Manajemen User</span>
                  </CardTitle>
                  <CardDescription>
                    Kelola akun pengguna dan akses sistem
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button className="w-full">
                    Kelola User
                  </Button>
                </CardContent>
              </Card>

              <Card className="hover:shadow-lg transition-shadow cursor-pointer">
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <span>🔄</span>
                    <span>Reset Password</span>
                  </CardTitle>
                  <CardDescription>
                    Reset password untuk semua pengguna
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button className="w-full" variant="outline">
                    Reset Password
                  </Button>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Transactions Tab */}
          <TabsContent value="transactions" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <span>💰</span>
                    <span>Input Transaksi Baru</span>
                  </CardTitle>
                  <CardDescription>
                    Tambah transaksi tabungan siswa
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button className="w-full bg-green-600 hover:bg-green-700">
                    + Tambah Transaksi
                  </Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <span>📋</span>
                    <span>Riwayat Transaksi</span>
                  </CardTitle>
                  <CardDescription>
                    Lihat dan kelola semua transaksi
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button className="w-full" variant="outline">
                    Lihat Riwayat
                  </Button>
                </CardContent>
              </Card>
            </div>

            <Alert>
              <AlertDescription>
                ℹ️ <strong>Catatan:</strong> Sebagai Super Admin, Anda dapat mengelola seluruh transaksi dari semua sekolah.
              </AlertDescription>
            </Alert>
          </TabsContent>

          {/* Leaderboard Tab */}
          <TabsContent value="leaderboard" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Top Students */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <span>👑</span>
                    <span>Siswa Penabung Terbaik</span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {leaderboard?.top_students.length ? (
                    <div className="space-y-3">
                      {leaderboard.top_students.slice(0, 10).map((entry, index) => (
                        <div key={entry.student.id} className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                          <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm
                            ${index === 0 ? 'bg-yellow-100 text-yellow-800' : 
                              index === 1 ? 'bg-gray-100 text-gray-800' :
                              index === 2 ? 'bg-orange-100 text-orange-800' :
                              'bg-blue-100 text-blue-800'}`}>
                            #{index + 1}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-semibold text-gray-900 truncate">{entry.student.name}</p>
                            <div className="flex space-x-4 text-sm text-gray-500">
                              <span>💰 Rp {entry.total_savings.toLocaleString('id-ID')}</span>
                              <span>📊 {entry.transaction_count}x</span>
                              {entry.savings_streak > 0 && (
                                <Badge variant="secondary" className="bg-orange-100 text-orange-800">
                                  🔥 {entry.savings_streak}
                                </Badge>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-center text-gray-500 py-8">
                      Belum ada data penabung 📊
                    </p>
                  )}
                </CardContent>
              </Card>

              {/* Top Classes */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <span>🏅</span>
                    <span>Kelas Teraktif</span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {leaderboard?.top_classes.length ? (
                    <div className="space-y-3">
                      {leaderboard.top_classes.slice(0, 10).map((entry, index) => (
                        <div key={entry.class.id} className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                          <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm
                            ${index === 0 ? 'bg-yellow-100 text-yellow-800' : 
                              index === 1 ? 'bg-gray-100 text-gray-800' :
                              index === 2 ? 'bg-orange-100 text-orange-800' :
                              'bg-blue-100 text-blue-800'}`}>
                            #{index + 1}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-semibold text-gray-900">{entry.class.name}</p>
                            <div className="flex space-x-4 text-sm text-gray-500">
                              <span>💰 Rp {entry.total_savings.toLocaleString('id-ID')}</span>
                              <span>👥 {entry.active_students} siswa</span>
                              <span>📈 Rp {entry.avg_savings_per_student.toLocaleString('id-ID')}/siswa</span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-center text-gray-500 py-8">
                      Belum ada data kelas 📊
                    </p>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
};

export default SuperAdminDashboard;