import { Instagram, Linkedin } from 'lucide-react';
import { companyData } from '../data/anyCompositesData';

// Site footer: white card on black (used on the home page and the About page)
export default function SiteFooter() {
  return (
    <section id="contact" className="pdf-contact ft">
      <div className="ft-card">
        <div className="ft-left">
          <div className="ft-contact">
            <h3 className="ft-label">Contact</h3>
            <address>
              C-94, TTC Industrial Area<br />
              MIDC Turbhe, Navi Mumbai<br />
              Maharashtra 400705<br />
              India
            </address>
            <a href={`tel:${companyData.contact.phone.replaceAll(' ', '')}`}>{companyData.contact.phone}</a>
            <a href={`mailto:${companyData.contact.email}`}>{companyData.contact.email}</a>
            <img className="ft-flag" src="/images/flag-india.png" alt="India" width="58" height="39" />
          </div>
          <div className="ft-bottom-left">
            <span className="ft-wordmark">
              <img className="ft-logo" src="/images/logo-white-symbol.png" alt="" width="1200" height="1086" />
              <span className="ft-wordmark__text">Any Composites</span>
            </span>
            <nav className="ft-legal" aria-label="Legal">
              <a href="#privacy">Privacy Policy</a>
              <a href="#terms">Terms of Use</a>
            </nav>
          </div>
        </div>
        <div className="ft-right">
          <div className="ft-cols">
            <div>
              <h3 className="ft-label">Sectors</h3>
              <a href="#sector-aerospace">Aerospace</a>
              <a href="#sector-uav-defence">UAV &amp; Defence</a>
              <a href="#sector-automotive">Automotive</a>
              <a href="#sector-medical">Medical</a>
              <a href="#sector-sports">Sports</a>
              <a href="#sector-marine">Marine</a>
            </div>
            <div>
              <h3 className="ft-label">About Any Composites</h3>
              <a href="#about-us">About us</a>
              <a href="#manufacturing">Capabilities</a>
              <a href="#products">Products</a>
              <a href="#careers">Careers</a>
              <a href={`mailto:${companyData.contact.email}`}>Contact</a>
            </div>
          </div>
          <div className="ft-bottom-right">
            <div className="ft-social">
              <a href="https://www.linkedin.com" target="_blank" rel="noreferrer" aria-label="LinkedIn"><Linkedin size={15} /></a>
              <a href="https://www.instagram.com" target="_blank" rel="noreferrer" aria-label="Instagram"><Instagram size={15} /></a>
            </div>
            <p className="ft-copy">© {new Date().getFullYear()} Any Composites. All rights reserved.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
