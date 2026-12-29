import '../public/_ok/ok.tokens.css';
import '../public/_ok/ok.css';
import './app.css';

export const metadata = { title: 'Bureau of Marks', description: 'Forty marks, who holds them, and how much of its square each one blackens.' };

// data-ok-wait: the parts are started by React, from components/ok.jsx, and not by the script itself.
export default function Layout({ children }) {
  return (
    <html lang="en" data-look="plain" data-ok-wait="" suppressHydrationWarning>
      <head>
        {['geometry', 'notation', 'marks', 'motion'].map((name) => <script key={name} src={`/_ok/ok.${name}.js`} />)}
      </head>
      <body>{children}</body>
    </html>
  );
}
