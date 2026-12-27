// Every quote on the site. Each topic is a village in the mountains, and each quote is one home in it.
// To add a quote, add one line to a topic: the village builds the new home by itself.
const years = text => ({ text, by: 'Advice I was given while studying psychology' });
const learned = text => ({ text, by: 'Learned Excellence, Eric Potterat and Alan Eagle' });
const psycho = text => ({ text, by: 'Psycho-Cybernetics 365, Maxwell Maltz and Matt Furey' });

// The order matches the valleys in place.js. `sky` is the light over that valley.
export const topics = [
  { id: 'calm', name: 'Calm', sky: 'dawn', quotes: [
    { ...years('The external environment is unpredictable. Always keep your internal environment constant.'), weather: true },
    psycho('Delay your first reaction. Pause.'),
    psycho('You can’t feel anxious while your muscles are relaxed.'),
    psycho('Would you trust an angry surgeon? Then why walk into your own important moments agitated?'),
    psycho('Can’t stop replaying a conversation? Breathe in deep, let it go.'),
    psycho('When did you last take a walk without your phone?'),
    psycho('Give yourself the first and last hour of the day.'),
  ] },
  { id: 'letting-go', name: 'Letting go', sky: 'dusk', quotes: [
    psycho('A bad habit isn’t one mistake. It’s a loop.'),
    psycho('You can’t forgive others if you won’t forgive yourself.'),
    psycho('You make mistakes. Mistakes don’t make you.'),
    psycho('When a child falls, we say “he fell.” Never “he’s a faller.”'),
    psycho('Thicker skin, not a shell.'),
    psycho('A mind full of past mistakes dims your light. Gratitude turns it back on.'),
    psycho('Stop replaying your failures. Replay your wins.'),
  ] },
  { id: 'imagination', name: 'Imagination', sky: 'night', quotes: [
    psycho('Your brain trusts pictures over words.'),
    psycho('Your mind plays scary movies. And you believe every one.'),
    psycho('Worry the right way. Picture what you want.'),
    psycho('Stop forcing the difficult task. Picture it first.'),
    psycho('Picture it done, and you’ll feel it before you get it.'),
    psycho('Stuck in a painful phase? Don’t fight it. See it.'),
  ] },
  { id: 'living-fully', name: 'Living fully', sky: 'day', quotes: [
    { ...learned('Life is a house built on six pillars.'), pillars: true },
    psycho('Smile, not just with your face, but with your eyes, your mind, your heart.'),
    psycho('Not everyone will like the real you. That’s fine.'),
    psycho('How would your life change if you said YES more than NO?'),
    psycho('Look people in the eye and smile first. Say hello first.'),
  ] },
  { id: 'growth', name: 'Growth', sky: 'flurry', quotes: [
    psycho('Not all negative feedback deserves your attention.'),
    psycho('Negative feedback doesn’t say “stop.”'),
    psycho('Put the spotlight on the work, not on yourself.'),
    psycho('The best coaches give you one tip and walk away.'),
    psycho('The choker makes excuses. The closer says “it’s on me”.'),
    psycho('Don’t leave your comfort zone. Expand it.'),
    psycho('A crisis can either make you or break you.'),
  ] },
  { id: 'goals', name: 'Goals', sky: 'day', quotes: [
    psycho('You don’t have a confidence problem. You have a starting problem.'),
    psycho('Answer what matters. Let the rest wait.'),
    psycho('Stuck on a decision? Ask: what have you got to lose?'),
    psycho('Forget 20-year goals. Start with today.'),
    psycho('Trying too hard can push your goal away.'),
    psycho('Want to get faster? Go slow.'),
    psycho('Want to reach your goals? Look back.'),
  ] },
];
export const pillarNames = ['Work', 'Relationships', 'Health', 'Spirituality', 'Hobbies', 'Legacy'];
