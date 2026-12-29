# Stone's Throw

A curling game for the browser, seen from above. The whole sheet fits one
screen: both houses, the hog lines and the hacks, with a magnified house
cam in the corner so the close stones are easy to read.

## Play it

```
node serve.ts
```

Then open http://localhost:8080. Any static file server pointed at the
game/ folder works too. There is nothing to install and nothing to build.
The game is plain HTML and JavaScript modules, and the sound is made in
the browser with WebAudio, so it runs offline with no network requests.

## Controls

- Move the mouse to aim.
- Hold the mouse button to set the weight, let go to throw.
- Hold the mouse button or the space bar while your stone runs to sweep
  it. A swept stone runs straighter and farther.
- Pick the handle with the curl buttons, or A and D for curl, S for
  straight.
- F changes the game speed. M turns the sound off. R restarts the match.

## The game

Six ends against the Rink AI, eight stones a side. The last stone of an
end is the hammer, and the hammer passes to the team that did not score.
Draws, guards and takeouts all work, and a stone that never crosses the
far hog line is taken off, the way the rule book says.

The AI calls its own shots the way a skip does. It takes out the shot
stone when it can, guards when it holds the shot, and draws at the button
otherwise. It plans each shot on the same physics the game runs, corrects
the plan once, then throws with a human amount of error. It sweeps its
own stones when they are coming up short.

The scoreboard keeps the ends in the sport's own style: ends across the
top, teams down the side, the hammer marked next to the team holding it.

## How it is built

- game/index.html is the page and the canvas.
- game/src/config.js holds the sheet, the view and the match constants.
- game/src/physics.js steps the stones: sliding, curl, sweeping and
  collisions. It has no browser calls, so the AI can plan on copies of
  the ice.
- game/src/game.js runs the match: ends, turns, the hammer, scoring and
  removals.
- game/src/ai.js is the Rink AI's shot calling.
- game/src/render.js draws the sheet, the scoreboard, the house cam and
  the overlays.
- game/src/input.js handles the mouse and the keyboard.
- game/src/audio.js synthesises the sound: the slide rumble, the scrub
  of the brooms, the clack of granite on granite.
- game/src/shots.js sets up the fixed positions behind the screenshots.
- game/src/main.js is the frame loop that ties it together.
- serve.ts is a small static server for local play.
- capture.mjs takes the screenshots with a headless browser and
  play-tests a real throw.
- screenshots/ holds renders of the game in play.

## Tech facts

Plain JavaScript modules and a 2D canvas. No dependencies, no build
step, no assets to load. Physics runs in fixed steps, so a throw plays
out the same at any frame rate. A full match takes about seven minutes
at normal speed, less on the 2x and 3x settings.

## License

MIT. See LICENSE.
