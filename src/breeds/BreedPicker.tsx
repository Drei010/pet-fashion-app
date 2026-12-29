import { useState } from 'react';
import {
  FlatList,
  Image,
  Keyboard,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { Icon } from '../Artwork';
import type { Pet } from '../pets';
import type { Suggestions } from '../create/match';
import { breeds, breedById, type Breed } from './catalog';
import { findBreeds, keepCoatByDefault, tryBreed } from './select';

const green = '#176149',
  ink = '#164338';
const sheet = require('../../assets/breeds.png');

function Portrait({ breed }: { breed: Breed }) {
  const index = breeds.findIndex((entry) => entry.id === breed.id);
  const size = 56;
  return (
    <View style={styles.portrait}>
      <Image
        accessible={false}
        source={sheet}
        resizeMode="stretch"
        style={{
          width: size * 10,
          height: size * Math.ceil(breeds.length / 10),
          left: -(index % 10) * size,
          top: -Math.floor(index / 10) * size,
          position: 'absolute',
        }}
      />
    </View>
  );
}

export function PhotoChoices({
  suggestions,
  pet,
  change,
  open,
}: {
  suggestions: Suggestions;
  pet: Pet;
  change: (p: Pet) => void;
  open: () => void;
}) {
  const { choices, keepShape, review } = suggestions;
  return (
    <View style={{ gap: 4 }}>
      <View style={styles.row}>
        <Text style={[styles.name, styles.flex]}>
          {review ? 'Compare shapes' : 'Similar shapes'}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="All designs"
          style={styles.row}
          onPress={open}
        >
          <Text style={[styles.label, { paddingVertical: 11 }]}>All designs</Text>
          <Icon name="right" size={16} color={green} />
        </Pressable>
      </View>
      <View style={styles.row}>
        {choices.map((breed) => {
          const selected = pet.breed === breed.id;
          return (
            <Pressable
              key={breed.id}
              accessibilityRole="button"
              accessibilityLabel={'Preview ' + breed.name}
              aria-selected={selected}
              onPress={() => change(tryBreed(pet, breed, true, keepShape))}
              style={[styles.suggestion, selected && styles.selected]}
            >
              <Portrait breed={breed} />
              {selected && (
                <View style={styles.tick}>
                  <Icon name="check" color="white" size={14} />
                </View>
              )}
              <Text style={[styles.label, { textAlign: 'center' }]}>{breed.name}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.detail}>
        {review ? 'Unclear view. Tap a shape to try it.' : 'Tap to compare with your pet’s coat.'}{' '}
        Drag to rotate.
      </Text>
    </View>
  );
}

export function BreedButton({ pet, open }: { pet: Pet; open: () => void }) {
  const breed = breedById(pet.breed);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={breed ? 'Change breed, ' + breed.name : 'Choose breed'}
      onPress={open}
      style={[styles.row, styles.entry]}
    >
      {breed ? <Portrait breed={breed} /> : <Icon name="paw" size={23} color={green} />}
      <View style={styles.flex}>
        <Text style={styles.name}>{breed?.name ?? 'Choose breed'}</Text>
        <Text style={styles.detail}>
          {breed
            ? 'Adult size · ' + breed.measure
            : findBreeds(pet.species, '').length + ' ' + pet.species.toLowerCase() + ' designs'}
        </Text>
      </View>
      <Icon name="right" size={19} color={green} />
    </Pressable>
  );
}

export function BreedPicker({
  pet,
  original,
  keepShape = false,
  change,
  close,
}: {
  pet: Pet;
  original: Pet;
  keepShape?: boolean;
  change: (p: Pet) => void;
  close: () => void;
}) {
  const [query, setQuery] = useState('');
  const [keep, setKeep] = useState(() => keepCoatByDefault(original));
  const { height } = useWindowDimensions();
  const options = findBreeds(original.species, query);
  const choose = (breed?: Breed) => {
    Keyboard.dismiss();
    change(tryBreed(original, breed, keep, keepShape));
  };
  const toggle = () => {
    const selected = breedById(pet.breed);
    setKeep(!keep);
    if (selected) change(tryBreed(original, selected, !keep, keepShape));
  };
  return (
    <View style={{ gap: 7 }}>
      <View style={styles.row}>
        <Text adjustsFontSizeToFit numberOfLines={1} style={styles.title}>
          {original.species} breeds
        </Text>
        <Pressable
          accessibilityRole="button"
          style={styles.action}
          onPress={() => {
            change(original);
            close();
          }}
        >
          <Text style={styles.label}>Cancel</Text>
        </Pressable>
        <Pressable accessibilityRole="button" style={[styles.action, styles.apply]} onPress={close}>
          <Text style={[styles.label, { color: 'white' }]}>Apply</Text>
        </Pressable>
      </View>
      <View style={styles.row}>
        <TextInput
          accessibilityLabel="Search breeds"
          style={styles.input}
          placeholder="Search breeds"
          value={query}
          onChangeText={setQuery}
          placeholderTextColor="#658075"
          autoCorrect={false}
          returnKeyType="search"
          clearButtonMode="while-editing"
        />
        <Pressable
          accessibilityRole="checkbox"
          aria-checked={keep}
          accessibilityLabel="Keep coat"
          onPress={toggle}
          style={[styles.row, { minHeight: 44, gap: 6 }]}
        >
          <View style={[styles.box, keep && { backgroundColor: green }]}>
            {keep && <Icon name="check" color="white" size={16} />}
          </View>
          <Text style={styles.label}>Keep coat</Text>
        </Pressable>
      </View>
      <FlatList
        style={{ height: height * 0.31 }}
        data={options}
        keyExtractor={(b) => b.id}
        initialNumToRender={6}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        extraData={pet.breed}
        ListHeaderComponent={
          query.trim() ? undefined : (
            <Pressable
              style={[styles.row, styles.custom]}
              accessibilityRole="button"
              accessibilityLabel="Mixed or custom"
              aria-selected={!pet.breed}
              onPress={() => choose()}
            >
              <Text style={[styles.label, styles.flex]}>Mixed / custom</Text>
              {!pet.breed && <Icon name="check" size={19} />}
            </Pressable>
          )
        }
        ListEmptyComponent={
          <View style={{ alignItems: 'center', padding: 18 }}>
            <Text style={styles.name}>No matching breeds</Text>
            <Pressable
              accessibilityRole="button"
              style={styles.action}
              onPress={() => setQuery('')}
            >
              <Text style={styles.label}>Show all breeds</Text>
            </Pressable>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            style={[styles.row, styles.card, pet.breed === item.id && styles.selected]}
            accessibilityRole="button"
            accessibilityLabel={item.name}
            aria-selected={pet.breed === item.id}
            accessibilityHint={item.shape + ' · Adult size ' + item.measure}
            onPress={() => choose(item)}
          >
            <Portrait breed={item} />
            <View style={styles.flex}>
              <Text style={styles.name}>{item.name}</Text>
              <Text style={styles.detail}>
                {item.shape} · {item.measure}
              </Text>
            </View>
            {pet.breed === item.id && <Icon name="check" size={20} color={green} />}
          </Pressable>
        )}
      />
    </View>
  );
}
const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  entry: {
    backgroundColor: '#ecf3ea',
    borderRadius: 18,
    paddingVertical: 7,
    paddingHorizontal: 13,
  },
  title: { flex: 1, fontFamily: 'Black', fontSize: 22, letterSpacing: -0.6, color: ink },
  label: { fontFamily: 'Bold', fontSize: 14, color: green },
  name: { fontFamily: 'Black', fontSize: 16, color: ink, lineHeight: 20 },
  detail: { fontFamily: 'Bold', fontSize: 13, color: '#466856', marginTop: 1 },
  input: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: '#bdd7c6',
    borderRadius: 15,
    paddingHorizontal: 13,
    height: 44,
    fontFamily: 'Bold',
    fontSize: 16,
    color: ink,
  },
  box: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderColor: green,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  action: { minHeight: 44, paddingHorizontal: 8, justifyContent: 'center' },
  apply: { borderRadius: 24, paddingHorizontal: 17, backgroundColor: green },
  custom: { minHeight: 44, paddingHorizontal: 12 },
  card: {
    borderRadius: 19,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 4,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  selected: { borderColor: '#75ad8b', backgroundColor: '#e8f5e9' },
  suggestion: {
    flex: 1,
    alignSelf: 'stretch',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 7,
    paddingHorizontal: 3,
    borderRadius: 16,
    backgroundColor: '#f9f4eb',
    borderColor: 'transparent',
    borderWidth: 1.5,
  },
  tick: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: green,
    borderRadius: 12,
    padding: 3,
  },
  portrait: {
    width: 56,
    height: 56,
    borderRadius: 17,
    backgroundColor: '#f4eadb',
    overflow: 'hidden',
  },
});
