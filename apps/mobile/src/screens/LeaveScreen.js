import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, FlatList, RefreshControl, Modal, TextInput, Alert } from 'react-native';
import api from '../api/client';
import { BottomTabs, EmployeeTopBar, colors } from '../components/MobileShell';

const LEAVE_TYPES = [
  { key: 'EARNED', label: 'Privilege Leave' },
  { key: 'SICK', label: 'Sick Leave' },
  { key: 'CASUAL', label: 'Casual Leave' },
  { key: 'UNPAID', label: 'Unpaid Leave' },
];

export default function LeaveScreen({ navigation }) {
  const [records, setRecords] = useState([]);
  const [activeTab, setActiveTab] = useState('REQUEST');
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [form, setForm] = useState({ type: 'CASUAL', startDate: '', endDate: '', reason: '' });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchLeaves();
  }, []);

  const fetchLeaves = async () => {
    try {
      const res = await api.get('/leaves/my');
      setRecords(res.data.data || []);
    } catch {
      setRecords([]);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchLeaves();
    setRefreshing(false);
  };

  const pending = records.filter((item) => item.status === 'PENDING');
  const history = records.filter((item) => item.status !== 'PENDING');
  const visibleRecords = activeTab === 'REQUEST' ? pending : history;

  const leaveUsage = useMemo(() => {
    const approved = records.filter((item) => item.status === 'APPROVED');
    return {
      EARNED: approved.filter((item) => item.type === 'EARNED').reduce((sum, item) => sum + item.days, 0),
      SICK: approved.filter((item) => item.type === 'SICK').reduce((sum, item) => sum + item.days, 0),
      CASUAL: approved.filter((item) => item.type === 'CASUAL').reduce((sum, item) => sum + item.days, 0),
    };
  }, [records]);

  const submitLeave = async () => {
    if (!form.startDate || !form.endDate) {
      Alert.alert('Missing dates', 'Enter start and end date in YYYY-MM-DD format.');
      return;
    }
    setSubmitting(true);
    try {
      await api.post('/leaves', {
        type: form.type,
        startDate: new Date(form.startDate).toISOString(),
        endDate: new Date(form.endDate).toISOString(),
        reason: form.reason,
      });
      setModalVisible(false);
      setForm({ type: 'CASUAL', startDate: '', endDate: '', reason: '' });
      await fetchLeaves();
    } catch (error) {
      Alert.alert('Error', error.response?.data?.message || 'Failed to submit leave');
    } finally {
      setSubmitting(false);
    }
  };

  const formatDate = (value) => new Date(value).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

  const renderLeave = ({ item }) => (
    <View style={styles.leaveCard}>
      <View>
        <Text style={styles.leaveType}>{item.type.replace('_', ' ')}</Text>
        <Text style={styles.leaveDate}>{formatDate(item.startDate)} - {formatDate(item.endDate)} · {item.days} day</Text>
        {item.reason ? <Text style={styles.reason}>{item.reason}</Text> : null}
      </View>
      <Text style={[styles.status, item.status === 'APPROVED' && styles.approved, item.status === 'REJECTED' && styles.rejected]}>
        {item.status}
      </Text>
    </View>
  );

  return (
    <View style={styles.container}>
      <EmployeeTopBar navigation={navigation} title="Leave Requests" />
      <View style={styles.tabs}>
        {['REQUEST', 'HISTORY'].map((tab) => (
          <TouchableOpacity key={tab} style={[styles.tab, activeTab === tab && styles.activeTab]} onPress={() => setActiveTab(tab)}>
            <Text style={[styles.tabText, activeTab === tab && styles.activeTabText]}>{tab}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.balanceSection}>
        <Text style={styles.sectionTitle}>Leave Balance</Text>
        <View style={styles.balanceRow}>
          {[
            ['Privilege...', Math.max(0, 0 - leaveUsage.EARNED)],
            ['Sick Lea...', Math.max(0, 0 - leaveUsage.SICK)],
            ['Casual L...', Math.max(0, 0 - leaveUsage.CASUAL)],
          ].map(([label, value], index) => (
            <View key={label} style={[styles.balanceItem, index < 2 && styles.balanceDivider]}>
              <Text style={styles.balanceLabel}>{label}</Text>
              <Text style={styles.balanceValue}>{value}</Text>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.listHeader}>
        <Text style={styles.sectionTitle}>{activeTab === 'REQUEST' ? 'Pending Requests' : 'Leave History'}</Text>
      </View>

      <FlatList
        data={visibleRecords}
        keyExtractor={(item) => item.id}
        renderItem={renderLeave}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyWrap}>
            <Text style={styles.emptyText}>{activeTab === 'REQUEST' ? 'No Pending Requests' : 'No History'}</Text>
          </View>
        }
      />

      <TouchableOpacity style={styles.fab} onPress={() => setModalVisible(true)}>
        <Text style={styles.fabText}>Request Leave</Text>
      </TouchableOpacity>
      <BottomTabs navigation={navigation} active="Leaves" />

      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>Request Leave</Text>
            <View style={styles.typeRow}>
              {LEAVE_TYPES.map((item) => (
                <TouchableOpacity
                  key={item.key}
                  style={[styles.typeChip, form.type === item.key && styles.activeChip]}
                  onPress={() => setForm({ ...form, type: item.key })}
                >
                  <Text style={[styles.typeChipText, form.type === item.key && styles.activeChipText]}>{item.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput style={styles.input} value={form.startDate} onChangeText={(startDate) => setForm({ ...form, startDate })} placeholder="Start date YYYY-MM-DD" />
            <TextInput style={styles.input} value={form.endDate} onChangeText={(endDate) => setForm({ ...form, endDate })} placeholder="End date YYYY-MM-DD" />
            <TextInput style={[styles.input, styles.reasonInput]} value={form.reason} onChangeText={(reason) => setForm({ ...form, reason })} placeholder="Reason" multiline />
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setModalVisible(false)}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.submitBtn} onPress={submitLeave} disabled={submitting}>
                <Text style={styles.submitText}>{submitting ? 'Submitting...' : 'Submit'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  tabs: { height: 82, backgroundColor: colors.dark, flexDirection: 'row' },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 10, borderBottomColor: colors.dark },
  activeTab: { borderBottomColor: '#fff' },
  tabText: { color: '#aeb8b5', fontSize: 24, fontWeight: '500' },
  activeTabText: { color: '#fff', fontWeight: '900' },
  balanceSection: { padding: 24, borderBottomWidth: 8, borderBottomColor: '#edf2f6' },
  sectionTitle: { fontSize: 25, fontWeight: '900', color: colors.text },
  balanceRow: { flexDirection: 'row', marginTop: 22 },
  balanceItem: { flex: 1 },
  balanceDivider: { borderRightWidth: 2, borderRightColor: '#a7a7a7', marginRight: 18 },
  balanceLabel: { color: '#6e6e6e', fontSize: 22, fontWeight: '700' },
  balanceValue: { color: colors.text, fontSize: 24, fontWeight: '700', marginTop: 18 },
  listHeader: { padding: 24, borderBottomWidth: 1, borderBottomColor: colors.border },
  listContent: { minHeight: 410, paddingBottom: 120 },
  emptyWrap: { height: 420, alignItems: 'center', justifyContent: 'center' },
  emptyText: { fontSize: 24, color: '#6f7b79', fontWeight: '800' },
  leaveCard: { marginHorizontal: 20, marginTop: 14, padding: 16, backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border, borderRadius: 8, flexDirection: 'row', justifyContent: 'space-between' },
  leaveType: { fontSize: 16, fontWeight: '800', color: colors.text },
  leaveDate: { marginTop: 4, color: colors.muted },
  reason: { marginTop: 8, color: colors.muted },
  status: { color: colors.amber, fontWeight: '900' },
  approved: { color: colors.green },
  rejected: { color: colors.red },
  fab: { position: 'absolute', right: 28, bottom: 98, height: 70, paddingHorizontal: 38, borderRadius: 35, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center', elevation: 10 },
  fabText: { color: '#fff', fontSize: 24, fontWeight: '900' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  modal: { backgroundColor: '#fff', padding: 22, borderTopLeftRadius: 18, borderTopRightRadius: 18 },
  modalTitle: { fontSize: 22, fontWeight: '900', marginBottom: 14 },
  typeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  typeChip: { paddingHorizontal: 10, paddingVertical: 8, borderRadius: 18, backgroundColor: '#f1f3f4' },
  activeChip: { backgroundColor: colors.mint },
  typeChipText: { color: colors.muted, fontWeight: '700' },
  activeChipText: { color: '#fff' },
  input: { height: 48, borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: 12, marginTop: 10, fontSize: 15 },
  reasonInput: { height: 80, textAlignVertical: 'top', paddingTop: 12 },
  modalActions: { flexDirection: 'row', gap: 12, marginTop: 16 },
  cancelBtn: { flex: 1, height: 48, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f1f3f4', borderRadius: 8 },
  cancelText: { color: colors.muted, fontWeight: '800' },
  submitBtn: { flex: 2, height: 48, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.mint, borderRadius: 8 },
  submitText: { color: '#fff', fontWeight: '900' },
});
