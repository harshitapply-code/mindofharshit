// Every quote on the site, grouped by where it came from.
// `at` is its place on the journey. Lanterns get theirs automatically, so a new quote is one new line.
export const LANTERNS = 2, STEP = .08;
export const sources = [
  { name: 'My civil services years', by: 'Advice I was given', quotes: [{ text: 'The external environment is unpredictable. Always keep your internal environment constant.', at: 1.03 }] },
  { name: 'Learned Excellence', by: 'Eric Potterat and Alan Eagle', quotes: [{ text: 'Life is a house built on six pillars.', at: 1.65 }] },
  { name: 'Psycho-Cybernetics 365', by: 'Maxwell Maltz and Matt Furey', lanterns: true, quotes: [
    'A bad habit isn’t one mistake. It’s a loop.',
    'You can’t forgive others if you won’t forgive yourself.',
    'You make mistakes. Mistakes don’t make you.',
    'When a child falls, we say “he fell.” Never “he’s a faller.”',
    'Thicker skin, not a shell.',
    'Smile, not just with your face, but with your eyes, your mind, your heart.',
    'Not everyone will like the real you. That’s fine.',
    'How would your life change if you said YES more than NO?',
    'Look people in the eye and smile first. Say hello first.',
    'Not all negative feedback deserves your attention.',
    'Negative feedback doesn’t say “stop.”',
    'Put the spotlight on the work, not on yourself.',
    'The best coaches give you one tip and walk away.',
    'You don’t have a confidence problem. You have a starting problem.',
    'Answer what matters. Let the rest wait.',
    'Give yourself the first and last hour of the day.',
    'When did you last take a walk without your phone?',
    'You can’t feel anxious while your muscles are relaxed.',
    'Your brain trusts pictures over words.',
    'Can’t stop replaying a conversation? Breathe in deep, let it go.',
    'Delay your first reaction. Pause.',
    'Would you trust an angry surgeon? Then why walk into your own important moments agitated?',
    'Your mind plays scary movies. And you believe every one.',
    'The choker makes excuses. The closer says “it’s on me”.',
    'Don’t leave your comfort zone. Expand it.',
    'A crisis can either make you or break you.',
    'Trying too hard can push your goal away.',
    'Forget 20-year goals. Start with today.',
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
