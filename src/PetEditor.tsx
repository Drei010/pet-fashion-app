import { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { Icon } from './Artwork';
import { species, shapes, patterns, colors, type Library, type Pet, type Color } from './pets';

const ink = '#164338',
  green = '#176149';
function Action({
  label,
  run,
  primary = false,
  danger = false,
  disabled = false,
}: {
  label: string;
  run: () => void;
  primary?: boolean;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={run}
      style={[s.action, primary && s.primary, disabled && { opacity: 0.4 }]}
    >
      <Text style={[s.text, primary && { color: 'white' }, danger && { color: '#a23d30' }]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function PetList({
  lib,
  select,
  edit,
  close,
}: {
  lib: Library;
  select: (p: Pet) => void;
  edit: (p?: Pet) => void;
  close: () => void;
}) {
  const { height } = useWindowDimensions();
  return (
    <View>
      <View style={s.row}>
        <Text style={s.title}>My pets</Text>
        <Action label="New pet" run={() => edit()} primary />
        <Action label="Done" run={close} />
      </View>
      <ScrollView style={{ maxHeight: height * 0.34, marginTop: 12 }}>
        {lib.pets.map((p) => (
          <View
            key={p.id}
            style={[s.row, s.pet, p.id === lib.active && { backgroundColor: '#eaf4e9' }]}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={'Select ' + p.name}
              aria-selected={p.id === lib.active}
              onPress={() => select(p)}
              style={[s.row, { flex: 1 }]}
            >
              <View style={[s.badge, { backgroundColor: '#' + colors[p.base] }]}>
                <Icon
                  name="paw"
                  size={22}
                  color={['Cocoa', 'Ink', 'Slate'].includes(p.base) ? '#fff' : '#674732'}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text numberOfLines={1} style={[s.text, { fontSize: 17 }]}>
                  {p.name}
                </Text>
                <Text style={s.muted}>
                  {p.shape} {p.species.toLowerCase()}
                </Text>
              </View>
              {p.id === lib.active && <Icon name="check" size={19} />}
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={'Edit ' + p.name}
              style={s.action}
              onPress={() => edit(p)}
            >
              <Text style={s.text}>Edit</Text>
            </Pressable>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

function Options<T extends string>({
  options,
  value,
  choose,
}: {
  options: readonly T[];
  value: T;
  choose: (t: T) => void;
}) {
  return (
    <View style={s.options}>
      {options.map((item) => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={item}
          aria-selected={value === item}
          key={item}
          onPress={() => choose(item)}
          style={[s.option, value === item && s.active]}
        >
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            style={[s.text, value === item && { color: 'white' }]}
          >
            {item}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

export function Editor({
  pet,
  existing,
  change,
  save,
  cancel,
  erase,
}: {
  pet: Pet;
  existing: boolean;
  change: (p: Pet) => void;
  save: () => void;
  cancel: () => void;
  erase: () => void;
}) {
  const [confirm, setConfirm] = useState(false);
  const { height, width } = useWindowDimensions();
  const size = Math.min(33, (width * 0.88 - 50) / 9 - 3);
  if (confirm)
    return (
      <View style={{ gap: 14 }}>
        <Text style={[s.title, { flex: undefined }]}>Delete {pet.name || 'this pet'}?</Text>
        <Text style={s.text}>
          This removes the saved pet, coat and fits from this device. You can’t undo it.
        </Text>
        <View style={[s.row, { justifyContent: 'flex-end' }]}>
          <Action label="Keep pet" run={() => setConfirm(false)} primary />
          <Action label="Delete permanently" danger run={erase} />
        </View>
      </View>
    );
  return (
    <View>
      <View style={s.row}>
        <Text style={s.title}>{existing ? 'Edit pet' : 'New pet'}</Text>
        <Action label="Cancel" run={cancel} />
        <Action label="Save" primary disabled={!pet.name.trim()} run={save} />
      </View>
      <ScrollView
        style={{ maxHeight: height * 0.36, marginTop: 10 }}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ gap: 9 }}
      >
        <View style={s.row}>
          <TextInput
            accessibilityLabel="Pet name"
            style={s.input}
            placeholder="Pet name"
            placeholderTextColor="#658075"
            maxLength={24}
            value={pet.name}
            onChangeText={(name) => change({ ...pet, name })}
            returnKeyType="done"
            autoCorrect={false}
          />
          <Options
            options={species}
            value={pet.species}
            choose={(species) => change({ ...pet, species })}
          />
        </View>
        <Options options={shapes} value={pet.shape} choose={(shape) => change({ ...pet, shape })} />
        <Options
          options={patterns}
          value={pet.pattern}
          choose={(pattern) => change({ ...pet, pattern })}
        />
        {(['base', 'accent'] as const).map((kind) => {
          if (kind === 'accent' && pet.pattern === 'Solid') return null;
          const label = kind === 'base' ? 'Coat' : 'Marks';
          return (
            <View key={kind} style={s.palette}>
              <Text style={[s.text, { width: 50, fontSize: 13 }]}>{label}</Text>
              {(Object.keys(colors) as Color[]).map((color) => {
                const selected = pet[kind] === color;
                return (
                  <Pressable
                    key={color}
                    style={s.dot}
                    accessibilityLabel={label + ' ' + color}
                    accessibilityRole="button"
                    aria-selected={selected}
                    onPress={() => change({ ...pet, [kind]: color })}
                  >
                    <View
                      style={{
                        borderRadius: 30,
                        width: size,
                        height: size,
                        backgroundColor: '#' + colors[color],
                        borderColor: selected ? green : '#00000022',
                        borderWidth: selected ? 2 : 1,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {selected && (
                        <Icon
                          name="check"
                          size={16}
                          color={['Cocoa', 'Ink', 'Slate'].includes(color) ? 'white' : ink}
                        />
                      )}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          );
        })}
        {existing && <Action label="Delete pet" danger run={() => setConfirm(true)} />}
      </ScrollView>
    </View>
  );
}
const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { flex: 1, fontFamily: 'Black', fontSize: 23, color: ink, letterSpacing: -0.6 },
  pet: { padding: 10, borderRadius: 19, marginBottom: 5 },
  badge: {
    borderRadius: 24,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  action: { minHeight: 44, paddingHorizontal: 10, justifyContent: 'center', alignItems: 'center' },
  primary: { backgroundColor: green, borderRadius: 23, paddingHorizontal: 17 },
  text: { fontFamily: 'Bold', fontSize: 14, color: green },
  muted: { fontFamily: 'Medium', fontSize: 13, color: '#597469' },
  input: {
    height: 46,
    flex: 1,
    borderRadius: 15,
    borderWidth: 1.5,
    borderColor: '#bdd7c6',
    color: ink,
    fontFamily: 'Bold',
    fontSize: 17,
    paddingHorizontal: 12,
  },
  options: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: '#ecf3ea',
    borderRadius: 17,
    padding: 3,
    minHeight: 46,
  },
  option: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 40,
    borderRadius: 15,
  },
  active: { backgroundColor: green },
  palette: { flexDirection: 'row', alignItems: 'center' },
  dot: { flex: 1, minHeight: 39, alignItems: 'center', justifyContent: 'center' },
});
