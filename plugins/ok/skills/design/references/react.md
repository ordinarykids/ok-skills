# React and Next.js

For a mock-up that will become an app, a prototype with several routes, or when the ask names React or Next.js. For one screen to show someone, a plain page is quicker to open and to send.

```bash
node ${CLAUDE_PLUGIN_ROOT}/system/tools/new.mjs next <dir> --look plain
cd <dir> && npm install && npm run dev
```

`npm install` fetches Next and React from npm, so tell the person before you run it if they did not ask for an app. Nothing is fetched once it runs.

```
app/layout.jsx        the stylesheets, the page scripts and data-look
app/page.jsx          a home page, drawn on the server
app/register/         an app screen: views, search, sort, a grid that re-sorts, a sheet
app/app.css           this app's own layout. Roles and the scale come from public/_ok
components/ok.jsx     the moving parts
components/mark.jsx   a mark, drawn on the server
public/_ok/           the OK system, copied. Leave it as it is; `new.mjs update` refreshes it
```

Replace the subject, the words, both routes, `app/icon.svg` and the name in `package.json`. Keep `components/` and `public/_ok/`, and take out the page scripts in `app/layout.jsx` that nothing uses.

## Parts

```jsx
import { Part, Show, Plate, Fact, Carousel, Nav, Picks, Flip, Floor, Weight, Swap, Segment, Stepper, Sheet, Shuffle, toast } from '../components/ok';

<Part is="fit" as="h1" className="ok-fit">Every mark is taken</Part>
<div className="ok-media" style={{ '--ratio': '3 / 2' }}><Show name={view} weight={2} label="What it shows" /></div>
<p>They share <Fact of="pair.shared" />.</p> <Plate id="pair" show="embrace" />
<Nav name="Sink Street" places={[['/', 'Week'], ['/stock', 'Stock'], ['/yours', 'Yours']]} />
<Picks label="Enlarger" options={[{ name: 'All' }, { name: 'Durst M605', note: '35 mm to 6 × 6' }]} value={at} onChange={setAt} />
<Swap>{total}</Swap>
<Segment label="Show" name="view" options={['All', 'Held']} value={view} onChange={setView} />
<Sheet open={Boolean(chosen)} onClose={() => setChosen(null)} label="Details">…</Sheet>
<Shuffle order={list.map((m) => m.name).join()} className="grid">{list.map((m) => <button key={m.name} data-key={m.name}>…</button>)}</Shuffle>
```

The floor (`floor.md`) has two parts of its own. Run `new.mjs floor <dir>` first:

```jsx
<Flip over={answered} front={<h3>Is this mold?</h3>} back={<h3>Fixed.</h3>} />
<Floor options={wide} tall={tall} still="/floor.png" stillTall="/floor-tall.png" label="What it shows" onPress={({ name }) => …} />
```

`Flip` takes its side from React, which is how a row of cards can turn as something happens. `Floor` needs `options` and `tall` made outside the component, so that they are the same object each time. It fetches the 5 MB only when it is on the page. `still` is a picture of it lying flat, for the moment before: `floor.flat(pen, 0, 0, width, height)` draws one.

Things with weight (`weight.md`) are one part. Run `new.mjs weight <dir>` first:

```jsx
'use client';
const heap = (t) => { t.tray(1); };                       // outside the component, so that it is the same one each time

const table = useRef(null), [many, setMany] = useState(0);
<Weight scene={heap} avoid=".first h1" className="ok-weight--fill" label="Beans in a heap" onReady={(t) => { table.current = t; }} />
<button className="ok-button" onClick={() => { table.current?.disc({ r: 0.4, x: 8, y: table.current.height + 1 }); setMany(many + 1); }}>Add one</button>
<Weight scene={three} onPress={(thing) => choose(thing.name)} label="Three to choose from" />
```

React keeps the count and the choice. The table only shows them. `onReady` comes again when the page changes shape, with an empty table: put back what React knows is there.

Everything that only looks a certain way is a class, exactly as in `components.md`: write `className="ok-button"`, not a Button component, until the app repeats it with its own rules.

## How the two halves share a page

- **React owns what is true**: the choice, the filter, whether a sheet is open. The page scripts own how it moves. Pass state in as props, and take events out as callbacks.
- **A `Part` may rewrite what is inside it** (`fit`, `roll`, `letters`), so give it plain text that does not change. Give it another `key` to start again. Text that changes is a `Swap`.
- `<html data-ok-wait>` in the layout stops the page scripts from starting parts before React is ready. Leave it there.
- Pages are server components. Add `'use client'` only to the piece that holds state.
- **State worth sending someone goes in the address** (`?view=held`), so a link opens the same screen: the page reads `searchParams` on the server and hands it down, and `useAddress` in the register keeps it up to date.
- **What a person did in a mock-up can outlive a reload.** Keep it in `localStorage`, read it in an effect after the first drawing, and give them a way to start again.
- Lists that filter or sort keep `key` and `data-key` the same for the same thing, and `Shuffle` glides them.

## Before it goes out

`npm run build` passes with no warnings. Then, on the built app: no messages in the console, every control works from the keyboard, it reads with scripts off, and `checklist.md` with pictures at 1440 and 390 from `shot.mjs http://localhost:3000/<route> --out shots`. `check.mjs` reads plain pages only, so go through its rules by eye here.
