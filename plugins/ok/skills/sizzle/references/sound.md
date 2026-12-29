# Sound

Sound is made in code from the film itself: a chord for each shot, a pulse on the beat, a sound for each cut, and whatever happens on screen. It is there from the first render, at broadcast loudness, and the same every time.

## Set the music

`sound: { key: 'D', mood: 'minor', music: 'pulse' }` on the film.

- `mood`: `minor` for night, distance, weather, thought. `major` for morning, food, play, an answer.
- `music`: `pulse`, or `still` for held chords with no beat, or `none` for only the sounds of things.
- `drums: false` keeps the tune and its build, with no drum. For a concert hall, a library, early morning.
- `cuts: false` and `words: false` take away the sounds that cuts and words make by themselves. Do it when they are louder than what you want heard, or when you give a cut a sound of its own.
- `sound: false` for silence, when it was asked for.

`energy` on a shot sets how much is playing: 0 is held chords and air, 1 is the pulse, 2 adds drums, 3 is everything. Left out, it builds and falls away by itself. Set it when the turn comes somewhere else. Go to 3 once, for two to four shots, and drop to 0 or 1 right after.

## Give each thing its sound

`sound: { play: 'switch', at: 2 }` on a shot, or a list. `at` is in beats, `for` is how long, `level` is 1, `pan` goes from -1 on the left to 1 on the right (a pair moves across), `pitch` is 1, and 2 is an octave up. `pluck` and `bell` take a `note` instead, to play a tune: 60 is middle C, 61 the key above it. Stay in the film's key.

| | |
| --- | --- |
| Once | `tap`, `tick`, `switch`, `pluck`, `bell`, `thud`, `drop` |
| Going on, with `for` | `wind`, `water`, `rails`, `hum`, `breath`, `crackle`, `rumble` |
| Something moving | `whoosh` (passes at `at`), `rise` (arrives at `at`) |

`every: 1` repeats a sound that happens once, each beat, for as long as `for` says or until the shot ends. For `rails` it is how often the wheels cross a joint.

- One sound for each thing that lands, opens, lights or turns off, on the frame it happens. Two going at once at most, unless the film is about two sounds.
- What goes on (wind, water, a hum) stays under everything: a `level` of 0.1 to 0.5.
- Leave a hole before the turn: half a beat with only air makes the next sound twice as large.
- The last sound belongs to the last thing seen. Then let it ring.

Cuts, words, taps on a filmed screen, everything a floor does and everything that lands with weight have theirs already. `sound: false` inside `floor` or `weight` quiets its knocks, and `loud: 0.5` inside `weight` softens them. `at` can be the moment something lands: `at: 'bean lands'`. `sound: false` inside `screen` quiets the taps.

## A supplied track

1. Measure it: `node ${CLAUDE_PLUGIN_ROOT}/skills/sizzle/sound.mjs track.mp3`. It gives the `beat` for the film and the `--offset` of the first beat.
2. Set `beat` to that, fractions and all. Every cut and every `at` now falls on the track. Frame numbers written into `move` or `draw` do not: count those in `beat` too. An older film may refuse a fraction: run `new.mjs update` on its folder.
3. Fit the shots to it again. Let cuts fall every four beats where they can. Let the last shot take the odd part of a beat, so the length is exact.
4. Choose the part of the track. Measure how loud each second is, find where it opens up, and start so that this meets the turn. Move the start by whole bars, four beats at a time.
5. Give any `note` you set yourself a place in the track's key, or use sounds with no note, such as `tick` and `thud`.
6. Render with `--audio track.mp3 --offset 0.31`. The track takes the place of the music. The film's own sounds stay, over it: turn them off with `cuts: false` and `words: false` if the track should be alone.

To start the track further in, add whole beats to the offset: a beat is `beat / 30` seconds. It fades over the last half second; for a longer fade, give it a trimmed copy made with ffmpeg's `afade`. `review.mjs` measures the film's own score and not the track, so measure the finished file. Say in the handover that the tempo was measured, and not heard.

## Check it

You cannot hear it, so measure it. `review.mjs` gives the loudness, and names clipping and gaps. To see it: `ffmpeg -v error -i film.mp4 -lavfi "showwavespic=s=1600x240:colors=black[w];color=white:s=1600x240[g];[g][w]overlay" -frames:v 1 wave.png`. The tallest part belongs under the turn. Say in the handover that it was measured and not heard.
