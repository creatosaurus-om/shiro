# Cue sheet

Times count from the start of the scene. "Silence" is measured: how long the output stays below -42 dB before the hit (rain, score, echoes and steps are all gone). "Paws" means that only Shiro's own running feet are left. All hits start 0 to 30 ms after their picture.
Check again after any change: `node sndtest.cjs LIST.json`, then `python3 tools/silence.py x.wav` (every hit: silence, level, delay, what the picture did) and `python3 tools/cues.py x.json [from to]` (everything heard and seen, in order).

## Rules
1. Silence first, 0.8 to 2 s, and never the same length twice for a catch. `snd.brace(s)` takes away rain, music, echoes, boots, breath and heart. What a scene plays after that call is heard alone.
2. Picture and sound in the same frame. A recording that starts with air has a `head` in `site/snd/index.json` and is started later in the file.
3. One hit, one scare sound. Voices and roars come 0.4 to 0.9 s later. A cat is only a cat: no strings.
4. After a hit: ringing ears, then the air comes back over 5 to 7 s, the score last.
5. About every 1 to 2 minutes the sound stops and nothing happens at all. No silence can be trusted.
6. No thunder on the frame of a slam. Things that fall are heard when they land.

## How to write a cue
`snd.before(1)` right before a `shot()`: its last second is silent, the hit follows the cut. `snd.brace(1); yield* wait(1);` inside free play. `if (t > a && t - h.dt <= a) snd.brace(b - a)` inside a loop with the hit at b. `snd.after(0.5, f)` for what comes later, by the clock of the sound.

## Every catch
| Scene | Picture | Sound | Silence before |
|---|---|---|---|
| Any catch, `X.lunge` / `X.fail` | the picture stops, dark in 0.12 s, then his face | `hit('face')`: in turn his throat and a door, or strings and his scream; under both blow, blade and thread; ringing after 0.9 s | 0.85 to 1.95 s, random |
| `drag` | thrown on his side, pulled backwards | body, yelp, blade over the floor | 0.8 to 1.15 s |
| `real` | 0.45 s dark, his sewn face comes near, at 1.18 s the mouth opens | sting on the mouth, nothing on the face | 1.1 s |
| night `leg` | 0.95 s Shiro looks at us; he is pulled away | body, yelp; blade; slam with the black | 0.8 s |
| night `dark` | light, light, long dark, his face at the floor | switch; steps twice, then none; sting 0.42 s after the light | 1.3 s, one click in it |
| night `lift` | dark; he holds you up; stitches give at 3.05 s | body; breath, held at 2.35 s; the thread snaps and tears | 0.9 s, 0.7 s |
| night `above` | he comes down behind you, 2.25 s: gone | creaks until 1.2 s, then nothing; sting, yelp | 1.0 s |
| night `fall` | stairs, his feet, his face 2.5 s | tumbling, breath at 0.9 s, sting | 0.8 s |
| night `slit` | the doors open 1.55 s | he breathes, then holds it; doors and sting | 0.8 s |
| night `rubble` | he lies down to look, mouth 1.5 s | breath, sting | 0.8 s |
| night `hana` | her head turns too far; his face 2.61 s | neck cracks until 1.7 s; the rest of the turn is silent; sting | 0.8 s |
| night `lap` | eyes close, open, 4.5 s | six hummed notes, then none; sting | 1.1 s |
| night `glass` | the photograph is turned over 4.75 s | breath, crack at 3.2 s, slam | 0.9 s |
| arms (24-29, 34) | 0.88 s dark, then all the arms | body, whisper, yelp | 0.8 s |
| `childCatch` (30-33) | head turns; 2 s nothing; the eyes open | cracks, two drops of water, sting; the laugh 1.3 s later in the dark | 2 s |
| `stoneCatch` (31) | the stone head turns, is there at 1.42 s | grinding until 0.45 s, sting | 0.9 s |

## The story
| CP | Picture | Sound | Silence before |
|---|---|---|---|
| 0 | the hand closes round the glass | glass | drops only |
| 1 | anklets on the slope below the road keep step with Shiro; then a voice calls Hana (K20) | `ghungroo`, one step at a time; the voice | 1.2 s |
| 2 | the drum; the cat leaps over the lens (13.6 s) | two rattles; cat and blow | 1.25 s |
| 2 | he stops beside Hana, then turns his head to Shiro | nothing at all, and no sting | 6.6 s |
| 2 | his back goes down the lane, all lamps out | blade at 0.4 s; low boom | 0.9 s |
| 6 | a door opens and the dark blinks (one in eight) | the hinge stops half way; sting | 0.95 s |
| 7 | he sees you | sting on the frame, roar 0.55 s later | none: it is your mistake |
| 8 | the thing in the quilt shows itself (9.4 s) | boom | 1.2 s |
| 9/10 | he leans over sleeping Hana | the room is empty for a second; `hit('seen')` | 0.9 s |
| 10 | under the bed | boom | 0.75 s |
| 12 | the salt jar; he is behind her (6.8 s) | sting; jars fall one by one | 1.05 s |
| 12 | he puts the receiver back, then stands there | click; sting | 0.6 s |
| 21 | teeth, hair in the earth | paws stop; sting | 0.9 s |
| 22 | the photograph blows apart | slam and black | 0.9 s |
| 22 | his face heals in the picture | crack; glass and boom | 0.85 s |
| 13/23 | digging up the dog; the cat; then the doorway | cat; 1.1 s of nothing; `hit('seen')` | 1.3 s, 1.0 s |
| 13 | she is taken: the front door | slam and lock | |
| 14 | mirror: he is far behind you, no sound tells you | nothing at all; then a breath at your ear | 2.2 s |
| 14 | mirror cracks | glass and sting | 0.95 s |
| 15 | the puppets fall | click, sting, crash | 0.7 s |
| 15 | the black water stands up | drops; sting | 1.0 s |
| 16 | morning; her head turns; it is night and he is there | two cracks; only a switch | 1.05 s, and 1.1 s after it |
| 16 | he vanishes, black | sting | 0.7 s |
| 16 | the shutter falls between them | slam; thunder 0.5 s later | |
| 24-29 | he breaks the door | door; roar 0.4 s later | |
| 24-29 | her back in the corridor; his face on it | crack; sting as you pass | 1 s, paws |
| 24-29 | he crawls over you on the wall | scraping stops 4 m away; sting; crash behind; roar | 1.3 s, paws |
| 24-29 | he is nearer each time the light comes back | steps, steps, steps, then only the switch; sting | 1.1 s, paws |
| 29 | beams come down | thunder and flash; crash when they land (0.56 s) | |
| 30 | the children stand, tilt their heads, are gone | crack at 1.3 s; sting with the black | 1.0 s |
| 31 | hands out of the earth | sting | 0.95 s |
| 32 | the hair in the bucket opens its eyes (3.05 s) | crack 1.5 s; sting; crash; the laugh later | 0.9 s |
| 32 | the hole in the wall looks back | breath, held at 1.0 s; sting at 2.2 s | 1.15 s |
| 33 | the forest before he comes | everything stops; roar | up to 1.6 s |
| 34 | the peephole; an eye | sting | 1.4 s |
| 34 | he stands at the end of the passage; only the head turns | clack with the dark; `hit('seen')`; neck cracks | 2.3 s |
| 34 | the third knot: he comes through the wall | crash and sting, roar 0.5 s later; then slams, things falling, and at the end his fists on the last wall | 1.35 s |
| 34 | the bed falls from the ceiling; the puppets have turned; the glass over the dead breaks | crash and sting; clack, `hit('seen')`; glass and boom | 0.9 s, 1.1 s, 0.8 s |
| 35 | the light on the grave, then a window | nothing; one window after the other, no sound | 2.2 s |
| 17 | a prayer is finished: they all stand still. The stone wakes | `hit('stone')`: fire, bell, sub, then stone grinding | 0.75 to 0.85 s |
| 17 | her prayer breaks: they all hold her | one breath; sting and lightning; thunder in the dark after it | 1.0 s |
| 18 | the four lights go out | boom | 0.7 s |
| 18 | he comes up behind her while the light blinks | nothing; sting with the black | 0.9 s |
| 19 | he takes the blade | roar | 0.8 s |
| 19 | the two of them push | `hit('stab')` | 0.35 s: a jump, not a pause |
| 19 | everything stops | one bell; nine stitches, one by one, over nothing | 3.4 s of quiet |
| 19 | he screams with his own voice | G27; `snd.burn(4.7)`: one scream, at 4.7 s the fire bursts, then ash | 0.55 s |
| 20 | morning | far bells, one tone that is not right | |

## The score (`site/js/score.js`)
Moods: `title`, `calm`, `still`, `hunt`, `chase`, `rite`, `duel`, `end`, `grief`, `dawn`, `none`. They follow by themselves from distance and sight of `st.foe`, his breath (`snd.presence`), darkness, speed of both, `st.rite.n`, the prayer's progress, `st.duel`, the checkpoint and open diary pages. A scene may ask: `X.score.mood('grief', 12)`, `null` gives it back. `X.score.state` shows the numbers.
Fear climbs in seconds and leaves over about ten. The chase does not fade in. When he sees you: high strings; when he is near and unseen: only the floor; in a hiding place: almost nothing, you both listen.
The ritual: one stone, a drum like a heart; two, throats; three, bows; four, women who only breathe. The next voice already stirs while Hana prays for it, and the heart grows faster.
`snd.hush()` over 0.6 or `snd.brace()` cut it in 20 ms. While somebody speaks it steps back (`snd.duck`).

## The owner's own sounds (`tools/snd/owner.py`)
One table says where each is cut from the originals, how loud and how big it becomes; run it with a name to make one again. New calls: `snd.tear(i, g)` thread, `snd.grind(x, sec)` stone, `snd.kill(x)` a lie comes apart, `snd.shades()` voices round you, `snd.fight()` teeth in cloth, `snd.well()`, `snd.burn(sec)`.
The chase is one recording at 0.75 s a beat, so the score's own pulse is silent while it plays.
Two are still to come: `house` (loop, in place of the bed `room`) and `score_ritual` (loop, for `rite`).

## India
The same names play Indian sounds (`tools/snd/india.py`, synthesis only): tanpura (`score_monk`, also very low under the house and title), harmonium (`score_grief`), a cracked shehnai-like cry (`score_horn`, `snd.cry(x)`), dholak (`score_drum`), matka taps (`score_tick`), brass hand bells (`bell_small`, `bell_rin`), a heavy hinged door with saankal (`snd.slide`, `snd.chain(x)`), the mains failing (`hit('dark')`). `snd.ghungroo(x)`: ankle bells walking alone; rare on its own, so keep scripted ones for one place only. Containers: `snd.almirah/cupboard/trunk/drawers/matka/basket/tins/sack/chest()`.
