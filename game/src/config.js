// Stone's Throw — shared constants: the sheet, the view and the match.
//
// Distances are in game units along a stylised sheet: 15 units wide and 45
// long, proportions compressed from a real sheet so the whole rink, both
// houses and the delivery hack fit one screen seen from above.

export const SHEET = {
  halfWidth: 7.5,
  length: 45,
  teeY: 6.4, // far house centre, measured from the far end
  backLineY: 4.5,
  hogFarY: 17.5,
  hogNearY: 27.5,
  hackY: 42.3,
  releaseY: 41.1,
  nearTeeY: 38.6, // the near house, drawn for looks; play is at the far house
  houseRadii: [5.8, 3.9, 1.95, 0.5], // 12-foot, 8-foot, 4-foot, button
  stoneRadius: 0.46,
};

export const VIEW = {
  width: 1280,
  height: 800,
  sheetX: 452,
  sheetY: 16,
  sheetW: 376,
  sheetH: 768,
  panelLeftX: 16,
  panelLeftW: 420,
  panelRightX: 844,
  panelRightW: 420,
};

export const scaleX = VIEW.sheetW / (SHEET.halfWidth * 2);
export const scaleY = VIEW.sheetH / SHEET.length;

/** Sheet units to canvas pixels. */
export function toPx(x, y) {
  return [VIEW.sheetX + (x + SHEET.halfWidth) * scaleX, VIEW.sheetY + y * scaleY];
}

export const PHYSICS = {
  friction: 2.2, // units per second squared, bare ice
  sweepFriction: 0.82, // friction multiplier while the stone is swept
  sweepCurl: 0.45, // curl multiplier while the stone is swept
  curlStrength: 0.32, // peak lateral acceleration from the handle
  restitution: 0.96, // stone on stone bounce kept
  stopSpeed: 0.07, // below this a stone is at rest
  minThrowSpeed: 8.2,
  maxThrowSpeed: 17.0,
};

export const MATCH = {
  ends: 6,
  stonesPerTeam: 8,
};

export const TEAMS = [
  { id: 'red', name: 'You', stone: '#c8352c', stoneDark: '#8e1f19', handle: '#f3f4f6' },
  { id: 'yellow', name: 'Rink AI', stone: '#e9b93c', stoneDark: '#a87f1c', handle: '#374151' },
];

export const HOUSE_COLORS = ['#2e6da8', '#eef2f4', '#c0392b', '#eef2f4'];
