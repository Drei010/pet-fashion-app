import type { Pet } from '../pets';

// The names, measurements, registration sources and design choices are in docs/BREEDS.md.
// Stable identifiers are serialized. The order is also the order of the preview atlas.
export type Breed = {
  id: string;
  species: Pet['species'];
  name: string;
  measure: string;
  shape: Pet['shape'];
  ears:
    | 'bat'
    | 'drop'
    | 'prick'
    | 'hound'
    | 'spaniel'
    | 'button'
    | 'rose'
    | 'tip'
    | 'butterfly'
    | 'lynx'
    | 'round'
    | 'pointed'
    | 'tiny'
    | 'wide'
    | 'fold'
    | 'curl';
  tail:
    | 'bob'
    | 'otter'
    | 'plume'
    | 'brush'
    | 'whip'
    | 'pom'
    | 'flag'
    | 'curl'
    | 'sickle'
    | 'long'
    | 'knot'
    | 'none';
  fur:
    | 'sleek'
    | 'feather'
    | 'ruff'
    | 'curls'
    | 'folds'
    | 'beard'
    | 'topknot'
    | 'mane'
    | 'plush'
    | 'wave';
  pattern:
    | 'mantle'
    | 'mask'
    | 'plain'
    | 'gold'
    | 'saddle'
    | 'tan'
    | 'tricolor'
    | 'fleck'
    | 'pied'
    | 'merle'
    | 'blaze'
    | 'salt'
    | 'brindle'
    | 'swiss'
    | 'harlequin'
    | 'tux'
    | 'husky'
    | 'roan'
    | 'ridge'
    | 'urajiro'
    | 'spots'
    | 'tabby'
    | 'bicolor'
    | 'gloves'
    | 'rosette'
    | 'silver'
    | 'wrinkle'
    | 'ticked'
    | 'point'
    | 'tiger'
    | 'wolf'
    | 'van'
    | 'shaded'
    | 'marbled'
    | 'sepia'
    | 'calico';
  coat: string;
  marks: string;
  iris: string;
  head: number;
  muzzle: number;
  width: number;
  length: number;
  legs: number;
  earSize: number;
};

function profile(species: Breed['species']) {
  return (
    id: string,
    name: string,
    measure: string,
    shape: Breed['shape'],
    ears: Breed['ears'],
    tail: Breed['tail'],
    fur: Breed['fur'],
    pattern: Breed['pattern'],
    coat: string,
    marks: string,
    iris: string,
    proportions: [
      head: number,
      muzzle: number,
      width: number,
      length: number,
      legs: number,
      earSize: number,
    ],
  ): Breed => {
    const [head, muzzle, width, length, legs, earSize] = proportions.map((p) => p / 100);
    return {
      id,
      species,
      name,
      measure,
      shape,
      ears,
      tail,
      fur,
      pattern,
      coat,
      marks,
      iris,
      head,
      muzzle,
      width,
      length,
      legs,
      earSize,
    };
  };
}
const dog = profile('Dog'),
  cat = profile('Cat');

// Percent of neutral rig dimensions, in order: head, muzzle depth, torso width,
// torso length, limb thickness, ear size. These are art parameters, not physical units.
// prettier-ignore
export const breeds: readonly Breed[] = [
  dog('french-bulldog', 'French Bulldog', '<28 lb', 'Compact', 'bat', 'bob', 'sleek', 'mask', 'E2B078', '51413E', '643929', [110, 54, 114, 93, 112, 107]),
  dog('labrador-retriever', 'Labrador Retriever', '55–80 lb', 'Standard', 'drop', 'otter', 'sleek', 'plain', 'E6B976', 'FFDBA2', '643929', [103, 134, 104, 103, 105, 96]),
  dog('golden-retriever', 'Golden Retriever', '55–75 lb', 'Standard', 'drop', 'plume', 'feather', 'gold', 'EBB640', 'F9CF70', '643929', [99, 142, 102, 105, 100, 108]),
  dog('german-shepherd-dog', 'German Shepherd Dog', '50–90 lb', 'Tall', 'prick', 'brush', 'ruff', 'saddle', 'D59047', '3B3030', '643929', [96, 177, 98, 111, 97, 113]),
  dog('dachshund', 'Dachshund', '16–32 lb', 'Compact', 'hound', 'whip', 'sleek', 'tan', '42282A', 'CA6C37', '643929', [92, 183, 88, 131, 82, 98]),
  dog('poodle', 'Poodle', '40–70 lb', 'Tall', 'spaniel', 'pom', 'curls', 'plain', 'F1D8B5', 'FFF2D9', '643929', [91, 170, 92, 98, 95, 105]),
  dog('beagle', 'Beagle', '20–30 lb', 'Standard', 'hound', 'flag', 'sleek', 'tricolor', 'C77A37', 'FFF6DF', '643929', [102, 132, 98, 106, 96, 96]),
  dog('rottweiler', 'Rottweiler', '80–135 lb', 'Standard', 'button', 'otter', 'sleek', 'tan', '302F36', 'C97640', '643929', [111, 104, 116, 101, 116, 95]),
  dog('german-shorthaired-pointer', 'German Shorthaired Pointer', '45–70 lb', 'Tall', 'drop', 'whip', 'sleek', 'fleck', 'F3EBDF', '61382B', '643929', [94, 166, 91, 106, 93, 114]),
  dog('bulldog', 'Bulldog', '40–50 lb', 'Compact', 'rose', 'bob', 'folds', 'pied', 'FFF1DB', 'C67045', '643929', [117, 53, 119, 94, 118, 85]),
  dog('cane-corso', 'Cane Corso', '23.5–27.5 in', 'Tall', 'button', 'whip', 'sleek', 'mask', '817975', '393438', '643929', [115, 99, 118, 99, 114, 112]),
  dog('cavalier-king-charles-spaniel', 'Cavalier King Charles Spaniel', '13–18 lb', 'Compact', 'spaniel', 'plume', 'feather', 'pied', 'FFF7E6', 'B95C35', '643929', [106, 86, 97, 102, 92, 114]),
  dog('yorkshire-terrier', 'Yorkshire Terrier', '≤7 lb', 'Compact', 'prick', 'plume', 'beard', 'saddle', 'E7AB60', '615B64', '643929', [93, 120, 90, 103, 88, 87]),
  dog('australian-shepherd', 'Australian Shepherd', '40–65 lb', 'Standard', 'button', 'bob', 'ruff', 'merle', '9BA5B6', 'FFF5DF', '643929', [102, 134, 105, 109, 100, 101]),
  dog('doberman-pinscher', 'Doberman Pinscher', '60–100 lb', 'Tall', 'prick', 'whip', 'sleek', 'tan', '272631', 'C67B47', '643929', [90, 185, 90, 104, 89, 104]),
  dog('pembroke-welsh-corgi', 'Pembroke Welsh Corgi', '≤30 lb', 'Compact', 'bat', 'bob', 'ruff', 'blaze', 'EA944A', 'FFF4D6', '643929', [104, 135, 107, 123, 94, 94]),
  dog('miniature-schnauzer', 'Miniature Schnauzer', '11–20 lb', 'Standard', 'button', 'flag', 'beard', 'salt', '656672', 'E6E0D6', '643929', [97, 126, 97, 98, 94, 97]),
  dog('boxer', 'Boxer', '50–80 lb', 'Tall', 'rose', 'whip', 'sleek', 'brindle', 'B86133', '49302E', '643929', [106, 72, 105, 99, 97, 106]),
  dog('pomeranian', 'Pomeranian', '3–7 lb', 'Compact', 'prick', 'curl', 'mane', 'gold', 'F39B36', 'FFDEA0', '643929', [101, 104, 103, 90, 88, 74]),
  dog('bernese-mountain-dog', 'Bernese Mountain Dog', '70–115 lb', 'Tall', 'drop', 'plume', 'ruff', 'swiss', '302C35', 'FFF7EB', '643929', [110, 134, 117, 109, 114, 103]),
  dog('shih-tzu', 'Shih Tzu', '9–16 lb', 'Compact', 'spaniel', 'curl', 'topknot', 'mantle', 'F1D09C', 'B5824D', '643929', [109, 54, 105, 102, 93, 90]),
  dog('great-dane', 'Great Dane', '110–175 lb', 'Tall', 'drop', 'whip', 'sleek', 'harlequin', 'F9F6EE', '342E38', '643929', [99, 152, 102, 105, 92, 119]),
  dog('boston-terrier', 'Boston Terrier', '12–25 lb', 'Compact', 'prick', 'bob', 'sleek', 'tux', '353441', 'FFFBF2', '643929', [108, 60, 100, 94, 96, 106]),
  dog('chihuahua', 'Chihuahua', '≤6 lb', 'Compact', 'bat', 'sickle', 'sleek', 'blaze', 'DB9252', 'FFEECE', '643929', [105, 97, 81, 94, 75, 123]),
  dog('havanese', 'Havanese', '7–13 lb', 'Compact', 'drop', 'curl', 'feather', 'pied', 'FEF0D7', 'B68563', '643929', [97, 104, 98, 110, 92, 103]),
  dog('border-collie', 'Border Collie', '30–55 lb', 'Standard', 'tip', 'plume', 'feather', 'blaze', '383642', 'FFF9ED', '643929', [95, 156, 94, 111, 95, 99]),
  dog('english-springer-spaniel', 'English Springer Spaniel', '40–50 lb', 'Standard', 'spaniel', 'flag', 'feather', 'fleck', 'FFF6E7', '673D39', '643929', [99, 144, 100, 107, 99, 111]),
  dog('miniature-american-shepherd', 'Miniature American Shepherd', '20–40 lb', 'Standard', 'button', 'bob', 'feather', 'merle', 'AA8072', 'FFF1D9', '643929', [97, 120, 95, 104, 93, 90]),
  dog('shetland-sheepdog', 'Shetland Sheepdog', '15–25 lb', 'Standard', 'tip', 'plume', 'mane', 'blaze', 'B36234', 'FFEFD7', '643929', [92, 163, 95, 105, 91, 88]),
  dog('siberian-husky', 'Siberian Husky', '35–60 lb', 'Standard', 'prick', 'sickle', 'ruff', 'husky', '626878', 'FFFFF7', '6DA9C2', [103, 145, 105, 103, 102, 92]),
  dog('brittany', 'Brittany', '30–40 lb', 'Standard', 'drop', 'bob', 'feather', 'pied', 'FFF5DF', 'DB7934', '643929', [97, 135, 96, 99, 91, 91]),
  dog('belgian-malinois', 'Belgian Malinois', '40–80 lb', 'Tall', 'prick', 'brush', 'sleek', 'mask', 'D69B54', '3B302C', '643929', [91, 178, 93, 100, 91, 117]),
  dog('cocker-spaniel', 'Cocker Spaniel', '20–30 lb', 'Compact', 'spaniel', 'flag', 'feather', 'gold', 'CB803B', 'F4BD72', '643929', [105, 88, 104, 102, 100, 123]),
  dog('basset-hound', 'Basset Hound', '40–65 lb', 'Compact', 'hound', 'flag', 'sleek', 'tricolor', 'B96B36', 'FFF3D9', '643929', [107, 166, 110, 126, 110, 135]),
  dog('english-cocker-spaniel', 'English Cocker Spaniel', '26–34 lb', 'Standard', 'spaniel', 'flag', 'feather', 'roan', '8895A9', '383642', '643929', [100, 136, 101, 104, 103, 119]),
  dog('vizsla', 'Vizsla', '44–60 lb', 'Tall', 'drop', 'whip', 'sleek', 'plain', 'C5713D', 'E79B61', '643929', [93, 161, 94, 105, 90, 109]),
  dog('maltese', 'Maltese', '<7 lb', 'Compact', 'drop', 'plume', 'beard', 'plain', 'FFFDF3', 'F4E7D6', '643929', [99, 92, 92, 104, 84, 93]),
  dog('pug', 'Pug', '14–18 lb', 'Compact', 'button', 'curl', 'folds', 'mask', 'E5C299', '453434', '643929', [114, 49, 112, 93, 100, 80]),
  dog('collie', 'Collie', '50–75 lb', 'Tall', 'tip', 'plume', 'mane', 'blaze', 'C47D40', 'FFF2CF', '643929', [89, 202, 96, 110, 95, 91]),
  dog('mastiff', 'Mastiff', '120–230 lb', 'Tall', 'rose', 'whip', 'folds', 'mask', 'D4AF7E', '463B38', '643929', [119, 87, 122, 109, 119, 96]),
  dog('rhodesian-ridgeback', 'Rhodesian Ridgeback', '70–85 lb', 'Tall', 'drop', 'whip', 'sleek', 'ridge', 'C47B45', '874832', '643929', [96, 159, 100, 107, 98, 96]),
  dog('papillon', 'Papillon', '5–10 lb', 'Compact', 'butterfly', 'plume', 'feather', 'pied', 'FFFAF1', '8E4D35', '643929', [91, 118, 85, 102, 83, 112]),
  dog('portuguese-water-dog', 'Portuguese Water Dog', '35–60 lb', 'Standard', 'drop', 'sickle', 'curls', 'tux', '353039', 'FFF3E2', '643929', [103, 131, 105, 104, 99, 100]),
  dog('shiba-inu', 'Shiba Inu', '17–23 lb', 'Standard', 'prick', 'curl', 'ruff', 'urajiro', 'EF7E2F', 'FFF1D6', '643929', [101, 124, 99, 100, 95, 81]),
  dog('west-highland-white-terrier', 'West Highland White Terrier', '15–20 lb', 'Compact', 'prick', 'flag', 'beard', 'plain', 'FFFBF0', 'ECE1D0', '643929', [103, 116, 103, 101, 100, 85]),
  dog('newfoundland', 'Newfoundland', '100–150 lb', 'Tall', 'drop', 'brush', 'mane', 'plain', '37343C', '635656', '643929', [115, 122, 122, 112, 118, 94]),
  dog('australian-cattle-dog', 'Australian Cattle Dog', '35–50 lb', 'Standard', 'prick', 'brush', 'sleek', 'roan', '8596AC', '35343C', '643929', [104, 141, 107, 106, 106, 94]),
  dog('whippet', 'Whippet', '25–40 lb', 'Tall', 'rose', 'whip', 'sleek', 'pied', 'FFF3DE', 'CB996E', '643929', [83, 197, 78, 111, 73, 87]),
  dog('bichon-frise', 'Bichon Frise', '12–18 lb', 'Compact', 'drop', 'curl', 'curls', 'plain', 'FFF9F0', 'EDE1D0', '643929', [107, 88, 102, 99, 93, 92]),
  dog('dalmatian', 'Dalmatian', '45–70 lb', 'Tall', 'drop', 'whip', 'sleek', 'spots', 'FFFBF2', '292731', '643929', [97, 154, 95, 105, 94, 105]),
  dog('wirehaired-pointing-griffon', 'Wirehaired Pointing Griffon', '35–70 lb', 'Standard', 'drop', 'flag', 'beard', 'roan', '918782', '553B2A', '643929', [99, 144, 101, 102, 95, 104]),
  dog('giant-schnauzer', 'Giant Schnauzer', '55–85 lb', 'Tall', 'button', 'whip', 'beard', 'plain', '393847', '555463', '643929', [105, 151, 110, 102, 109, 102]),
  dog('italian-greyhound', 'Italian Greyhound', '7–14 lb', 'Tall', 'rose', 'whip', 'sleek', 'tux', '928994', 'FCF6E9', '643929', [85, 172, 76, 97, 70, 78]),
  dog('weimaraner', 'Weimaraner', '55–90 lb', 'Tall', 'drop', 'whip', 'sleek', 'plain', 'A89D96', 'C7BAB4', 'ACB6C3', [94, 162, 98, 109, 96, 116]),
  dog('samoyed', 'Samoyed', '35–65 lb', 'Standard', 'prick', 'curl', 'mane', 'plain', 'FFF9ED', 'EBE0CE', '643929', [104, 126, 109, 103, 102, 85]),
  dog('chesapeake-bay-retriever', 'Chesapeake Bay Retriever', '55–80 lb', 'Standard', 'button', 'otter', 'wave', 'plain', '77472E', 'A67446', '643929', [104, 134, 109, 108, 104, 96]),
  dog('scottish-terrier', 'Scottish Terrier', '18–22 lb', 'Compact', 'prick', 'flag', 'beard', 'plain', '393644', '5B5560', '643929', [102, 152, 103, 116, 97, 106]),
  dog('german-wirehaired-pointer', 'German Wirehaired Pointer', '50–70 lb', 'Tall', 'drop', 'flag', 'beard', 'fleck', 'D2C6B8', '68412F', '643929', [96, 157, 100, 106, 96, 106]),
  dog('bloodhound', 'Bloodhound', '80–110 lb', 'Tall', 'hound', 'otter', 'folds', 'saddle', 'B86B33', '3E302E', '643929', [108, 176, 113, 111, 111, 129]),
  dog('russell-terrier', 'Russell Terrier', '9–15 lb', 'Standard', 'button', 'flag', 'sleek', 'pied', 'FFFFF0', 'C76730', '643929', [96, 137, 92, 108, 88, 96]),
  cat('maine-coon', 'Maine Coon', '9–20 lb', 'Tall', 'lynx', 'plume', 'mane', 'tabby', '856454', '3A3130', 'DABC57', [106, 159, 113, 117, 113, 118]),
  cat('ragdoll', 'Ragdoll', '10–20 lb', 'Standard', 'round', 'plume', 'ruff', 'bicolor', 'F6E2C6', '775749', '69B9EF', [109, 98, 112, 113, 104, 93]),
  cat('birman', 'Birman', '6–14 lb', 'Standard', 'pointed', 'plume', 'feather', 'gloves', 'EBD2B2', '553D34', '649AE4', [99, 112, 104, 107, 98, 97]),
  cat('british-shorthair', 'British Shorthair', '8–18 lb', 'Compact', 'round', 'brush', 'plush', 'plain', '78849A', 'A0ACBE', 'FF9C32', [114, 86, 116, 96, 113, 82]),
  cat('bengal', 'Bengal', '6–15 lb', 'Tall', 'round', 'long', 'sleek', 'rosette', 'E5A559', '613B27', '85C96A', [93, 129, 101, 114, 101, 90]),
  cat('siberian', 'Siberian', '8–18 lb', 'Standard', 'lynx', 'plume', 'ruff', 'silver', 'A7A2A3', '4E4851', 'B9D45A', [110, 121, 116, 110, 113, 96]),
  cat('british-longhair', 'British Longhair', '8–18 lb', 'Compact', 'round', 'plume', 'mane', 'gold', 'E6AB60', 'FCE6C1', '8EBE67', [115, 83, 119, 101, 111, 84]),
  cat('chartreux', 'Chartreux', '11–18 lb', 'Standard', 'pointed', 'brush', 'plush', 'plain', '667589', '8C98A6', 'FFB337', [106, 102, 110, 105, 100, 90]),
  cat('persian', 'Persian', '8–15 lb', 'Compact', 'tiny', 'plume', 'mane', 'plain', 'FFFFF6', 'FFE8CF', 'FF9C42', [118, 36, 117, 95, 109, 79]),
  cat('norwegian-forest-cat', 'Norwegian Forest Cat', '12–16 lb', 'Tall', 'lynx', 'plume', 'mane', 'blaze', '5B5351', 'FFFFF2', 'A5CF68', [95, 146, 108, 119, 108, 107]),
  cat('sphynx', 'Sphynx', '8–16 lb', 'Standard', 'wide', 'whip', 'folds', 'wrinkle', 'E5AC98', 'B87973', '88DEB0', [93, 119, 100, 103, 91, 124]),
  cat('exotic-shorthair', 'Exotic Shorthair', '8–15 lb', 'Compact', 'tiny', 'brush', 'plush', 'tabby', 'EFAB68', 'BA6036', 'F8A548', [117, 43, 114, 96, 112, 80]),
  cat('scottish-straight', 'Scottish Straight', '7–10 lb', 'Compact', 'round', 'long', 'sleek', 'silver', 'C5C7C9', '626473', 'E3A142', [109, 99, 105, 99, 99, 91]),
  cat('russian-blue', 'Russian Blue', '10–14 lb', 'Standard', 'pointed', 'long', 'sleek', 'plain', '78889E', '9CABC4', '7EE79A', [95, 124, 91, 109, 88, 112]),
  cat('highland-straight', 'Highland Straight', '7–10 lb', 'Compact', 'round', 'plume', 'ruff', 'tabby', 'F4C692', 'C27A4B', 'E99534', [111, 100, 111, 104, 103, 90]),
  cat('devon-rex', 'Devon Rex', '6–9 lb', 'Standard', 'wide', 'long', 'wave', 'pied', 'FFF2DD', 'B17A4A', 'A8E3A2', [100, 76, 88, 97, 83, 114]),
  cat('oriental-shorthair', 'Oriental Shorthair', '6–12 lb', 'Tall', 'wide', 'whip', 'sleek', 'plain', '423737', '6C5550', '87DC79', [83, 166, 78, 117, 74, 128]),
  cat('abyssinian', 'Abyssinian', '6–12 lb', 'Standard', 'pointed', 'long', 'sleek', 'ticked', 'C97639', '73402D', 'ADDE62', [91, 129, 93, 105, 89, 117]),
  cat('siamese', 'Siamese', '8–15 lb', 'Tall', 'wide', 'whip', 'sleek', 'point', 'F5DFBB', '513A34', '63BCFF', [86, 145, 82, 115, 82, 115]),
  cat('scottish-fold', 'Scottish Fold', '6–13 lb', 'Compact', 'fold', 'brush', 'plush', 'plain', '9FA3AB', 'D6D4D3', 'E79432', [113, 92, 110, 97, 107, 88]),
  cat('selkirk-rex', 'Selkirk Rex', '7–12 lb', 'Standard', 'round', 'brush', 'curls', 'tux', '857A75', 'FFF3D6', 'D7C957', [112, 100, 115, 106, 108, 95]),
  cat('turkish-angora', 'Turkish Angora', '5–10 lb', 'Tall', 'pointed', 'plume', 'feather', 'plain', 'FFFFF6', 'E0E8EB', '68C1FA', [90, 113, 88, 109, 86, 110]),
  cat('highland-fold', 'Highland Fold', 'Medium', 'Compact', 'fold', 'plume', 'mane', 'pied', 'FFF7E8', 'B47B50', 'D48737', [112, 86, 115, 103, 107, 94]),
  cat('thai', 'Thai', '10–16 lb', 'Standard', 'pointed', 'long', 'sleek', 'point', 'FCECCF', '815445', '71CCF7', [103, 106, 101, 103, 101, 92]),
  cat('somali', 'Somali', '8–12 lb', 'Standard', 'lynx', 'plume', 'ruff', 'ticked', 'D46B33', '783523', '82CE6B', [92, 129, 96, 109, 93, 104]),
  cat('munchkin', 'Munchkin', '4–9 lb', 'Compact', 'pointed', 'long', 'sleek', 'tux', '514647', 'FFFCE7', 'BEE26B', [102, 106, 96, 118, 82, 95]),
  cat('egyptian-mau', 'Egyptian Mau', '6–14 lb', 'Standard', 'pointed', 'long', 'sleek', 'spots', 'C3C1B9', '4B4747', 'B4E369', [94, 127, 93, 107, 96, 102]),
  cat('kurilian-bobtail', 'Kurilian Bobtail', '8–12 lb', 'Standard', 'lynx', 'knot', 'ruff', 'tricolor', 'C27852', 'FFF9DF', 'B4D659', [104, 118, 111, 103, 111, 91]),
  cat('cornish-rex', 'Cornish Rex', '6–9 lb', 'Tall', 'wide', 'whip', 'wave', 'blaze', 'B98A6C', 'FFF6DF', 'A6DF7C', [87, 145, 79, 112, 75, 119]),
  cat('savannah', 'Savannah', '9–15 lb', 'Tall', 'bat', 'long', 'sleek', 'spots', 'E0AD69', '48332B', 'D8C351', [87, 142, 90, 119, 86, 120]),
  cat('american-curl', 'American Curl', '5–10 lb', 'Standard', 'curl', 'plume', 'feather', 'gold', 'F2B36B', 'FFE7C5', 'C8D875', [97, 113, 96, 106, 94, 106]),
  cat('toyger', 'Toyger', '7–15 lb', 'Standard', 'round', 'brush', 'sleek', 'tiger', 'E98835', '412920', 'B1CB57', [101, 135, 108, 115, 104, 86]),
  cat('selkirk-straight', 'Selkirk Straight', 'Med–large', 'Standard', 'round', 'plume', 'plush', 'silver', 'D8D1C4', '786859', 'A6CB77', [111, 105, 114, 108, 112, 97]),
  cat('nebelung', 'Nebelung', '7–15 lb', 'Standard', 'pointed', 'plume', 'ruff', 'plain', '647792', '9BADC8', '77D697', [94, 123, 98, 115, 93, 108]),
  cat('celeste', 'Céleste', 'Medium', 'Standard', 'pointed', 'long', 'sleek', 'plain', 'B78D70', 'E5CAB2', '6ECDFF', [100, 107, 103, 107, 98, 90]),
  cat('bombay', 'Bombay', '6–11 lb', 'Standard', 'round', 'whip', 'sleek', 'plain', '282738', '454252', 'FC8E22', [106, 86, 101, 99, 97, 92]),
  cat('lykoi', 'Lykoi', '6–12 lb', 'Standard', 'pointed', 'long', 'sleek', 'wolf', '625E65', 'DFA897', 'AEDA67', [96, 139, 93, 104, 90, 118]),
  cat('korat', 'Korat', '6–10 lb', 'Compact', 'pointed', 'long', 'sleek', 'plain', '607493', '899AB4', '85E672', [104, 109, 104, 100, 98, 103]),
  cat('donskoy', 'Donskoy', '8–15 lb', 'Standard', 'wide', 'whip', 'folds', 'wrinkle', 'CFA296', '966D6F', 'B9D87D', [100, 125, 106, 105, 95, 113]),
  cat('turkish-van', 'Turkish Van', '7–20 lb', 'Tall', 'pointed', 'plume', 'feather', 'van', 'FFFCF0', 'CA6734', 'E9A23D', [101, 112, 114, 115, 110, 103]),
  cat('burmilla', 'Burmilla', '8–12 lb', 'Standard', 'round', 'long', 'sleek', 'shaded', 'EDECE5', '858897', '88E4A0', [100, 103, 99, 103, 93, 100]),
  cat('peterbald', 'Peterbald', '6–10 lb', 'Tall', 'wide', 'whip', 'folds', 'wrinkle', 'CDB6AC', '786264', '82E5C7', [84, 157, 82, 117, 76, 123]),
  cat('snowshoe', 'Snowshoe', '6–12 lb', 'Standard', 'pointed', 'long', 'sleek', 'bicolor', 'DDC8AD', '6B453B', '76C4F8', [102, 119, 99, 106, 94, 94]),
  cat('american-shorthair', 'American Shorthair', '8–15 lb', 'Standard', 'round', 'brush', 'sleek', 'marbled', 'D2D0CA', '4A4652', 'A2DC66', [107, 114, 109, 103, 107, 95]),
  cat('asian-shorthair', 'Asian Shorthair', 'Medium', 'Standard', 'pointed', 'long', 'sleek', 'ticked', 'D6B69D', '84533B', 'CEE261', [97, 124, 95, 109, 93, 102]),
  cat('balinese', 'Balinese', '4–10 lb', 'Tall', 'wide', 'plume', 'feather', 'point', 'F9EADA', '69575E', '79BDF8', [87, 144, 86, 114, 84, 111]),
  cat('european-burmese', 'European Burmese', 'Medium', 'Standard', 'round', 'long', 'sleek', 'sepia', 'B87652', '704337', 'E5C233', [98, 105, 100, 104, 99, 98]),
  cat('singapura', 'Singapura', '4–9 lb', 'Compact', 'wide', 'long', 'sleek', 'ticked', 'E4CCA8', '966D55', 'A5DB78', [103, 86, 86, 95, 82, 102]),
  cat('burmese', 'Burmese', '8–12 lb', 'Compact', 'round', 'long', 'sleek', 'sepia', '704A40', '442D2E', 'FCC630', [111, 83, 108, 100, 102, 88]),
  cat('asian-longhair', 'Asian Longhair', 'Medium', 'Standard', 'pointed', 'plume', 'feather', 'shaded', 'F7D89E', 'AB6336', '99D977', [96, 127, 98, 113, 94, 99]),
  cat('pixie-bob', 'Pixie-bob', '8–18 lb', 'Tall', 'lynx', 'bob', 'ruff', 'spots', 'A4896D', '584237', 'B5C15F', [107, 145, 118, 108, 115, 92]),
  cat('oriental-longhair', 'Oriental Longhair', '6–12 lb', 'Tall', 'wide', 'plume', 'feather', 'plain', 'D1B4A7', 'EDD5C6', '80D59A', [84, 160, 85, 117, 77, 117]),
  cat('tonkinese', 'Tonkinese', '6–12 lb', 'Standard', 'pointed', 'long', 'sleek', 'sepia', 'C99B7F', '755247', '6BDFC8', [101, 112, 98, 107, 94, 96]),
  cat('manx', 'Manx', '7–13 lb', 'Compact', 'round', 'none', 'plush', 'tricolor', 'CC8554', 'FFFBE9', 'C3E379', [110, 93, 115, 93, 111, 95]),
  cat('japanese-bobtail', 'Japanese Bobtail', '6–10 lb', 'Tall', 'pointed', 'knot', 'sleek', 'calico', 'FFFFF2', 'DB7938', 'CBE574', [92, 119, 94, 103, 91, 106]),
  cat('laperm', 'LaPerm', '5–10 lb', 'Standard', 'lynx', 'plume', 'curls', 'tabby', 'C98355', '85442B', 'A5E391', [96, 120, 101, 111, 92, 102]),
  cat('havana-brown', 'Havana Brown', '6–10 lb', 'Standard', 'round', 'whip', 'sleek', 'plain', '734134', '975740', '72CD84', [97, 154, 98, 110, 95, 111]),
  cat('american-wirehair', 'American Wirehair', '8–15 lb', 'Standard', 'round', 'brush', 'wave', 'tabby', 'C16E43', '853B23', 'C3D769', [106, 115, 106, 104, 103, 94]),
  cat('ocicat', 'Ocicat', '6–15 lb', 'Tall', 'pointed', 'long', 'sleek', 'spots', 'C18B5C', '543326', 'CED759', [95, 129, 104, 115, 101, 97]),
  cat('ragamuffin', 'RagaMuffin', '10–15 lb', 'Standard', 'round', 'plume', 'mane', 'tux', '716565', 'FFF9E6', '8ADE94', [110, 97, 117, 114, 109, 96]),
];

const index = new Map(breeds.map((b) => [b.id, b]));
export const breedById = (id?: string) => (id ? index.get(id) : undefined);
