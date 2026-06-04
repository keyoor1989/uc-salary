import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, RefreshControl } from 'react-native';
import api from '../api/client';
import { EmployeeTopBar, colors, useDisplayUser } from '../components/MobileShell';

const monthLabel = (date) => date.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
const pad = (n) => String(n).padStart(2, '0');
const dateKey = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const dateLabel = (date) => date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
const timeLabel = (value) => {
  if (!value) return '--';
  return new Date(value).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
};

export default function MyAttendanceScreen({ navigation }) {
  const { name } = useDisplayUser();
  const [month, setMonth] = useState(new Date());
  const [records, setRecords] = useState([]);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    fetchRecords();
  }, [month]);

  const fetchRecords = async () => {
    const start = new Date(month.getFullYear(), month.getMonth(), 1);
    const end = new Date(month.getFullYear(), month.getMonth() + 1, 0, 23, 59, 59);
    try {
      const res = await api.get(`/attendance/my?startDate=${start.toISOString()}&endDate=${end.toISOString()}`);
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

  const recordMap = useMemo(() => {
    const map = new Map();
    records.forEach((record) => map.set(dateKey(new Date(record.clockIn)), record));
    return map;
  }, [records]);

  const cells = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    const blanks = Array.from({ length: first.getDay() }, () => null);
    const days = Array.from(
      { length: daysInMonth },
      (_, index) => new Date(month.getFullYear(), month.getMonth(), index + 1)
    );
    return [...blanks, ...days];
  }, [month]);

  const attendanceDays = useMemo(() => {
    const today = new Date();
    return cells
      .filter(Boolean)
      .map((day) => ({
        day,
        record: recordMap.get(dateKey(day)),
      }))
      .filter(({ day, record }) => record || (day <= today && day.getDay() !== 0))
      .reverse();
  }, [cells, recordMap]);

  const stats = {
    present: records.filter((record) => ['PRESENT', 'LATE'].includes(record.status)).length,
    absent: attendanceDays.filter(({ record }) => !record).length,
    weekOff: cells.filter((day) => day && day.getDay() === 0).length,
  };

  const changeMonth = (delta) => {
    setMonth(new Date(month.getFullYear(), month.getMonth() + delta, 1));
  };

  const currentMonth = new Date();
  const isCurrentOrFutureMonth = month.getFullYear() > currentMonth.getFullYear()
    || (month.getFullYear() === currentMonth.getFullYear() && month.getMonth() >= currentMonth.getMonth());

  return (
    <View style={styles.container}>
      <EmployeeTopBar navigation={navigation} title={name} />

      <View style={styles.filterBar}>
        <Text style={styles.infoIcon}>i</Text>
        <Text style={styles.filterText}>Attendance For</Text>
        <View style={styles.monthControl}>
          <TouchableOpacity style={styles.monthArrow} onPress={() => changeMonth(-1)}>
            <Text style={styles.monthArrowText}>{'<'}</Text>
          </TouchableOpacity>
          <View style={styles.monthPill}>
            <Text style={styles.monthIcon}>[]</Text>
            <Text style={styles.monthText}>{monthLabel(month)}</Text>
          </View>
          <TouchableOpacity
            style={[styles.monthArrow, isCurrentOrFutureMonth && styles.monthArrowDisabled]}
            onPress={() => changeMonth(1)}
            disabled={isCurrentOrFutureMonth}
          >
            <Text style={[styles.monthArrowText, isCurrentOrFutureMonth && styles.monthArrowTextDisabled]}>{'>'}</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        contentContainerStyle={styles.content}
      >
        <View style={styles.statsRow}>
          <StatCard color={colors.green} bg="#e9fff5" label="Present" value={stats.present} />
          <StatCard color={colors.red} bg="#ffecef" label="Absent" value={stats.absent} />
          <StatCard color="#777" bg="#f3f3f3" label="Week Off" value={stats.weekOff} />
        </View>

        <View style={styles.weekRow}>
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
            <Text key={day} style={styles.weekText}>{day}</Text>
          ))}
        </View>

        <View style={styles.calendar}>
          {cells.map((day, index) => {
            const record = day ? recordMap.get(dateKey(day)) : null;
            const isWeekOff = day?.getDay() === 0;
            const isFuture = day && day > new Date();
            const state = record ? 'present' : isWeekOff ? 'weekoff' : isFuture ? 'future' : 'empty';
            return (
              <View key={`${index}-${day?.toISOString() || 'blank'}`} style={styles.daySlot}>
                {day ? (
                  <View style={[styles.dayBox, styles[`${state}Day`]]}>
                    <Text style={styles.dayNumber}>{pad(day.getDate())}</Text>
                    {record?.status === 'LATE' && <Text style={styles.dayNote}>LATE</Text>}
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>

        <View style={styles.detailSection}>
          <Text style={styles.sectionTitle}>Punch Details</Text>
          {attendanceDays.length === 0 ? (
            <Text style={styles.emptyText}>No attendance records for this month</Text>
          ) : (
            attendanceDays.map(({ day, record }) => (
              <View key={dateKey(day)} style={styles.detailCard}>
                <View style={styles.detailDate}>
                  <Text style={styles.detailDay}>{pad(day.getDate())}</Text>
                  <Text style={styles.detailMonth}>{dateLabel(day)}</Text>
                </View>
                <View style={styles.detailBody}>
                  <Text style={styles.detailStatus}>
                    {record?.status ? record.status.replace('_', ' ') : 'ABSENT'}
                  </Text>
                  <View style={styles.timeRow}>
                    <View style={styles.timeBlock}>
                      <Text style={styles.timeCaption}>Punch In</Text>
                      <Text style={styles.timeValue}>{timeLabel(record?.clockIn)}</Text>
                    </View>
                    <View style={styles.timeBlock}>
                      <Text style={styles.timeCaption}>Punch Out</Text>
                      <Text style={styles.timeValue}>{timeLabel(record?.clockOut)}</Text>
                    </View>
                    <View style={styles.timeBlock}>
                      <Text style={styles.timeCaption}>Hours</Text>
                      <Text style={styles.timeValue}>{record?.workHours ? `${record.workHours}h` : '--'}</Text>
                    </View>
                  </View>
                </View>
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </View>
  );
}

function StatCard({ color, bg, label, value }) {
  return (
    <View style={[styles.statCard, { backgroundColor: bg, borderLeftColor: color }]}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  filterBar: { height: 60, backgroundColor: '#fff9df', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18 },
  infoIcon: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#b18d00', color: '#fff', fontSize: 15, fontWeight: '900', textAlign: 'center', lineHeight: 24, marginRight: 10 },
  filterText: { color: '#b18d00', fontSize: 16, fontWeight: '800' },
  monthControl: { marginLeft: 10, flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 8 },
  monthArrow: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#fff', borderWidth: 1, borderColor: '#eee3bb', alignItems: 'center', justifyContent: 'center' },
  monthArrowDisabled: { backgroundColor: '#f4f0dd' },
  monthArrowText: { color: colors.text, fontSize: 18, fontWeight: '900' },
  monthArrowTextDisabled: { color: '#b7b19a' },
  monthPill: { height: 44, paddingHorizontal: 14, borderRadius: 22, backgroundColor: '#fff', borderWidth: 1, borderColor: '#eee3bb', flexDirection: 'row', alignItems: 'center', gap: 8 },
  monthIcon: { fontSize: 13, color: colors.text, fontWeight: '900' },
  monthText: { fontSize: 16, color: colors.text, fontWeight: '600' },
  content: { paddingTop: 24, paddingBottom: 40 },
  statsRow: { flexDirection: 'row', paddingHorizontal: 18, gap: 10 },
  statCard: { flex: 1, minHeight: 76, borderLeftWidth: 4, borderRadius: 8, padding: 12 },
  statLabel: { color: '#707070', fontSize: 12, fontWeight: '800' },
  statValue: { color: colors.text, fontSize: 24, fontWeight: '900', marginTop: 8 },
  weekRow: { flexDirection: 'row', marginTop: 28, paddingHorizontal: 20 },
  weekText: { flex: 1, textAlign: 'center', color: '#686868', fontSize: 15, fontWeight: '800' },
  calendar: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 16, marginTop: 22 },
  daySlot: { width: `${100 / 7}%`, height: 62, alignItems: 'center', justifyContent: 'center' },
  dayBox: { width: 54, height: 48, borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
  presentDay: { backgroundColor: colors.green },
  weekoffDay: { backgroundColor: '#8d8d8d' },
  futureDay: { backgroundColor: '#e8eeee' },
  emptyDay: { backgroundColor: '#e8eeee' },
  dayNumber: { color: '#fff', fontSize: 17, fontWeight: '900' },
  dayNote: { color: '#fff', fontSize: 8, fontWeight: '900' },
  detailSection: { marginTop: 30, paddingHorizontal: 20 },
  sectionTitle: { color: colors.text, fontSize: 18, fontWeight: '900', marginBottom: 14 },
  emptyText: { color: colors.muted, fontSize: 14, fontWeight: '600', textAlign: 'center', paddingVertical: 18 },
  detailCard: { minHeight: 86, borderWidth: 1, borderColor: colors.border, borderRadius: 8, marginBottom: 10, padding: 12, flexDirection: 'row', backgroundColor: '#fff' },
  detailDate: { width: 58, borderRightWidth: 1, borderRightColor: colors.border, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  detailDay: { color: colors.text, fontSize: 24, fontWeight: '900' },
  detailMonth: { color: colors.muted, fontSize: 11, fontWeight: '700', marginTop: 2 },
  detailBody: { flex: 1, justifyContent: 'center' },
  detailStatus: { color: colors.text, fontSize: 13, fontWeight: '900', marginBottom: 10 },
  timeRow: { flexDirection: 'row', gap: 8 },
  timeBlock: { flex: 1 },
  timeCaption: { color: colors.muted, fontSize: 11, fontWeight: '700', marginBottom: 4 },
  timeValue: { color: colors.text, fontSize: 13, fontWeight: '800' },
});
