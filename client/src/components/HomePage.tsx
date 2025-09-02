import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { trpc } from '@/utils/trpc';

// Import type-only schemas
import type { User, LeaderboardResponse, School } from '../../../server/src/schema';

interface HomePageProps {
  onNavigate: (page: 'home' | 'login' | 'dashboard') => void;
  currentUser: User | null;
}

const HomePage = ({ onNavigate, currentUser }: HomePageProps) => {
  const [leaderboard, setLeaderboard] = useState<LeaderboardResponse | null>(null);
  const [schools, setSchools] = useState<School[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      // Load leaderboard data
      const leaderboardData = await trpc.getLeaderboard.query();
      setLeaderboard(leaderboardData);

      // Load schools data
      const schoolsData = await trpc.getSchools.query();
      setSchools(schoolsData);
    } catch (error) {
      console.error('Failed to load homepage data:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <div className="min-h-screen">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-gradient-to-r from-green-500 to-blue-500 rounded-lg flex items-center justify-center">
                <span className="text-white font-bold text-lg">💰</span>
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Simpan Spentwo v.2</h1>
                <p className="text-sm text-gray-600">Platform Menabung Siswa SMP</p>
              </div>
            </div>
            
            <div className="flex space-x-3">
              {currentUser ? (
                <div className="flex items-center space-x-3">
                  <span className="text-sm text-gray-700">
                    Halo, <span className="font-semibold">{currentUser.username}</span>
                  </span>
                  <Button 
                    onClick={() => onNavigate('dashboard')}
                    className="bg-green-600 hover:bg-green-700 text-white"
                  >
                    Dashboard
                  </Button>
                </div>
              ) : (
                <Button 
                  onClick={() => onNavigate('login')}
                  className="bg-blue-600 hover:bg-blue-700 text-white"
                >
                  Masuk
                </Button>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Hero Section */}
        <section className="text-center mb-12">
          <h2 className="text-4xl font-bold text-gray-900 mb-4">
            Ayo Mulai Menabung! 💪
          </h2>
          <p className="text-xl text-gray-600 mb-6 max-w-3xl mx-auto">
            Wujudkan impianmu dengan menabung secara konsisten. Bergabunglah dengan ribuan siswa SMP 
            yang sudah memulai perjalanan menabung mereka!
          </p>
          <div className="flex justify-center space-x-4">
            {!currentUser && (
              <Button 
                onClick={() => onNavigate('login')}
                size="lg"
                className="bg-green-600 hover:bg-green-700 text-white px-8 py-3 text-lg"
              >
                🚀 Mulai Menabung Sekarang
              </Button>
            )}
          </div>
        </section>

        {/* School Profiles Section */}
        {schools.length > 0 && (
          <section className="mb-12">
            <h3 className="text-2xl font-bold text-gray-900 mb-6 text-center">
              Sekolah Terdaftar 🏫
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {schools.slice(0, 6).map((school: School) => (
                <Card key={school.id} className="hover:shadow-lg transition-shadow">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-lg flex items-center space-x-2">
                      {school.logo_url ? (
                        <img src={school.logo_url} alt={school.name} className="w-8 h-8 rounded" />
                      ) : (
                        <div className="w-8 h-8 bg-blue-500 rounded flex items-center justify-center text-white text-sm font-bold">
                          {school.name.charAt(0)}
                        </div>
                      )}
                      <span className="truncate">{school.name}</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-gray-600 text-sm mb-3">{school.address}</p>
                    {school.description && (
                      <p className="text-gray-500 text-xs line-clamp-3">{school.description}</p>
                    )}
                    {(school.phone || school.email) && (
                      <div className="mt-3 space-y-1">
                        {school.phone && (
                          <p className="text-xs text-gray-500">📞 {school.phone}</p>
                        )}
                        {school.email && (
                          <p className="text-xs text-gray-500">📧 {school.email}</p>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>
        )}

        {/* Leaderboard Section */}
        <section className="mb-12">
          <h3 className="text-2xl font-bold text-gray-900 mb-6 text-center">
            Leaderboard Penabung Teraktif 🏆
          </h3>
          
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
                {isLoading ? (
                  <div className="space-y-3">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="h-16 bg-gray-100 rounded animate-pulse"></div>
                    ))}
                  </div>
                ) : leaderboard?.top_students.length ? (
                  <div className="space-y-3">
                    {leaderboard.top_students.slice(0, 5).map((entry, index) => (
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
                            <span>📊 {entry.transaction_count} transaksi</span>
                            {entry.savings_streak > 0 && (
                              <Badge variant="secondary" className="bg-orange-100 text-orange-800">
                                🔥 {entry.savings_streak} hari berturut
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
                {isLoading ? (
                  <div className="space-y-3">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="h-16 bg-gray-100 rounded animate-pulse"></div>
                    ))}
                  </div>
                ) : leaderboard?.top_classes.length ? (
                  <div className="space-y-3">
                    {leaderboard.top_classes.slice(0, 5).map((entry, index) => (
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
                            <span>👥 {entry.active_students} siswa aktif</span>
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
        </section>

        {/* Motivational Section */}
        <section className="text-center">
          <Card className="bg-gradient-to-r from-green-500 to-blue-500 text-white">
            <CardContent className="py-8">
              <h3 className="text-2xl font-bold mb-4">
                💡 Kenapa Harus Menabung?
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-center">
                <div>
                  <div className="text-4xl mb-2">🎯</div>
                  <h4 className="font-semibold text-lg mb-2">Wujudkan Impian</h4>
                  <p className="text-sm opacity-90">
                    Kumpulkan uang untuk membeli gadget, alat tulis, atau yang kamu inginkan
                  </p>
                </div>
                <div>
                  <div className="text-4xl mb-2">💪</div>
                  <h4 className="font-semibold text-lg mb-2">Bangun Kebiasaan Baik</h4>
                  <p className="text-sm opacity-90">
                    Belajar disiplin dan konsisten dalam mengelola uang sejak dini
                  </p>
                </div>
                <div>
                  <div className="text-4xl mb-2">🏆</div>
                  <h4 className="font-semibold text-lg mb-2">Raih Prestasi</h4>
                  <p className="text-sm opacity-90">
                    Bersaing sehat dengan teman untuk menjadi penabung terbaik
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-gray-900 text-white py-8 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="flex items-center justify-center space-x-3 mb-4">
            <div className="w-8 h-8 bg-gradient-to-r from-green-500 to-blue-500 rounded-lg flex items-center justify-center">
              <span className="text-white font-bold">💰</span>
            </div>
            <h3 className="text-xl font-bold">Simpan Spentwo v.2</h3>
          </div>
          <p className="text-gray-400 mb-4">
            Platform menabung digital untuk siswa SMP Indonesia
          </p>
          <p className="text-sm text-gray-500">
            © 2024 Simpan Spentwo v.2. Semua hak cipta dilindungi.
          </p>
        </div>
      </footer>
    </div>
  );
};

export default HomePage;