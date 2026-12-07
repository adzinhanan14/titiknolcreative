import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { isSupabaseConfigured } from '../lib/supabase';
import { fetchPackages, rupiah } from '../lib/api';
import '../home.css';

const FALLBACK_PACKAGES = [];
const TONES = ['t1', 't2', 't3', 't4'];

const SERVICES = [
  ['t4', 'Foto wisuda', 'Foto wisuda untuk wisudawan dan mahasiswa, dengan pilihan latar studio.'],
  ['t1', 'Pasangan & prewedding', 'Sesi untuk pasangan dan prewedding. Santai, natural, tanpa kaku.'],
  ['t2', 'Foto keluarga', 'Potret keluarga dalam satu frame, dari yang kecil sampai yang paling senior.'],
  ['t3', 'Foto produk', 'Foto produk untuk pelaku UMKM agar tampilan jualanmu lebih meyakinkan.'],
  ['t4', 'Dokumentasi acara', 'Dokumentasi untuk penyelenggara acara, dari acara kecil sampai besar.'],
];
const CORNERS = [
  ['t4', 'Latar putih & lampu studio', 'Bersih, terang, cocok untuk wisuda dan potret'],
  ['t1', 'Backdrop warna', 'Latar kertas berwarna untuk foto yang lebih ceria'],
  ['t2', 'Latar hitam & bunga', 'Suasana lebih dramatis untuk pasangan'],
  ['t3', 'Ruang tunggu & galeri', 'Tempat santai sebelum dan sesudah sesi'],
];
const STEPS = [
  ['Pilih paket', 'Lihat layanan, harga, dan fasilitas tanpa perlu login.'],
  ['Pilih jadwal kosong', 'Masuk ke akunmu, lalu pilih tanggal dan jam yang masih tersedia.'],
  ['Buat pesanan', 'Jadwal ditahan 30 menit. Pembayaran online belum aktif, hubungi studio untuk langkah selanjutnya.'],
  ['Pantau pesananmu', 'Lihat status pesanan melalui dashboard dan hubungi studio untuk konfirmasi pembayaran.'],
];

export default function Home() {
  const { user } = useAuth();
  const [packages, setPackages] = useState(FALLBACK_PACKAGES);
  const [svc, setSvc] = useState(0);
  const [peek, setPeek] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const peekRef = useRef(null);
  const heroRef = useRef(null);
  const statementRef = useRef(null);
  const servicesRef = useRef(null);
  const studioRef = useRef(null);
  const footerRef = useRef(null);
  const reduceMotion = useReducedMotion();
  const { scrollYProgress: heroProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const { scrollYProgress: statementProgress } = useScroll({
    target: statementRef,
    offset: ['start end', 'end start'],
  });
  const { scrollYProgress: servicesProgress } = useScroll({
    target: servicesRef,
    offset: ['start end', 'end start'],
  });
  const { scrollYProgress: studioProgress } = useScroll({
    target: studioRef,
    offset: ['start end', 'end start'],
  });
  const { scrollYProgress: footerProgress } = useScroll({
    target: footerRef,
    offset: ['start end', 'end start'],
  });

  const heroTitleY = useTransform(heroProgress, [0, 1], [0, 115]);
  const heroMetaY = useTransform(heroProgress, [0, 1], [0, 38]);
  const heroOpacity = useTransform(heroProgress, [0, 0.72, 1], [1, 0.62, 0]);
  const statementY = useTransform(statementProgress, [0, 0.5, 1], [54, 0, -42]);
  const statementOpacity = useTransform(statementProgress, [0, 0.25, 0.8, 1], [0.35, 1, 1, 0.45]);
  const serviceImageY = useTransform(servicesProgress, [0, 1], [42, -42]);
  const studioY = useTransform(studioProgress, [0, 1], [48, -48]);
  const footerY = useTransform(footerProgress, [0, 1], [56, -76]);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    fetchPackages().then((p) => p.length && setPackages(p)).catch(() => {});
  }, []);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [menuOpen]);

  const move = (e) => {
    if (peekRef.current) {
      peekRef.current.style.left = e.clientX + 'px';
      peekRef.current.style.top = e.clientY + 'px';
    }
  };
  const closeMenu = () => setMenuOpen(false);
  const bookHref = (p) => (p?.id ? `/book/new?package=${p.id}` : '/book/new');

  return (
    <div className="tn">
      <section className="tn-hero tn-ph" id="home" ref={heroRef}>
        <header className="tn-top tn-wrap">
          <a className="tn-brand" href="#home" onClick={closeMenu}><span className="tn-mark">0</span>Titiknol Creative</a>
          <button
            className="tn-menu-toggle"
            type="button"
            aria-label={menuOpen ? 'Tutup menu' : 'Buka menu'}
            aria-expanded={menuOpen}
            aria-controls="tn-navigation"
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span>{menuOpen ? 'Tutup' : 'Menu'}</span><span className="tn-menu-icon" aria-hidden="true" />
          </button>
          <nav className={`tn-nav${menuOpen ? ' tn-nav-open' : ''}`} id="tn-navigation" aria-label="Utama">
            <a href="#layanan" onClick={closeMenu}>Layanan</a>
            <a href="#paket" onClick={closeMenu}>Paket</a>
            <a href="#studio" onClick={closeMenu}>Studio</a>
            <Link to={user ? '/dashboard' : '/login'} onClick={closeMenu}>{user ? 'Dashboard' : 'Masuk'}</Link>
            <Link to="/book/new" className="tn-solid" onClick={closeMenu}>Pesan sesi</Link>
          </nav>
        </header>
        <motion.div className="tn-hero-copy tn-wrap" style={reduceMotion ? undefined : { y: heroTitleY, opacity: heroOpacity }}>
          <p className="tn-eyebrow">Studio foto <span>•</span> Yogyakarta</p>
          <h1>
            <span>Momen yang</span>
            <span>ingin kamu <em>ingat.</em></span>
          </h1>
        </motion.div>
        <motion.div className="tn-hero-meta tn-wrap" style={reduceMotion ? undefined : { y: heroMetaY, opacity: heroOpacity }}>
          <p>Potret wisuda, pasangan, keluarga, produk, dan acara—dibuat di studio sesuai kebutuhanmu.</p>
          <a className="tn-cta" href="#paket">Lihat paket</a>
        </motion.div>
      </section>

      <section className="tn-statement tn-wrap" ref={statementRef}>
        <motion.div style={reduceMotion ? undefined : { y: statementY, opacity: statementOpacity }}>
          <p>Kami tidak sekadar memotret. Kami membingkai momen yang ingin kamu ingat.</p>
          <small>Cukup pilih paket, tanggal, dan jam yang masih kosong. Sisanya kami urus di studio.</small>
        </motion.div>
      </section>

      <section className="tn-services tn-wrap" id="layanan" ref={servicesRef}>
        <motion.p
          className="tn-intro"
          initial={reduceMotion ? false : { opacity: 0, y: 28 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
        >Lima kebutuhan foto yang paling sering datang ke studio kami. Pilih yang paling dekat dengan ceritamu.</motion.p>
        <div className="tn-svc">
          <motion.div className={`tn-thumb tn-ph tn-${SERVICES[svc][0]}`} aria-hidden="true" style={reduceMotion ? undefined : { y: serviceImageY }} />
          <div>
            <ul>
              {SERVICES.map((s, i) => (
                <motion.li
                  key={s[1]}
                  initial={reduceMotion ? false : { opacity: 0, y: 22 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.35 }}
                  transition={{ duration: 0.55, delay: i * 0.06, ease: [0.22, 1, 0.36, 1] }}
                >
                  <button aria-pressed={svc === i} onMouseEnter={() => setSvc(i)} onFocus={() => setSvc(i)} onClick={() => setSvc(i)}>{s[1]}</button>
                </motion.li>
              ))}
            </ul>
            <p className="tn-desc" aria-live="polite">{SERVICES[svc][2]}</p>
          </div>
        </div>
      </section>

      <section className="tn-works tn-pkg tn-wrap" id="paket">
        <div className="tn-head"><span>Paket foto</span><span>DP 50% saat pesan</span></div>
        <ol>
          {packages.map((p, i) => (
            <motion.li
              key={p.id || p.name}
              initial={reduceMotion ? false : { opacity: 0, y: 34 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            >
              <Link to={bookHref(p)}
                onMouseEnter={() => setPeek(TONES[i % 4])} onMouseLeave={() => setPeek(null)} onMouseMove={move}>
                <small>DP {rupiah(Number(p.price) / 2)}</small>
                <b>{p.name}</b>
                <span className="tn-pr">{rupiah(p.price)}</span>
              </Link>
            </motion.li>
          ))}
        </ol>
        {packages.length === 0 && <p className="tn-pkg-note">Paket belum tersedia. Jadwal pemesanan akan aktif setelah paket studio ditambahkan.</p>}
        <p className="tn-pkg-note">Durasi dan fasilitas berbeda di setiap paket. Detail lengkap tampil saat kamu memilih paket.</p>
        <div ref={peekRef} className={`tn-peek tn-ph tn-${peek || 't1'} ${peek ? 'tn-on' : ''}`} aria-hidden="true" />
      </section>

      <section className="tn-studio tn-wrap" id="studio" ref={studioRef}>
        <motion.p
          className="tn-intro"
          initial={reduceMotion ? false : { opacity: 0, y: 28 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
        >Studio kami punya beberapa sudut dengan suasana berbeda. Geser untuk melihat.</motion.p>
        <div className="tn-rail" tabIndex={0} aria-label="Sudut studio">
          {CORNERS.map((c, i) => (
            <motion.figure
              key={c[1]}
              initial={reduceMotion ? false : { opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.6, delay: i * 0.08, ease: [0.22, 1, 0.36, 1] }}
              style={reduceMotion ? undefined : { y: studioY }}
            >
              <div className={`tn-ph tn-${c[0]}`} />
              <figcaption>{c[1]}<span>{c[2]}</span></figcaption>
            </motion.figure>
          ))}
        </div>
      </section>

      <section className="tn-flow tn-wrap" id="alur">
        <h2>Pesan jadwal tanpa chat bolak-balik.</h2>
        <ol className="tn-steps">
          {STEPS.map((s, i) => (
            <motion.li
              key={s[0]}
              initial={reduceMotion ? false : { opacity: 0, y: 26 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.35 }}
              transition={{ duration: 0.55, delay: i * 0.07, ease: [0.22, 1, 0.36, 1] }}
            ><i>{i + 1}</i><b>{s[0]}</b><p>{s[1]}</p></motion.li>
          ))}
        </ol>
      </section>

      <section className="tn-contact" id="kontak" ref={footerRef}>
        <div className="tn-wrap">
          <div className="tn-lead">
            <h2>Siap memilih jadwal sesi fotomu?</h2>
            <Link className="tn-mail" to="/book/new">Pesan sekarang</Link>
          </div>
          <div className="tn-cols">
            <div>Email<a href="mailto:hello@titiknolcreative.com">hello@titiknolcreative.com</a></div>
            <div>Media sosial<a href="https://instagram.com">Instagram</a></div>
            <div>Akun{user ? <Link to="/dashboard">Dashboard</Link> : (<><Link to="/login">Masuk</Link><Link to="/register">Daftar</Link></>)}</div>
            <div>Website<a href="https://titiknolcreative.id">titiknolcreative.id</a></div>
          </div>
        </div>
        <motion.div className="tn-giant tn-wrap" aria-hidden="true" style={reduceMotion ? undefined : { y: footerY }}>Titiknol</motion.div>
        <div className="tn-foot tn-wrap"><span>© {new Date().getFullYear()} Titiknol Creative</span><a href="#home">Kembali ke atas</a></div>
      </section>
    </div>
  );
}
