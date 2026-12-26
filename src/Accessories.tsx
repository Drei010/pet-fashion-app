import { useEffect, useState } from 'react';
import { BackHandler, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { baseFit, fitKey, type Fit, type Pet } from './pets';
import { Icon } from './Artwork';
import { catalog, categories, type Category, type Outfit } from './wardrobe';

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

type Props = {
  category: Category;
  onCategory: (next: Category | null) => void;
  pet: Pet;
  onFit: (key: string, fit: Fit) => void;
  onChange: (next: Outfit) => void;
  compact: boolean;
};

const adjustments = {
  Move: [
    ['x', 'Across'],
    ['y', 'Height'],
    ['z', 'Depth'],
  ],
  Rotate: [
    ['rx', 'Pitch'],
    ['ry', 'Turn'],
    ['rz', 'Tilt'],
  ],
  Scale: [['scale', 'Size']],
} as const;

export function Accessories({ category, onCategory, pet, onFit, onChange, compact }: Props) {
  const { outfit } = pet;
  const [tool, setTool] = useState<keyof typeof adjustments | null>(null);
  const item = outfit[category];
  const key = fitKey(pet, category);
  const fit = pet.fits[key] ?? baseFit;
  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      if (tool) setTool(null);
      else onCategory(null);
      return true;
    });
    return () => back.remove();
  }, [onCategory, tool]);

  if (tool && item)
    return (
      <View>
        <View style={s.row}>
          <Text numberOfLines={1} style={[s.title, { fontSize: 21 }]}>
            {previews[item].name} fit
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Reset fit"
            style={s.clear}
            onPress={() => onFit(key, baseFit)}
          >
            <Text style={s.text}>Reset fit</Text>
          </Pressable>
          <Pressable accessibilityRole="button" style={s.done} onPress={() => setTool(null)}>
            <Text style={[s.text, { color: 'white' }]}>Back</Text>
          </Pressable>
        </View>
        <View style={[s.row, s.tabs, { marginVertical: compact ? 7 : 13 }]}>
          {(Object.keys(adjustments) as (keyof typeof adjustments)[]).map((t) => (
            <Pressable
              key={t}
              accessibilityRole="tab"
              aria-selected={tool === t}
              onPress={() => setTool(t)}
              style={[s.tab, t === tool && s.currentTab]}
            >
              <Text style={s.text}>{t}</Text>
            </Pressable>
          ))}
        </View>
        <View style={s.row}>
          {adjustments[tool].map(([axis, label]) => {
            const step = tool === 'Move' ? 2 : 5;
            const [min, max] =
              tool === 'Scale' ? [60, 150] : tool === 'Move' ? [-40, 40] : [-180, 180];
            const button = (increase: boolean) => {
              const value = fit[axis] + (increase ? step : -step);
              const disabled = value < min || value > max;
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={(increase ? 'Increase ' : 'Decrease ') + label}
                  disabled={disabled}
                  style={[s.step, disabled && { opacity: 0.35 }]}
                  onPress={() => onFit(key, { ...fit, [axis]: value })}
                >
                  <Icon name={increase ? 'plus' : 'minus'} size={19} />
                </Pressable>
              );
            };
            return (
              <View
                key={axis}
                style={[
                  s.item,
                  { backgroundColor: '#edf5ec', borderRadius: 18, paddingVertical: 9 },
                ]}
              >
                <Text style={s.text}>{label}</Text>
                <Text style={[s.title, { flex: undefined, fontSize: 20 }]}>
                  {fit[axis]}
                  {tool === 'Scale' ? '%' : tool === 'Rotate' ? '°' : ' cm'}
                </Text>
                <View style={s.row}>
                  {button(false)}
                  {button(true)}
                </View>
              </View>
            );
          })}
        </View>
      </View>
    );

  const empty = !categories.some((key) => outfit[key]);
  return (
    <View>
      <View style={s.row}>
        <Text style={[s.title, compact && { fontSize: 21 }]}>Accessories</Text>
        <Pressable
          accessibilityRole="button"
          disabled={empty}
          onPress={() => onChange({})}
          style={s.clear}
        >
          <Text style={[s.text, empty && { opacity: 0.4 }]}>Clear all</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => onCategory(null)} style={s.done}>
          <Text style={[s.text, { color: '#fff' }]}>Done</Text>
        </Pressable>
      </View>
      <View style={[s.row, s.tabs, { marginVertical: compact ? 7 : 13 }]}>
        {categories.map((key) => (
          <Pressable
            key={key}
            accessibilityRole="tab"
            accessibilityLabel={key}
            aria-selected={key === category}
            onPress={() => onCategory(key)}
            style={[s.tab, key === category && s.currentTab]}
          >
            <Text style={[s.text, key !== category && { color: '#597469' }]}>{key}</Text>
            {outfit[key] && <View style={s.dot} />}
          </Pressable>
        ))}
      </View>
      <View style={s.row}>
        {[undefined, ...catalog[category]].map((id) => {
          const piece = id && previews[id];
          const selected = id === outfit[category];
          const name = piece?.name ?? 'None';
          return (
            <Pressable
              key={id ?? 'none'}
              accessibilityRole="button"
              accessibilityLabel={name}
              aria-selected={selected}
              onPress={() => onChange({ ...outfit, [category]: selected ? undefined : id })}
              style={({ pressed }) => [s.item, pressed && { opacity: 0.7 }]}
            >
              <View
                style={[
                  s.tile,
                  { backgroundColor: piece?.color ?? '#f1f3ef' },
                  selected && s.chosen,
                ]}
              >
                {piece ? (
                  <Image source={piece.image} resizeMode="contain" style={s.image} />
                ) : (
                  <Icon name="none" size={30} color="#80948b" />
                )}
                {selected && (
                  <View style={s.check}>
                    <Icon name="check" color="white" size={15} />
                  </View>
                )}
              </View>
              <Text numberOfLines={1} adjustsFontSizeToFit style={[s.text, s.name]}>
                {name}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Adjust fit"
        disabled={!item}
        onPress={() => setTool('Move')}
        style={[s.adjust, !item && { opacity: 0.55 }]}
      >
        <Icon name="sliders" size={18} />
        <Text style={s.text}>
          {item ? 'Adjust ' + previews[item].name + ' fit' : 'Choose an item to adjust its fit'}
        </Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  adjust: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 7,
    alignItems: 'center',
    height: 41,
    borderRadius: 17,
    backgroundColor: '#f1f6ed',
    marginTop: 10,
  },
  step: {
    width: 39,
    height: 41,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: '#fff',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { flex: 1, fontFamily: 'Black', fontSize: 24, letterSpacing: -0.7, color: '#164338' },
  text: { color: '#176149', fontFamily: 'Bold', fontSize: 14 },
  clear: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 5 },
  done: {
    backgroundColor: '#176149',
    borderRadius: 22,
    paddingHorizontal: 16,
    height: 42,
    justifyContent: 'center',
  },
  tabs: { borderBottomWidth: 1, borderBottomColor: '#e3ebe3', gap: 0 },
  tab: {
    flex: 1,
    height: 43,
    flexDirection: 'row',
    gap: 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 3,
    borderColor: 'transparent',
  },
  currentTab: { borderColor: '#228562' },
  dot: { height: 6, width: 6, borderRadius: 3, backgroundColor: '#2d9b72' },
  item: { flex: 1, alignItems: 'center', gap: 5 },
  tile: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  chosen: { borderColor: '#228562' },
  image: { width: '88%', height: '88%' },
  name: { fontSize: 13, color: '#23493e' },
  check: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 21,
    height: 21,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#228562',
  },
});
