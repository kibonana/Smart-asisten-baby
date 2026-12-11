import React, { useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Crosshair,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  MapPin,
  Store,
  Tag,
  User,
  UserCheck,
} from 'lucide-react';
import {
  DEFAULT_BUSINESS_CATEGORIES,
  INDONESIA_PROVINCES,
} from '../constants/categories';
import { registerFreeStoreAccount, toFriendlyAuthError } from '../services/authService';
import { dataRepository } from '../services/dataRepository';
import type { BusinessCategoryRecord, StorePublicInfo } from '../types';

interface StoreRegistrationFormProps {
  isOnline: boolean;
  onSuccess?: (store: StorePublicInfo, token: string) => void;
  onRegistered?: (store: StorePublicInfo, token: string) => void;
  onCancel?: () => void;
}

export const StoreRegistrationForm: React.FC<StoreRegistrationFormProps> = ({
  isOnline,
  onSuccess,
  onRegistered,
  onCancel,
}) => {
  const [categories, setCategories] = useState<BusinessCategoryRecord[]>(
    DEFAULT_BUSINESS_CATEGORIES
  );
  const [name, setName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [address, setAddress] = useState('');
  const [province, setProvince] = useState(INDONESIA_PROVINCES[5] || 'DKI Jakarta');
  const [city, setCity] = useState('');
  const [businessCategory, setBusinessCategory] = useState(
    DEFAULT_BUSINESS_CATEGORIES[0]?.name || 'Minimarket'
  );
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [latInput, setLatInput] = useState('');
  const [lngInput, setLngInput] = useState('');
  const [locatingGps, setLocatingGps] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let active = true;
    dataRepository
      .listBusinessCategories()
      .then((list) => {
        if (active && list.length > 0) {
          setCategories(list);
          setBusinessCategory((prev) =>
            list.some((item) => item.name === prev) ? prev : list[0].name
          );
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const parsedLat = Number(latInput.trim());
  const parsedLng = Number(lngInput.trim());
  const hasValidCoords =
    latInput.trim() !== '' &&
    lngInput.trim() !== '' &&
    Number.isFinite(parsedLat) &&
    Number.isFinite(parsedLng) &&
    parsedLat >= -90 &&
    parsedLat <= 90 &&
    parsedLng >= -180 &&
    parsedLng <= 180;

  const handleGetCurrentLocation = () => {
    setGpsStatus(null);
    setErrorMsg('');
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatus({
        type: 'err',
        text: 'Browser tidak mendukung GPS. Masukkan koordinat Latitude & Longitude secara manual.',
      });
      return;
    }

    setLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocatingGps(false);
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setLatInput(String(lat));
        setLngInput(String(lng));
        setGpsStatus({
          type: 'ok',
          text: `Lokasi GPS berhasil diambil (${lat}, ${lng}).`,
        });
      },
      (err) => {
        setLocatingGps(false);
        const msg =
          err.code === err.PERMISSION_DENIED
            ? 'Izin lokasi ditolak. Aktifkan izin lokasi browser atau isi koordinat secara manual.'
            : 'Gagal mengambil lokasi GPS saat ini. Coba lagi atau isi koordinat secara manual.';
        setGpsStatus({ type: 'err', text: msg });
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 10000 }
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!name.trim() || !ownerName.trim() || !address.trim() || !province.trim() || !city.trim()) {
      setErrorMsg('Nama Toko, Nama Owner, Alamat, Provinsi, dan Kota wajib diisi.');
      return;
    }
    if (userId.trim().length < 3) {
      setErrorMsg('User ID minimal 3 karakter.');
      return;
    }
    if (password.length < 4) {
      setErrorMsg('Password minimal 4 karakter.');
      return;
    }
    if (!hasValidCoords) {
      setErrorMsg(
        'Koordinat lokasi toko wajib diisi (gunakan tombol GPS atau isi Latitude & Longitude).'
      );
      return;
    }

    setSubmitting(true);
    try {
      const { store, token } = await registerFreeStoreAccount({
        name: name.trim(),
        ownerName: ownerName.trim(),
        address: address.trim(),
        province: province.trim(),
        city: city.trim(),
        businessCategory: businessCategory.trim() || 'Minimarket',
        userId: userId.trim(),
        password,
        latitude: parsedLat,
        longitude: parsedLng,
        isOnline,
      });
      onSuccess?.(store, token);
      onRegistered?.(store, token);
    } catch (err) {
      setErrorMsg(toFriendlyAuthError(err, 'Gagal mendaftarkan toko. Periksa data Anda.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="rounded-2xl bg-[#ECFDF5] border border-emerald-200 px-4 py-3 text-xs sm:text-sm text-emerald-900 font-medium flex items-center gap-2.5">
        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
        <span>Pendaftaran Toko Duluin 100% GRATIS tanpa biaya langganan.</span>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm font-medium"
        >
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label htmlFor="reg-store-name" className="block text-xs font-extrabold text-[#1E293B] mb-1.5">
            Nama Toko
          </label>
          <div className="relative">
            <Store className="w-4 h-4 text-[#0284C7] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="reg-store-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Toko Maju Jaya"
              maxLength={120}
              required
              className="w-full min-h-[46px] pl-10 pr-4 py-2 rounded-2xl bg-[#F8FAFC] border border-sky-200 text-sm text-[#1E293B] focus:border-[#38BDF8] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="reg-owner-name" className="block text-xs font-extrabold text-[#1E293B] mb-1.5">
            Nama Owner
          </label>
          <div className="relative">
            <UserCheck className="w-4 h-4 text-[#059669] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="reg-owner-name"
              type="text"
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              placeholder="Contoh: Budi Santoso"
              maxLength={120}
              required
              className="w-full min-h-[46px] pl-10 pr-4 py-2 rounded-2xl bg-[#F8FAFC] border border-sky-200 text-sm text-[#1E293B] focus:border-[#38BDF8] focus:bg-white focus:outline-none"
            />
          </div>
        </div>
      </div>

      <div>
        <label htmlFor="reg-store-address" className="block text-xs font-extrabold text-[#1E293B] mb-1.5">
          Alamat Lengkap Toko
        </label>
        <div className="relative">
          <MapPin className="w-4 h-4 text-[#0284C7] absolute left-3.5 top-3.5 pointer-events-none" />
          <textarea
            id="reg-store-address"
            rows={2}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Contoh: Jl. Merdeka No. 45, Kec. Coblong"
            maxLength={300}
            required
            className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-[#F8FAFC] border border-sky-200 text-sm text-[#1E293B] focus:border-[#38BDF8] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div>
          <label htmlFor="reg-province" className="block text-xs font-extrabold text-[#1E293B] mb-1.5">
            Provinsi
          </label>
          <select
            id="reg-province"
            value={province}
            onChange={(e) => setProvince(e.target.value)}
            className="w-full min-h-[46px] px-3.5 py-2 rounded-2xl bg-[#F8FAFC] border border-sky-200 text-sm text-[#1E293B] focus:border-[#38BDF8] focus:bg-white focus:outline-none"
          >
            {INDONESIA_PROVINCES.map((prov) => (
              <option key={prov} value={prov}>
                {prov}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="reg-city" className="block text-xs font-extrabold text-[#1E293B] mb-1.5">
            Kota / Kabupaten
          </label>
          <div className="relative">
            <Building2 className="w-4 h-4 text-[#0284C7] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="reg-city"
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Contoh: Bandung"
              maxLength={80}
              required
              className="w-full min-h-[46px] pl-10 pr-3.5 py-2 rounded-2xl bg-[#F8FAFC] border border-sky-200 text-sm text-[#1E293B] focus:border-[#38BDF8] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="reg-category" className="block text-xs font-extrabold text-[#1E293B] mb-1.5">
            Kategori Toko
          </label>
          <div className="relative">
            <Tag className="w-4 h-4 text-[#0284C7] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              id="reg-category"
              value={businessCategory}
              onChange={(e) => setBusinessCategory(e.target.value)}
              className="w-full min-h-[46px] pl-10 pr-3.5 py-2 rounded-2xl bg-[#F8FAFC] border border-sky-200 text-sm text-[#1E293B] focus:border-[#38BDF8] focus:bg-white focus:outline-none"
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.name}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Koordinat Lokasi Toko (GPS + Manual Fallback) */}
      <div className="rounded-2xl bg-[#F0F9FF] border border-sky-200 p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div>
            <p className="text-xs sm:text-sm font-extrabold text-[#1E293B]">
              Koordinat Lokasi Toko
            </p>
            <p className="text-[11px] sm:text-xs text-[#475569]">
              Diperlukan agar konsumen bisa menemukan toko Anda pada fitur Cari Toko Terdekat.
            </p>
          </div>
          <button
            type="button"
            disabled={locatingGps}
            onClick={handleGetCurrentLocation}
            className="min-h-[42px] px-4 py-2 rounded-full bg-white hover:bg-sky-50 border border-sky-300 text-[#0369A1] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 shrink-0 shadow-xs"
          >
            {locatingGps ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Crosshair className="w-4 h-4" />
            )}
            <span>{locatingGps ? 'Mengambil GPS...' : 'Ambil Lokasi Saat Ini (GPS)'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="reg-lat" className="block text-[11px] font-bold text-[#475569] mb-1">
              Latitude
            </label>
            <input
              id="reg-lat"
              type="number"
              step="any"
              value={latInput}
              onChange={(e) => setLatInput(e.target.value)}
              placeholder="-6.208763"
              required
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-sky-200 font-mono text-xs sm:text-sm text-[#1E293B] focus:border-[#38BDF8] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="reg-lng" className="block text-[11px] font-bold text-[#475569] mb-1">
              Longitude
            </label>
            <input
              id="reg-lng"
              type="number"
              step="any"
              value={lngInput}
              onChange={(e) => setLngInput(e.target.value)}
              placeholder="106.845599"
              required
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-sky-200 font-mono text-xs sm:text-sm text-[#1E293B] focus:border-[#38BDF8] focus:outline-none"
            />
          </div>
        </div>

        {gpsStatus && (
          <p
            className={`text-xs font-semibold ${
              gpsStatus.type === 'ok' ? 'text-emerald-700' : 'text-amber-800'
            }`}
          >
            {gpsStatus.text}
          </p>
        )}
      </div>

      {/* Kredensial Login Toko */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label htmlFor="reg-userid" className="block text-xs font-extrabold text-[#1E293B] mb-1.5">
            User ID Owner / Toko
          </label>
          <div className="relative">
            <User className="w-4 h-4 text-[#0284C7] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="reg-userid"
              type="text"
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              placeholder="Contoh: majujaya01"
              autoComplete="off"
              autoCapitalize="none"
              maxLength={60}
              required
              className="w-full min-h-[46px] pl-10 pr-4 py-2 rounded-2xl bg-[#F8FAFC] border border-sky-200 text-sm text-[#1E293B] focus:border-[#38BDF8] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="reg-password" className="block text-xs font-extrabold text-[#1E293B] mb-1.5">
            Password Login
          </label>
          <div className="relative">
            <Lock className="w-4 h-4 text-[#059669] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="reg-password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 4 karakter"
              autoComplete="new-password"
              maxLength={100}
              required
              className="w-full min-h-[46px] pl-10 pr-11 py-2 rounded-2xl bg-[#F8FAFC] border border-sky-200 text-sm text-[#1E293B] focus:border-[#38BDF8] focus:bg-white focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
              className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full hover:bg-sky-100 flex items-center justify-center text-[#475569] cursor-pointer"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-2">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[48px] px-5 py-2.5 rounded-full bg-white hover:bg-slate-50 border border-slate-200 text-[#475569] font-bold text-sm cursor-pointer"
          >
            Batal
          </button>
        )}
        <button
          type="submit"
          disabled={submitting}
          className="flex-1 min-h-[50px] px-6 py-3 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] border border-sky-300 text-[#0F172A] font-display font-extrabold text-sm sm:text-base inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shadow-[0_10px_24px_rgba(56,189,248,0.24)] btn-pastel-spring"
        >
          {submitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Mendaftarkan Toko...</span>
            </>
          ) : (
            <>
              <Store className="w-4 h-4" />
              <span>Daftarkan Toko Gratis</span>
            </>
          )}
        </button>
      </div>
    </form>
  );
};
