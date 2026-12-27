// Every note on the site. To add one, copy a block: a note is a title, a few lines, and a map of branches.
// Each leaf is [name, text, source, link]. A link that starts with # goes to another note.
export const notes = [
  {
    id: 'inner-weather', region: 'Mind and ideas', name: 'Keep your internal environment constant',
    title: 'The best advice I got in four years of psychology',
    lead: 'I studied psychology for four years during my civil services, and this is the line that stayed with me. The weather outside changes without asking. The lamp inside is yours to keep. Tap any branch to see where the idea leads.',
    fine: 'The advice is Harshit’s note. The connections around it are a first draft for Harshit to check.',
    open: '1,0',
    map: [
      ['The outer world', [
        ['What is yours to steer', 'Epictetus opens his handbook by splitting life in two: some things are up to us, such as our judgements and choices, and some are not, such as our reputation and what others do. The advice starts from the same split.', 'Epictetus, Enchiridion, chapter 1'],
        ['Where you place control', 'Julian Rotter described how people differ in where they think outcomes come from: their own actions, or luck and other people. He called it locus of control.', 'Rotter, 1966']]],
      ['The body does it too', [
        ['The same words, in biology', 'In the 1800s the physiologist Claude Bernard argued that keeping the internal environment steady is what lets an animal live a free and independent life. Your body holds its temperature so that you can walk into the snow.', 'Claude Bernard, 1865 onwards', 'https://pubmed.ncbi.nlm.nih.gov/18634840/'],
        ['Homeostasis', 'Walter Cannon gave Bernard’s idea its name in 1926. It is active work: the body keeps adjusting so that what matters stays within range.', 'Walter Cannon, 1926', 'https://www.ncbi.nlm.nih.gov/books/NBK559138/']]],
      ['Constant is not numb', [
        ['Rethink, don’t bottle up', 'Gross and John compared two habits. Rethinking what a situation means went with higher well-being. Hiding what you feel went with lower well-being. So a constant inside does not mean a frozen face.', 'Gross and John, 2003', 'https://pubmed.ncbi.nlm.nih.gov/12916575/'],
        ['The steady mind in the Gita', 'The Bhagavad Gita describes the sthitaprajna, a person of steady wisdom, whose mind is not shaken by sorrow and does not chase pleasure.', 'Bhagavad Gita 2.56']]],
      ['Keep the lamp lit', [
        ['Split the page', 'When something goes wrong, draw a line down a page. On the left, what you cannot change. On the right, what you can do today. Work only on the right.', 'A practice to try'],
        ['Keep one thing fixed', 'Choose one small thing that happens every day whatever the day is like: a walk, ten pages, the same hour of sleep. On a bad day it is proof that the inside held.', 'A practice to try']]],
    ],
  },
  {
    id: 'six-pillars', region: 'Mind and ideas', name: 'Life is a house on six pillars',
    title: 'What is life, really?',
    lead: 'In Learned Excellence, Eric Potterat says life is a house built on six pillars. If one pillar breaks, everything can collapse. With a strong foundation, the house still stands even when a couple of pillars crack.',
    fine: 'The six pillars are from the book, through Harshit’s book notes. The questions are a first draft for Harshit to check.',
    open: '1,1',
    map: [
      ['The six pillars', [
        ['Work', 'If your job title disappeared tomorrow, what would you still be good at?', 'A question to ask yourself'],
        ['Relationships', 'Who would you call at two in the morning, and when did you last call them for no reason?', 'A question to ask yourself'],
        ['Health', 'What does your body do for you every day that you would miss first?', 'A question to ask yourself'],
        ['Spirituality', 'What makes you feel part of something larger than your own plans?', 'A question to ask yourself'],
        ['Hobbies', 'What do you do badly, happily, and without telling anyone?', 'A question to ask yourself'],
        ['Legacy', 'What will still be useful to someone after you have left the room?', 'A question to ask yourself']]],
      ['When a pillar cracks', [
        ['One break can bring it down', 'A life that leans on one pillar has nowhere to put the weight when that pillar goes. Which one are you leaning on most?', 'From the note'],
        ['A strong foundation holds', 'With a strong foundation, a couple of pillars can crack and the house still stands. That buys you time to repair them.', 'From the note']]],
      ['Where the trail leads', [
        ['The lamp in the other house', 'The first note says to keep your internal environment constant while the outside does what it likes. That could be what the foundation is made of.', 'Go to that note', '#inner-weather']]],
    ],
  },
];
export const pillarNames = ['Work', 'Relationships', 'Health', 'Spirituality', 'Hobbies', 'Legacy'];
