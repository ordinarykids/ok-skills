// A keynote: one thing to a slide, said once, in very large type. The room listens to you and not to the wall.
// Every word here is invented. Keep the order that helps you, and replace the rest.
globalThis.deck = {
  name: 'Straight lines',
  template: 'keynote',
  slides: [
    { layout: 'title', title: 'Straight lines', body: 'A talk about things that are not bent.', draw: { show: 'net', weight: 3 }, move: true,
      notes: 'Every line in this drawing is straight. The curve is only where they agree. Say that at the end, not now.' },
    { layout: 'line', title: 'Nobody has ever seen one', ground: 'inverse',
      notes: 'Wait.' },
    { layout: 'number', value: '0', title: 'straight lines in nature, counted twice', ground: 'accent', turn: 'circle',
      notes: 'A joke with a method. Light in empty space comes closest, and it bends near anything heavy.' },
    { layout: 'section', title: 'The edge\nof a table', draw: 'quarters', place: 'full', turn: 'tiles',
      notes: 'The first part: the ones we make.' },
    { layout: 'chart', title: 'Four tables, one ruler, no winners', bars: [['Kitchen', 2.1], ['Library', 0.4], ['Workshop', 6], ['Office', 0.9]], unit: 'mm', point: 3, body: 'How far each one bends over its length.',
      notes: 'Invented measurements. The workshop table is, strictly, a bowl.' },
    { layout: 'section', title: 'The line\nto the bank', ground: 'inverse', draw: { show: 'twist', weight: 3 }, turn: 'rise',
      notes: 'The second part: the ones we stand in.' },
    { layout: 'quote', title: 'I was behind you, and then the line went round a plant.', by: 'Overheard, never settled', ground: 'inverse',
      notes: 'Say it. Do not read it.' },
    { layout: 'line', title: 'A straight line is a promise two points make', ground: 'primary', draw: 'fan', place: 'full',
      notes: 'The turn. Everything before was about lines, and everything after is about points.' },
    { layout: 'line', title: 'So move one of the points', ground: 'accent',
      notes: 'What they take home.' },
    { layout: 'end', title: 'Bend something', body: 'Thank you.', draw: { show: 'lens', weight: 3 }, move: true,
      notes: 'Now tell them about the first drawing.' },
  ],
};
