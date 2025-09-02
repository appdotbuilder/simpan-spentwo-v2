import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';

// Import type-only schemas
import type { LoginInput } from '../../../server/src/schema';

interface LoginPageProps {
  onLogin: (data: LoginInput) => Promise<void>;
  onNavigate: (page: 'home' | 'login' | 'dashboard') => void;
  isLoading: boolean;
}

const LoginPage = ({ onLogin, onNavigate, isLoading }: LoginPageProps) => {
  const [formData, setFormData] = useState<LoginInput>({
    username: '',
    password: ''
  });
  const [error, setError] = useState<string>('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    
    try {
      await onLogin(formData);
    } catch (error) {
      console.error('Login error:', error);
      setError('Username atau password salah. Silakan coba lagi.');
    }
  };

  const handleInputChange = (field: keyof LoginInput) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData((prev: LoginInput) => ({
      ...prev,
      [field]: e.target.value
    }));
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        {/* Header */}
        <div className="text-center mb-8">
          <button
            onClick={() => onNavigate('home')}
            className="inline-flex items-center space-x-3 mb-6 text-gray-600 hover:text-gray-900 transition-colors"
          >
            <div className="w-10 h-10 bg-gradient-to-r from-green-500 to-blue-500 rounded-lg flex items-center justify-center">
              <span className="text-white font-bold text-lg">💰</span>
            </div>
            <div className="text-left">
              <h1 className="text-xl font-bold text-gray-900">Simpan Spentwo v.2</h1>
              <p className="text-sm text-gray-600">Platform Menabung Siswa SMP</p>
            </div>
          </button>
        </div>

        <Card className="shadow-lg border-0">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl font-bold text-gray-900">
              Masuk ke Akun Anda 🔐
            </CardTitle>
            <CardDescription>
              Gunakan username dan password yang telah diberikan oleh administrator
            </CardDescription>
          </CardHeader>

          <form onSubmit={handleSubmit}>
            <CardContent className="space-y-4">
              {error && (
                <Alert className="border-red-200 bg-red-50">
                  <AlertDescription className="text-red-800">
                    {error}
                  </AlertDescription>
                </Alert>
              )}

              <div className="space-y-2">
                <Label htmlFor="username" className="text-sm font-medium text-gray-700">
                  Username
                </Label>
                <Input
                  id="username"
                  type="text"
                  placeholder="Masukkan username Anda"
                  value={formData.username}
                  onChange={handleInputChange('username')}
                  disabled={isLoading}
                  className="h-11"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="password" className="text-sm font-medium text-gray-700">
                  Password
                </Label>
                <Input
                  id="password"
                  type="password"
                  placeholder="Masukkan password Anda"
                  value={formData.password}
                  onChange={handleInputChange('password')}
                  disabled={isLoading}
                  className="h-11"
                  required
                />
              </div>

              {/* Demo Credentials Info */}
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                <h4 className="text-sm font-semibold text-blue-900 mb-2">
                  🔑 Contoh Akses Demo:
                </h4>
                <div className="space-y-1 text-xs text-blue-800">
                  <p><strong>Super Admin:</strong> superadmin / password123</p>
                  <p><strong>Wali Kelas:</strong> wali_kelas / password123</p>
                  <p><strong>Siswa:</strong> siswa / password123</p>
                  <p><strong>Admin Bank:</strong> admin_bank / password123</p>
                  <p><strong>Admin Sekolah:</strong> admin_sekolah / password123</p>
                </div>
              </div>
            </CardContent>

            <CardFooter className="space-y-4">
              <Button
                type="submit"
                className="w-full h-11 bg-blue-600 hover:bg-blue-700 text-white font-medium"
                disabled={isLoading || !formData.username || !formData.password}
              >
                {isLoading ? (
                  <div className="flex items-center space-x-2">
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span>Memverifikasi...</span>
                  </div>
                ) : (
                  '🚀 Masuk Sekarang'
                )}
              </Button>

              <div className="text-center">
                <button
                  type="button"
                  onClick={() => onNavigate('home')}
                  className="text-sm text-gray-600 hover:text-gray-900 underline"
                >
                  ← Kembali ke Beranda
                </button>
              </div>
            </CardFooter>
          </form>
        </Card>

        {/* Role Information */}
        <Card className="mt-6 bg-gray-50 border-gray-200">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">👥 Peran dalam Sistem</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-start space-x-3">
              <span className="text-purple-600 font-semibold min-w-fit">Super Admin:</span>
              <span className="text-gray-700">Mengelola seluruh data master dan sistem</span>
            </div>
            <div className="flex items-start space-x-3">
              <span className="text-green-600 font-semibold min-w-fit">Wali Kelas:</span>
              <span className="text-gray-700">Mengelola data dan transaksi kelas yang dibimbing</span>
            </div>
            <div className="flex items-start space-x-3">
              <span className="text-blue-600 font-semibold min-w-fit">Siswa:</span>
              <span className="text-gray-700">Melihat tabungan dan mengelola harapan pribadi</span>
            </div>
            <div className="flex items-start space-x-3">
              <span className="text-orange-600 font-semibold min-w-fit">Admin Bank:</span>
              <span className="text-gray-700">Memverifikasi setoran dan mengelola dana</span>
            </div>
            <div className="flex items-start space-x-3">
              <span className="text-teal-600 font-semibold min-w-fit">Admin Sekolah:</span>
              <span className="text-gray-700">Mengelola transaksi dan verifikasi setoran sekolah</span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default LoginPage;