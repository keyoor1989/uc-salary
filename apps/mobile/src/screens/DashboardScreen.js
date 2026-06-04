import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Location from 'expo-location';
import api from '../api/client';
import { BottomTabs, CompanyHeader, colors } from '../components/MobileShell';

const todayLabel = () => new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'long' });
const timeLabel = (value) => {
  if (!value) return '--';
  return new Date(value).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
};

export default function DashboardScreen({ navigation }) {
  const cameraRef = useRef(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [location, setLocation] = useState(null);
  const [attendance, setAttendance] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    requestPermission();
    fetchToday();
    getLocation();
  }, []);

  const fetchToday = async () => {
    try {
      const res = await api.get('/attendance/today');
      setAttendance(res.data.data);
    } catch {
      setAttendance(null);
    }
  };

  const getLocation = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') return;
    const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
    setLocation({ lat: loc.coords.latitude, lng: loc.coords.longitude });
  };

  const punchType = attendance && !attendance.clockOut ? 'out' : 'in';
  const statusText = attendance ? 'Present' : 'Not Marked';

  const punch = async () => {
    if (!location) {
      Alert.alert('Location required', 'Please wait for location and try again.');
      getLocation();
      return;
    }

    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('lat', location.lat);
      formData.append('lng', location.lng);

      if (cameraRef.current && permission?.granted) {
        const photo = await cameraRef.current.takePictureAsync({ quality: 0.65, base64: false, skipProcessing: true });
        formData.append('selfie', {
          uri: photo.uri,
          name: 'selfie.jpg',
          type: 'image/jpeg',
        });
      }

      await api.post(punchType === 'in' ? '/attendance/clock-in' : '/attendance/clock-out', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      await fetchToday();
      Alert.alert('Success', punchType === 'in' ? 'Punch in recorded' : 'Punch out recorded');
    } catch (error) {
      Alert.alert('Attendance Error', error.response?.data?.message || 'Unable to mark attendance');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <CompanyHeader navigation={navigation} statusText={{ date: todayLabel(), status: statusText }} />

      <View style={styles.cameraArea}>
        {permission?.granted ? (
          <CameraView ref={cameraRef} style={styles.camera} facing="front" />
        ) : (
          <View style={styles.cameraFallback}>
            <Text style={styles.cameraFallbackText}>Camera permission required</Text>
          </View>
        )}
        <View style={styles.dimOverlay} pointerEvents="none" />
        <View style={styles.faceCircle} pointerEvents="none" />
      </View>

      <View style={styles.statusCard}>
        <View>
          <Text style={styles.statusLabel}>Today's record</Text>
          <Text style={styles.statusValue}>
            In {timeLabel(attendance?.clockIn)}  |  Out {timeLabel(attendance?.clockOut)}
          </Text>
        </View>
        <Text style={[styles.badge, attendance?.clockOut && styles.badgeDone]}>
          {attendance?.clockOut ? 'Done' : attendance ? 'Active' : 'New'}
        </Text>
      </View>

      <View style={styles.actionBar}>
        <TouchableOpacity
          style={[styles.punchButton, punchType === 'out' && styles.punchOutButton]}
          onPress={punch}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.punchText}>{punchType === 'in' ? 'Punch In' : 'Punch Out'}</Text>
          )}
        </TouchableOpacity>
      </View>

      <BottomTabs navigation={navigation} active="Dashboard" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  cameraArea: {
    flex: 1,
    minHeight: 260,
    backgroundColor: '#111',
    position: 'relative',
    overflow: 'hidden',
  },
  camera: {
    flex: 1,
  },
  cameraFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2f3f3d',
  },
  cameraFallbackText: {
    color: '#fff',
    fontSize: 16,
  },
  dimOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.38)',
  },
  faceCircle: {
    position: 'absolute',
    top: '15%',
    alignSelf: 'center',
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: 'rgba(255,255,255,0.42)',
  },
  statusCard: {
    minHeight: 68,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: '#fff',
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusLabel: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '800',
    marginBottom: 4,
  },
  statusValue: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '800',
  },
  badge: {
    marginLeft: 'auto',
    overflow: 'hidden',
    borderRadius: 13,
    backgroundColor: colors.amber,
    color: '#fff',
    paddingHorizontal: 10,
    paddingVertical: 5,
    fontSize: 12,
    fontWeight: '900',
  },
  badgeDone: {
    backgroundColor: colors.green,
  },
  actionBar: {
    backgroundColor: '#1b1b1b',
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  punchButton: {
    height: 52,
    borderRadius: 6,
    backgroundColor: colors.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  punchOutButton: {
    backgroundColor: colors.red,
  },
  punchText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '800',
  },
});
