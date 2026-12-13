export const art = '/assets/projects/sarsa/';
export const gameTitle = 'Sarsa: Street Food Vendor';
export const description = 'Run a Filipino street food cart in Sarsa. Fry fishballs, grill isaw, mix your own sauce and count out the sukli. A cooking game in development at NekoCode.';

export const screenshots = [
  { id: 'cooking', title: 'The morning rush', alt: 'Two customers wait at the cart while fishballs and barbecue finish cooking.' },
  { id: 'fryer', title: 'Fry until golden', alt: 'Snacks bubble in the fryer beside a skimmer and the cooked food tray.' },
  { id: 'grill', title: 'Tend the grill', alt: 'Hotdogs and barbecue skewers cook over glowing coals.' },
  { id: 'kaldero-stir', title: 'Mix your own sarsa', alt: 'A spoon stirs a pot of spicy sauce in the kusina, with garlic, onion and chili on hand.' },
  { id: 'tray', title: 'Build a skewer', alt: 'A serving boat, skewers and three sauces sit beside the trays of cooked snacks.' },
  { id: 'drink-ready', title: 'Pour the palamig', alt: 'A cold cup of gulaman sits beside the ice bin and drink dispensers.' },
  { id: 'cashier', title: 'Count the sukli', alt: 'Give Ate Sofia six pesos in change from the cash drawer.' },
];

export const menu = [
  { label: 'Snacks', items: [
    ['fishball', 'Fishball'], ['kwekkwek', 'Kwek-kwek'], ['bbq', 'Barbecue'],
    ['isaw', 'Isaw'], ['kikiam', 'Kikiam'], ['squidball', 'Squidball'],
  ] },
  { label: 'Drinks', items: [
    ['gulaman', 'Gulaman'], ['melon', 'Melon'], ['calamansi', 'Calamansi'],
    ['buko', 'Buko'], ['pineapple', 'Pineapple'], ['pipino', 'Pipino'],
  ] },
];

export const modes = [
  { id: 'chill', label: 'Chill', text: 'Take your time. The food won’t burn, your customers will wait, and the Sukli Helper can count your change.' },
  { id: 'normal', label: 'Normal', text: 'Watch the fryer and the queue. Save enough from each day’s sales to restock and cover your stall fees.' },
  { id: 'hataw', label: 'Hataw', text: 'Keep up with a faster crowd and tighter supplies. After your first lesson, you’ll count every peso yourself.' },
];

export const questions = [
  ['Can I play Sarsa yet?', 'Sarsa is still in development. The screenshots here come from a working build. We’ll share release details on this page when they’re ready.'],
  ['How does a day at the cart work?', 'Pick your menu, open the cart and read the orders. Drag food into the fryer or onto the grill, thread it onto a skewer, then add the sauce your customer asked for. Hand over the order and count out their change.'],
  ['Can I make my own sauce?', 'Yes. Start with Lola’s recipe, then try ingredients like garlic, onion and chili in the kusina. Taste your sauce as you go.'],
  ['Can I run more than one cart?', 'Yes. Kariton Storage has three save slots. Each cart keeps its own name, difficulty and progress.'],
];
