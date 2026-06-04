import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  RefreshControl,
  TouchableOpacity,
  Alert,
  Modal,
  TextInput,
} from 'react-native';
import api from '../api/client';

const STATUS_COLORS = {
  DRAFT: '#f9ab00',
  APPROVED: '#34a853',
  PAID: '#1a73e8',
};

const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export default function PayrollScreen() {
  const [records, setRecords] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchPayrolls = async () => {
    try {
      const res = await api.get('/payroll/my');
      setRecords(res.data.data || []);
    } catch (e) {
      console.log('Failed to fetch payrolls');
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchPayrolls();
    setRefreshing(false);
  };

  useEffect(() => {
    fetchPayrolls();
  }, []);

  const handleAdvance = async () => {
    if (!amount || isNaN(amount)) {
      Alert.alert('Error', 'Please enter a valid amount');
      return;
    }
    setSubmitting(true);
    try {
      await api.post('/advances', {
        amount: parseFloat(amount),
        reason,
      });
      Alert.alert('Success', 'Advance request submitted');
      setModalVisible(false);
      setAmount('');
      setReason('');
    } catch (error) {
      Alert.alert('Error', error.response?.data?.message || 'Failed to submit');
    } finally {
      setSubmitting(false);
    }
  };

  const downloadPayslip = async (id) => {
    try {
      // In a real app, you'd use react-native-fs or expo-file-system to download
      Alert.alert('Info', 'Payslip download triggered. In production, this saves the PDF to your device.');
    } catch (e) {
      Alert.alert('Error', 'Failed to download payslip');
    }
  };

  const renderItem = ({ item }) => (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.period}>
          {MONTHS[item.month - 1]} {item.year}
        </Text>
        <View style={[styles.badge, { backgroundColor: STATUS_COLORS[item.status] + '20' }]}>
          <Text style={[styles.badgeText, { color: STATUS_COLORS[item.status] }]}>
            {item.status}
          </Text>
        </View>
      </View>

      <View style={styles.cardBody}>
        <View style={styles.row}>
          <Text style={styles.label}>Base Salary</Text>
          <Text style={styles.value}>₹{item.baseSalary.toLocaleString()}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>Paid Days</Text>
          <Text style={styles.value}>{item.paidDays} / {item.paidDays + item.unpaidDays}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>EPF</Text>
          <Text style={styles.deduction}>-₹{item.epf.toLocaleString()}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>ESIC</Text>
          <Text style={styles.deduction}>-₹{item.esic.toLocaleString()}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>Tax</Text>
          <Text style={styles.deduction}>-₹{item.tax.toLocaleString()}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>Other Deductions</Text>
          <Text style={styles.deduction}>
            -₹{Math.max(0, item.deductions - item.epf - item.esic - item.tax).toLocaleString()}
          </Text>
        </View>
        <View style={[styles.row, styles.netRow]}>
          <Text style={styles.netLabel}>Net Pay</Text>
          <Text style={styles.netValue}>₹{item.netPay.toLocaleString()}</Text>
        </View>
      </View>

      {item.status !== 'DRAFT' && (
        <TouchableOpacity style={styles.downloadBtn} onPress={() => downloadPayslip(item.id)}>
          <Text style={styles.downloadText}>📄 Download Payslip</Text>
        </TouchableOpacity>
      )}
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>My Payroll</Text>
        <TouchableOpacity style={styles.advanceBtn} onPress={() => setModalVisible(true)}>
          <Text style={styles.advanceBtnText}>+ Advance</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={records}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ListEmptyComponent={
          <Text style={styles.empty}>No payroll records yet.{'\n'}Ask your admin to generate payroll.</Text>
        }
      />

      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Request Salary Advance</Text>

            <Text style={styles.label}>Amount (₹)</Text>
            <TextInput
              style={styles.input}
              value={amount}
              onChangeText={setAmount}
              placeholder="5000"
              keyboardType="numeric"
            />

            <Text style={styles.label}>Reason (optional)</Text>
            <TextInput
              style={[styles.input, { height: 60 }]}
              value={reason}
              onChangeText={setReason}
              placeholder="Enter reason..."
              multiline
            />

            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.secondaryBtn} onPress={() => setModalVisible(false)}>
                <Text style={styles.secondaryBtnText}>Close</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={handleAdvance}
                disabled={submitting}
              >
                <Text style={styles.primaryBtnText}>
                  {submitting ? 'Submitting...' : 'Submit'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
    paddingTop: 50,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginHorizontal: 16,
    marginBottom: 16,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#202124',
  },
  advanceBtn: {
    backgroundColor: '#1a73e8',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  advanceBtnText: {
    color: '#fff',
    fontWeight: '600',
  },
  list: {
    paddingHorizontal: 16,
    paddingBottom: 20,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f3f4',
  },
  period: {
    fontSize: 16,
    fontWeight: '600',
    color: '#202124',
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  cardBody: {
    gap: 8,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    fontSize: 14,
    color: '#5f6368',
  },
  value: {
    fontSize: 14,
    fontWeight: '500',
    color: '#202124',
  },
  deduction: {
    fontSize: 14,
    fontWeight: '500',
    color: '#ea4335',
  },
  netRow: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f1f3f4',
  },
  netLabel: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#202124',
  },
  netValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#34a853',
  },
  downloadBtn: {
    marginTop: 12,
    padding: 10,
    backgroundColor: '#e8f0fe',
    borderRadius: 8,
    alignItems: 'center',
  },
  downloadText: {
    color: '#1a73e8',
    fontWeight: '500',
  },
  empty: {
    textAlign: 'center',
    color: '#5f6368',
    marginTop: 60,
    fontSize: 16,
    lineHeight: 24,
  },
  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 24,
    paddingBottom: 40,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#202124',
    marginBottom: 20,
  },
  input: {
    borderWidth: 1,
    borderColor: '#dadce0',
    borderRadius: 8,
    padding: 12,
    fontSize: 15,
    marginBottom: 12,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 16,
    gap: 12,
  },
  secondaryBtn: {
    flex: 1,
    padding: 14,
    borderRadius: 10,
    backgroundColor: '#f1f3f4',
    alignItems: 'center',
  },
  secondaryBtnText: {
    color: '#5f6368',
    fontWeight: '600',
  },
  primaryBtn: {
    flex: 2,
    padding: 14,
    borderRadius: 10,
    backgroundColor: '#1a73e8',
    alignItems: 'center',
  },
  primaryBtnText: {
    color: '#fff',
    fontWeight: '600',
  },
});
