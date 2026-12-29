# Voices: how to make them and put them in the game

The words are in `voices/script.txt`. The page `voices/kit.html` has every text ready to copy.

## Which tool

Prices are from their own web pages on 28 December 2026.

| Tool | Quality for this game | Price | Can you sell the game? |
|---|---|---|---|
| **ElevenLabs** (use this one) | The best acting of the three. It can whisper, cry and scream in Hindi. It reads directions like `[whispers]`. | Free: 10,000 credits. Starter: $6 a month, 30,000 credits. The page offers the first month for $1. | Starter and higher plans have a commercial licence. The free plan does not list one. |
| Sarvam AI (Bulbul) | An Indian company. Made for Indian languages, but more for reading and phone calls than for acting. We did not test it. | About 2 to 3 rupees for 1,000 letters. 100 rupees free at the start. | Their price page does not say. Read their terms first. |
| Cartesia | Fast and natural. Its price page does not say if it has Hindi. We did not test it. | Free: 20,000 credits. Pro: $5 a month. | Only with a paid plan. |

One full round of voices and sounds needs about 25,000 ElevenLabs credits.
**If you made the files on the free plan and you want to sell the game or earn money with it, make them again on a paid plan.**

## The voices

| Who | Voice | File name |
|---|---|---|
| Hana (Hana), and the false Hana | Woman, 24, warm, soft, close | `hana1`, `hana2`, `hana_extra` |
| Genzo | Man, about 58, very deep, dry, slow | `genzo`, `genzo_extra` |
| Grandmother Kiku | Woman, 80, thin, shaky, kind | `kiku`, `kiku_extra` |
| Mr. Sato | Man, 65, tired, worried | `sato`, `sato_extra` |
| Chhotu, the child | A light, thin **adult** woman's voice. ElevenLabs blocks child voices. The game makes it younger. | `child` |

The false Hana must have the same voice as Hana. The game changes it a little.
Do not add echo or effects. Do not copy the voice of a real person.

## Settings in ElevenLabs

1. Open **Text to Speech**. Choose the voice. Choose the model **Eleven v3** or newer.
2. Set stability to **Creative** or **Natural**. "Robust" sounds flat.
3. Paste the text from `voices/kit.html`. Generate. Listen once.
4. If one line is bad, make only that line again and save it with its number, for example `H88.mp3`.
5. Download as MP3. Do not cut anything. Pauses between the lines are good.

## Put them in the game

Put all files in one folder. Other names are fine: the program listens to the words and finds the right line.
Sound effects in the same folder are left alone.

```
pip install numpy scipy faster-whisper      (only once)
node voices/import.cjs FOLDER --dry         look only, change nothing
node voices/import.cjs FOLDER               cut, clean and pack
node voices/extract.cjs                     list of all lines, and what does not fit
node build.cjs
```

The first run downloads a listening model (about 1.6 GB, free). `ffmpeg` must be installed.

The program does this for you:
- finds each line and cuts it out
- takes the clearest one if there are two
- makes all lines equally loud
- gives each character their sound: Genzo becomes deeper and doubled, the telephone sounds like a telephone, the child gets an echo that starts before he speaks
- keeps all voices together under 1.6 MB

At the end it says which lines are **MISSING** and which you should **LISTEN TO**.

More:
- `--only H05,G01` does only these lines. `--keep` keeps the old ones that are not in the folder.
- Wrong cut, or you like another take more? Write `voices/takes.json`:
  `{"H05": {"file": "hana1", "from": 12.1, "to": 14.0}}` (seconds in that file), then run it again with all the files.

## What you hear when a line is missing

The words are still written on the screen. Hana is silent. Genzo breathes, the child whispers. There is never a robot voice.

## Lines made without ElevenLabs
97 lines (H60-H121, F, G, K09, K15, K20) were spoken by Chatterbox Multilingual (MIT, resemble-ai) from the owner's own recordings as voice samples; Genzo comes from Mr. Sato's voice, 6 semitones lower and slower. Scripts: `tools/tts/` (plan, gen, score, best, fin; run in a folder with a Python 3.11 environment), then `node voices/import.cjs FOLDER --keep --kbps 26`. G06 and G27-G30 have no words and stay library sounds. A better recording of any line may replace these at any time.
