import { Car, Cross, Plane, ShieldCheck, Trophy } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { companyData } from './data/anyCompositesData';
import AboutPage from './AboutPage';
import CareersPage from './CareersPage';
import SiteNavbar from './components/SiteNavbar';
import CookieConsent from './components/CookieConsent';
import ScrambleText from './components/ScrambleText';
import HeroForge from './components/HeroForge';
import SiteFooter from './components/SiteFooter';
import ProductCarousel from './components/ProductCarousel';
import ProcessSteps from './components/ProcessSteps';

const sectors = [
  {
    id: 'aerospace',
    number: '01',
    name: 'AEROSPACE',
    tagline: 'UAV & AIRFRAME STRUCTURES',
    image: '/images/sector-aerospace-carbon.jpg',
    imagePosition: '14% center',
    fallback: '/images/aerospace_uav.jpg',
    heading: 'LIGHTWEIGHT BY DESIGN. STRONG BY ENGINEERING.',
    description: 'High-performance composite structures engineered for unmanned systems and aerospace applications where strength, stiffness and reliability are mission critical.',
    capabilities: [
      'Fixed Wing & VTOL Monocoque Airframes',
      'High-Modulus Carbon Fiber Wing Spars',
      'Ultra-Light Aerodynamic Control Surfaces',
      'Internal Rib Structures & Weight Optimization'
    ],
    route: '#sector-aerospace'
  },
  {
    id: 'uav-defence',
    number: '02',
    name: 'UAV & DEFENCE',
    tagline: 'TACTICAL & SURVEILLANCE SYSTEMS',
    image: '/images/sector-uav-carbon.jpg',
    imagePosition: '22% center',
    fallback: '/images/precision_composite_hardware.jpg',
    heading: 'ENGINEERED FOR EXTREME MISSION DEMANDS.',
    description: 'Advanced composite solutions for unmanned tactical systems, high-altitude surveillance, and ruggedized hardware built to withstand extreme environmental stress.',
    capabilities: [
      'Multi-Rotor Heavy-Lift Carbon Tubes & Arms',
      'Precision CNC Milled Carbon Fiber Plates',
      'Impact-Resistant Payload Mounts & Pods',
      'RF-Transparent Radomes & Enclosures'
    ],
    route: '#sector-uav-defence'
  },
  {
    id: 'automotive',
    number: '03',
    name: 'AUTOMOTIVE',
    tagline: 'MOTORSPORT & HIGH-PERFORMANCE MOBILITY',
    image: '/images/sector-automotive-carbon.jpg',
    imagePosition: '64% center',
    fallback: '/images/hero_carbon_weave.jpg',
    heading: 'RACE-PROVEN RIGIDITY WITH WEIGHT REDUCTION.',
    description: 'Performance-driven CFRP components delivering maximum structural efficiency, low unsprung mass, and flawless cosmetic weaves for supercars and next-gen mobility.',
    capabilities: [
      'Monocoque Chassis Stiffeners & Structural Tubs',
      'Aerodynamic Front Splitters & Rear Diffusers',
      'Prepreg Carbon Fiber Exterior Body Shells',
      'Vibration-Damped Performance Hardware'
    ],
    route: '#sector-automotive'
  },
  {
    id: 'medical',
    number: '04',
    name: 'MEDICAL',
    tagline: 'PROSTHETICS & PRECISION BIOMEDICAL',
    image: '/images/sector-medical-blade.jpg',
    imagePosition: '58% center',
    fallback: '/images/portrait_composite_part.jpg',
    heading: 'BIO-COMPATIBLE & ERGONOMIC PRECISION.',
    description: 'Ultra-lightweight composites custom-tailored for dynamic prosthetics, surgical robotic arms, and medical imaging structures requiring X-ray radiolucency and fatigue durability.',
    capabilities: [
      'Dynamic Energy Return Prosthetic Running Blades',
      'X-Ray Radiolucent Patient Positioning Plates',
      'Ergonomic, Ultra-Light Surgical Robotics Arms',
      'Custom Biocompatible Orthotic Shells'
    ],
    route: '#sector-medical'
  },
  {
    id: 'sports',
    number: '05',
    name: 'SPORTS',
    tagline: 'ELITE ATHLETIC & RACING SYSTEMS',
    image: '/images/sector-sports-paddle.jpg',
    imagePosition: '45% center',
    fallback: '/images/custom_sheets_tubes.jpg',
    heading: 'PRECISION, STIFFNESS & COMPETITIVE POWER.',
    description: 'Precision sporting composites delivering maximum energy transfer, structural resilience, and vibration damping for competitive athletes and high-performance equipment.',
    capabilities: [
      'High-Torsion Racket & Paddle Structural Cores',
      'Ultra-Rigid Competition Field Hockey Shafts',
      'Aerodynamic Bicycle Frames, Forks & Seat Posts',
      'Racing Boat Hydrodynamic Paddles & Oars'
    ],
    route: '#sector-sports'
  },
  {
    id: 'marine',
    number: '06',
    name: 'MARINE',
    tagline: 'UNMANNED & HIGH-PERFORMANCE VESSELS',
    image: '/images/sector-marine-usv.jpg',
    imagePosition: '40% center',
    fallback: '/images/hero_carbon_weave.jpg',
    heading: 'BUILT FOR SALT, SPRAY & SPEED.',
    description: 'Lightweight, corrosion-proof composite structures for unmanned surface vessels and high-performance craft, engineered for wave-slam loads, stability and long service life at sea.',
    capabilities: [
      'Carbon Fiber Hull Decks & Superstructures',
      'Sensor Masts & Radar-Transparent Housings',
      'Corrosion-Proof Hatches, Fairings & Panels',
      'Impact-Resistant Laminates for Wave-Slam Loads'
    ],
    route: '#sector-marine'
  }
];

const products = [
  ['01', 'CFRP SHEETS', 'Twill / Plain Weave|Matte / Gloss Finish|Custom Thickness Options|Structural Grade', '/images/product-cfrp-sheets.jpg'],
  ['02', 'GFRP SHEETS', 'Plain Weave|Corrosion Resistant|Custom Thickness Options|Lightweight & Durable', '/images/product-gfrp-sheets.jpg'],
  ['03', 'CFRP TUBES', 'ROUND / SQUARE / RECTANGULAR / HOLLOW|OD / ID Options|Variable Wall Thickness|High Rigidity|Lightweight Structures', '/images/product-cfrp-tubes.jpg'],
  ['04', 'CFRP RODS', 'FULL / SOLID|Multiple Diameters|High Strength|Low Weight|Precision Tolerance', '/images/product-cfrp-rods.jpg'],
  ['05', 'CNC CUT CFRP SHEETS', 'High Precision Cutting|Complex Geometries|Tight Tolerances|Custom Designs', '/images/product-cnc-cfrp-sheets.jpg'],
  ['06', 'COMPOSITE CONNECTORS', 'Lightweight Integration|Multi-Angle Configurations|Corrosion Resistant|Custom Solutions', '/images/product-composite-connectors.jpg'],
];

const KEEP_UPPER = new Set(['UAV', 'CNC', 'CFRP', 'GFRP', 'VTOL', 'RF']);
const titleCase = (text) => text.toLowerCase().replace(/[a-z]+/g, (w) => (KEEP_UPPER.has(w.toUpperCase()) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1)));
const sentenceCase = (text) => text.toLowerCase().replace(/(^|[.!?]\s+)([a-z])/g, (m, pre, c) => pre + c.toUpperCase());

const coreCapabilities = [
  { title: 'Material Engineering', description: 'Expertise in carbon fiber materials, pre-pregs, resins, and core materials.' },
  { title: 'Design & Engineering', description: 'Advanced CAD, CAE, and simulation-driven design for high-performance composite solutions.' },
  { title: 'Advanced Manufacturing', description: 'State-of-the-art processes including layup, infusion, prepreg, and autoclave molding.' },
  { title: 'Precision Machining', description: 'CNC machining, trimming, and drilling for tight tolerances and perfect finishing.' },
  { title: 'Quality Assurance', description: 'Rigorous testing and inspection to ensure consistent quality and performance.' },
  { title: 'Custom Solutions', description: 'End-to-end support from prototyping to production with tailored composite solutions.' },
];

export default function App() {
  const [route, setRoute] = useState(() => window.location.hash);
  const [heroTextReady, setHeroTextReady] = useState(false);
  const [capabilitiesVisible, setCapabilitiesVisible] = useState(false);
  const [productsVisible, setProductsVisible] = useState(false);
  const [activeSector, setActiveSector] = useState(0);
  const capabilitiesRef = useRef(null);
  const productsRef = useRef(null);
  const heroRunwayRef = useRef(null);
  const sectorsRunwayRef = useRef(null);

  useEffect(() => {
    const handleScroll = () => {
      const runway = sectorsRunwayRef.current;
      if (!runway) return;

      const rect = runway.getBoundingClientRect();
      const scrollableDistance = runway.offsetHeight - window.innerHeight;
      if (scrollableDistance <= 0) return;

      const currentScroll = -rect.top;
      const progress = Math.min(Math.max(currentScroll / scrollableDistance, 0), 0.999);
      const index = Math.floor(progress * sectors.length);

      setActiveSector((prev) => (prev !== index ? index : prev));
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // phones: keep the active sector's tab in view in the sliding tab strip
  useEffect(() => {
    const tab = document.querySelectorAll('.wp-tabs .wp-tab')[activeSector];
    const strip = tab?.parentElement;
    if (!tab || !strip || strip.scrollWidth <= strip.clientWidth) return;
    strip.scrollTo({ left: tab.offsetLeft - (strip.clientWidth - tab.offsetWidth) / 2, behavior: 'smooth' });
  }, [activeSector]);

  const handleSectorClick = (index, behavior = 'smooth') => {
    setActiveSector(index);
    const runway = sectorsRunwayRef.current;
    if (!runway) return;
    const rect = runway.getBoundingClientRect();
    const runwayTop = window.scrollY + rect.top;
    const scrollableDistance = runway.offsetHeight - window.innerHeight;
    const targetScroll = runwayTop + (index / (sectors.length - 1)) * scrollableDistance;
    const lenis = window.__lenis;
    if (lenis) lenis.scrollTo(targetScroll, { immediate: behavior !== 'smooth', duration: 1.2 });
    else window.scrollTo({ top: targetScroll, behavior });
  };

  useEffect(() => {
    const updateRoute = () => {
      const hash = window.location.hash;
      if (hash.startsWith('#sector-')) {
        const index = sectors.findIndex((s) => s.route === hash);
        setRoute('');
        // wait for the home page to be laid out (it may be coming back from the About page)
        let tries = 0;
        const go = () => {
          tries += 1;
          if (!sectorsRunwayRef.current && tries < 40) { setTimeout(go, 50); return; }
          const jump = () => {
            if (index >= 0) handleSectorClick(index, 'auto');
            else document.getElementById('capabilities')?.scrollIntoView();
          };
          jump();
          setTimeout(jump, 400); // again once images above have laid out
        };
        setTimeout(go, 50);
        return;
      }
      setRoute(hash);
      if (hash === '#about-us' || hash === '#careers') {
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      } else if (hash === '#capabilities') {
        setTimeout(() => {
          const el = document.getElementById('capabilities');
          if (el) { if (window.__lenis) window.__lenis.scrollTo(el, { duration: 1.4 }); else el.scrollIntoView({ behavior: 'smooth' }); }
        }, 50);
      } else if (hash) {
        setTimeout(() => {
          const el = document.querySelector(hash);
          if (el) { if (window.__lenis) window.__lenis.scrollTo(el, { duration: 1.4 }); else el.scrollIntoView({ behavior: 'smooth' }); }
        }, 50);
      }
    };
    window.addEventListener('hashchange', updateRoute);
    if (window.location.hash.startsWith('#sector-')) updateRoute();
    return () => window.removeEventListener('hashchange', updateRoute);
  }, []);
  useEffect(() => {
    const section = capabilitiesRef.current;
    if (!section) return undefined;
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { setCapabilitiesVisible(true); observer.disconnect(); } }, { threshold: 0.18 });
    observer.observe(section);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const section = productsRef.current;
    if (!section) return undefined;
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { setProductsVisible(true); observer.disconnect(); } }, { threshold: 0.14 });
    observer.observe(section);
    return () => observer.disconnect();
  }, []);

  if (route === '#about-us') return <><AboutPage /><CookieConsent /></>;
  if (route === '#careers') return <><CareersPage /><CookieConsent /></>;
  return <div className="pdf-site">
    <SiteNavbar />
    <main>
      <div ref={heroRunwayRef} className="hero-runway">
      <section id="home" className="pdf-hero">
        <HeroForge scrollRef={heroRunwayRef} onFinish={(shown = true) => setHeroTextReady(shown)} />
        <div className="pdf-hero-inner">
          <h1 className={`hero-statement ${heroTextReady ? 'is-animated' : ''}`}>
            <div className="line-wrapper">
              <span className="hero-line hero-line-1">
                <ScrambleText play={heroTextReady} segments="Weaving" />
              </span>
            </div>
            <div className="line-wrapper">
              <span className="hero-line hero-line-2">
                <ScrambleText
                  play={heroTextReady}
                  delay={260}
                  segments={[{ text: 'ideas into ' }, { text: 'shapes', as: 'em' }]}
                />
              </span>
            </div>
          </h1>
          <div className={`hero-desc-wrapper ${heroTextReady ? 'is-animated' : ''}`}>
            <p className="pdf-description">
              <span className="hero-desc-line">
                <ScrambleText play={heroTextReady} delay={850} stagger={18} scramble={300} segments="Precision made for" />
              </span>
              <span className="hero-desc-line">
                <ScrambleText play={heroTextReady} delay={1050} stagger={18} scramble={300} segments="high-performance applications." />
              </span>
            </p>
          </div>
        </div>
      </section>
      </div>
      <section id="capabilities" ref={capabilitiesRef} className={`pdf-capabilities-section ${capabilitiesVisible ? 'is-visible' : ''}`}>
        <div className="capabilities-intro-bar">
          <div className="sectors-lineup" aria-hidden="true">
            <img src="/images/sectors-lineup.png" alt="" />
          </div>
          <div className="capabilities-heading">
            <span className="capabilities-kicker">Sectors</span>
            <h2>ENGINEERED<br /><em>ACROSS</em><br />INDUSTRIES.</h2>
          </div>
          <p className="pdf-capabilities-description">
            High-performance composite solutions engineered to meet the unique demands of the world&apos;s most challenging applications.
          </p>
        </div>

        {/* Pinned scroll runway: sectors update in the exact same frame */}
        <div ref={sectorsRunwayRef} className="sectors-runway">
          <div className="sectors-sticky-stage">
            {/* Ironova-style process layout */}

            <nav className="wp-tabs" aria-label="Sectors">
              {sectors.map((s, index) => (
                <button
                  type="button"
                  key={s.id}
                  className={`wp-tab ${activeSector === index ? 'is-active' : ''}`}
                  onClick={() => handleSectorClick(index)}
                  aria-current={activeSector === index ? 'true' : undefined}
                >
                  <span className="wp-tab__step">Sector {s.number}</span>
                  <span className="wp-tab__name">{titleCase(s.name)}</span>
                </button>
              ))}
            </nav>

            <div className="wp-stage" key={sectors[activeSector].id}>
              <div className="wp-number" aria-hidden="true">{sectors[activeSector].number}</div>
              <div className="wp-name">{titleCase(sectors[activeSector].name)}</div>

              <div className="wp-body">
                <div className="wp-media">
                  <img
                    src={sectors[activeSector].image}
                    style={{ objectPosition: sectors[activeSector].imagePosition || 'center' }}
                    alt=""
                    onError={(e) => { const fb = sectors[activeSector].fallback; if (fb && !e.currentTarget.src.endsWith(fb)) e.currentTarget.src = fb; }}
                  />
                </div>

                <div className="wp-copy">
                  <div>
                    <h3 className="wp-title">{sentenceCase(sectors[activeSector].heading)}</h3>
                    <p className="wp-desc">{sectors[activeSector].description}</p>
                  </div>
                  <ul className="wp-tags">
                    {sectors[activeSector].capabilities.map((item) => <li key={item}>{item}</li>)}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
      <section id="manufacturing" className="manufacturing-capabilities" aria-labelledby="manufacturing-capabilities-title">
        <div className="manufacturing-capabilities__header">
          <span>Capabilities</span>
          <h2 id="manufacturing-capabilities-title">MANUFACTURING <i>&amp; MACHINE</i> CAPABILITIES</h2>
          <p>End-to-end composite manufacturing and precision machining capabilities to deliver high-performance, reliable, and customized solutions.</p>
        </div>
        <div className="mc-core">
          <h3 className="mc-sub">Our process</h3>
          <ProcessSteps />
        </div>
        <figure className="mc-feature">
          <img src="/images/about-factory-hero.png" alt="Composite manufacturing facility" />
          <figcaption>
            <span>From concept to production</span>
            <p>A wide range of composite materials and engineered components, tailored to the demands of every industry we serve.</p>
          </figcaption>
        </figure>
      </section>
      <section id="products" ref={productsRef} className={`pdf-products product-catalogue ${productsVisible ? 'is-visible' : ''}`}>
        <header className="product-catalogue-heading pc-simple-head"><div><span>Products</span><h2>Standard range</h2></div></header>
        <ProductCarousel products={products} titleCase={titleCase} />
      </section>
      <SiteFooter />
    </main>
    <CookieConsent />
  </div>;
}
