import Link from 'next/link';
import { Carousel, Fact, Nav, Part, Plate, Show } from '../components/ok.jsx';
import { Mark } from '../components/mark.jsx';
import { marks } from './marks.js';

const byBlack = marks.toSorted((a, b) => b.black - a.black), most = byBlack[0], least = byBlack.at(-1);
const mean = marks.reduce((sum, m) => sum + m.black, 0) / marks.length;

export default function Page() {
  return (
    <>
      <Nav name="Bureau of Marks" places={[['/register', 'Register']]}><a href="#method">Method</a><a href="#loans">Loans</a></Nav>
      <main className="ok-wrap">
        <div className="hero">
          <Part is="fit" as="h1" className="ok-fit">Every mark is taken</Part>
          <div className="ok-media"><Show name="quarters" across={7} moment /></div>
          <div>
            <p className="ok-lede">The bureau keeps forty marks for organisations that needed one and never opened. Each has been weighed.</p>
            <Link className="ok-button" href="/register">Open the register</Link>
          </div>
        </div>

        <section>
          <dl className="ok-facts">
            <div><dt>marks on the register, none of them in use</dt><dd>{marks.length}</dd></div>
            <div><dt>of its square is black, in the average mark</dt><dd>{mean.toFixed(1)}%</dd></div>
            <div><dt>in the heaviest, held by {most.holder}</dt><dd>{most.black}%</dd></div>
            <div><dt>in the lightest, held by {least.holder}</dt><dd>{least.black}%</dd></div>
          </dl>
        </section>

        <section id="method" className="figure">
          <div>
            <h2 className="big">Two circles are filed as one</h2>
            <p className="ok-lede">Move the red circle. What the two have in common is <Fact of="pair.shared" />. The bureau charges for it once.</p>
          </div>
          <figure><Plate show="embrace" id="pair" /><figcaption className="ok-caption">Two circles of radius 1. The part they share is measured from the drawing.</figcaption></figure>
        </section>

        <section id="loans">
          <div className="ok-head"><h2 className="big">Out on loan</h2><Link className="ok-more" href="/register">All {marks.length}</Link></div>
          <Carousel label="Marks out on loan" edge>
            {['nave', 'trade', 'fold', 'tide', 'knot', 'weir', 'coil'].map((name) => marks.find((m) => m.name === name)).map((m) => (
              <article key={m.name}>
                <div className="poster"><Mark name={m.name} id={`loan-${m.name}`} /></div>
                <div className="under"><h3>{m.holder}</h3><span>{m.black}%</span></div>
              </article>
            ))}
          </Carousel>
        </section>

        <section className="ok-well ok-surface-inverse">
          <div className="ok-well__words"><h2 className="big">Melt them down and see what you have</h2><div><p>Hold any number of marks. The register adds up the black and tells you how large a square it would fill.</p><Link className="ok-button" href="/register">Hold a mark</Link></div></div>
          <div className="ok-well__show"><Show name="endless" weight={2} /></div>
        </section>
      </main>
      <footer className="ok-footer end"><div className="ok-wrap">
        <Part is="letters fit" as="p" className="ok-fit ok-footer__name">Taken</Part>
        <div className="ok-footer__small"><span>An invented bureau. The percentages are measured.</span><Link href="/register">Register</Link></div>
      </div></footer>
    </>
  );
}
