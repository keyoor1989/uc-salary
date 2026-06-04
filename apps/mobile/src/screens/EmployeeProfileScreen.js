import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { AppHeader, colors, useDisplayUser } from '../components/MobileShell';

export default function EmployeeProfileScreen({ navigation }) {
  const { user, name, initials } = useDisplayUser();

  return (
    <View style={styles.container}>
      <AppHeader
        navigation={navigation}
        title={name}
        showBack
        right={
          <TouchableOpacity style={styles.bioBtn}>
            <Text style={styles.bioText}>PDF Biodata</Text>
          </TouchableOpacity>
        }
      />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.profileTop}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials[0]}</Text>
            <View style={styles.cameraBadge}><Text style={styles.cameraText}>▣</Text></View>
          </View>
          <Text style={styles.name}>{name}</Text>
          <Text style={styles.phone}>91-{user?.phone || '0000000000'}</Text>
          <Text style={styles.designation}>{user?.designation || user?.department || 'Employee'}</Text>
        </View>

        <View style={styles.group}>
          <ProfileRow icon="♟" label="Personal Details" />
          <ProfileRow icon="▢" label="Current Employment" />
          <ProfileRow icon="▤" label="Custom Details" badge="New" />
        </View>
        <View style={styles.single}><ProfileRow icon="◎" label="Attendance Details" /></View>
        <View style={styles.single}><ProfileRow icon="▥" label="Bank Details" /></View>
        <View style={styles.single}><ProfileRow icon="♙" label="User Permission" value={user?.role === 'EMPLOYEE' ? 'Employee' : user?.role} /></View>
      </ScrollView>
    </View>
  );
}

function ProfileRow({ icon, label, value, badge }) {
  return (
    <TouchableOpacity style={styles.row}>
      <Text style={styles.rowIcon}>{icon}</Text>
      <Text style={styles.rowLabel}>{label}</Text>
      {badge ? <View style={styles.badge}><Text style={styles.badgeText}>{badge}</Text></View> : null}
      {value ? <Text style={styles.rowValue}>{value}</Text> : null}
      <Text style={styles.chevron}>›</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.screen },
  bioBtn: { backgroundColor: colors.mint, borderRadius: 4, height: 42, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
  bioText: { color: '#fff', fontWeight: '800' },
  content: { paddingBottom: 30 },
  profileTop: { alignItems: 'center', paddingVertical: 28 },
  avatar: { width: 120, height: 120, borderRadius: 60, backgroundColor: '#f13ab2', alignItems: 'center', justifyContent: 'center', position: 'relative' },
  avatarText: { color: '#fff', fontSize: 66, fontWeight: '300' },
  cameraBadge: { position: 'absolute', right: 4, bottom: 8, width: 38, height: 38, borderRadius: 19, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', elevation: 2 },
  cameraText: { color: colors.mint, fontSize: 20, fontWeight: '900' },
  name: { marginTop: 18, fontSize: 27, fontWeight: '900', color: colors.text },
  phone: { marginTop: 8, fontSize: 19, color: colors.text, fontWeight: '700' },
  designation: { marginTop: 8, fontSize: 18, color: colors.muted },
  group: { marginHorizontal: 20, backgroundColor: '#fff', borderRadius: 8, overflow: 'hidden' },
  single: { marginHorizontal: 20, marginTop: 22, backgroundColor: '#fff', borderRadius: 8, overflow: 'hidden' },
  row: { minHeight: 68, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, borderBottomWidth: 1, borderBottomColor: colors.border },
  rowIcon: { width: 34, fontSize: 22, color: colors.text },
  rowLabel: { flex: 1, fontSize: 19, color: '#454545', fontWeight: '800' },
  rowValue: { marginRight: 12, fontSize: 15, color: colors.text, fontWeight: '700' },
  chevron: { fontSize: 30, color: '#777' },
  badge: { backgroundColor: '#f00', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2, marginRight: 8 },
  badgeText: { color: '#fff', fontSize: 10, fontWeight: '900' },
});
