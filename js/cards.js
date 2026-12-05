// The First Spark set, copied from the game (CardList.luau, SET1): name, element, rarity and market value in
// dollars, in the game's order, which gives each card its number. The last column describes the card's painting
// (its alt text), from the art notes in the game's docs/card-art.md.
const SET1 = [
  ['Cindercub', 'Ember', 'Common', 0.2, 'A little fire bear cub'],
  ['Puffpuddle', 'Tide', 'Common', 0.2, 'A baby sea otter'],
  ['Sprouthop', 'Bloom', 'Common', 0.2, 'A little tree sprite'],
  ['Zappit', 'Volt', 'Common', 0.2, 'An electric bunny'],
  ['Gloomlet', 'Shade', 'Common', 0.3, 'A little shadow bat'],
  ['Ashbeak', 'Ember', 'Common', 0.1, 'An ash-grey ember chick'],
  ['Shellshy', 'Tide', 'Common', 0.1, 'A shy baby sea turtle'],
  ['Mossmole', 'Bloom', 'Common', 0.1, 'A forest mole'],
  ['Fizzlebug', 'Volt', 'Common', 0.15, 'An electric bumblebee'],
  ['Wispurr', 'Shade', 'Common', 0.4, 'A ghost kitten'],
  ['Coalbit', 'Ember', 'Common', 0.15, 'A baby coal salamander'],
  ['Driplet', 'Tide', 'Common', 0.1, 'A little white sea bird on a coral reef'],
  ['Petalpaw', 'Bloom', 'Common', 0.25, 'A flower squirrel'],
  ['Sparkrat', 'Volt', 'Common', 0.15, 'An electric mouse'],
  ['Hushmoth', 'Shade', 'Common', 0.5, 'A fluffy moth with rainbow wings'],
  ['Blazehound', 'Ember', 'Rare', 2, 'A fiery dachshund puppy'],
  ['Reefray', 'Tide', 'Rare', 1.5, 'A coral manta ray'],
  ['Thornback', 'Bloom', 'Rare', 1.25, 'A thorn boar'],
  ['Boltlynx', 'Volt', 'Rare', 2.5, 'An electric lynx'],
  ['Nightowl', 'Shade', 'Rare', 3, 'A shadow owl'],
  ['Magmaw', 'Ember', 'Rare', 1, 'A lava salamander'],
  ['Mistfin', 'Tide', 'Rare', 1.25, 'A mist seal pup'],
  ['Vinewyrm', 'Bloom', 'Rare', 1.75, 'A vine serpent'],
  ['Stormjack', 'Volt', 'Rare', 2, 'A storm ram'],
  ['Infernox', 'Ember', 'Epic', 12, 'A red striped dinosaur with a flaming crest'],
  ['Abyssal Koi', 'Tide', 'Epic', 8, 'A glowing crystal fish of the deep sea'],
  ['Thunderhorn', 'Volt', 'Epic', 10, 'A white stag with antlers of lightning'],
  ['Eclipse Fox', 'Shade', 'Epic', 20, 'A three-tailed shadow fox'],
  ['Solarion', 'Ember', 'Legendary', 90, 'A phoenix in golden armour with a sun halo'],
  ['Voidmaw', 'Shade', 'Legendary', 150, 'A cosmic void dragon'],
  ['Emberwing', 'Ember', 'Very Rare', 3, 'A fire swallow'],
  ['Tidecaller', 'Tide', 'Very Rare', 3.5, 'A sea dragon'],
  ['Briarhorn', 'Bloom', 'Very Rare', 4, 'A bull with horns of thorny vines'],
  ['Voltkit', 'Volt', 'Very Rare', 5, 'A storm pangolin'],
  ['Duskstalker', 'Shade', 'Very Rare', 6, 'A shadow wolf'],
  ['Bramblequake', 'Bloom', 'Epic', 14, 'A huge armoured thorn beast with a spiked tail'],
  ['Leonbloom', 'Bloom', 'Legendary', 120, 'A lion with a mane of flowers and golden armour'],
];

export const RANK = Object.freeze({ Common: 1, Rare: 2, 'Very Rare': 3, Epic: 4, Legendary: 5 });

// Players read the elements by these names (the game's Config/ElementNames); data keeps the keys.
// ELEMENT_ORDER is the game's element wheel.
const ELEMENT_NAMES = Object.freeze({ Ember: 'Fire', Tide: 'Water', Bloom: 'Nature', Volt: 'Electric', Shade: 'Dark' });
export const ELEMENT_ORDER = Object.freeze(['Ember', 'Bloom', 'Tide', 'Volt', 'Shade']);
export const elementName = (key) => ELEMENT_NAMES[key] ?? key;

export const slugOf = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export const CARDS = Object.freeze(
  SET1.map(([name, element, rarity, value, art], index) =>
    Object.freeze({ no: index + 1, name, element, rarity, value, art, slug: slugOf(name) }),
  ),
);

// 'Very Rare' -> 'very-rare': the value of the page's data-rarity attributes
export const rarityKey = (rarity) => rarity.toLowerCase().replace(/\s+/g, '-');

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
export const formatPrice = (dollars) => money.format(dollars);

// The other way, for the address's ?pull=<key>: 'very-rare' -> 'Very Rare'; anything else -> null
export const rarityFromKey = (key) =>
  Object.keys(RANK).find((rarity) => rarityKey(rarity) === String(key ?? '').toLowerCase()) ?? null;
