import '../public/_ok/ok.tokens.css';
import '../public/_ok/ok.css';
import '../public/_ok/ok.deck.css';
import './deck.css';
import deck from './deck';

export const metadata = { title: deck.name };

// data-ok-wait: the parts are started by React, and not by the scripts themselves.
export default function Layout({ children }) {
  return (
    <html lang="en" data-look="plain" data-ok-wait="" suppressHydrationWarning>
      <head>
        {['motion', 'geometry', 'notation', 'marks', 'deck'].map((name) => <script key={name} src={`/_ok/ok.${name}.js`} />)}
      </head>
      <body>{children}</body>
    </html>
  );
}
