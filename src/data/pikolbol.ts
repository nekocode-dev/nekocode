export const art = '/assets/projects/pikolbol/';

export const modes = [
  {
    id: 'club', name: 'Club Manager',
    intro: 'The first group is here, the drinks are running low and two pairs want the same court. It’s your shift at the front desk.',
    shots: [
      ['lobby', 'Open the club', 'Hand out paddles, fill water bottles and give each group a court tag.'],
      ['schedule', 'Find a free court', 'Drag a booking into an open slot. Leave enough time for the next group.'],
      ['cash', 'Count the sukli', 'Bangelita hands you ₱1,000 for a ₱600 bill. Pick out her change from the drawer.'],
      ['arena', 'Make room for more', 'Grow from a neighborhood court to a six-court arena with a busy rental desk.'],
      ['cup', 'Host a cup', 'Call the teams to the court, then hand the winners their trophy.']
    ]
  },
  {
    id: 'pro', name: 'Road to Pro',
    intro: 'Pick a player, find a doubles partner and train with your barkada. At match time, you call the shots with the cards in your bag.',
    shots: [
      ['players', 'Pick your player', 'Try Bangelita for power or Lola Dinkay for a softer touch at the net.'],
      ['training', 'Plan your week', 'Fit in a drill, a rated match or a little pahinga before the Fiesta Cup.'],
      ['deck', 'Pack eight cards', 'Scout the other pair, then make room for the shots and tactics you’ll need.'],
      ['doubles', 'Read the rally', 'Watch what each rival likes to play. Match a card to their next shot and let your pair do the rest.'],
      ['finals', 'Play for gold', 'The match is tied at one game each. Pick your plan for the deciding game.']
    ]
  }
] as const;

export const questions = [
  { title: 'Can I play Pikolbol yet?', description: 'I’m still building Pikolbol. You can play three rallies from Road to Pro here and browse screenshots of both modes. I haven’t announced a release date yet.' },
  { title: 'What’s the difference between the two modes?', description: 'In Club Manager, you run the front desk, schedule courts and host tournaments. In Road to Pro, you train a player, build a deck and compete in doubles.' },
  { title: 'Do I need to know pickleball?', description: 'You can learn as you play. In the card demo, look for the symbol beside your rival. Pick the card with the same symbol to counter their shot.' },
  { title: 'Where does my sticker go?', description: 'Return all three shots to earn the Pikolbol badge. Open Neko’s sticker book to see it or put it on a postcard. Your sticker stays in this browser.' }
];

export const shots = [
  { id: 'reset', name: 'Reset', sign: 'hard', symbol: 'arrow', hint: 'Takes the pace off a hard ball' },
  { id: 'lob', name: 'Lob', sign: 'soft', symbol: 'feather', hint: 'Lifts a soft ball over their head' },
  { id: 'drop', name: 'Drop', sign: 'high', symbol: 'balloon', hint: 'Drops a high ball just over the net' }
] as const;

export const rivals = [
  { id: 'epaldo', name: 'Kap Epaldo', shot: 'hard drive', answer: 'reset' },
  { id: 'dinkay', name: 'Lola Dinkay', shot: 'soft dink', answer: 'lob' },
  { id: 'lobo', name: 'Lolo Lobo', shot: 'high lob', answer: 'drop' }
] as const;
