import SiteNavbar from './components/SiteNavbar';
import SiteFooter from './components/SiteFooter';

// About us: same language as the landing page (black, NB International capitals, plain labels, hairlines),
// with its own layout per section
const capabilities = [
  ['Composite engineering', 'Laminate design, CAD/CAE and simulation for structures that are light, stiff and strong.'],
  ['Tooling & manufacturing', 'Moulds, fixtures and composite production, from the first prototype to batch parts.'],
  ['Material optimisation', 'The right fibre, resin and layup for each part: weight, strength and cost in balance.'],
  ['Application-specific solutions', 'Parts engineered around the loads and environment of every application.'],
];
const steps = [
  ['01', 'Material preparation', '/images/hero_carbon_weave.jpg'],
  ['02', 'Precision hand layup', '/images/portrait_composite_part.jpg'],
  ['03', 'Vacuum infusion', '/images/precision_composite_hardware.jpg'],
  ['04', 'Curing & finishing', '/images/square_autoclave.jpg'],
];
const metrics = [
  ['5+', 'Industries served'],
  ['Multi-process', 'Manufacturing capability'],
  ['Engineered', 'For high-performance applications'],
];

export default function AboutPage() {
  return (
    <div className="pdf-site about-v2">
      <SiteNavbar />
      <main>
        <section className="ab-hero" aria-labelledby="about-title">
          <img className="ab-hero__img" src="/images/about-hq-dusk.jpg" alt="Any Composites facility at dusk" />
          <div className="ab-hero__shade" aria-hidden="true" />
          <div className="ab-hero__content">
            <div className="ab-hero__meta">
              <span>About us</span>
              <span>Navi Mumbai, India</span>
            </div>
            <h1 id="about-title">Engineering lightweight<br />performance.</h1>
            <p>Advanced composite manufacturing for high-strength, lightweight and durable applications.</p>
          </div>
        </section>

        <section className="ab-statement" aria-label="Who we are">
          <span className="ab-label">Who we are</span>
          <p>
            <strong>ANY COMPOSITES is an engineering-focused manufacturer specialising in advanced composite structures.</strong>{' '}
            We combine material expertise, design engineering and precision manufacturing to deliver reliable,
            high-performance solutions across industries.
          </p>
        </section>

        <section className="ab-caps" aria-labelledby="ab-caps-title">
          <div className="ab-head">
            <span className="ab-label">Our capabilities</span>
            <h2 id="ab-caps-title">What we do.</h2>
          </div>
          <ol className="ab-caps__grid">
            {capabilities.map(([title, text], i) => (
              <li key={title}>
                <span className="ab-num">{String(i + 1).padStart(2, '0')}</span>
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="ab-process" aria-labelledby="ab-process-title">
          <div className="ab-head ab-head--split">
            <div>
              <span className="ab-label">Manufacturing expertise</span>
              <h2 id="ab-process-title">From fibre<br />to part.</h2>
            </div>
            <p>Every part goes through the same controlled process, from cut fabric to a cured, finished laminate.</p>
          </div>
          <div className="ab-process__strip">
            {steps.map(([num, title, image]) => (
              <figure key={num}>
                <div className="ab-process__img"><img src={image} alt={title} loading="lazy" /></div>
                <figcaption><span className="ab-num">{num}</span>{title}</figcaption>
              </figure>
            ))}
          </div>
        </section>

        <section className="ab-metrics" aria-label="Key facts">
          {metrics.map(([value, label]) => (
            <div key={value}>
              <strong>{value}</strong>
              <span>{label}</span>
            </div>
          ))}
        </section>

        <SiteFooter />
      </main>
    </div>
  );
}
