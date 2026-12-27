import type { ProductInput } from '../shared/schemas.ts';

export const BRANDS = [
  ['Maison Velune', 'Quiet florals composed around rose, iris and violet.'],
  ['Xeeb & Co.', 'Coastal freshness inspired by the Indian Ocean shoreline.'],
  ['Atelier Noctis', 'Evening perfumes built on resin, smoke and dark fruit.'],
  ['Udgoon Privé', 'Our own house blends of oud, amber and musk.'],
  ['Casa Lirio', 'Sunlit citrus and white flowers.'],
  ['Beeyo Heritage', 'Frankincense and myrrh in the Somali tradition.'],
  ['Dior', 'The Paris house behind Sauvage and Dior Homme.'],
  ['Chanel', 'The Paris house behind Bleu de Chanel.'],
  ['Emporio Armani', 'Warm, polished Italian perfumes.'],
  ['Creed', 'The house behind Aventus.'],
  ['Versace', 'Bold Italian perfumes with a taste for drama.'],
  ['Tom Ford', 'Rich, modern perfumes with leather and woods.'],
  ['Jean Paul Gaultier', 'Playful French perfumes, best known for Le Male.'],
  ['Hermès', 'The Paris house behind Terre d’Hermès.'],
  ['Valentino', 'Modern Roman style, warm with vanilla.'],
] as const;
export const CATEGORIES = [
  ['Signature Scents', 'Everyday perfumes with real character.'],
  ['Evening & Occasion', 'Rich scents for nights worth remembering.'],
  ['Fresh & Daily', 'Light, clean and easy to wear.'],
  ['Oud Collection', 'Deep woods and precious resins.'],
  ['Perfume Oils', 'Concentrated oils that stay close to the skin.'],
  ['Gift Editions', 'Beautiful bottles, ready to give.'],
] as const;

const ILLUSTRATION = 'The picture is an illustration, so the original bottle and box look different.';
/**
 * Added to the description. The other designer photos come from Unsplash (Bleu de Chanel 2b0JeJTEclQ, Terre d’Hermès 3Uok0yNjrHY, Eros 7_yGs3wx6B4,
 * Stronger With You tgqnnQfq6C8) and Pexels (Sauvage 15722457, Ombré Leather 7487827), whose licenses need no credit.
 */
export const PHOTO_NOTES: Record<string, string> = {
  'Dior Homme Intense': ILLUSTRATION,
  'Uomo Born in Roma Intense': ILLUSTRATION,
  Aventus: 'Photo: Alan Abdulkadir on Flickr, cropped, CC BY 2.0 (creativecommons.org/licenses/by/2.0).',
  'Le Male': 'Photo: Restrepodesign on Wikimedia Commons, cropped, CC BY-SA 4.0 (creativecommons.org/licenses/by-sa/4.0).',
};
type Row = [name: string, brand: number, category: number, gender: ProductInput['gender'], concentration: ProductInput['concentration'], family: ProductInput['family'],
  /** The 50 ml price (12 ml for oils), or the exact sizes as [ml, dollars] for perfumes sold in their own sizes. */
  top: string, heart: string, base: string, price: number | [ml: number, dollars: number][], shape: ProductInput['art']['shape'], tint: string, featured: boolean, mood: string];
export const PRODUCTS: Row[] = [
  ['Velvet Iris', 0, 0, 'women', 'Eau de Parfum', 'Floral', 'Bergamot, Pink Pepper', 'Iris, Violet Leaf', 'Suede, White Musk', 96, 'arch', '#9b6bb3', true, 'Powdery iris wrapped in soft suede'],
  ['Rose After Rain', 0, 0, 'women', 'Eau de Parfum', 'Floral', 'Lychee, Mandarin', 'Damask Rose, Peony', 'Cedar, Musk', 89, 'round', '#d98ba3', true, 'Fresh petals just after a summer storm'],
  ['Violette Hour', 0, 5, 'women', 'Eau de Toilette', 'Floral', 'Blackcurrant, Pear', 'Violet, Heliotrope', 'Vanilla, Sandalwood', 74, 'flask', '#a45a98', false, 'The violet light just before evening'],
  ['Soft Orris', 0, 4, 'unisex', 'Perfume Oil', 'Musk', 'Carrot Seed, Aldehydes', 'Orris, Jasmine', 'Ambrette, Musk', 62, 'square', '#cbb3d6', false, 'A clean second skin with a cool iris glow'],
  ['Tidal Salt', 1, 2, 'unisex', 'Eau de Toilette', 'Fresh', 'Sea Salt, Grapefruit', 'Sage, Marine Accord', 'Driftwood, Ambergris', 68, 'tall', '#d8cfc8', true, 'Salt air and warm driftwood'],
  ['Lido Morning', 1, 2, 'men', 'Eau de Cologne', 'Citrus', 'Lime, Petitgrain', 'Basil, Neroli', 'Vetiver, Musk', 54, 'square', '#e8c872', false, 'An early walk along Lido beach'],
  ['Coral Drift', 1, 0, 'women', 'Eau de Toilette', 'Fresh', 'Mandarin, Watermelon', 'Water Lily, Freesia', 'Musk, Cedar', 59, 'round', '#ee9f86', false, 'Bright fruit carried on a sea breeze'],
  ['Harbour Vetiver', 1, 2, 'men', 'Eau de Parfum', 'Woody', 'Grapefruit, Cardamom', 'Vetiver, Geranium', 'Oakmoss, Cedar', 82, 'tall', '#b8935a', false, 'Dry vetiver with a polished finish'],
  ['Noctis Absolu', 2, 1, 'unisex', 'Parfum', 'Amber', 'Saffron, Plum', 'Labdanum, Rose', 'Benzoin, Smoked Woods', 148, 'square', '#5c2a4d', true, 'Dark fruit and glowing resin'],
  ['Black Fig', 2, 1, 'unisex', 'Eau de Parfum', 'Gourmand', 'Fig, Black Pepper', 'Tonka, Orchid', 'Cocoa, Patchouli', 112, 'flask', '#4a2440', true, 'Ripe fig dusted with bitter cocoa'],
  ['Midnight Leather', 2, 1, 'men', 'Eau de Parfum', 'Woody', 'Juniper, Bergamot', 'Leather, Clary Sage', 'Birch, Amber', 124, 'tall', '#6b3f2e', false, 'Worn leather beside a slow fire'],
  ['Plum Confession', 2, 5, 'women', 'Eau de Parfum', 'Gourmand', 'Plum, Raspberry', 'Praline, Jasmine', 'Vanilla, Patchouli', 105, 'arch', '#8c3b6b', false, 'Sugared plum with a velvet base'],
  ['Oud Majlis', 3, 3, 'unisex', 'Parfum', 'Oud', 'Saffron, Cinnamon', 'Oud, Taif Rose', 'Amber, Sandalwood', 185, 'arch', '#7a4a1f', true, 'A generous welcome of oud and rose'],
  ['White Oud', 3, 3, 'unisex', 'Eau de Parfum', 'Oud', 'Cardamom, Pear', 'White Oud, Jasmine', 'Musk, Cashmere Wood', 142, 'round', '#e8dcc6', false, 'Oud made luminous and airy'],
  ['Amber Royale', 3, 1, 'unisex', 'Parfum', 'Amber', 'Bitter Orange, Clove', 'Amber, Cistus', 'Vanilla, Oud', 165, 'square', '#c67b30', true, 'Molten amber with a spiced edge'],
  ['Musk Silk Oil', 3, 4, 'women', 'Perfume Oil', 'Musk', 'White Tea, Pear', 'Musk, Lily', 'Sandalwood, Vanilla', 58, 'flask', '#eed9d3', false, 'A whisper of clean musk'],
  ['Neroli Terrace', 4, 2, 'unisex', 'Eau de Cologne', 'Citrus', 'Neroli, Lemon', 'Orange Blossom, Rosemary', 'White Musk, Cedar', 64, 'tall', '#f0c766', true, 'Orange trees in full sun'],
  ['Jasmin Blanc', 4, 0, 'women', 'Eau de Parfum', 'Floral', 'Green Mandarin, Pear', 'Jasmine, Tuberose', 'Sandalwood, Musk', 92, 'arch', '#efe6cf', false, 'White petals opening at dusk'],
  ['Sicilian Zest', 4, 2, 'men', 'Eau de Toilette', 'Citrus', 'Blood Orange, Lemon', 'Ginger, Lavender', 'Vetiver, Amber', 57, 'round', '#e8813a', false, 'Sharp citrus with a spark of ginger'],
  ['Magnolia Letter', 4, 5, 'women', 'Eau de Parfum', 'Floral', 'Pear, Bergamot', 'Magnolia, Peony', 'Musk, Blonde Woods', 87, 'flask', '#f0c3c8', false, 'A love note folded into magnolia petals'],
  ['Beeyo Sacra', 5, 0, 'unisex', 'Eau de Parfum', 'Amber', 'Frankincense, Lemon', 'Myrrh, Incense', 'Benzoin, Cedar', 118, 'arch', '#d6a756', true, 'Somali frankincense, bright and solemn'],
  ['Uunsi Nights', 5, 1, 'women', 'Parfum', 'Amber', 'Cardamom, Sugar', 'Uunsi Accord, Rose', 'Amber, Sandalwood', 132, 'round', '#a4522f', true, 'The warmth of uunsi in a family home'],
  ['Myrrh Resin Oil', 5, 4, 'unisex', 'Perfume Oil', 'Woody', 'Elemi, Orange', 'Myrrh, Cinnamon', 'Balsam, Cedar', 66, 'square', '#8a4b2a', false, 'Dense, balsamic and calming'],
  ['Hawd Cedar', 5, 0, 'men', 'Eau de Parfum', 'Woody', 'Juniper, Cypress', 'Cedar, Frankincense', 'Vetiver, Leather', 98, 'tall', '#8f6a45', false, 'Dry air and sun-warmed wood'],
  ['Peony Whisper', 0, 0, 'women', 'Eau de Toilette', 'Floral', 'Pink Grapefruit, Pear', 'Peony, Rose Petals', 'White Musk, Cedar', 72, 'square', '#e79bb4', true, 'A bouquet of peonies still wrapped in paper'],
  ['Lilac Veil', 0, 5, 'women', 'Eau de Parfum', 'Floral', 'Mandarin, Pink Pepper', 'Lilac, Heliotrope', 'Almond, Soft Musk', 94, 'tall', '#b48fc9', false, 'Lilac branches behind a linen curtain'],
  ['Cotton Dawn', 1, 2, 'unisex', 'Eau de Cologne', 'Musk', 'Aldehydes, Lemon', 'Cotton Flower, White Tea', 'White Musk, Cashmere Wood', 52, 'arch', '#ece4e2', false, 'Clean sheets dried in the morning sun'],
  ['Red Reef', 1, 0, 'men', 'Eau de Parfum', 'Fresh', 'Blood Orange, Sea Salt', 'Red Seaweed, Ginger', 'Ambergris, Driftwood', 84, 'flask', '#c9503f', true, 'Salt spray and red fruit after a long swim'],
  ['Saffron Smoke', 2, 1, 'men', 'Parfum', 'Amber', 'Saffron, Black Pepper', 'Incense, Smoked Tea', 'Labdanum, Guaiac Wood', 156, 'tall', '#b5541c', true, 'Threads of saffron over glowing coals'],
  ['Cherry Noir', 2, 5, 'women', 'Eau de Parfum', 'Gourmand', 'Black Cherry, Bitter Almond', 'Turkish Rose, Cherry Liqueur', 'Tonka, Vanilla', 118, 'round', '#8e1f3d', true, 'Dark cherries left to rest in sweet liqueur'],
  ['Royal Taif', 3, 3, 'women', 'Parfum', 'Oud', 'Taif Rose, Saffron', 'Oud, Geranium', 'Amber, White Musk', 198, 'flask', '#b0426a', true, 'Mountain roses resting on dark oud'],
  ['Sandal Prince', 3, 0, 'men', 'Eau de Parfum', 'Woody', 'Cardamom, Nutmeg', 'Sandalwood, Iris', 'Cedar, Tonka', 128, 'square', '#c79a6b', false, 'Creamy sandalwood in a well cut suit'],
  ['Honey Fig Oil', 3, 4, 'unisex', 'Perfume Oil', 'Gourmand', 'Fig, Orange', 'Honey, Cinnamon', 'Vanilla, Benzoin', 64, 'round', '#d9942e', false, 'Warm honey poured over ripe figs'],
  ['Mandarin Silk', 4, 2, 'women', 'Eau de Toilette', 'Citrus', 'Mandarin, Bergamot', 'Orange Blossom, Osmanthus', 'White Musk, Sandalwood', 61, 'arch', '#f0a04b', false, 'Mandarin peel and a silk scarf in the breeze'],
  ['Hojari Gold', 5, 5, 'unisex', 'Parfum', 'Amber', 'Hojari Frankincense, Bitter Orange', 'Myrrh, Honey', 'Amber, Cedar', 174, 'square', '#e0b04a', true, 'The palest frankincense tears, warmed by hand'],
  ['Cambaar Oil', 5, 4, 'men', 'Perfume Oil', 'Amber', 'Clove, Cinnamon', 'Amber, Rose', 'Sandalwood, Musk', 78, 'tall', '#93391f', false, 'Deep amber oil in the old Somali style'],
  // Well-known designer perfumes, with photos of the real bottles. PHOTO_NOTES lists the exceptions and the credits.
  ['Sauvage', 6, 0, 'men', 'Eau de Toilette', 'Woody', 'Bergamot, Pepper', 'Lavender, Geranium', 'Ambroxan, Cedar', [[60, 105], [100, 142]], 'tall', '#3f3733', true, 'Fresh, peppery and instantly recognisable'],
  ['Bleu de Chanel', 7, 0, 'men', 'Eau de Parfum', 'Woody', 'Grapefruit, Lemon', 'Ginger, Jasmine', 'Incense, Sandalwood', [[50, 128], [100, 173]], 'square', '#5a4a40', true, 'Clean citrus over polished woods, right for almost any day'],
  ['Stronger With You Intensely', 8, 1, 'men', 'Eau de Parfum', 'Amber', 'Pink Pepper, Juniper', 'Cinnamon, Lavender', 'Vanilla, Amber', [[50, 105], [100, 130]], 'round', '#b5622c', true, 'Sweet, glowing amber made for cold evenings'],
  ['Aventus', 9, 1, 'men', 'Eau de Parfum', 'Woody', 'Pineapple, Blackcurrant', 'Birch, Patchouli', 'Oakmoss, Musk', [[50, 380], [100, 510]], 'flask', '#857160', true, 'Smoky pineapple with a confident trail'],
  ['Eros', 10, 1, 'men', 'Eau de Toilette', 'Amber', 'Mint, Green Apple', 'Tonka Bean, Geranium', 'Vanilla, Cedar', [[50, 85], [100, 110]], 'arch', '#c9a24a', false, 'Cool mint melting into warm vanilla'],
  ['Ombré Leather', 11, 1, 'men', 'Eau de Parfum', 'Woody', 'Cardamom, Violet', 'Leather, Jasmine', 'Patchouli, Amber', [[50, 165], [100, 230]], 'square', '#5a3828', true, 'Smooth, soft leather with real presence'],
  ['Le Male', 12, 1, 'men', 'Eau de Toilette', 'Amber', 'Mint, Lavender', 'Orange Blossom, Cinnamon', 'Vanilla, Tonka Bean', [[75, 105], [125, 138]], 'flask', '#c39a86', false, 'Barbershop lavender wrapped in soft vanilla'],
  ['Dior Homme Intense', 6, 1, 'men', 'Eau de Parfum', 'Woody', 'Lavender, Bergamot', 'Iris, Ambrette', 'Vetiver, Cedar', [[50, 125], [100, 173]], 'tall', '#a9805f', false, 'Powdery iris over warm woods, best after dark'],
  ['Terre d’Hermès', 13, 0, 'men', 'Eau de Toilette', 'Citrus', 'Orange, Grapefruit', 'Pepper, Geranium', 'Vetiver, Cedar', [[50, 100], [100, 145]], 'square', '#d9813a', false, 'Bitter orange over dry, mineral earth'],
  ['Uomo Born in Roma Intense', 14, 1, 'men', 'Eau de Parfum', 'Amber', 'Vanilla, Bergamot', 'Lavender, Nutmeg', 'Vetiver, Amber', [[50, 134], [100, 172]], 'arch', '#7d3f35', false, 'Modern vanilla and woods for a night out or a formal dinner'],
];
