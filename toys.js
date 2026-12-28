// The wooden actors: groceries, props and helpers. Each one is a handful of round shapes.
// They stand on z = 0 and look at the reader.

const lean = (x = 0, y = 0, z = 0) => times(spin('z', z), spin('y', y), spin('x', x));
const sides = build => { build(-1); build(1); };

const leaf = (w, x, y, z, angle, finish, size) => w.ball(x, y, z, size, .085, size * .43, finish, spin('y', angle));
function apple(w, x, y, z, k = 1) {
  w.ball(x, y, z, .28 * k, .28 * k, .27 * k, 'rust');
  w.stick([x, y, z + .2 * k], [x + .055 * k, y, z + .39 * k], .029 * k, 'walnut');
  leaf(w, x + .15 * k, y, z + .345 * k, -23, 'green', .14 * k);
}
function crate(w) {
  sides(i => sides(j => w.box(.64 * i, .36 * j, .44, .13, .14, .85, 'walnut', {bevel: .022})));
  for (const z of [.147, .424, .701]) sides(i => {
    w.box(0, .43 * i, z, 1.52, .113, .242, 'wood', {bevel: .028});
    w.box(i * .703, 0, z, .09, .8, .242, 'wood', {bevel: .024});
    w.cylinder(i * .63, -.495, z, .035, .023, 'brass', {bevel: .008, front: true});
  });
}
const gear = (finish, r) => w => {
  const z = r + .02, front = true;
  w.cylinder(0, 0, z, r * .836, .32, finish, {bevel: .05, front});
  for (let a = 0; a < 360; a += 36)
    w.box(.844 * r * Math.cos(a * rad), 0, z + .844 * r * Math.sin(a * rad), .34 * r, .297, .307 * r, finish, {bevel: .048, turned: spin('y', -a)});
  w.cylinder(0, -.18, z, .45 * r, .138, 'wood', {bevel: .05, front});
  w.cylinder(0, -.26, z, .29 * r, .098, 'brass', {bevel: .031, front});
  w.cylinder(0, -.316, z, .142 * r, .041, 'walnut', {bevel: .016, front});
};
// The round sign that says yes or no.
const seal = finish => w => w.turn(-10, () => {
  const z = .72, front = true, line = (...points) => points.slice(1).forEach((p, i) =>
    w.stick(...[points[i], p].map(([x, up]) => [x, -.285, z + up]), .082, 'cream', {caps: true}));
  w.cylinder(0, 0, z, z, .34, 'wood', {bevel: .07, front});
  w.cylinder(0, -.17, z, .634, .144, finish, {bevel: .064, front});
  w.ring(0, -.245, z, .554, .019, 'brass');
  if (finish === 'pine') line([-.346, 0], [-.086, -.26], [.363, .285]);
  else sides(i => line([-.245, .245 * i], [.245, -.245 * i]));
});
const block = finish => w => {
  w.box(0, 0, .36, 1.05, .72, .72, finish, {bevel: .08});
  sides(i => w.cylinder(i * .24, 0, .74, .135, .08, finish, {bevel: .025}));
};
const groove = (w, finish) => {
  sides(i => w.cylinder(i * .27, -.1, .4, .23, .12, finish, {bevel: .04, front: true}));
  w.box(0, -.1, .4, .54, .12, .46, finish, {bevel: .02});
};
// The green lane waits inside the wood and comes out as the knob slides.
const toggle = on => [w => {
  w.box(0, 0, .4, 1.3, .22, .72, 'wood', {bevel: .09});
  groove(w, 'navy');
}, [w => groove(w, 'pine'), ({beat}) => move(0, (on || beat) > .5 ? -.004 : .08, 0)],
[w => w.cylinder(0, -.2, .4, .185, .16, 'cream', {bevel: .05, front: true}), ({beat}) => move(mix(-.27, .27, on || beat), 0, 0)]];

// Each toy is a list of parts. A part is a shape, or a shape and how it moves with the toy's clock.
const TOYS = {
  bread: [w => w.turn(8, () => {
    w.ball(0, 0, .3, .74, .29, .27, 'crust');
    for (const x of [-.42, -.14, .14, .42])
      w.ball(x, -.1, .255 + .27 * Math.sqrt(1 - (x / .74) ** 2), .062, .235, .075, 'maple', lean(18, 0, 36));
  })],
  milk: [w => {
    w.cylinder(0, 0, .44, .235, .88, 'cream', {bevel: .14});
    w.cylinder(0, 0, .92, .15, .22, 'cream');
    w.cylinder(0, 0, 1.06, .18, .13, 'sky');
    w.cylinder(0, 0, .46, .245, .27, 'sky');
  }],
  apples: [w => {
    apple(w, -.24, .1, .27);
    apple(w, .26, .02, .27);
    apple(w, .02, -.28, .25, .92);
  }],
  cheese: [w => w.turn(8, () => {
    w.slab([[-.55, -.25], [.55, -.25], [.3, .42]], .46, 'honey', .05, move(0, 0, .25));
    for (const [x, z, r] of [[-.18, .28, .085], [.16, .18, .06], [.3, .34, .05]]) w.ball(x, -.246, z, r, .02, r, 'crust');
  })],
  eggs: [w => {
    sides(i => w.ball(i * .21, .015 - i * .035, .27, .185, .185, .245, 'cream'));
    w.ball(0, -.22, .25, .185, .185, .245, 'wood');
  }],
  clip: [w => {
    w.box(0, 0, .16, .69, .14, .28, 'brass', {bevel: .068});
    w.ring(0, 0, .36, .135, .048, 'brass');
  }],
  crate: [crate],
  groceries: [w => w.turn(9, () => {
    crate(w);
    w.inside(times(move(-.4, 0, .86), spin('y', -14)), () => {
      w.ball(0, 0, .24, .198, .198, .72, 'crust');
      for (const z of [.3, .48, .66]) w.ball(0, -.185, z, .14, .02, .041, 'maple', spin('y', -21));
    });
    apple(w, .02, -.14, .95);
    w.cylinder(.36, .02, 1.03, .19, .78, 'cream', {bevel: .13});
    w.cylinder(.36, .02, 1.44, .123, .19, 'cream');
    w.cylinder(.36, .02, 1.56, .149, .11, 'sky');
  })],
  ok: [seal('pine')],
  no: [seal('rust')],
  bug: [w => w.turn(32, () => {
    w.ball(0, 0, .3, .42, .5, .3, 'rust');
    w.ball(0, -.44, .27, .25, .22, .21, 'ink');
    w.stick([0, -.36, .55], [0, .44, .45], .016, 'ink');
    for (const [x, y, z] of [[-.2, -.12, .54], [.2, -.12, .54], [-.22, .2, .5], [.22, .2, .5]]) w.ball(x, y, z, .075, .085, .045, 'ink');
    sides(i => {
      w.stick([i * .09, -.58, .42], [i * .19, -.74, .62], .022, 'ink', {caps: true});
      w.ball(i * .09, -.62, .33, .055, .03, .062, 'cream');
      w.ball(i * .09, -.648, .33, .026, .012, .034, 'ink');
    });
  }), ...[-1, 1].flatMap(i => [-.22, .06, .32].map((y, n) => [
    w => w.stick([0, 0, 0], [i * .24, -.06, -.18], .032, 'ink', {caps: true}),
    // Its legs tickle the table in turns.
    ({time}) => times(spin('z', 32), move(i * .34, y, .22), spin('z', 16 * Math.sin(time / 75 + n * 2.1 + i)))
  ]))],
  flag: [w => {
    w.cylinder(0, 0, .05, .24, .1, 'walnut', {bevel: .03});
    w.stick([0, 0, .05], [0, 0, 1.56], .045, 'walnut');
    w.ball(0, 0, 1.58, .078, .078, .078, 'brass');
    w.board([[.03, 1.5], [.03, .93], [.98, 1.22]], 0, .085, 'pine');
  }],
  gear: [gear('pine', .72)],
  'gear-small': [gear('honey', .5)],
  books: [w => ['pine', 'honey', 'navy'].forEach((cover, i) => w.inside(times(move(0, 0, i * .37), spin('z', [7, -6, 4][i])), () => {
    w.box(0, 0, .18, 1.69, .97, .27, 'cream', {bevel: .041});
    for (const z of [.04, .33]) w.box(0, 0, z, 1.82, 1.08, .08, cover, {bevel: .034});
    w.box(0, -.52, .18, 1.79, .16, .369, cover, {bevel: .075});
    for (const x of [-.65, -.52, .62]) w.box(x, -.604, .18, .048, .022, .32, 'brass', {bevel: .009});
    w.box(0, -.603, .18, .64, .03, .105, 'maple', {bevel: .012});
  }))],
  clapper: [w => w.turn(8, () => {
    w.box(0, 0, .6, 1.7, .3, 1.18, 'navy', {bevel: .08});
    for (const z of [.22, .44]) w.box(0, -.158, z, 1.36, .03, .04, 'maple', {bevel: .012});
    w.cylinder(0, -.16, .78, .25, .08, 'rust', {bevel: .03, front: true});
    w.board([[-.09, .92], [-.09, .64], [.17, .78]], -.215, .05, 'cream', .02);
    stripes(w, 1.29, 1);
    w.cylinder(-.77, -.16, 1.42, .08, .08, 'brass', {bevel: .025, front: true});
  }), [w => w.inside(move(.78, 0, -1.42), () => stripes(w, 1.515, -1)),
    ({beat}) => times(spin('z', 8), move(-.78, 0, 1.42), spin('y', -20 * (1 - beat)))]],
  watch: [w => {
    const z = .7, front = true;
    w.cylinder(0, 0, z, .62, .26, 'wood', {bevel: .07, front});
    w.cylinder(0, -.13, z, .53, .05, 'cream', {bevel: .02, front});
    w.ring(0, -.14, z, .55, .045, 'brass');
    for (let i = 0; i < 12; i++)
      w.box(.42 * Math.sin(i * 30 * rad), -.165, z + .42 * Math.cos(i * 30 * rad), .035, .012, i % 3 ? .05 : .09, 'ink', {bevel: .004, turned: spin('y', i * 30)});
    w.cylinder(0, 0, z + .7, .11, .15, 'brass', {bevel: .03});
    w.cylinder(0, 0, z + .8, .15, .07, 'rust', {bevel: .03});
  }, [w => {
    w.stick([0, 0, 0], [0, 0, .34], .026, 'rust', {caps: true});
    w.ball(0, -.01, 0, .055, .03, .055, 'brass');
  }, ({time}) => times(move(0, -.185, .7), spin('y', 40 + time * .12))]],
  trophy: [w => {
    w.cylinder(0, 0, .09, .36, .18, 'walnut', {bevel: .05});
    w.cylinder(0, 0, .3, .08, .28, 'brass', {bevel: .02});
    w.ball(0, 0, .82, .4, .4, .44, 'brass');
    w.cylinder(0, 0, 1.14, .43, .1, 'honey', {bevel: .03});
    sides(i => w.ring(i * .42, 0, .86, .2, .045, 'brass'));
    w.cylinder(0, -.385, .84, .15, .05, 'cream', {bevel: .02, front: true});
  }],
  stamp: [w => {
    w.box(0, 0, .1, .86, .62, .2, 'walnut', {bevel: .05});
    w.box(0, 0, .02, .78, .54, .05, 'rust', {bevel: .01});
    w.cylinder(0, 0, .4, .13, .44, 'wood', {bevel: .04});
    w.ball(0, 0, .72, .25, .25, .22, 'honey');
  }],
  bulb: [w => {
    w.ball(0, 0, .86, .42, .42, .46, 'honey');
    w.cylinder(0, 0, .4, .2, .18, 'honey', {bevel: .05});
    for (const i of [0, 1, 2]) w.cylinder(0, 0, .3 - i * .09, .185 - i * .02, .07, 'brass', {bevel: .025});
    w.ball(-.13, -.33, 1.02, .07, .05, .11, 'cream');
  }],
  sign: [w => {
    w.cylinder(0, 0, .05, .26, .1, 'walnut', {bevel: .03});
    w.stick([0, 0, .05], [0, 0, 1.75], .07, 'walnut');
    for (const [z, way, finish] of [[1.5, 1, 'pine'], [1.1, -1, 'rust'], [.7, 1, 'honey']]) {
      const arrow = [[-.42, z - .15], [.42, z - .15], [.66, z], [.42, z + .15], [-.42, z + .15]];
      w.board(way > 0 ? arrow : arrow.map(([x, y]) => [-x, y]).reverse(), -.1, .09, finish, .025);
    }
    w.ball(0, 0, 1.78, .09, .09, .09, 'brass');
  }],
  off: toggle(0),
  on: toggle(1),
  drawer: [w => w.box(0, .1, .46, 1.4, .8, .92, 'wood', {bevel: .06}), [w => {
    w.box(0, -.2, .46, 1.24, .62, .66, 'walnut', {bevel: .05});
    w.box(0, -.52, .46, 1.18, .06, .6, 'maple', {bevel: .04});
    w.cylinder(0, -.59, .34, .1, .1, 'brass', {front: true});
    w.box(0, -.555, .58, .62, .02, .18, 'cream', {bevel: .01});
  }, ({beat}) => move(0, -.1 - .4 * beat, 0)]],
  coin: [w => {
    w.cylinder(0, 0, .46, .44, .13, 'brass', {front: true});
    w.ring(0, -.07, .46, .35, .022, 'honey');
    w.cylinder(0, -.075, .46, .15, .02, 'honey', {bevel: .008, front: true});
  }],
  'block-green': [block('mint')],
  'block-amber': [block('honey')],
  'block-red': [block('rust')],
  // The chat bot that receives messages. It is made of tin, so nobody takes it for a helper.
  robot: [w => {
    w.box(0, 0, .62, 1.1, .72, .86, 'sky', {bevel: .2});
    w.box(0, -.33, .64, .84, .1, .52, 'navy', {bevel: .05});
    sides(i => w.inside(times(move(i * .6, 0, .62), spin('y', 90)), () => w.cylinder(0, 0, 0, .11, .12, 'brass', {bevel: .03})));
    for (let i = -3; i < 4; i++) w.ball(i * .035, -.395, .5 + .0035 * i * i, .02, .015, .02, 'mint');
    w.box(0, 0, .1, .72, .5, .2, 'navy', {bevel: .08});
  }, [w => sides(i => w.ball(i * .19, 0, 0, .065, .03, .085, 'mint')),
    ({time}) => times(move(0, -.4, .67), scale(1, 1, time % 2900 > 2780 ? .12 : 1))], [w => w.ball(0, 0, 0, .1, .02, .055, 'mint'),
    ({beat}) => times(move(0, -.39, .485), scale(clamp(9 * beat, .001), 1, clamp(beat, .001)))], [w => {
    w.stick([0, 0, 0], [0, 0, .24], .03, 'brass');
    w.ball(0, 0, .28, .085, .085, .085, 'rust');
  }, ({time}) => times(move(0, 0, 1.02), spin('y', 9 * Math.sin(time / 260)))]],
  palette: [w => {
    w.cylinder(0, 0, .5, .58, .1, 'wood', {bevel: .04, front: true});
    for (const [x, z, finish] of [[-.3, .72, 'rust'], [.02, .82, 'honey'], [.32, .66, 'pine'], [-.34, .4, 'sky']])
      w.ball(x, -.07, z, .125, .05, .105, finish);
    w.cylinder(.22, -.045, .34, .095, .03, 'ink', {bevel: .01, front: true});
    w.stick([.1, -.16, .1], [.62, -.16, 1.02], .035, 'walnut', {caps: true});
    w.stick([.62, -.16, 1.02], [.7, -.16, 1.16], .05, 'brass');
    w.ball(.74, -.16, 1.24, .055, .045, .11, 'rust', spin('y', 29));
  }]
};
function stripes(w, z, way) {
  w.box(0, 0, z, 1.72, .33, .215, 'navy');
  for (const x of [-.57, -.18, .21, .6]) w.box(x, 0, z, .18, .35, .205, 'cream', {bevel: .01, turned: spin('y', 32 * way)});
}

// Shapes are cut once and shared by every scene.
const cut = new Map();
const shaped = build => cut.get(build) || cut.set(build, new Shape(build)).get(build);

// The parts of a toy, how wide it looks from the reader's chair, and the round shapes that cast its soft shade.
const measured = new Map();
function measure(name) {
  if (measured.has(name)) return measured.get(name);
  const parts = TOYS[name].map(part => Array.isArray(part) ? {shape: shaped(part[0]), pose: part[1]} : {shape: shaped(part)});
  const low = [9, 9, 9, 9], high = [-9, -9, -9, -9], up = Math.cos(VIEW.tilt * rad), back = Math.sin(VIEW.tilt * rad);
  for (const {shape, pose} of parts) {
    const m = pose ? pose({time: 0, beat: 0}) : move(0, 0, 0);
    for (let i = 0; i < shape.points.length; i += 10) {
      const p = place(m, shape.points.slice(i, i + 3));
      [...p, p[2] * up + p[1] * back].forEach((v, k) => { low[k] = Math.min(low[k], v); high[k] = Math.max(high[k], v); });
    }
  }
  const [w, d, h, tall] = low.map((v, k) => high[k] - v), r = Math.max(.12, Math.min(w, d, h) * .55), n = Math.min(3, Math.ceil(w / (r * 2.4)));
  const blobs = Array.from({length: n}, (_, i) => [n > 1 ? mix(low[0] + r, high[0] - r, i / (n - 1)) : 0, (low[1] + high[1]) / 2, r * .8, r]);
  const middle = [(low[0] + high[0]) / 2, (low[3] + high[3]) / 2];
  return measured.set(name, {parts, fit: {wide: Math.max(w, tall), below: -low[3], top: high[2], middle, front: [middle[0], low[1], h / 2], blobs}}).get(name);
}
const CHIP = shaped(w => w.box(0, 0, 0, .11, .06, .035, 'coat', {bevel: .012}));
const TOY_CHIPS = {'block-red': 'rust', 'block-amber': 'honey', 'block-green': 'mint'};
// These close with a clack, halfway through their beat or at the end.
const SHUTS = {clapper: .5, drawer: 1};

// An oval table. Its middle, how long it is and where its brass line runs.
const TABLE = (() => {
  const y = 2.55, long = 1.54, r = 4.6;
  const shape = shaped(w => {
    w.cylinder(0, 0, -.17, r, .34, 'table', {bevel: .11});
    w.cylinder(0, 0, -.37, r * .985, .1, 'brass', {bevel: .03});
    w.cylinder(0, 0, -.5, r * .96, .2, 'walnut', {bevel: .08});
  });
  return {shape, matrix: times(move(0, y, 0), scale(long, 1, 1)), middle: [0, y, long, r - .3]};
})();
