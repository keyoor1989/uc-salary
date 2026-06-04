import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, FlatList } from 'react-native';
import { AppHeader, colors } from '../components/MobileShell';

const defaultHolidays = [
  { id: 'holi-2026', date: '2026-03-04', name: 'Holi celebration' },
];

export default function HolidayListScreen({ navigation }) {
  const [year, setYear] = useState(new Date().getFullYear());
  const holidays = defaultHolidays.filter((holiday) => holiday.date.startsWith(String(year)));

  return (
    <View style={styles.container}>
      <AppHeader
        navigation={navigation}
        title="Holiday List"
        showBack
        dark
        right={
          <TouchableOpacity style={styles.yearPill} onPress={() => setYear(year + 1)}>
            <Text style={styles.yearIcon}>▣</Text>
            <Text style={styles.yearText}>{year}</Text>
            <Text style={styles.chevron}>⌄</Text>
          </TouchableOpacity>
        }
      />
      <FlatList
        data={holidays}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <View style={styles.holidayRow}>
            <Text style={styles.date}>{item.date}</Text>
            <Text style={styles.name}>{item.name}</Text>
          </View>
        )}
        ListEmptyComponent={<Text style={styles.empty}>No holidays found</Text>}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  yearPill: { height: 54, minWidth: 136, borderRadius: 27, backgroundColor: '#fff', borderWidth: 1, borderColor: '#e2d6a2', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, paddingHorizontal: 14 },
  yearIcon: { fontSize: 22, color: colors.text },
  yearText: { fontSize: 24, color: colors.text, fontWeight: '500' },
  chevron: { fontSize: 25, color: colors.text, fontWeight: '900' },
  holidayRow: { paddingHorizontal: 24, paddingVertical: 20, borderBottomWidth: 1, borderBottomColor: colors.border },
  date: { fontSize: 22, color: colors.text, fontWeight: '500' },
  name: { marginTop: 8, fontSize: 26, color: '#5e5e5e', fontWeight: '500' },
  empty: { marginTop: 40, textAlign: 'center', color: colors.muted, fontSize: 16 },
});
