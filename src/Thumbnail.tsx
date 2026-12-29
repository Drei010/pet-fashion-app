import { Asset } from 'expo-asset';
import { Image, Platform, View } from 'react-native';
import { sheetIds, type Item } from './wardrobe';
const imageSize = { width: '88%', height: '88%' } as const;

const previews = {
  Hat: { name: 'Daisy', image: require('../assets/wardrobe/hat.png'), color: '#ffebdb' },
  Beanie: { name: 'Beanie', image: require('../assets/wardrobe/beanie.png'), color: '#f1eaff' },
  Crown: { name: 'Crown', image: require('../assets/wardrobe/crown.png'), color: '#fff2ce' },
  Round: { name: 'Round', image: require('../assets/wardrobe/round.png'), color: '#dff4ee' },
  Shades: { name: 'Shades', image: require('../assets/wardrobe/shades.png'), color: '#e4edff' },
  Hearts: { name: 'Hearts', image: require('../assets/wardrobe/hearts.png'), color: '#ffe6ef' },
  Tag: { name: 'Paw tag', image: require('../assets/wardrobe/tag.png'), color: '#def6ef' },
  Bow: { name: 'Bow tie', image: require('../assets/wardrobe/bow.png'), color: '#ffe6e2' },
  Bandana: { name: 'Bandana', image: require('../assets/wardrobe/bandana.png'), color: '#e0f0ff' },
  Hoodie: { name: 'Hoodie', image: require('../assets/wardrobe/hoodie.png'), color: '#dff5ec' },
  Sailor: { name: 'Sailor', image: require('../assets/wardrobe/sailor.png'), color: '#e3f0ff' },
  Bee: { name: 'Bee', image: require('../assets/wardrobe/bee.png'), color: '#fff1cd' },
};

const sheet = require('../assets/wardrobe/designs.png');
// Native builds embed every thumbnail. Warm the browser cache before going offline.
if (Platform.OS === 'web') {
  for (const source of [sheet, ...Object.values(previews).map((p) => p.image)]) {
    Image.prefetch(Asset.fromModule(source).uri).catch(() => {});
  }
}
const backgrounds = ['#ffebdb', '#e5f3ff', '#fff1d2', '#e4f6ef', '#f1eaff', '#ffe6ef'];

export function preview(id: Item) {
  if (Object.hasOwn(previews, id)) return previews[id as keyof typeof previews];
  const index = sheetIds.findIndex((key) => key === id);
  return {
    name: id.replace(/([a-z])([A-Z])/g, '$1 $2'),
    index,
    color: backgrounds[index % backgrounds.length],
  };
}

export function Thumbnail({ piece }: { piece: ReturnType<typeof preview> }) {
  if ('image' in piece)
    return <Image source={piece.image} resizeMode="contain" style={imageSize} />;
  const { index } = piece;
  const rows = Math.ceil(sheetIds.length / 8);
  return (
    <View style={[imageSize, { overflow: 'hidden' }]}>
      <Image
        accessible={false}
        source={sheet}
        resizeMode="stretch"
        style={{
          position: 'absolute',
          width: '800%',
          height: `${rows * 100}%`,
          top: `${-Math.floor(index / 8) * 100}%`,
          left: `${-(index % 8) * 100}%`,
        }}
      />
    </View>
  );
}
