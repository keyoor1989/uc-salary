import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { AppHeader, BottomTabs, colors, useDisplayUser } from '../components/MobileShell';
import { useAuthStore } from '../store/authStore';

export default function ProfileScreen({ navigation }) {
  const { logout, user } = useAuthStore();
  const { name, initials } = useDisplayUser();
  const isAdminUser = ['ADMIN', 'MANAGER'].includes(user?.role);

  const primaryActions = [
    { label: 'View Attendance', subtitle: 'Punch history and month view', route: 'MyAttendance' },
    ...(isAdminUser ? [{ label: 'Team Attendance', subtitle: 'Branch punch in/out view', route: 'Team' }] : []),
  ];

  const moreActions = [
    { label: 'Profile Details', route: 'EmployeeProfile' },
    { label: 'Request Leave', route: 'Leaves' },
    { label: 'Holiday List', route: 'HolidayList' },
    { label: 'Notes', route: 'Notes' },
    { label: 'Documents', route: 'EmployeeProfile' },
  ];

  return (
    <View style={styles.container}>
      <AppHeader
        navigation={navigation}
        title="UNITED COPIER"
        right={
          <TouchableOpacity style={styles.logoutButton} onPress={logout}>
            <Text style={styles.logoutText}>Logout</Text>
          </TouchableOpacity>
        }
      />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.profileBlock}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
          <View style={styles.profileText}>
            <Text style={styles.name}>{name}</Text>
            <Text style={styles.role}>{user?.role || 'EMPLOYEE'}{user?.branch?.name ? ` | ${user.branch.name}` : ''}</Text>
          </View>
        </View>

        <View style={styles.primaryGrid}>
          {primaryActions.map((item) => (
            <TouchableOpacity
              key={item.label}
              style={styles.primaryCard}
              onPress={() => navigation.navigate(item.route)}
            >
              <Text style={styles.primaryLabel}>{item.label}</Text>
              <Text style={styles.primarySubtitle}>{item.subtitle}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>More</Text>
          {moreActions.map((item) => (
            <TouchableOpacity
              key={item.label}
              style={styles.row}
              onPress={() => navigation.navigate(item.route)}
            >
              <Text style={styles.rowText}>{item.label}</Text>
              <Text style={styles.rowArrow}>{'>'}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
      <BottomTabs navigation={navigation} active="Profile" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  logoutButton: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 6,
    backgroundColor: '#f3f4f6',
  },
  logoutText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '800',
  },
  content: {
    padding: 18,
    paddingBottom: 28,
  },
  profileBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.mintSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: colors.mint,
    fontSize: 24,
    fontWeight: '900',
  },
  profileText: {
    flex: 1,
    marginLeft: 14,
  },
  name: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '900',
  },
  role: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: '700',
    marginTop: 4,
  },
  primaryGrid: {
    marginTop: 18,
    gap: 10,
  },
  primaryCard: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#fbfffe',
    padding: 16,
  },
  primaryLabel: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '900',
  },
  primarySubtitle: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: '600',
    marginTop: 4,
  },
  section: {
    marginTop: 24,
  },
  sectionTitle: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  row: {
    minHeight: 52,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
  },
  rowText: {
    flex: 1,
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
  },
  rowArrow: {
    color: colors.muted,
    fontSize: 18,
    fontWeight: '900',
  },
});
