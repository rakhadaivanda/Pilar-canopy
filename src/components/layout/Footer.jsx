import { useState } from "react";
import { SITE } from "../../data/site";
import { FOOTER_LINKS, RBJ_VISIT_LINK } from "../../data/navigation";
import Icon from "../ui/Icon";
import logoPcp from "../../assets/images/materials/pcp-logo.jpg";
import { useAuth } from "../../auth/AuthContext";
import LoginModal from "../../auth/LoginModal";
import CmsModal from "../cms/CmsModal";

/* DIUBAH: Footer resmi dengan logo PCP (materials/pcp.jpg) di samping PT. REZEKI BAROKAH JAYA, tagline "Innovate. Build. Solve.", tautan cepat, list terpisah "Kunjungi → Rezeki Barokah Jaya" → https://canopy.rezekibarokahjaya.net/, Instagram, dan copyright © 2026 PT. Rezeki Barokah Jaya. All rights reserved. */
export default function Footer() {
  const { user, logout } = useAuth();
  const [showLogin, setShowLogin] = useState(false);
  const [showCms, setShowCms] = useState(false);
  return (
    <footer className="w-full bg-primary text-on-primary border-t border-secondary/40">
      <div className="max-w-7xl mx-auto px-6 lg:px-12 py-16">
        <div data-stagger className="grid grid-cols-1 md:grid-cols-12 gap-10 lg:gap-12">
          {/* Kolom 1: Logo, Nama Perusahaan & Tagline */}
          <div className="md:col-span-6 flex flex-col gap-4">
            <div className="flex items-center gap-4">
              <div className="p-2.5 rounded-xl bg-white/95 shadow-md flex items-center justify-center flex-none">
                <img
                  src={logoPcp}
                  alt={SITE.legalName}
                  className="h-10 sm:h-12 w-auto object-contain"
                />
              </div>
              <div>
                <span className="font-spec-code text-xs text-secondary-fixed font-bold uppercase tracking-wider block">
                  {SITE.legalName}
                </span>
                <span className="font-headline-sm text-sm text-on-primary-container block mt-0.5">
                  Spesialis Tensile Membrane & Rangka Baja
                </span>
              </div>
            </div>

            {/* Tagline */}
            <p className="font-headline-sm text-base text-secondary font-semibold italic mt-1">
              "{SITE.tagline}"
            </p>

            <p className="font-body-md text-sm text-on-primary-container max-w-md leading-relaxed">
              Perusahaan spesialis konstruksi canopy membrane, struktur rangka baja, fabrikasi, dan solusi arsitektural modern dengan fokus pada kualitas, kekuatan struktur, keamanan, dan ketahanan.
            </p>
          </div>

          {/* Kolom 2: Tautan Cepat (Sama persis dengan menu navbar: Beranda, Tentang Kami, Layanan, Kontak) */}
          <div className="md:col-span-3 flex flex-col gap-3">
            <span className="font-label-caps text-label-caps uppercase tracking-wider text-secondary-fixed font-bold text-xs sm:text-sm">
              Tautan Cepat
            </span>
            <div className="flex flex-col gap-2.5 font-body-sm text-sm">
              {FOOTER_LINKS.map((link) => (
                <a
                  key={link.label}
                  className="link-underline self-start text-on-primary-container hover:text-on-primary transition-colors duration-300 inline-flex items-center gap-1.5"
                  href={link.href}
                  target={link.external ? "_blank" : undefined}
                  rel={link.external ? "noopener noreferrer" : undefined}
                >
                  <span>{link.label}</span>
                  {link.external && (
                    <Icon name="open_in_new" className="text-[13px] text-secondary" />
                  )}
                </a>
              ))}
            </div>

            {/* List terpisah: Kunjungi → Rezeki Barokah Jaya (mobile: bar full-width, desktop: seperti list lainnya) */}
            <div className="flex flex-col gap-3 pt-5 mt-2 border-t border-white/10">
              <span className="font-label-caps text-label-caps uppercase tracking-wider text-secondary-fixed font-bold text-xs sm:text-sm">
                {RBJ_VISIT_LINK.heading}
              </span>
              <a
                className="link-underline group inline-flex items-center justify-between gap-3 w-full sm:w-auto sm:self-start rounded-xl sm:rounded-none border border-white/15 sm:border-transparent bg-white/10 sm:bg-transparent hover:bg-white/15 sm:hover:bg-transparent px-4 sm:px-0 py-3 sm:py-0 text-sm font-semibold sm:font-normal text-on-primary sm:text-on-primary-container sm:hover:text-on-primary transition-all duration-300 active:scale-[0.99]"
                href={RBJ_VISIT_LINK.href}
                target="_blank"
                rel="noopener noreferrer"
              >
                <span className="inline-flex items-center gap-1.5">
                  {RBJ_VISIT_LINK.label}
                </span>
                <Icon
                  name="open_in_new"
                  className="text-[15px] sm:text-[13px] text-secondary flex-none"
                />
              </a>
            </div>
          </div>

          {/* Kolom 3: Instagram & Kontak Cepat */}
          <div className="md:col-span-3 flex flex-col gap-3">
            <span className="font-label-caps text-label-caps uppercase tracking-wider text-secondary-fixed font-bold text-xs sm:text-sm">
              Media Sosial &amp; Kontak
            </span>
            <div className="flex flex-col gap-3 font-body-sm text-sm text-on-primary-container">
              <div>
                <span className="text-xs text-on-primary-container/80 block mb-1">
                  Ikuti Portofolio Kami:
                </span>
                <a
                  href={SITE.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-secondary hover:text-on-secondary text-on-primary transition-colors duration-200 border border-white/15 text-xs font-semibold"
                >
                  <Icon name="photo_camera" className="text-[16px]" />
                  <span>{SITE.instagram}</span>
                </a>
              </div>

              <div>
                <span className="text-xs text-on-primary-container/80 block mb-1">
                  Hotline WhatsApp:
                </span>
                <div className="flex flex-col gap-1 font-spec-code text-xs text-on-primary font-semibold">
                  {SITE.phones.map((phone) => (
                    <a
                      key={phone.waNumber}
                      href={phone.waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-secondary transition-colors"
                    >
                      {phone.display}
                    </a>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bar Bawah: Copyright */}
        <div className="mt-12 pt-8 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 font-body-sm text-xs text-on-primary-container text-center sm:text-left">
          <p className="font-spec-code">
            {SITE.copyright}
          </p>
          <div className="flex items-center gap-2 text-xs font-spec-code text-on-primary-container/80">
            <span>{SITE.tagline}</span>
            <span>•</span>
            <span>{SITE.name}</span>
            <span className="text-white/30">•</span>
            {user ? (
              <button
                type="button"
                onClick={logout}
                className="hover:text-secondary transition-colors underline underline-offset-2"
                title={`Logout (${user.nama || user.username})`}
              >
                Logout
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowLogin(true)}
                className="hover:text-secondary transition-colors underline underline-offset-2"
              >
                ERP
              </button>
            )}
          </div>
        </div>
      </div>

      <LoginModal open={showLogin} onClose={() => setShowLogin(false)} />
      <CmsModal open={showCms} onClose={() => setShowCms(false)} />
    </footer>
  );
}
