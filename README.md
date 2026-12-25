# Kribbage

Two-handed Cribbage for KDE Plasma: you against the computer, first to 121,
pegged along a trail through the woods.

![Choosing for the crib on the Autumn trail: the hint lifts two of six cards and says what they average](assets/readme/hand.jpg)

Standard Cribbage rules, played offline. Free and open source.

## What you get

- **A full game of Cribbage.** The deal, the crib, the starter, the play to
  31 with go and last card, the show, and skunks. Every hand's count is
  shown line by line, so you can see where each point came from.
- **A play you can follow.** Cards cross from hand to table, the ones that
  score light up, and cards from before the count went back to zero stay in
  view.
- **A computer opponent at three strengths:** Easy, Steady and Sharp. Sharp
  plays the hand out in its head before it lays a card. None of them ever
  sees yours.
- **Single games or matches,** best of 3, 5 or 7. A skunk counts two games,
  a double skunk three.
- **Help for a first game.** New to Cribbage? Kribbage asks once, then
  explains each part of the game the first time it comes up. The rules are
  also on one page, with a hand counted line by line.
- **Advice, if you want it.** Ask for a hint while you choose for the crib or
  lay a card, and after the count see how your two crib cards compared with
  the best two. Switch it
  off in the menu.
- **Sounds of its own.** Cards, wooden pegs, a knock for go, and wind and
  birdsong if you turn the woods on. Or none at all.
- **Easier to read, or to hear.** Text, buttons and cards come in three
  sizes, starting from your system's text size. With a screen reader the game
  says each card laid, the count, your turn and every hand as it is counted.
- **Your game waits for you.** Close the window mid-hand and Kribbage opens
  on the same cards, pegs and count, at the size you left it.
- **A record worth keeping.** Wins and losses against each opponent, your best
  and average hand, and after every game where the points came from: the play,
  your hands or your cribs.
- **A trail instead of a board.** Your pegs walk a path through Forest,
  Autumn or Winter.
- **Pegs with a life of their own.** Walking boots, leapfrogs, songbirds,
  gnomes, lanterns, toadstools or plain brass. The one in front looks the
  part, the one behind naps until its turn to leap, and each set has its own
  welcome waiting at the finish: a tent, a lily pond, a birdhouse and more.
- **Cards of its own.** The Jacks are foxes, the Queens owls and the Kings
  stags, and each trail has its own card back.
- **The Fate meter, if you want it.** Bad luck fills it, and a full meter
  can be called on at the cut to turn the best card for your hand. Switch it
  off in the menu for plain Cribbage.

![The end of a game on the Winter trail: won 121 to 71, a skunk, with where each side's points came from](assets/readme/game-over.jpg)

![A hand of 14 counted line by line on the Forest trail: three fifteens, a pair and two runs](assets/readme/count.jpg)

## How to play

| To | Do |
| --- | --- |
| Pick a card | Tap or click it (or Tab to it, then Enter or Space) |
| Start over, or change strength, match length, trail, pegs, sound or text size | Menu |
| Look along the trail | Tap a spot on the small map in the corner |
| Read the rules, or turn the guide on | Menu |
| Close the menu | Esc |

From the keyboard:

| Key | Does |
| --- | --- |
| 1 to 6 | Picks a card, counting from the left of your hand |
| Left, Right | Walks along your hand; Space picks the card |
| Enter | Presses the button for what comes next |
| H | Gives a hint |
| M | Opens and closes the menu |
| F1 | Opens How to play |

Each step says what to do next ("Lay two in the crib", "The play starts
here"), and the count after every hand lists each fifteen, pair and run.

## Install

Kribbage isn't in the app stores yet; it builds from source. On Arch Linux or
CachyOS, in Konsole:

```bash
sudo pacman -S --needed base-devel git
git clone https://github.com/carlsonjm/kribbage.git
cd kribbage/packaging/arch
makepkg -si
```

That fetches what it needs, builds Kribbage and installs it as a package. It
then appears in your app launcher under Games. To update, run `git pull` and
`makepkg -si` again; to remove it, `sudo pacman -Rs kribbage-git`.

### In a browser

`web/` holds the same game for a web page: the same rules, trail, pegs, cards
and sounds, on a computer, tablet or phone. It needs node:

```bash
cd web
npm install
npm run serve
```

Then open http://localhost:8173. `npm run build` leaves the finished page in
`web/dist`, plain files that any web server can hand out from any folder. The
game in progress and the record stay in the visitor's own browser.

### On other systems

Build it with CMake. It needs Qt 6.6 or later (with Qt Quick
3D and Qt SVG, and Qt Multimedia for sound) and KDE Frameworks 6 (Kirigami, KI18n,
KConfig, KCoreAddons, KDBusAddons, KWindowSystem and qqc2-desktop-style).

## For developers

The rules live in `engine/` as plain JavaScript with no dependencies, so the
same files run in the app and under node.

### Layout

- `engine/` – the rules, as plain JavaScript modules with no dependencies.
  The same files run in the Qt app and in node.
  - `cards.mjs` – cards, deck, seeded shuffle
  - `score.mjs` – counting a hand or crib (as readable lines) and the play
  - `game.mjs` – one game start to finish: deal, crib, starter and his
    heels, the play with go and last card, the show, skunks
  - `ai.mjs` – the computer at three strengths: easy, steady, sharp
  - `advice.mjs` – every way to throw two cards, weighed; behind the hint, the
    look back after the count, and Sharp's own throws
  - `pegging.mjs` – thinks ahead in the play: deals the other player many
    hands they might hold and plays each out. Sharp's play and the hint use it
  - `words.mjs` – cards, prompts and counts in words, for a screen reader.
  - `guide.mjs` – the word about each moment of a first game, and the page of
    rules, its worked hand scored by `score.mjs`
  - `cribworth.mjs` – what each pair of cards brings a crib on average, made by
    `tools/cribworth.mjs`
  - `match.mjs` – best of 3, 5 or 7; skunks count two games, double skunks three
  - `fate.mjs` – the Fate meter: bad luck fills it, and a full meter can be
    called on at the cut to turn the best card for your hand. Kept beside
    the game so the rules stay standard and Fate can be switched off.
  - `record.mjs` – where a game's points came from, and wins, losses and best
    hands against each opponent
  - `save.mjs` – the whole table as one line of JSON after every move, and
    back; a save that does not add up is dropped and a new game dealt
- `board/` – the trail board as numbers and shapes, plain JavaScript like
  `engine/`:
  - `trail.mjs` – the path, every hole, skunk lines, the three places
    (Forest, Autumn, Winter) and the lie of the ground in each
  - `meshes.mjs` – shapes as flat vertex arrays (cylinders, cones, spheres…)
  - `scene.mjs` – the ground, trees, undergrowth, holes, lake and
    wildlife built from them
  - `pegs.mjs` – the peg sets, front and back, for both players
  - `finish.mjs` – what waits at the end of the trail for each set
  - `camera.mjs` – where the camera stands, so every move is in plain sight
  - `ground.mjs` – paints the ground and the trail
- `qml/GameController.qml` – joins the screens to the rules and paces the
  computer's moves. Draws nothing. Waits while the screen animates (`hold`).
- `qml/GameView.qml` – the game screen: plays each event in turn with its
  animation, and lays the panels over the trail.
- `qml/Sounds.qml` – plays `sounds/`, which `tools/sounds.py` makes. Loaded
  only while sound is on; without Qt Multimedia the game is simply silent.
- `qml/scene/` – the 3D trail (`TrailScene`), pegs (`PegUnit`), the
  finish (`Finish`), and the
  campfire, critter and birds (`Ambient`).
- `qml/table/` – cards, buttons, panels, the menu, How to play and the
  corner map.
- `cards/` – the pictures on the cards and their backs, which
  `tools/cards.mjs` draws.
- `pegs/` – the pictures of the pegs in the menu, which
  `tools/PegPictures.qml` draws.
- `src/meshgeometry.*` – hands meshes from `board/` to Qt Quick 3D as raw
  bytes, in its own small QML module (`co.goodinput.Kribbage.Mesh`).
- `topbar/` – the window's own bar, the same folder in every Good Input app.
- `qml/Main.qml`, `src/main.cpp`, `CMakeLists.txt` – the Kirigami app.
- `web/` – the browser version. `src/woods.mjs` draws `board/` with three.js,
  as `qml/scene/` does with Qt; `src/table.mjs` and `src/controller.mjs` run
  the game, as `GameView.qml` and `GameController.qml` do; `src/main.jsx` is
  the page. A change to how the game plays or looks belongs in both.
- `packaging/` – desktop entry, AppStream metainfo, Flatpak manifest, and the
  Arch package in `arch/`.
- `design/` – where the look began: `trail-prototype.html`, a playable sketch
  of the trail, and `peg-lineup.html`, the peg study (Brass, Classic,
  Fireflies, Toadstools, Crystals). The app has since moved on from both.
- `test/` – node tests. `tools/` – runs the engine, controller and screens
  inside Qt with PySide6, using a Python copy of MeshGeometry
  (`tools/meshgeometry.py`; keep it in step with `src/`).

### Checks

    node --test test/*.test.mjs
    QT_QPA_PLATFORM=offscreen python3 tools/qmlrun.py tools/QmlSmoke.qml
    QT_QPA_PLATFORM=offscreen python3 tools/qmlrun.py tools/ControllerSmoke.qml
    # The screens (needs a display; xvfb-run works):
    xvfb-run -a python3 tools/scenerun.py tools/ScenePreview.qml trail.png 8000 --place=autumn
    xvfb-run -a python3 tools/scenerun.py tools/AppPreview.qml app.png 6000
    xvfb-run -a python3 tools/scenerun.py tools/AppDrive.qml drive.png 0 --fast --length=3
    # The browser version: a whole game played by tapping (needs Playwright):
    cd web && npm run build && node check.mjs 390x844

Qt's JavaScript engine has no object spread (`{ ...x }`); use
`Object.assign` in `engine/`.

## Licence

GPL-3.0-or-later; see [LICENSE](LICENSE). The game and its look are
original: standard Cribbage rules, nothing taken from another Cribbage app.

<p align="center"><i>Good software starts with good input.</i><br>
If Kribbage brightened a lunch break, a star helps other people find it.</p>
