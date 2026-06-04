import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  RefreshControl,
} from 'react-native';
import api from '../api/client';
import { AppHeader, BottomTabs, colors } from '../components/MobileShell';
import { useAuthStore } from '../store/authStore';

const todayIso = () => new Date().toISOString().split('T')[0];
const todayLabel = () => new Date().toLocaleDateString('en-IN', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

export default function TeamScreen({ navigation }) {
  const { user } = useAuthStore();
  const [records, setRecords] = useState([]);
  const [refreshing, setRefreshing] = useState(false);

  const branchName = user?.branch?.name || 'All Branches';

  const fetchRecords = async () => {
    try {
      const res = await api.get(`/attendance/org?date=${todayIso()}`);
      setRecords(res.data.data || []);
    } catch {
      setRecords([]);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchRecords();
    setRefreshing(false);
  };

  useEffect(() => {
    fetchRecords();
  }, []);

  const formatTime = (dateStr) => {
    if (!dateStr) return '--';
    return new Date(dateStr).toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  };

  const renderItem = ({ item }) => {
    const employeeBranch = item.branch?.name || item.user?.branch?.name || 'No branch';
    const isCompleted = Boolean(item.clockOut);
    return (
      <View style={styles.card}>
        <View style={styles.userInfo}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {item.user?.name?.charAt(0)?.toUpperCase() || 'U'}
            </Text>
          </View>
          <View style={styles.userDetails}>
            <Text style={styles.name}>{item.user?.name || 'Employee'}</Text>
            <Text style={styles.designation}>{item.user?.designation || 'Employee'} | {employeeBranch}</Text>
          </View>
          <View style={[styles.statusPill, isCompleted ? styles.completedPill : styles.activePill]}>
            <Text style={styles.statusPillText}>{isCompleted ? 'Out' : 'In'}</Text>
          </View>
        </View>
        <View style={styles.timeRow}>
          <View style={styles.timeBlock}>
            <Text style={styles.timeLabel}>Punch In</Text>
            <Text style={styles.timeValue}>{formatTime(item.clockIn)}</Text>
          </View>
          <View style={styles.timeBlock}>
            <Text style={styles.timeLabel}>Punch Out</Text>
            <Text style={styles.timeValue}>{formatTime(item.clockOut)}</Text>
          </View>
          <View style={styles.timeBlock}>
            <Text style={styles.timeLabel}>Hours</Text>
            <Text style={styles.timeValue}>{item.workHours ? `${item.workHours.toFixed(1)}h` : '--'}</Text>
          </View>
        </View>
      </View>
    );
  };

  const punchedInCount = records.filter((r) => !r.clockOut).length;
  const punchedOutCount = records.filter((r) => r.clockOut).length;

  return (
    <View style={styles.container}>
      <AppHeader navigation={navigation} title="Team Attendance" />
      <View style={styles.scopeBar}>
        <Text style={styles.scopeTitle}>{branchName}</Text>
        <Text style={styles.scopeDate}>{todayLabel()}</Text>
      </View>
      <View style={styles.summary}>
        <SummaryItem value={punchedInCount} label="Punched In" />
        <SummaryItem value={punchedOutCount} label="Punched Out" />
        <SummaryItem value={records.length} label="Total" />
      </View>
      <FlatList
        data={records}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ListEmptyComponent={
          <Text style={styles.empty}>No attendance records for this branch today</Text>
        }
      />
      <BottomTabs navigation={navigation} active="Team" />
    </View>
  );
}

function SummaryItem({ value, label }) {
  return (
    <View style={styles.summaryItem}>
      <Text style={styles.summaryNumber}>{value}</Text>
      <Text style={styles.summaryLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  scopeBar: {
    backgroundColor: '#fff9df',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#eee3bb',
  },
  scopeTitle: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '900',
  },
  scopeDate: {
    color: '#8a7000',
    fontSize: 13,
    fontWeight: '700',
    marginTop: 3,
  },
  summary: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: '#fff',
    margin: 16,
    borderRadius: 8,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  summaryItem: {
    flex: 1,
    alignItems: 'center',
  },
  summaryNumber: {
    fontSize: 24,
    fontWeight: '900',
    color: '#1a73e8',
  },
  summaryLabel: {
    fontSize: 12,
    color: '#5f6368',
    marginTop: 3,
    textAlign: 'center',
    fontWeight: '700',
  },
  list: {
    paddingHorizontal: 16,
    paddingBottom: 96,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#1a73e8',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  userDetails: {
    flex: 1,
    marginLeft: 12,
  },
  name: {
    fontSize: 15,
    fontWeight: '800',
    color: '#202124',
  },
  designation: {
    fontSize: 12,
    color: '#5f6368',
    marginTop: 2,
  },
  statusPill: {
    minWidth: 48,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  activePill: {
    backgroundColor: colors.green,
  },
  completedPill: {
    backgroundColor: colors.red,
  },
  statusPillText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '900',
  },
  timeRow: {
    flexDirection: 'row',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#f1f3f4',
    gap: 8,
  },
  timeBlock: {
    flex: 1,
  },
  timeLabel: {
    fontSize: 11,
    color: '#5f6368',
    fontWeight: '700',
    marginBottom: 4,
  },
  timeValue: {
    fontSize: 13,
    color: '#202124',
    fontWeight: '800',
  },
  empty: {
    textAlign: 'center',
    color: '#5f6368',
    marginTop: 40,
    fontSize: 16,
    fontWeight: '700',
  },
});
