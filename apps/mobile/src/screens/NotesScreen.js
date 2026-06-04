import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, FlatList } from 'react-native';
import { AppHeader, colors } from '../components/MobileShell';

export default function NotesScreen({ navigation }) {
  const [notes, setNotes] = useState([]);
  const [text, setText] = useState('');

  const addNote = () => {
    const value = text.trim();
    if (!value) return;
    setNotes([{ id: `${Date.now()}`, text: value, createdAt: new Date() }, ...notes]);
    setText('');
  };

  return (
    <View style={styles.container}>
      <AppHeader navigation={navigation} title="My Notes" showBack />
      <FlatList
        data={notes}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <View style={styles.note}>
            <Text style={styles.noteText}>{item.text}</Text>
            <Text style={styles.noteDate}>{item.createdAt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</Text>
          </View>
        )}
      />
      <View style={styles.composer}>
        <TouchableOpacity style={styles.cameraBtn}>
          <Text style={styles.cameraIcon}>▣</Text>
        </TouchableOpacity>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Save a note..."
          style={styles.input}
        />
        <TouchableOpacity style={styles.sendBtn} onPress={addNote}>
          <Text style={styles.sendText}>›</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  list: { flexGrow: 1, padding: 18, paddingBottom: 110 },
  note: { backgroundColor: '#f5f6f8', padding: 14, borderRadius: 10, marginBottom: 10 },
  noteText: { fontSize: 16, color: colors.text },
  noteDate: { marginTop: 6, color: colors.muted, fontSize: 12 },
  composer: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 96, backgroundColor: '#e8ecea', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, gap: 10 },
  cameraBtn: { width: 62, height: 62, borderRadius: 31, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center' },
  cameraIcon: { color: '#fff', fontSize: 28, fontWeight: '900' },
  input: { flex: 1, height: 62, borderRadius: 31, backgroundColor: '#fff', paddingHorizontal: 22, fontSize: 24, color: colors.text },
  sendBtn: { width: 66, height: 66, borderRadius: 33, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center', elevation: 6 },
  sendText: { color: '#fff', fontSize: 58, lineHeight: 58, fontWeight: '900' },
});
