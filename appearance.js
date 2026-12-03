const BACKGROUNDS = Object.freeze([
  {
    id: "parchment",
    label: "Parchment",
    hero: "#253B33",
    paper: "#F6F1E8",
    line: "#DED8CA",
    trim: "#C5AF8B",
    cover: "#9D5D45",
    coverBorder: "#B97759",
    coverSpine: "#7A4435",
  },
  {
    id: "sage",
    label: "Sage",
    hero: "#304637",
    paper: "#E5EEE1",
    line: "#C6D1BE",
    trim: "#A0AD7E",
    cover: "#5A704F",
    coverBorder: "#899D76",
    coverSpine: "#435740",
  },
  {
    id: "slate-blue",
    label: "Slate blue",
    hero: "#2B3D53",
    paper: "#E2ECF5",
    line: "#BFCDDA",
    trim: "#94AFC8",
    cover: "#516E8D",
    coverBorder: "#849FBD",
    coverSpine: "#3B5270",
  },
  {
    id: "rose",
    label: "Dusty rose",
    hero: "#503744",
    paper: "#F3E6E9",
    line: "#DBC3CD",
    trim: "#C399A8",
    cover: "#8F566B",
    coverBorder: "#C38AA0",
    coverSpine: "#6B3E52",
  },
]);

function findBackground(id) {
  return BACKGROUNDS.find((background) => background.id === id);
}

function getBackground(id) {
  return findBackground(id) ?? BACKGROUNDS[0];
}

module.exports = { BACKGROUNDS, findBackground, getBackground };
