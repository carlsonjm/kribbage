<p align="center">
  <img src="assets/readme/hand.jpg" alt="Your two red boots on the Autumn trail, with six cards along the bottom. The hint has lifted the 8 and the king, and says what the other four average" width="100%">
</p>

# Kribbage

Cribbage for two: you against the computer. Your pegs race along a trail through
the woods, and the first to 121 wins. Every hand is counted line by line, and if
you've never played, Kribbage teaches you as you go.

<p>
  <a href="#install"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/readme/pill-install-dark.png"><img src="assets/readme/pill-install-light.png" alt="Install" width="88"></picture></a>
  <a href="#controls"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/readme/pill-controls-dark.png"><img src="assets/readme/pill-controls-light.png" alt="Controls" width="106"></picture></a>
  <a href="docs/ARCHITECTURE.md"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/readme/pill-docs-dark.png"><img src="assets/readme/pill-docs-light.png" alt="Docs" width="80"></picture></a>
</p>

For KDE Plasma, with Qt 6.6 or newer. Plays offline, with no account. Free and
open source.

**Kribbage is still being worked on.** You can play it today, but expect rough
edges. See [Known problems](#known-problems).

## What you get

<table>
  <tr>
    <td colspan="2" valign="top"><img src="assets/readme/count.jpg" alt="A hand of 14 counted line by line on the Forest trail: three fifteens, a pair and two runs" width="100%"><br><b>Every point explained</b><br>After each hand you see every fifteen, pair and run, and the cards that made it.</td>
  </tr>
  <tr>
    <td width="50%" valign="top"><b>Learn as you play</b><br>New to Cribbage? Kribbage explains each part of the game the first time it comes up. The rules are on one page too, with a hand counted as an example.</td>
    <td width="50%" valign="top"><b>Three opponents</b><br>Easy and Steady make mistakes, as people do. Sharp thinks ahead before it plays a card. None of them can see your cards.</td>
  </tr>
  <tr>
    <td width="50%" valign="top"><b>A hint when you want one</b><br>Ask which cards to put in the crib, or which card to play. After the count, see how your choice for the crib compared with the best one.</td>
    <td width="50%" valign="top"><b>Pegs with character</b><br>Boots, leapfrogs, songbirds, gnomes, lanterns, toadstools or brass. Each set has something different waiting at the finish, such as a tent, a lily pond or a birdhouse.</td>
  </tr>
  <tr>
    <td colspan="2" valign="top"><img src="assets/readme/game-over.jpg" alt="The end of a game on the Winter trail: won 121 to 71, a skunk, with where each side's points came from" width="100%"><br><b>A trail for a board</b><br>Your pegs walk through Forest, Autumn or Winter. At the end you see where the points came from: the play, your hands or your cribs.</td>
  </tr>
</table>

There's also:

- **Matches:** play a single game, or best of 3, 5 or 7. In a match, a skunk
  counts as two games and a double skunk as three.
- **Cards drawn for the trail:** the Jacks are foxes, the Queens owls and the
  Kings stags. Each trail has a different card back.
- **Pick up where you left off:** close the window in the middle of a hand, and
  you come back to the same cards and score.
- **Your record:** wins and losses against each opponent, and your best and
  average hand.
- **Easier to read:** text, buttons and cards come in three sizes.
- **Screen readers:** cards and buttons have names. With Qt 6.8 or newer, a
  screen reader also says each card played, the count and your turn.
- **Sounds** for cards and pegs, with wind and birdsong if you like. You can turn
  them all off.

### The Fate meter

Kribbage follows the standard rules of Cribbage, with one extra that is **on until
you turn it off**. It can change the starter, the card turned up at the cut, and
always in your favor:

- Each new hand adds a little to the meter, and bad luck adds more.
- When it's full, you can use it at the cut to turn up the best card for your
  hand.
- Before it's full, it can still act without being asked. The fuller it is, the
  likelier the cut gives you one of your five best cards, up to about one cut in
  four. That empties half the meter.

For plain Cribbage, open **Menu** and turn off **Fate meter**.

## Controls

New to Cribbage? Choose **Show me as I play** when Kribbage asks, or open
**Menu** and then **How to play**.

| Task | Touch or mouse | Keyboard |
| --- | --- | --- |
| Pick a card | Tap it | `1` to `6`, counting from the left. Or `Left` and `Right`, then `Space` |
| Do the next step | Tap the large button at the lower right | `Enter` |
| Get a hint | Tap **Hint** | `H` |
| Look along the trail | Tap a spot on the small map | `Tab` to a peg on the map, then `Enter` |
| Open or close the menu | Tap **Menu** | `M` |
| Read the rules | Tap **Menu**, then **How to play** | `F1` |
| Close the menu or the rules | | `Esc` |

The map is hidden when the window is narrow. The menu is where you start a new
game and choose the opponent, match length, trail, pegs, sound and text size.

A few Cribbage words:

- **Crib:** the extra hand, made from the cards you both put aside. The dealer
  counts it.
- **Starter:** the card turned up after the crib is laid. It counts with every
  hand.
- **Skunk:** a win before the other side reaches 91. Before 61, it's a double
  skunk.

## Install

**Quick start** for Arch Linux or CachyOS with KDE Plasma 6. You build Kribbage
from the code on this page. Paste this into Konsole, Plasma's terminal:

```bash
sudo pacman -Syu --needed base-devel git
git clone https://github.com/carlsonjm/kribbage.git
cd kribbage/packaging/arch
makepkg -si
```

It fetches everything else it needs, builds Kribbage and installs it as a
package. It asks for your password, and for a `Y` before it installs. If the first
line updated Plasma or the kernel, restart the computer. Then open **Kribbage**
from **Games** in your application launcher.

<details>
<summary>Update or remove it</summary>

If you ran the quick start from your home folder, this gets a newer Kribbage:

```bash
cd ~/kribbage
git pull
cd packaging/arch
makepkg -si
```

This removes it:

```bash
sudo pacman -Rs kribbage-git
```

</details>

<details>
<summary>Other Linux systems</summary>

Install these first, with your system's package manager:

- Git, CMake 3.22 or newer, a C++17 compiler and Extra CMake Modules
- Qt 6.6 or newer, with Qt Quick 3D and Qt SVG. Add Qt Multimedia for sound.
  Without it the game is silent
- From KDE Frameworks 6: Kirigami, KI18n, KConfig, KCoreAddons, KDBusAddons,
  KWindowSystem and qqc2-desktop-style

On systems that split packages, you need the development packages too. Then:

```bash
git clone https://github.com/carlsonjm/kribbage.git
cd kribbage
cmake -B build -DCMAKE_INSTALL_PREFIX=/usr -DCMAKE_BUILD_TYPE=Release
cmake --build build
sudo cmake --install build
```

</details>

<details>
<summary>In a browser</summary>

The same game also runs as a web page, on a computer, tablet or phone. You run
the page yourself, and you need [Node.js](https://nodejs.org) to build it. From
the `kribbage` folder:

```bash
cd web
npm install
npm run serve
```

Then open http://localhost:8173.

To put it on a web server, run `npm run build` and copy the files in `web/dist` to
any folder there. Each visitor's game and record stay in their own browser.

It has no choice of text size, but you can drag the trail to look along it.

</details>

## For developers

<details>
<summary>Working in this repository</summary>

[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) has the rules for changing the code,
what each file does, and every check. To test the rules of the game:

```bash
node --test test/*.test.mjs
```

The main parts:

- `engine/` – the rules of the game, as plain JavaScript with no dependencies. The
  same files run in the app, in the browser and in Node.js.
- `board/` – the trail, also plain JavaScript.
- `qml/` – the app's screens.
- `src/meshgeometry.*` – hands meshes from `board/` to Qt Quick 3D as raw
  bytes, in its own small QML module (`co.goodinput.Kribbage.Mesh`).
- `topbar/` – the window's own bar, the same folder in every Good Input app.
- `qml/Main.qml`, `src/main.cpp`, `CMakeLists.txt` – the Kirigami app.
- `web/` – the browser version.

</details>

## Known problems

- **Graphics trouble on an external monitor.** We've seen it while playing on a
  monitor connected to a tablet. We don't know the cause yet.
- **No page to play on.** The browser version works, but we don't host it anywhere.

## Help and bugs

Report a bug in this repository's [Issues](../../issues). Say what you did, what
happened, and which system you use.

## License

Kribbage is licensed under GPL-3.0-or-later. See [LICENSE](LICENSE). The game and
its look are original: standard Cribbage rules, nothing taken from another
Cribbage app.

<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/readme/good-input-white.png"><img src="assets/readme/good-input-ink.png" alt="Good Input" width="140"></picture><br><i>Good software starts with good input.</i><br>
If Kribbage brightened a lunch break, a star helps other people find it.</p>
