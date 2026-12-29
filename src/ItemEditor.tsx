import { useEffect, useState } from 'react';
import {
  BackHandler,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { FitControls } from './Accessories';
import { Icon } from './Artwork';
import { strapped, familyBases, itemFamily, validItem, type PhotoItem } from './items';
import type { DesignId } from './wardrobe';
import type { Pet } from './pets';
import { preview, Thumbnail } from './Thumbnail';

type Props = {
  item: PhotoItem;
  pet: Pet;
  suggestions: DesignId[];
  wearers: number;
  compact: boolean;
  warning?: string;
  change: (item: PhotoItem, pet: Pet) => void;
  cancel: () => void;
  save: () => void;
  erase: () => void;
};

const tabs = ['Style', 'Shape', 'Colors', 'Fit'] as const;
const palette = [
  'D64661',
  'FC8A47',
  'EDAD40',
  '32A788',
  '4287D4',
  'A680D9',
  'FFABCE',
  '653D32',
  '282636',
  'FFF2DA',
];
const controls = {
  Collars: ['Band width', 'Detail size', 'Trim'],
  Dresses: ['Skirt flare', 'Skirt length', 'Trim'],
  Outfits: ['Garment width', 'Coverage', 'Trim'],
  Hats: ['Hat width', 'Crown height', 'Band trim'],
  Glasses: ['Frame width', 'Lens height', 'Rim thickness'],
};

export function ItemEditor({
  item,
  pet,
  suggestions,
  wearers,
  compact,
  warning,
  change,
  cancel,
  save,
  erase,
}: Props) {
  const [tab, setTab] = useState<(typeof tabs)[number]>('Style');
  const [confirm, setConfirm] = useState(false);
  const [region, select] = useState(0);
  const [swatches] = useState(() => [...new Set([...item.colors, ...palette])]);
  const patch = (values: Partial<PhotoItem>) => change({ ...item, ...values }, pet);
  const family = itemFamily(item);
  const [width, length, trim] = controls[family];
  const regions = [family === 'Glasses' ? 'Frame' : 'Fabric', 'Trim', 'Detail'];
  // Keep the first choices together, even as the previewed design changes.
  const [styles] = useState(() => [
    ...new Set([item.base, ...suggestions, ...familyBases(family)]),
  ]);
  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      if (confirm) setConfirm(false);
      else if (tab === 'Fit') setTab('Style');
      else cancel();
      return true;
    });
    return () => back.remove();
  }, [cancel, confirm, tab]);

  const error = warning && (
    <Text accessibilityRole="alert" style={s.danger}>
      {warning}
    </Text>
  );
  if (confirm)
    return (
      <View style={s.section}>
        <Text style={s.heading}>Delete this item?</Text>
        <Text style={s.note}>
          This removes it from {wearers} {wearers === 1 ? 'pet' : 'pets'} and deletes all its saved
          fits. You can’t undo this.
        </Text>
        {error}
        <View style={s.row}>
          <Pressable accessibilityRole="button" onPress={() => setConfirm(false)} style={s.save}>
            <Text style={s.light}>Keep item</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={erase} style={s.action}>
            <Text style={s.danger}>Delete permanently</Text>
          </Pressable>
        </View>
      </View>
    );

  if (tab === 'Fit')
    return (
      <FitControls
        name={item.name}
        category={item.category}
        pet={pet}
        compact={compact}
        close={() => setTab('Style')}
        onFit={(key, fit) => change(item, { ...pet, fits: { ...pet.fits, [key]: fit } })}
      />
    );

  const adjust = (
    key: 'width' | 'length' | 'trim' | 'pleats',
    label: string,
    min: number,
    max: number,
    step = 1,
  ) => {
    const button = (sign: number) => {
      const disabled = sign === 1 ? item[key] >= max : item[key] <= min;
      return (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={(sign === 1 ? 'Increase ' : 'Decrease ') + label}
          disabled={disabled}
          style={[s.step, disabled && s.muted]}
          onPress={() => patch({ [key]: Math.max(min, Math.min(max, item[key] + sign * step)) })}
        >
          <Icon name={sign === 1 ? 'plus' : 'minus'} size={17} />
        </Pressable>
      );
    };
    return (
      <View style={s.adjust}>
        <Text style={[s.text, { flex: 1 }]} adjustsFontSizeToFit numberOfLines={1}>
          {label}
        </Text>
        {button(-1)}
        <Text style={s.value}>
          {item[key]}
          {step === 1 ? '' : '%'}
        </Text>
        {button(1)}
      </View>
    );
  };
  const allowed = validItem(item);
  return (
    <View style={s.section}>
      <View style={s.row}>
        <TextInput
          accessibilityLabel="Item name"
          style={s.input}
          placeholder="Item name"
          maxLength={32}
          value={item.name}
          onChangeText={(name) => patch({ name })}
          selectTextOnFocus
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cancel item"
          onPress={cancel}
          style={s.action}
        >
          <Text style={s.text}>Cancel</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Save item"
          onPress={save}
          disabled={!allowed}
          style={[s.save, !allowed && s.muted]}
        >
          <Text style={s.light}>Save</Text>
        </Pressable>
      </View>
      {error}
      <View style={s.tabs}>
        {tabs.map((t) => (
          <Pressable
            key={t}
            accessibilityRole="tab"
            aria-selected={tab === t}
            onPress={() => setTab(t)}
            style={[s.tab, tab === t && s.selected]}
          >
            <Text style={[s.text, tab === t && s.light]}>{t}</Text>
          </Pressable>
        ))}
      </View>
      {tab === 'Style' ? (
        <>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={s.row}
            style={{ flexGrow: 0 }}
          >
            {styles.map((base) => {
              const piece = preview(base);
              return (
                <Pressable
                  key={base}
                  accessibilityRole="button"
                  accessibilityLabel={'Use ' + piece.name}
                  aria-selected={item.base === base}
                  onPress={() =>
                    patch({
                      base,
                      name:
                        item.name === 'My ' + preview(item.base).name
                          ? 'My ' + piece.name
                          : item.name,
                    })
                  }
                  style={s.design}
                >
                  <View
                    style={[
                      s.tile,
                      { backgroundColor: piece.color },
                      item.base === base && s.chosen,
                    ]}
                  >
                    <Thumbnail piece={piece} />
                  </View>
                  <Text style={s.name} numberOfLines={1} adjustsFontSizeToFit>
                    {piece.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
          <View style={s.row}>
            <Text style={[s.note, { flex: 1 }]}>
              {wearers > 1
                ? 'Changes apply to all ' + wearers + ' pets. Fit stays separate.'
                : 'Drag to check the fit from every angle.'}
            </Text>
            {wearers > 0 && (
              <Pressable
                accessibilityRole="button"
                style={s.action}
                onPress={() => setConfirm(true)}
              >
                <Text style={s.danger}>Delete item</Text>
              </Pressable>
            )}
          </View>
        </>
      ) : tab === 'Shape' ? (
        <>
          {adjust('width', strapped.includes(item.base) ? 'Strap spacing' : width, 70, 130, 5)}
          {adjust('length', length, 75, 120, 5)}
          {adjust('trim', trim, 0, 2)}
          {family === 'Dresses' && (
            <View style={s.row}>
              {adjust('pleats', 'Pleats', 0, 12)}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Bow"
                aria-selected={item.bow}
                style={[s.action, { paddingHorizontal: 12 }, item.bow && s.selected]}
                onPress={() => patch({ bow: !item.bow })}
              >
                <Text style={[s.text, item.bow && s.light]}>Bow {item.bow ? 'on' : 'off'}</Text>
              </Pressable>
            </View>
          )}
        </>
      ) : (
        <>
          <View style={s.row}>
            {regions.map((label, i) => (
              <Pressable
                key={label}
                accessibilityRole="button"
                accessibilityLabel={label + ' color'}
                aria-selected={region === i}
                onPress={() => select(i)}
                style={[s.color, region === i && s.chosen]}
              >
                <View style={[s.dot, { backgroundColor: '#' + item.colors[i] }]} />
                <Text style={s.text}>{label}</Text>
              </Pressable>
            ))}
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ flexGrow: 0 }}
            contentContainerStyle={s.row}
          >
            {swatches.map((color) => (
              <Pressable
                key={color}
                accessibilityRole="button"
                accessibilityLabel={'Color ' + color}
                aria-selected={item.colors[region] === color}
                style={[s.swatch, item.colors[region] === color && s.chosen]}
                onPress={() => {
                  const colors: PhotoItem['colors'] = [...item.colors];
                  colors[region] = color;
                  patch({ colors });
                }}
              >
                <View style={[s.fill, { backgroundColor: '#' + color }]} />
              </Pressable>
            ))}
          </ScrollView>
          <View style={s.row}>
            {(['Solid', 'Stripes', 'Dots'] as const).map((pattern) => (
              <Pressable
                key={pattern}
                accessibilityRole="button"
                aria-selected={item.pattern === pattern}
                style={[s.color, item.pattern === pattern && s.chosen]}
                onPress={() => patch({ pattern })}
              >
                <Text style={s.text}>{pattern}</Text>
              </Pressable>
            ))}
          </View>
        </>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  section: { gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  heading: { fontFamily: 'Black', fontSize: 22, color: '#164338' },
  text: { fontFamily: 'Bold', fontSize: 14, color: '#176149' },
  light: { fontFamily: 'Bold', fontSize: 14, color: 'white' },
  note: {
    fontFamily: 'Medium',
    fontSize: 14,
    color: '#456455',
    lineHeight: 19,
    minHeight: 38,
    textAlignVertical: 'center',
  },
  danger: { fontFamily: 'Bold', fontSize: 14, color: '#a23d30' },
  input: {
    flex: 1,
    minWidth: 0,
    width: 0,
    height: 44,
    borderRadius: 15,
    paddingHorizontal: 12,
    backgroundColor: '#edf5ec',
    color: '#164338',
    fontSize: 17,
    fontFamily: 'Black',
  },
  action: { height: 44, justifyContent: 'center', paddingHorizontal: 4, borderRadius: 15 },
  save: {
    height: 44,
    justifyContent: 'center',
    borderRadius: 22,
    backgroundColor: '#176149',
    paddingHorizontal: 18,
  },
  tabs: { flexDirection: 'row', backgroundColor: '#edf5ec', padding: 3, borderRadius: 18 },
  tab: { flex: 1, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 15 },
  selected: { backgroundColor: '#176149' },
  design: { width: 77, alignItems: 'center', gap: 4 },
  tile: {
    width: 73,
    height: 68,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  name: { fontFamily: 'Bold', fontSize: 12, color: '#164338' },
  adjust: { flex: 1, minHeight: 38, flexDirection: 'row', alignItems: 'center', gap: 6 },
  value: { fontFamily: 'Black', fontSize: 16, color: '#164338', width: 54, textAlign: 'center' },
  step: {
    width: 42,
    height: 38,
    backgroundColor: '#edf5ec',
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  muted: { opacity: 0.4 },
  color: {
    flex: 1,
    height: 44,
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 15,
    backgroundColor: '#edf5ec',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  dot: { width: 20, height: 20, borderRadius: 10 },
  swatch: {
    height: 44,
    width: 44,
    padding: 3,
    borderRadius: 22,
    borderColor: 'transparent',
    borderWidth: 2,
  },
  fill: { flex: 1, borderRadius: 18 },
  chosen: { borderColor: '#228562' },
});
