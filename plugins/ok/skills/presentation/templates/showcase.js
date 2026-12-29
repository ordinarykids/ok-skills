// A showcase: the piece at full size, one detail at a time, how it behaves, then who made it.
// Put the work in image, film or page. A page is live: the room can watch it being used.
// Every word here is invented. Keep the order that helps you, and replace the rest.
globalThis.deck = {
  name: 'Four rooms',
  template: 'showcase',
  slides: [
    { layout: 'title', title: 'Four marks\nfor four rooms', body: 'Signs for a building with no signs.', by: 'Bureau of Marks\n2027', draw: 'eclipse', move: true,
      notes: 'The building and the bureau are invented for this example.' },
    { layout: 'picture', title: 'The wall by the stairs', body: 'Eleven metres, one colour', draw: 'arches', move: true,
      notes: 'The whole thing first, with nothing beside it. An image or a film goes in the same place.' },
    { layout: 'works', title: 'One for each room', items: [{ title: 'Dusk, where it is quiet', mark: 'dusk', to: 4 }, { title: 'Fold, where paper is kept', mark: 'fold' }, { title: 'Trade, where people meet', mark: 'trade' }, { title: 'Noon, where it is bright', mark: 'noon' }],
      notes: 'Press Dusk to go to it. Give any of them a slide of its own, and to, its number.' },
    { layout: 'show', title: 'Dusk is a circle that has been interrupted', mark: 'dusk', construction: true, body: 'The bars thicken on the way down, and the gaps close.',
      notes: 'One detail to a slide. Say what to look at, then be quiet.' },
    { layout: 'show', title: 'Move the circle', plate: 'embrace', ground: 'primary', turn: 'circle', body: 'What the two share belongs to neither, so it is left out. The numbers follow your hand.',
      notes: 'This one is live. Drag the red point, and let somebody else try.' },
    { layout: 'versus', title: 'Before, and after', items: [{ title: 'Reading room, second floor, left', body: 'Five words, and people still asked.', draw: 'rule' }, { title: 'Dusk', body: 'One mark, seen from the stairs.', mark: 'dusk' }],
      notes: 'What it replaced, fairly shown.' },
    { layout: 'line', title: 'No one has asked the way since', draw: 'orbit', ground: 'accent',
      notes: 'What changed. Invented here, and true in yours.' },
    { layout: 'people', title: 'Who made it', items: [['Ada Lindqvist', 'Drawing'], ['Tomas Berg', 'Walls'], ['Ines Roth', 'Asking people the way'], ['Kofi Mensah', 'Paint']],
      notes: 'Photographs go in as image. Without them each person has a mark.' },
    { layout: 'end', title: 'Come in', body: 'The door is the one with nothing on it.', by: 'Every day until May', draw: 'target',
      notes: 'Leave the last picture up.' },
  ],
};
