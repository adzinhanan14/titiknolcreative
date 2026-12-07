import { supabase, isSupabaseConfigured } from './supabase';

// Ubah ke true setelah Edge Function pembayaran (Midtrans/Xendit) dipasang.
export const PAYMENT_ENABLED = false;

export const rupiah = (n) => 'Rp' + Number(n || 0).toLocaleString('id-ID');
export const hhmm = (t) => (t || '').slice(0, 5);
export const fmtDate = (d, opts = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) =>
  new Date(d + 'T00:00:00').toLocaleDateString('id-ID', opts);

export const STATUS_LABEL = {
  pending: 'Menunggu pembayaran',
  confirmed: 'Dikonfirmasi (DP)',
  paid: 'Lunas',
  completed: 'Selesai',
  expired: 'Kedaluwarsa',
  cancelled: 'Dibatalkan',
};

const need = () => {
  if (!isSupabaseConfigured) throw new Error('Supabase belum dikonfigurasi. Isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY di .env');
};

export async function fetchPackages() {
  need();
  const { data, error } = await supabase
    .from('service_packages')
    .select('id,name,price,duration_minutes,facilities,description')
    .eq('is_active', true)
    .order('price');
  if (error) throw error;
  return data || [];
}

export async function fetchOpenSlots(days = 60) {
  need();
  await supabase.rpc('release_expired_bookings'); // lepas slot yang tidak dibayar
  const today = new Date();
  const from = today.toISOString().slice(0, 10);
  const to = new Date(today.getTime() + days * 864e5).toISOString().slice(0, 10);
  const { data, error } = await supabase
    .from('schedule_slots')
    .select('id,slot_date,start_time,end_time')
    .eq('status', 'available')
    .gte('slot_date', from)
    .lte('slot_date', to)
    .order('slot_date')
    .order('start_time');
  if (error) throw error;
  const now = Date.now();
  return (data || []).filter((s) => new Date(`${s.slot_date}T${s.start_time}`).getTime() > now);
}

export async function createBooking({ packageId, slotId, location, notes, scheme }) {
  need();
  const { data, error } = await supabase.rpc('create_booking', {
    p_package_id: packageId,
    p_slot_id: slotId,
    p_location: location || null,
    p_notes: notes || null,
    p_scheme: scheme,
  });
  if (error) throw error;
  return data;
}

export async function fetchBooking(id) {
  need();
  await supabase.rpc('release_expired_bookings');
  const { data, error } = await supabase
    .from('bookings')
    .select('*, package:service_packages(name,price,duration_minutes,facilities), payments(*)')
    .eq('id', id)
    .single();
  if (error) throw error;
  return data;
}

export async function cancelBooking(id) {
  need();
  const { data, error } = await supabase.rpc('cancel_booking', { p_booking_id: id });
  if (error) throw error;
  return data;
}

export async function savePhone(userId, phone) {
  need();
  const { error } = await supabase.from('profiles').update({ phone }).eq('id', userId);
  if (error) throw error;
}
