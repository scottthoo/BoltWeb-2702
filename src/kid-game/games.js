/*
 * The kid games, once. The shelf (src/kid-game/shelf/*) binds each one as a
 * hardcover, and render.js writes the same list into kid-game/index.html at
 * build time, so the page still lists every game without JavaScript or WebGL.
 *
 * Each game is built into public/kid-game/<slug>/ by scripts/build-kid-games.mjs,
 * and thumbs/<slug>.jpg is a screenshot of it in play (960 x 600).
 *
 * palette:
 *   cloth  the binding           foil   stamped title and rules
 *   art    the cover picture's colours, in the order its motif uses them
 *   wall   the room behind the shelf while this book is chosen
 *   ink    text over that wall    label  the palette, named for the masthead
 */
export const GAMES = [
  {
    slug: "make-ten-adventure",
    title: "Make Ten Adventure",
    sub: "凑十大冒险",
    ages: "4 to 6",
    note: "Fill the ten-frames to solve sums like 8 + 3.",
    blurb: "Fill the ten-frames to solve sums like 8 + 3, with an owl guide who speaks English and Chinese.",
    learns: ["Make ten", "Adding past ten", "English and 中文"],
    controls: "Tap or click",
    steps: [
      "The owl gives you a sum, like 8 + 3.",
      "Fill the ten-frames to make ten.",
      "Count on to find the answer.",
    ],
    thumbAlt: "Make Ten Adventure: an owl helps solve 8 + 3 with ten-frames of mice",
    motif: "tenframe",
    palette: {
      cloth: "#c9416d",
      foil: "#ffd99a",
      art: ["#fff3e3", "#ffbf47", "#5d1734", "#f48aa8"],
      wall: "#f2c3cf",
      ink: "#3b1022",
      label: "Raspberry · cream · marigold",
    },
    size: { w: 1.04, h: 1.5, d: 0.24 },
  },
  {
    slug: "abc-quickdraw",
    title: "ABC Quickdraw",
    ages: "4 to 7",
    note: "Wait for G, then tap to quick-draw.",
    blurb:
      "The letters A to F light up one beat at a time, each with its own note. Wait for G, then tap to quick-draw and knock the tin bandit off its spring. Watch out for the ducks!",
    learns: ["Letters A to G", "Rhythm", "Waiting for the right moment"],
    controls: "Tap or the space bar",
    steps: [
      "Watch A to F light up, one beat at a time.",
      "Wait for G, then tap to quick-draw.",
      "Knock the tin bandit off its spring. Watch out for the ducks!",
    ],
    thumbAlt: "ABC Quickdraw: a toy sheriff faces a carnival booth with the letters A to G lit up above the curtain",
    motif: "quickdraw",
    palette: {
      cloth: "#b3261e",
      foil: "#f6c75a",
      art: ["#fdf0da", "#f6c75a", "#2b1a14", "#e8743b"],
      wall: "#9f2a20",
      ink: "#fff1e0",
      label: "Carnival red · gold · cream",
    },
    size: { w: 0.98, h: 1.42, d: 0.2 },
  },
  {
    slug: "ninja-math-dojo",
    title: "Ninja Math Dojo",
    ages: "4 to 6",
    note: "Throw ninja stars at the lantern with the right answer.",
    blurb:
      "Throw ninja stars at the lantern with the right answer. Every question is read aloud, and five right answers earn the next karate belt.",
    learns: ["Counting", "Adding", "Taking away"],
    controls: "Tap or click",
    steps: [
      "Listen: every question is read aloud.",
      "Throw a ninja star at the lantern with the right answer.",
      "Five right answers earn the next karate belt.",
    ],
    thumbAlt: "Ninja Math Dojo: a ninja under a torii gate with three numbered paper lanterns",
    motif: "dojo",
    palette: {
      cloth: "#1d2742",
      foil: "#f0a35e",
      art: ["#f3e6cf", "#e2553a", "#f59a3e", "#10162a"],
      wall: "#151b2c",
      ink: "#f4ece0",
      label: "Night indigo · lantern · paper",
    },
    size: { w: 1.06, h: 1.58, d: 0.26 },
  },
  {
    slug: "make-ten-and-friends",
    title: "Make Ten & Friends",
    ages: "4 to 7",
    note: "Three quick games: make ten, doubles and bridge to ten.",
    blurb:
      "Three quick games in one: find the number that makes ten, count ladybug doubles, then bridge through ten.",
    learns: ["Number bonds", "Doubles", "Bridge to ten"],
    controls: "Tap or click",
    steps: [
      "Make Ten: find the number that makes ten.",
      "Doubles: count the ladybug's spots.",
      "Bridge to Ten: add on through ten.",
    ],
    thumbAlt: "Make Ten and Friends: three game cards, Make Ten, Doubles and Bridge to Ten",
    motif: "ladybug",
    palette: {
      cloth: "#2f8350",
      foil: "#f7e6b5",
      art: ["#fbf3df", "#e2412f", "#1c1a17", "#9fd07a"],
      wall: "#cfe5bd",
      ink: "#15301f",
      label: "Leaf green · poppy · cream",
    },
    size: { w: 1.0, h: 1.46, d: 0.22 },
  },
  {
    slug: "make-ten-ninja",
    title: "Make-Ten Ninja",
    ages: "4 to 7",
    note: "Run, jump and grab the star that finishes the sum.",
    blurb:
      "A little platformer: run, jump and grab the star that finishes the sum. Includes a Make-Twenty Dinosaur level for older players.",
    learns: ["Make ten", "Make twenty"],
    controls: "Keys or on-screen buttons",
    steps: [
      "Run and jump along the platforms.",
      "Grab the star that finishes the sum, like 5 + ? = 10.",
      "Older players: try the Make-Twenty Dinosaur level.",
    ],
    thumbAlt: "Make-Ten Ninja: a platformer asking 5 + ? = 10 with numbered stars to collect",
    motif: "platformer",
    palette: {
      cloth: "#2350c8",
      foil: "#ffe07a",
      art: ["#f2f5ff", "#ffd23f", "#0f1d4f", "#7fa5ff"],
      wall: "#2347b4",
      ink: "#eef2ff",
      label: "Cobalt · star yellow · cloud",
    },
    size: { w: 1.02, h: 1.52, d: 0.21 },
  },
  {
    slug: "ninja-math-worlds",
    title: "Ninja Math Worlds",
    ages: "5 to 8",
    note: "Four little worlds of take-away, adding and times tables.",
    blurb:
      "Four games in one: take-away in a 3D dojo, stomp the right answer, count burger boxes for times tables, and drop dino eggs to add.",
    learns: ["Taking away", "Adding", "Times tables"],
    controls: "Tap or click",
    steps: [
      "Pick a world from the menu.",
      "Take away in the dojo, or stomp the right answer.",
      "Count burger boxes for times tables, or drop dino eggs to add.",
    ],
    thumbAlt:
      "Ninja Math Worlds: a menu of four games, Dojo Take-Away, Jump and Stomp, Mac Donald Times and Dino Egg Drop",
    motif: "worlds",
    palette: {
      cloth: "#6a3fcf",
      foil: "#f4d9ff",
      art: ["#fbf6ff", "#ff9f43", "#5ccf8b", "#ff6f91"],
      wall: "#e1d7f6",
      ink: "#261449",
      label: "Violet · tangerine · mint",
    },
    size: { w: 1.05, h: 1.55, d: 0.25 },
  },
  {
    slug: "do-not-touch",
    title: "Do Not Touch the Color",
    ages: "5 and up",
    note: "Listen for the call, then touch it, or don't!",
    blurb:
      "Listen for the call, “Touch green!” or “Do not touch green!”, and run your ninja around the playground to get it right.",
    learns: ["Listening", "Colors", "Quick thinking"],
    controls: "Needs a keyboard",
    steps: [
      "Listen for the call: “Touch green!” or “Do not touch green!”",
      "Run your ninja around the playground.",
      "Touch the right color, and stay away from the wrong one.",
    ],
    thumbAlt: "Do Not Touch the Color: a ninja in a playground while the game calls Touch Brown",
    motif: "colors",
    palette: {
      cloth: "#eeb12c",
      foil: "#2a1d06",
      art: ["#fff6e2", "#e34b3c", "#3c9a5a", "#2f6fd6"],
      wall: "#e6b63e",
      ink: "#2a1d06",
      label: "Sunflower · ink · primary",
    },
    size: { w: 0.98, h: 1.44, d: 0.2 },
  },
  {
    slug: "times-strike",
    title: "Times Strike",
    ages: "8 and up",
    note: "Read the sum, then tag the dummy wearing the answer.",
    blurb:
      "A foam-dart academy for times tables: read the sum on the keypad and tag the training dummy wearing the answer. No blood, no real guns.",
    learns: ["Times tables 2 to 12", "Skip counting"],
    controls: "Keyboard and mouse, or touch",
    steps: [
      "Read the times sum on the keypad, like 4 × 4.",
      "Find the training dummy wearing the answer.",
      "Tag it with a foam dart. No blood, no real guns.",
    ],
    thumbAlt: "Times Strike: a sandy courtyard with crates and the question 4 × 4",
    motif: "target",
    palette: {
      cloth: "#2c6b5e",
      foil: "#f3d6a4",
      art: ["#f6efe0", "#ff7a5c", "#183f37", "#f3d6a4"],
      wall: "#1f4840",
      ink: "#eaf5ef",
      label: "Deep teal · coral · sand",
    },
    size: { w: 1.03, h: 1.5, d: 0.23 },
  },
];

export const pad = (n) => String(n).padStart(2, "0");

export const gameHref = (game) => `/kid-game/${game.slug}/`;

export const thumbSrc = (game) => `/kid-game/thumbs/${game.slug}.jpg`;
