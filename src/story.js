import { PageScene } from './scenes/page.js';
import { WorldScene } from './scenes/world.js';
import { FilmScene } from './scenes/film.js';
import { CutScene } from './scenes/cut.js';
import { CinemaScene } from './scenes/cinema.js';

// The whole film, in scroll units (~1 unit ≈ a few wheel ticks).
// len: how long the scene lasts. out: wipe into the next scene (mode 0 ink, 1 zoom, 2 ink ring).
// locks: story beats that fire `event` when the scroll passes `at`. subs: subtitles (pos tl / tr / bl / br).
// EDIT: change any subtitle text here.
export const STORY = [
  {
    Scene: PageScene,
    act: ['Act I', 'Blank', 'Page'],
    len: 7,
    out: { mode: 0, len: 0.9 },
    locks: [{ at: 2.3, event: 'type' }],
    subs: [
      { text: "I'm Ayush. First-year CS\nat Newton School of Technology.", from: 1.0, to: 1.8, pos: 'tl' },
      { text: 'Before any of it,\nthere was a blinking cursor.', from: 1.8, to: 2.6, pos: 'br' },
      { text: 'So I started typing.', from: 2.7, to: 3.7, pos: 'tl' },
      { text: 'Line by line,\nthe code became a place.', from: 4.4, to: 5.8, pos: 'bl' }
    ]
  },
  {
    Scene: WorldScene,
    act: ['Act II', 'Building', 'Worlds'],
    len: 4.4,
    out: { mode: 1, len: 1 },
    locks: [{ at: 2.6, event: 'roll' }],
    subs: [
      { text: 'Code can build places\nyou can walk around in.', from: 1.1, to: 1.9, pos: 'tl' },
      { text: 'So I build them.', from: 1.9, to: 2.6, pos: 'br' },
      { text: 'Then I film them.', from: 2.7, to: 3.4, pos: 'tl' }
    ]
  },
  {
    Scene: FilmScene,
    act: ['Act III', 'Through', 'the Lens'],
    len: 4.5,
    out: { mode: 0, len: 0.9 },
    locks: [],
    subs: [
      { text: 'Code was half of it.\nVideo was the other half.', from: 1.1, to: 1.9, pos: 'tl' },
      { text: 'After Effects open,\nheadphones on.', from: 2.0, to: 2.8, pos: 'br' },
      { text: 'Then hours of footage\nwait to be cut.', from: 2.9, to: 3.6, pos: 'bl' }
    ]
  },
  {
    Scene: CutScene,
    act: ['Act IV', 'The', 'Cut'],
    len: 5.4,
    out: { mode: 2, len: 1 },
    locks: [
      { at: 2.0, event: 'cut' },
      { at: 3.5, event: 'grade' }
    ],
    subs: [
      { text: 'This is the part I love.', from: 1.1, to: 1.6, pos: 'tl' },
      { text: 'Every cut is a choice.', from: 1.6, to: 2.0, pos: 'br' },
      { text: "Cut what doesn't\nserve the story.", from: 2.2, to: 3.2, pos: 'tl' },
      { text: 'Color decides\nhow it feels.', from: 3.6, to: 4.6, pos: 'bl' }
    ]
  },
  {
    Scene: CinemaScene,
    act: ['Act V', 'The', 'Premiere'],
    title: false, // the cinema screen already shows the name
    len: 4.2,
    locks: [],
    subs: [
      { text: 'Lights down.', from: 1.1, to: 1.8, pos: 'tl' },
      { text: 'Four projects showing tonight.\nStay for the credits.', from: 1.9, to: 2.9, pos: 'br' }
    ]
  }
];
