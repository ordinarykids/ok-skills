'use client';
// Slides of your own, in React. Name one here, and use it in deck.js:
//   { layout: 'own', slide: 'Meter', title: 'What the slide is about', steps: 2, notes: '…' }
// The slide is 1600 by 900, whatever the window. useStep() gives the step it is at, from 0, and -1 while
// another slide is showing. What you put on it takes clicks and keys if it is inside [data-live].
//
//   function Meter() {
//     const step = useStep();
//     return <h2 className="dk-head" style={{ fontSize: 160 }}>{step < 1 ? 'Before' : 'After'}</h2>;
//   }
//   export const slides = { Meter };
import { useStep } from '../components/deck'; // eslint-disable-line no-unused-vars

export const slides = {};
