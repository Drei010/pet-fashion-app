import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Icon } from './Artwork';
import sections from './privacy.json';

export function Privacy() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <>
      <Pressable accessibilityRole="button" onPress={() => setOpen(true)} style={s.button}>
        <Text style={s.link}>Privacy policy</Text>
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={close}>
        <View style={s.overlay}>
          <View style={s.panel}>
            <View style={s.header}>
              <Text accessibilityRole="header" style={s.title}>FurBihis privacy policy</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Close privacy policy"
                onPress={close} style={s.button} hitSlop={8}>
                <Icon name="close" />
              </Pressable>
            </View>
            <ScrollView>
              {sections.map(([heading, body]) => (
                <View key={heading} style={s.section}>
                  <Text accessibilityRole="header" style={s.heading}>{heading}</Text>
                  <Text style={s.body}>{body}</Text>
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

const s = StyleSheet.create({
  button: { minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center' },
  link: { fontFamily: 'Bold', fontSize: 14, color: '#20735b', textDecorationLine: 'underline' },
  overlay: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#12382e88', padding: 16 },
  panel: { width: '100%', maxWidth: 520, maxHeight: '82%', backgroundColor: '#fffef9', borderRadius: 26, padding: 22 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  title: { flex: 1, fontFamily: 'Black', fontSize: 22, color: '#164338' },
  section: { marginVertical: 10, paddingRight: 8 },
  heading: { fontFamily: 'Bold', color: '#164338', fontSize: 17, marginBottom: 5 },
  body: { fontFamily: 'Medium', fontSize: 15, lineHeight: 22, color: '#35574e' },
});
