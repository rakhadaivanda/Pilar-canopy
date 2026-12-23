import Navbar from "./components/layout/Navbar";
import Footer from "./components/layout/Footer";
import Hero from "./components/sections/Hero";
import NewsSection from "./components/sections/news/NewsSection";
import AboutSection from "./components/sections/about/AboutSection";
import ServicesSection from "./components/sections/services/ServicesSection";
import MaterialsSection from "./components/sections/materials/MaterialsSection";
import ProjectsSection from "./components/sections/projects/ProjectsSection";
import CatalogSection from "./components/sections/catalog/CatalogSection";
import ClosingCtaSection from "./components/sections/cta/ClosingCtaSection";
import ContactSection from "./components/sections/contact/ContactSection";
import Preloader from "./motion/Preloader";
import ScrollProgress from "./motion/ScrollProgress";
import useMotion from "./motion/useMotion";

/* DIUBAH: Struktur halaman tunggal resmi Pilar Canopy Perkasa (PT. REZEKI BAROKAH JAYA)
   Urutan Section:
   1. Navbar
   2. Hero (id="beranda")
    3. Berita Terbaru (id="news") - feed Blogspot
    4. Tentang Kami (id="tentang")
    5. Layanan (id="layanan")
    6. Material & Spesifikasi (id="material")
    7. Portofolio (id="portofolio")
    8. Katalog Produk (id="katalog")
    9. CTA Penutup
    10. Kontak (id="kontak")
    11. Footer
*/
export default function App() {
  useMotion();

  return (
    <>
      <Preloader />
      <ScrollProgress />
      {/* 1. Navbar */}
      <Navbar />
      <main className="w-full">
        {/* 2. Hero */}
        <Hero />
        {/* 3. Berita Terbaru (Feed Blogspot) */}
        <NewsSection />
        {/* 4. Tentang Kami (Profil + 7 Keunggulan) */}
        <AboutSection />
        {/* 5. Layanan (4 Kartu + Banner Ganti Kain) */}
        <ServicesSection />
        {/* 6. Material & Spesifikasi (3 Kolom + Sertifikasi) */}
        <MaterialsSection />
        {/* 7. Portofolio (8 Proyek + Modal Detail Scrollable) */}
        <ProjectsSection />
        {/* 8. Katalog Produk (Model #043 - #086 + Tanya Harga) */}
        <CatalogSection />
        {/* 9. CTA Penutup */}
        <ClosingCtaSection />
        {/* 10. Kontak (Info + Maps + Form WhatsApp) */}
        <ContactSection />
      </main>
      {/* 11. Footer */}
      <Footer />
    </>
  );
}
