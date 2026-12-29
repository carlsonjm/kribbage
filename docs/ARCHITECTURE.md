# How Kribbage is built

What each part of the code does, the rules for changing it, and how to check a
change.

The rules of Cribbage are plain JavaScript in `engine/`, and the trail is plain
JavaScript in `board/`. Two programs use both: the Qt app in `qml/` and `src/`,
and the browser version in `web/`.

## Rules

- **Don't use object spread (`{ ...x }`) in `engine/` or `board/`.** Qt's
  JavaScript engine doesn't have it. Use `Object.assign`.
- **Change both versions.** A change to how the game plays or looks goes in `qml/`
  and in `web/`.
- **Keep the two copies of MeshGeometry the same.** When you change
  `src/meshgeometry.*`, change `tools/meshgeometry.py` too.
- **The look can change.** That holds while the game is in development. Agree on how
  the game behaves before you build it.
- **Change only what was asked for.** Report anything else you find.
- **Nothing merges on tests alone.** The product owner accepts it on their own PC
  first. If it can't be seen there, say so, say how you tried it, and wait for a yes.
- **Original design only.** Use the standard rules of Cribbage, and copy nothing
  from another Cribbage app.

## The rules of the game: `engine/`

| File | What it does |
| --- | --- |
| `cards.mjs` | Cards, the deck, and a shuffle that repeats when given the same seed |
| `score.mjs` | Counts a hand or crib as readable lines, and scores the play |
| `game.mjs` | Runs one game from start to finish: the deal, the crib, the starter, the play, the show and skunks |
| `match.mjs` | Best of 3, 5 or 7. A skunk counts as two games and a double skunk as three |
| `ai.mjs` | The computer at three strengths. Easy and Steady make mistakes on purpose, at set rates. Sharp never does |
| `advice.mjs` | Scores every way to put two cards in the crib. Used by the hint, the comparison after the count, and Sharp |
| `pegging.mjs` | Thinks ahead in the play: it deals the other player many hands they might hold and plays each one out. Used by Sharp and the hint |
| `cribworth.mjs` | What each pair of cards brings a crib on average. Made by `tools/cribworth.mjs` |
| `fate.mjs` | The Fate meter, described below |
| `guide.mjs` | The notes that explain a first game, and the page of rules. `score.mjs` counts the example hand |
| `words.mjs` | Cards, prompts and counts in words, for a screen reader |
| `record.mjs` | Where a game's points came from, and wins, losses and best hands. An unfinished game doesn't count |
| `save.mjs` | Saves the whole table as one line of JSON after every move. A damaged save is ignored and a new game starts |

### The Fate meter

The meter is separate from the game, so `game.mjs` contains only standard Cribbage.
Only the person has a meter, and it's on by default.

| When | What happens at the cut |
| --- | --- |
| The meter is full (100) and the person calls on it | The best card in the deck for them turns up, and the meter empties |
| The meter is full and they choose **Just cut** | An ordinary cut. The meter stays full |
| The meter is below 100 | With a chance of the level divided by 400, one of their five best cards turns up and the level halves. Otherwise it's an ordinary cut |

"Best" means the points in their hand, plus half the points in the crib when the
crib is theirs.

## The trail: `board/`

| File | What it does |
| --- | --- |
| `trail.mjs` | The path, every hole, the skunk lines, the three places (Forest, Autumn, Winter) and the shape of the ground in each |
| `meshes.mjs` | Shapes such as cylinders, cones and spheres, as flat lists of vertices |
| `scene.mjs` | The ground, trees, undergrowth, holes, lake and wildlife, built from those shapes |
| `ground.mjs` | Paints the ground and the trail |
| `pegs.mjs` | The peg sets, front and back, for both players |
| `finish.mjs` | What waits at the end of the trail for each peg set |
| `camera.mjs` | Where the camera stands, so that you can see every move |

## The Qt app: `qml/` and `src/`

| Path | What it does |
| --- | --- |
| `qml/Main.qml`, `src/main.cpp`, `CMakeLists.txt` | The Kirigami app. Only one window opens: starting Kribbage again brings it forward |
| `qml/GameController.qml` | Connects the screens to the rules and paces the computer's moves. It draws nothing. It waits while the screen animates (`hold`) |
| `qml/GameView.qml` | The game screen. It plays each event in turn with its animation, and puts the panels over the trail |
| `qml/Sounds.qml` | Plays `sounds/`. It loads only while sound is on. Without Qt Multimedia the game is silent |
| `qml/scene/` | The trail in 3D (`TrailScene`), the pegs (`PegUnit`), the finish (`Finish`), and the campfire, animal and birds (`Ambient`) |
| `qml/table/` | Cards, buttons, panels, the menu, How to play and the corner map |
| `src/meshgeometry.*` | Passes shapes from `board/` to Qt Quick 3D as raw bytes. It's a separate QML module, `co.goodinput.Kribbage.Mesh`, so that `tools/` can replace it with a Python copy |

## The browser version: `web/`

| File | What it does | The same job in the app |
| --- | --- | --- |
| `src/woods.mjs` | Draws `board/` with three.js. Without 3D graphics the game still plays, and the trail is left out | `qml/scene/` |
| `src/table.mjs` | Runs the table and its animations | `qml/GameView.qml` |
| `src/controller.mjs` | Connects the page to the rules | `qml/GameController.qml` |
| `src/main.jsx` | The page: panels, menu and rules | `qml/table/` |
| `src/sounds.mjs` | Plays `web/sounds/` | `qml/Sounds.qml` |
| `src/store.mjs` | Keeps the game, settings and record in the visitor's browser | Qt's settings, in `qml/GameView.qml` |
| `build.mjs` | Builds the page into `web/dist`, and serves it on port 8173 | |
| `check.mjs` | Plays whole games in the built page | |

## Pictures and sounds

| Folder | Made by |
| --- | --- |
| `cards/` | `node tools/cards.mjs` |
| `pegs/` | `xvfb-run -a python3 tools/scenerun.py tools/PegPictures.qml x.png 0` |
| `sounds/` | `python3 tools/sounds.py`, which needs numpy |
| `web/sounds/` | The same sounds as MP3. No script makes these: when you change a sound, convert it and replace the MP3 too |
| `assets/readme/` | The README's pictures. The app store page uses `hand.jpg`, `count.jpg` and `game-over.jpg` by name, so keep those names |

`engine/cribworth.mjs` is made too, in about a minute:
`node tools/cribworth.mjs > engine/cribworth.mjs`.

## Other folders

| Folder | What is in it |
| --- | --- |
| `test/` | Tests of `engine/` and `board/`, run with Node.js |
| `tools/` | Makes the files above, and runs the engine, controller and screens inside Qt with PySide6 |
| `packaging/` | The launcher entry, the app store page, the icon, a Flatpak recipe for Flathub, and the Arch package in `arch/` |
| `design/` | Early sketches of the trail and the pegs. The app doesn't use them |

## Checks

Run these from the repository folder. No workflow runs them for you.

**The rules and the trail.** Needs Node.js.

```bash
node --test test/*.test.mjs
```

**The same rules inside Qt.** Needs Python 3 and PySide6. The first line plays 100
games in Qt's JavaScript engine. The second plays through the app's controller,
with saves and matches.

```bash
QT_QPA_PLATFORM=offscreen python3 tools/qmlrun.py tools/QmlSmoke.qml
QT_QPA_PLATFORM=offscreen python3 tools/qmlrun.py tools/ControllerSmoke.qml
```

**The app's screens.** Needs PySide6 and a display. `xvfb-run` provides one if you
have none. These save pictures of the trail, of the game screen, and of each new
moment while a game plays.

```bash
xvfb-run -a python3 tools/scenerun.py tools/ScenePreview.qml trail.png 8000 --place=autumn
xvfb-run -a python3 tools/scenerun.py tools/AppPreview.qml app.png 6000
xvfb-run -a python3 tools/scenerun.py tools/AppDrive.qml drive.png 0 --fast --length=3
```

**The browser version.** Needs Node.js and Playwright, which `web/package.json`
doesn't list. The last line plays a whole game by tapping, at the size of a phone.

```bash
cd web
npm install
npm install --no-save playwright
npx playwright install chromium
npm run build
node check.mjs 390x844
```

Every pull request also runs `Commit credit`. It fails if a commit or the
description credits an AI assistant.
