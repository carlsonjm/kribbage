# Kribbage: Claude Code entry point

Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) first. It has the rules for
changing the code, what each file does, and the checks to run.

- `engine/` and `board/` must run in Qt's JavaScript engine as well as in Node.js,
  so don't use object spread there.
- The look isn't final. You may improve it freely. Show the product owner pictures
  from before and after.
- `design/` holds the first sketches. They aren't a target to match.
- Original design only: standard Cribbage rules, nothing copied from another
  Cribbage app.
