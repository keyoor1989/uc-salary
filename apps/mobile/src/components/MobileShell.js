import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, StatusBar } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuthStore } from '../store/authStore';

export const colors = {
  dark: '#2f3f3d',
  darker: '#142523',
  mint: '#12c9a7',
  mintSoft: '#c8fff3',
  screen: '#f3f3f7',
  border: '#e5e7eb',
  text: '#111827',
  muted: '#6b7280',
  green: '#09c978',
  red: '#ff2638',
  amber: '#e5a700',
  gray: '#8d8d8d',
};

export function AppHeader({ navigation, title, showBack = false, right, dark = false }) {
  return (
    <View style={[styles.header, dark && styles.darkHeader]}>
      <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} backgroundColor={dark ? colors.darker : '#fff'} />
      {showBack ? (
        <TouchableOpacity style={styles.headerIcon} onPress={() => navigation.goBack()}>
          <Text style={[styles.backIcon, dark && styles.lightText]}>{'<'}</Text>
        </TouchableOpacity>
      ) : (
        <View style={styles.logo}>
          <Text style={styles.logoText}>UC</Text>
        </View>
      )}
      <Text style={[styles.headerTitle, dark && styles.lightText]} numberOfLines={1}>
        {title}
      </Text>
      <View style={styles.headerRight}>{right}</View>
    </View>
  );
}

export function CompanyHeader({ navigation, statusText }) {
  return (
    <View style={styles.companyWrap}>
      <AppHeader
        navigation={navigation}
        title="UNITED COPIER"
        right={<Text style={styles.headerAction}>...</Text>}
      />
      {statusText && (
        <View style={styles.statusLine}>
          <Text style={styles.statusDate}>{statusText.date}</Text>
          <Text style={styles.statusValue}> {statusText.status}</Text>
        </View>
      )}
    </View>
  );
}

export function EmployeeTopBar({ navigation, title }) {
  return (
    <AppHeader
      navigation={navigation}
      title={title}
      showBack
      dark
      right={<View />}
    />
  );
}

export function BottomTabs({ navigation, active }) {
  const { user } = useAuthStore();
  const insets = useSafeAreaInsets();
  const isAdminUser = ['ADMIN', 'MANAGER'].includes(user?.role);
  const tabs = [
    { key: 'Dashboard', label: 'Punch', icon: 'IN' },
    ...(isAdminUser ? [{ key: 'Team', label: 'Team', icon: 'TM' }] : []),
    { key: 'Leaves', label: 'Leave', icon: 'LV' },
    { key: 'Profile', label: 'Profile', icon: 'PR' },
  ];

  return (
    <View style={[styles.bottomTabs, { paddingBottom: Math.max(insets.bottom, 10), height: 68 + Math.max(insets.bottom, 10) }]}>
      {tabs.map((tab) => {
        const isActive = active === tab.key;
        return (
          <TouchableOpacity key={tab.key} style={styles.tab} onPress={() => navigation.navigate(tab.key)}>
            <View style={[styles.tabMark, isActive && styles.tabMarkActive]}>
              <Text style={[styles.tabIcon, isActive && styles.tabIconActive]}>{tab.icon}</Text>
            </View>
            <Text style={[styles.tabText, isActive && styles.tabActive]}>{tab.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

export function useDisplayUser() {
  const { user } = useAuthStore();
  return {
    user,
    name: user?.name || 'Employee',
    firstName: user?.name?.split(' ')[0] || 'Employee',
    initials: user?.name
      ?.split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join('')
      .toUpperCase() || 'U',
  };
}

const styles = StyleSheet.create({
  header: {
    height: 88,
    paddingTop: 28,
    paddingHorizontal: 20,
    backgroundColor: '#fff',
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  darkHeader: {
    backgroundColor: colors.dark,
    borderBottomColor: colors.dark,
  },
  headerIcon: {
    width: 42,
    alignItems: 'flex-start',
  },
  backIcon: {
    fontSize: 30,
    lineHeight: 42,
    color: colors.text,
    fontWeight: '900',
  },
  lightText: {
    color: '#fff',
  },
  logo: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    backgroundColor: '#fff',
  },
  logoText: {
    color: '#244f9e',
    fontSize: 20,
    fontWeight: '800',
  },
  headerTitle: {
    flex: 1,
    fontSize: 20,
    fontWeight: '800',
    color: colors.text,
  },
  headerRight: {
    minWidth: 34,
    alignItems: 'flex-end',
  },
  headerAction: {
    fontSize: 22,
    color: colors.text,
    fontWeight: '900',
  },
  companyWrap: {
    backgroundColor: '#fff',
  },
  statusLine: {
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 3,
    borderBottomColor: colors.green,
    flexDirection: 'row',
  },
  statusDate: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.text,
  },
  statusValue: {
    fontSize: 17,
    fontWeight: '700',
    color: '#70dfac',
  },
  bottomTabs: {
    flexDirection: 'row',
    backgroundColor: '#fbfbfc',
    borderTopWidth: 1,
    borderTopColor: '#dfe3e8',
    paddingTop: 7,
    paddingHorizontal: 6,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  tabMark: {
    minWidth: 34,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  tabMarkActive: {
    backgroundColor: colors.mintSoft,
  },
  tabIcon: {
    fontSize: 12,
    color: colors.gray,
    lineHeight: 16,
    fontWeight: '900',
  },
  tabIconActive: {
    color: colors.mint,
  },
  tabText: {
    marginTop: 3,
    fontSize: 12,
    color: colors.gray,
    fontWeight: '600',
    textAlign: 'center',
  },
  tabActive: {
    color: colors.mint,
  },
});
