import { useEffect, useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import {
  AlertTriangle, Calendar, CreditCard, DollarSign, Loader2, LogOut, Package,
  Plus, Search, Settings, Trash2, Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { rupiah } from '../lib/api';

const statusOptions = ['pending', 'confirmed', 'paid', 'completed', 'cancelled', 'expired'];

export default function AdminDashboard() {
  const { user, profile, signOut, isCustomer } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [profiles, setProfiles] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [packages, setPackages] = useState([]);
  const [payments, setPayments] = useState([]);
  const [slots, setSlots] = useState([]);
  const [search, setSearch] = useState('');
  const [packageModal, setPackageModal] = useState(false);
  const [packageForm, setPackageForm] = useState({
    name: '', description: '', price: '', duration_minutes: '', facilities: '', is_active: true,
  });
  const [scheduleForm, setScheduleForm] = useState({
    from: '', to: '', open: '09:00', close: '17:00', minutes: 60,
  });
  const [busy, setBusy] = useState(false);

  const loadData = async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      setError('Supabase belum dikonfigurasi.');
      return;
    }
    setLoading(true);
    setError('');
    const [profilesRes, bookingsRes, packagesRes, paymentsRes, slotsRes] = await Promise.all([
      supabase.from('profiles').select('*').order('created_at', { ascending: false }),
      supabase.from('bookings').select('*, customer:profiles(full_name,email,phone), package:service_packages(name,price)').order('created_at', { ascending: false }),
      supabase.from('service_packages').select('*').order('name'),
      supabase.from('payments').select('*, booking:bookings(booking_code,customer_name,customer_id)').order('created_at', { ascending: false }),
      supabase.from('schedule_slots').select('*').gte('slot_date', new Date().toISOString().slice(0, 10)).order('slot_date').order('start_time').limit(200),
    ]);
    const failed = [profilesRes, bookingsRes, packagesRes, paymentsRes, slotsRes].find((res) => res.error);
    if (failed) {
      setError(failed.error.message);
    } else {
      setProfiles(profilesRes.data || []);
      setBookings(bookingsRes.data || []);
      setPackages(packagesRes.data || []);
      setPayments(paymentsRes.data || []);
      setSlots(slotsRes.data || []);
    }
    setLoading(false);
  };

  useEffect(() => { loadData(); }, []);

  const stats = useMemo(() => ({
    customers: profiles.filter((item) => item.role === 'customer').length,
    bookings: bookings.length,
    pending: bookings.filter((item) => item.status === 'pending').length,
    revenue: payments.filter((item) => item.status === 'paid').reduce((sum, item) => sum + Number(item.amount || 0), 0),
  }), [profiles, bookings, payments]);

  const filteredBookings = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return bookings;
    return bookings.filter((item) =>
      [item.booking_code, item.customer_name, item.customer?.full_name, item.customer?.email, item.package?.name]
        .some((value) => String(value || '').toLowerCase().includes(q)),
    );
  }, [bookings, search]);

  const filteredProfiles = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return profiles;
    return profiles.filter((item) =>
      [item.full_name, item.email, item.phone, item.username].some((value) => String(value || '').toLowerCase().includes(q)),
    );
  }, [profiles, search]);

  const openPackageModal = (item = null) => {
    setPackageModal(item || true);
    setPackageForm(item ? {
      name: item.name || '',
      description: item.description || '',
      price: String(item.price || ''),
      duration_minutes: String(item.duration_minutes || ''),
      facilities: item.facilities || '',
      is_active: item.is_active !== false,
    } : { name: '', description: '', price: '', duration_minutes: '', facilities: '', is_active: true });
  };

  const savePackage = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    const payload = {
      name: packageForm.name.trim(),
      description: packageForm.description.trim() || null,
      price: Number(packageForm.price),
      duration_minutes: packageForm.duration_minutes ? Number(packageForm.duration_minutes) : null,
      facilities: packageForm.facilities.trim() || null,
      is_active: packageForm.is_active,
    };
    if (!payload.name || !Number.isFinite(payload.price) || payload.price < 0) {
      setError('Nama dan harga paket wajib diisi dengan benar.');
      setBusy(false);
      return;
    }
    const result = typeof packageModal === 'object'
      ? await supabase.from('service_packages').update(payload).eq('id', packageModal.id)
      : await supabase.from('service_packages').insert(payload);
    if (result.error) setError(result.error.message);
    else {
      setPackageModal(false);
      await loadData();
    }
    setBusy(false);
  };

  const deletePackage = async (item) => {
    if (!window.confirm(`Hapus paket ${item.name}? Paket yang sudah dipakai pesanan tidak dapat dihapus.`)) return;
    setBusy(true);
    const { error: deleteError } = await supabase.from('service_packages').delete().eq('id', item.id);
    setBusy(false);
    if (deleteError) setError(deleteError.message);
    else loadData();
  };

  const updateBookingStatus = async (booking, status) => {
    setBusy(true);
    const { error: updateError } = await supabase.from('bookings').update({ status }).eq('id', booking.id);
    setBusy(false);
    if (updateError) setError(updateError.message);
    else loadData();
  };

  const toggleUser = async (item) => {
    setBusy(true);
    const { error: updateError } = await supabase.from('profiles').update({ is_active: !item.is_active }).eq('id', item.id);
    setBusy(false);
    if (updateError) setError(updateError.message);
    else loadData();
  };

  const generateSchedule = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    const { data, error: rpcError } = await supabase.rpc('generate_slots', {
      p_from: scheduleForm.from,
      p_to: scheduleForm.to,
      p_open: scheduleForm.open,
      p_close: scheduleForm.close,
      p_minutes: Number(scheduleForm.minutes),
    });
    setBusy(false);
    if (rpcError) setError(rpcError.message);
    else {
      setError('');
      await loadData();
      window.alert(`${data || 0} slot baru dibuat.`);
    }
  };

  const closeSlot = async (slot) => {
    setBusy(true);
    const nextStatus = slot.status === 'closed' ? 'available' : 'closed';
    const { error: updateError } = await supabase.from('schedule_slots').update({ status: nextStatus }).eq('id', slot.id);
    setBusy(false);
    if (updateError) setError(updateError.message);
    else loadData();
  };

  if (isCustomer) return <Navigate to="/dashboard" replace />;

  const formatDate = (value) => value
    ? new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${value}T00:00:00`))
    : '-';

  return (
    <div className="dashboard admin-dashboard">
      <header className="dashboard-header">
        <div className="header-left">
          <h1>Titiknol Admin</h1>
        </div>
        <div className="header-right">
          <span className="user-name">{profile?.full_name || user?.email}</span>
          <button className="btn-icon" onClick={signOut} aria-label="Keluar">
            <LogOut size={20} />
          </button>
        </div>
      </header>

      <nav className="dashboard-nav" aria-label="Bagian admin">
        {[
          ['overview', 'Ringkasan', Settings],
          ['bookings', 'Pesanan', Calendar],
          ['packages', 'Paket', Package],
          ['schedule', 'Jadwal', Calendar],
          ['users', 'Pelanggan', Users],
          ['payments', 'Pembayaran', CreditCard],
        ].map(([id, label, Icon]) => (
          <button key={id} role="tab" aria-selected={activeTab === id} className={activeTab === id ? 'active' : ''} onClick={() => { setActiveTab(id); setSearch(''); }}>
            <Icon size={18} /><span>{label}</span>
          </button>
        ))}
      </nav>

      <main className="dashboard-main">
        {loading ? (
          <div className="loading-state"><Loader2 size={32} className="spinner" /><p>Memuat data studio...</p></div>
        ) : (
          <>
            {error && <p className="bk-error" role="alert">{error}</p>}

            {activeTab === 'overview' && (
              <div className="dashboard-section">
                <div className="stats-grid">
                  <article className="stat-card"><div className="stat-icon users"><Users size={24} /></div><div className="stat-content"><p className="stat-label">Pelanggan</p><p className="stat-value">{stats.customers}</p></div></article>
                  <article className="stat-card"><div className="stat-icon bookings"><Calendar size={24} /></div><div className="stat-content"><p className="stat-label">Pesanan</p><p className="stat-value">{stats.bookings}</p></div></article>
                  <article className="stat-card"><div className="stat-icon pending"><AlertTriangle size={24} /></div><div className="stat-content"><p className="stat-label">Menunggu</p><p className="stat-value">{stats.pending}</p></div></article>
                  <article className="stat-card"><div className="stat-icon revenue"><DollarSign size={24} /></div><div className="stat-content"><p className="stat-label">Pembayaran diterima</p><p className="stat-value">{rupiah(stats.revenue)}</p></div></article>
                </div>
                <div className="section-header"><h2>Pesanan terbaru</h2></div>
                {bookings.length === 0 ? (
                  <div className="empty-state"><Calendar size={48} /><h3>Belum ada pesanan</h3><p>Pesanan baru akan tampil di sini.</p></div>
                ) : (
                  <div className="bookings-table-container">
                    <table className="admin-table"><thead><tr><th>Kode</th><th>Pelanggan</th><th>Paket</th><th>Tanggal</th><th>Status</th></tr></thead>
                      <tbody>{bookings.slice(0, 8).map((item) => (
                        <tr key={item.id}><td>{item.booking_code}</td><td>{item.customer_name}</td><td>{item.package?.name || '-'}</td><td>{formatDate(item.booking_date)}, {String(item.start_time || '').slice(0, 5)}</td><td><span className={`status-badge status-${item.status}`}>{item.status}</span></td></tr>
                      ))}</tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'bookings' && (
              <div className="dashboard-section">
                <div className="section-header"><h2>Semua pesanan</h2></div>
                <div className="table-toolbar"><div className="search-box"><Search size={18} /><input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari kode, pelanggan, atau paket" /></div></div>
                <div className="bookings-table-container">
                  <table className="admin-table"><thead><tr><th>Kode</th><th>Pelanggan</th><th>Paket</th><th>Jadwal</th><th>Total</th><th>Status</th><th>Pembayaran</th></tr></thead>
                    <tbody>{filteredBookings.map((item) => (
                      <tr key={item.id}>
                        <td>{item.booking_code}</td><td>{item.customer_name}<br /><small>{item.customer_phone}</small></td><td>{item.package?.name || '-'}</td>
                        <td>{formatDate(item.booking_date)}<br /><small>{String(item.start_time || '').slice(0, 5)}</small></td><td>{rupiah(item.total_price)}</td>
                        <td><select className="status-select" value={item.status} disabled={busy} onChange={(e) => updateBookingStatus(item, e.target.value)}>{statusOptions.map((status) => <option key={status} value={status}>{status}</option>)}</select></td>
                        <td>{item.payment_status}</td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
                {filteredBookings.length === 0 && <div className="empty-state"><Calendar size={48} /><h3>Tidak ada pesanan cocok</h3><p>Ubah kata pencarian atau tunggu pesanan baru.</p></div>}
              </div>
            )}

            {activeTab === 'packages' && (
              <div className="dashboard-section">
                <div className="section-header"><h2>Paket layanan</h2><button className="btn-primary" onClick={() => openPackageModal()}><Plus size={18} />Tambah paket</button></div>
                {packages.length === 0 ? <div className="empty-state"><Package size={48} /><h3>Belum ada paket</h3><p>Tambahkan paket pertama untuk pelanggan.</p></div> : (
                  <div className="packages-grid admin">{packages.map((item) => (
                    <article className="package-card admin" key={item.id}>
                      <div className="package-header"><h3>{item.name}</h3><span className="package-price">{rupiah(item.price)}</span></div>
                      <p className="package-description">{item.description || 'Belum ada deskripsi.'}</p>
                      <div className="package-meta"><span>{item.duration_minutes ? `${item.duration_minutes} menit` : 'Durasi belum diatur'}</span><span className={item.is_active ? 'package-active' : 'package-inactive'}>{item.is_active ? 'Aktif' : 'Nonaktif'}</span></div>
                      <div className="package-actions"><button className="btn-secondary" onClick={() => openPackageModal(item)}>Ubah</button><button className="btn-icon" aria-label={`Hapus ${item.name}`} onClick={() => deletePackage(item)}><Trash2 size={16} /></button></div>
                    </article>
                  ))}</div>
                )}
              </div>
            )}

            {activeTab === 'schedule' && (
              <div className="dashboard-section">
                <div className="section-header"><h2>Jadwal studio</h2></div>
                <form className="schedule-form" onSubmit={generateSchedule}>
                  <label>Dari<input type="date" value={scheduleForm.from} onChange={(e) => setScheduleForm({ ...scheduleForm, from: e.target.value })} required /></label>
                  <label>Sampai<input type="date" value={scheduleForm.to} onChange={(e) => setScheduleForm({ ...scheduleForm, to: e.target.value })} required /></label>
                  <label>Jam buka<input type="time" value={scheduleForm.open} onChange={(e) => setScheduleForm({ ...scheduleForm, open: e.target.value })} required /></label>
                  <label>Jam tutup<input type="time" value={scheduleForm.close} onChange={(e) => setScheduleForm({ ...scheduleForm, close: e.target.value })} required /></label>
                  <label>Durasi (menit)<input type="number" min="15" step="15" value={scheduleForm.minutes} onChange={(e) => setScheduleForm({ ...scheduleForm, minutes: e.target.value })} required /></label>
                  <button className="btn-primary" disabled={busy}>{busy ? 'Memproses...' : 'Buat slot'}</button>
                </form>
                {slots.length === 0 ? <div className="empty-state"><Calendar size={48} /><h3>Belum ada jadwal</h3><p>Buat rentang slot pertama dari formulir di atas.</p></div> : (
                  <div className="slots-list">{slots.map((slot) => (
                    <div className="slot-row" key={slot.id}><span><b>{formatDate(slot.slot_date)}</b><small>{String(slot.start_time).slice(0, 5)}–{String(slot.end_time).slice(0, 5)}</small></span><span className={`status-badge status-${slot.status}`}>{slot.status}</span><button className="btn-secondary" disabled={slot.status === 'held' || slot.status === 'booked'} onClick={() => closeSlot(slot)}>{slot.status === 'closed' ? 'Buka slot' : 'Tutup slot'}</button></div>
                  ))}</div>
                )}
              </div>
            )}

            {activeTab === 'users' && (
              <div className="dashboard-section">
                <div className="section-header"><h2>Pelanggan</h2></div>
                <div className="table-toolbar"><div className="search-box"><Search size={18} /><input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari nama, email, atau telepon" /></div></div>
                {filteredProfiles.length === 0 ? <div className="empty-state"><Users size={48} /><h3>Tidak ada pelanggan cocok</h3><p>Ubah kata pencarian.</p></div> : (
                  <div className="bookings-table-container"><table className="admin-table"><thead><tr><th>Pelanggan</th><th>Email</th><th>Telepon</th><th>Role</th><th>Status</th><th>Aksi</th></tr></thead><tbody>{filteredProfiles.map((item) => (
                    <tr key={item.id}><td>{item.full_name || '-'}</td><td>{item.email || '-'}</td><td>{item.phone || '-'}</td><td>{item.role}</td><td>{item.is_active ? 'Aktif' : 'Nonaktif'}</td><td>{item.role !== 'admin' && <button className="btn-secondary" disabled={busy} onClick={() => toggleUser(item)}>{item.is_active ? 'Nonaktifkan' : 'Aktifkan'}</button>}</td></tr>
                  ))}</tbody></table></div>
                )}
              </div>
            )}

            {activeTab === 'payments' && (
              <div className="dashboard-section">
                <div className="section-header"><h2>Pembayaran</h2></div>
                {payments.length === 0 ? <div className="empty-state"><CreditCard size={48} /><h3>Belum ada pembayaran</h3><p>Transaksi pelanggan akan tampil di sini.</p></div> : (
                  <div className="bookings-table-container"><table className="admin-table"><thead><tr><th>Pesanan</th><th>Pelanggan</th><th>Jenis</th><th>Jumlah</th><th>Provider</th><th>Status</th></tr></thead><tbody>{payments.map((item) => (
                    <tr key={item.id}><td>{item.booking?.booking_code || '-'}</td><td>{item.booking?.customer_name || '-'}</td><td>{item.payment_type}</td><td>{rupiah(item.amount)}</td><td>{item.provider || '-'}</td><td><span className={`status-badge status-${item.status}`}>{item.status}</span></td></tr>
                  ))}</tbody></table></div>
                )}
              </div>
            )}
          </>
        )}
      </main>

      {packageModal !== false && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setPackageModal(false); }}>
          <form className="modal-panel" role="dialog" aria-modal="true" aria-label={typeof packageModal === 'object' ? 'Ubah paket' : 'Tambah paket'} onSubmit={savePackage}>
            <div className="section-header"><h2>{typeof packageModal === 'object' ? 'Ubah paket' : 'Tambah paket'}</h2><button type="button" className="btn-icon" onClick={() => setPackageModal(false)} aria-label="Tutup">×</button></div>
            <label>Nama paket<input value={packageForm.name} onChange={(e) => setPackageForm({ ...packageForm, name: e.target.value })} required /></label>
            <label>Harga (Rp)<input type="number" min="0" step="1000" value={packageForm.price} onChange={(e) => setPackageForm({ ...packageForm, price: e.target.value })} required /></label>
            <label>Durasi (menit)<input type="number" min="15" step="15" value={packageForm.duration_minutes} onChange={(e) => setPackageForm({ ...packageForm, duration_minutes: e.target.value })} /></label>
            <label>Deskripsi<textarea rows="3" value={packageForm.description} onChange={(e) => setPackageForm({ ...packageForm, description: e.target.value })} /></label>
            <label>Fasilitas<textarea rows="3" value={packageForm.facilities} onChange={(e) => setPackageForm({ ...packageForm, facilities: e.target.value })} /></label>
            <label className="checkbox-row"><input type="checkbox" checked={packageForm.is_active} onChange={(e) => setPackageForm({ ...packageForm, is_active: e.target.checked })} />Paket aktif</label>
            {error && <p className="bk-error" role="alert">{error}</p>}
            <button className="btn-primary" disabled={busy}>{busy ? 'Memproses...' : 'Simpan paket'}</button>
          </form>
        </div>
      )}
    </div>
  );
}
