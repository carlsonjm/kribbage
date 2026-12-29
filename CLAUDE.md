# Kribbage: Claude Code entry point

Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) first. It has the rules for
changing the code, what each file does, and the checks to run.

- `engine/` and `board/` must run in Qt's JavaScript engine as well as in Node.js,
  so don't use object spread there.
- While the game is in development, its look is free to change, and you don't need
  approval first. Show the product owner pictures from before and after.
- Change only what was asked for. Report anything else you find.
- Nothing merges until the product owner has accepted it on their own PC, a new look
  included. If it can't be seen there, say so, say how you tried it, and wait for a
  yes.
- `design/` holds the first sketches. They aren't a target to match.
- Original design only: standard Cribbage rules, nothing copied from another
  Cribbage app.
