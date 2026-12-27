// Every quote on the site, grouped by where it came from.
// `at` is its place on the journey. Lanterns get theirs automatically, so a new quote is one new line.
export const LANTERNS = 2, STEP = .1;
export const sources = [
  { name: 'My civil services years', by: 'Advice I was given', quotes: [{ text: 'The external environment is unpredictable. Always keep your internal environment constant.', at: 1.03 }] },
  { name: 'Learned Excellence', by: 'Eric Potterat and Alan Eagle', quotes: [{ text: 'Life is a house built on six pillars.', at: 1.65 }] },
  { name: 'Psycho-Cybernetics', by: 'Maxwell Maltz', lanterns: true, quotes: [
    'A mind full of past mistakes dims your light. Gratitude turns it back on.',
    'Stop forcing the difficult task. Picture it first.',
    'Stuck on a decision? Ask: what have you got to lose?',
    'Worry the right way. Picture what you want.',
    'Stop replaying your failures. Replay your wins.',
    'Picture it done, and you’ll feel it before you get it.',
    'Want to get faster? Go slow.',
    'Want to reach your goals? Look back.',
    'Stuck in a painful phase? Don’t fight it. See it.',
  ].map((text, i) => ({ text, at: LANTERNS + i * STEP })) },
];
export const lanterns = sources.filter(s => s.lanterns).flatMap(s => s.quotes.map(q => ({ ...q, by: `${s.name}, ${s.by}` })));
export const END = LANTERNS + (lanterns.length - 1) * STEP + .12;
export const pillarNames = ['Work', 'Relationships', 'Health', 'Spirituality', 'Hobbies', 'Legacy'];
