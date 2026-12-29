// A mark, drawn wherever this runs, on the server too: it is only text.
import '../public/_ok/ok.marks.js';

export function Mark({ name, label, construction = false, id = name, ...rest }) {
  return <span {...rest} style={{ display: 'block', ...rest.style }} dangerouslySetInnerHTML={{ __html: globalThis.OKMarks.svg(name, { label, construction, id }) }} />;
}
