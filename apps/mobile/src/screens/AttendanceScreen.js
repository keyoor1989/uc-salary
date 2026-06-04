import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Image,
  ActivityIndicator,
} from 'react-native';
import * as Location from 'expo-location';
import { CameraView, useCameraPermissions } from 'expo-camera';
import api from '../api/client';

export default function AttendanceScreen({ navigation }) {
  const [permission, requestPermission] = useCameraPermissions();
  const [location, setLocation] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [mode, setMode] = useState('idle'); // idle, camera, preview, done
  const [photo, setPhoto] = useState(null);
  const [todayStatus, setTodayStatus] = useState(null);
  const [activeBreak, setActiveBreak] = useState(null);
  const [breakLoading, setBreakLoading] = useState(false);
  const cameraRef = useRef(null);

  useEffect(() => {
    requestPermission();
    getLocation();
    fetchTodayStatus();
    fetchTodayBreak();
  }, []);

  const getLocation = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Denied', 'Location permission is required for attendance.');
      return;
    }
    const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
    setLocation({
      lat: loc.coords.latitude,
      lng: loc.coords.longitude,
      accuracy: loc.coords.accuracy,
    });
  };

  const fetchTodayStatus = async () => {
    try {
      const res = await api.get('/attendance/today');
      setTodayStatus(res.data.data);
    } catch (e) {
      setTodayStatus(null);
    }
  };

  const fetchTodayBreak = async () => {
    try {
      const res = await api.get('/breaks/today');
      setActiveBreak(res.data.data);
    } catch (e) {
      setActiveBreak(null);
    }
  };

  const startBreak = async () => {
    setBreakLoading(true);
    try {
      await api.post('/breaks/start');
      Alert.alert('Success', 'Break started');
      fetchTodayBreak();
    } catch (error) {
      Alert.alert('Error', error.response?.data?.message || 'Failed to start break');
    } finally {
      setBreakLoading(false);
    }
  };

  const endBreak = async () => {
    if (!activeBreak) return;
    setBreakLoading(true);
    try {
      await api.post(`/breaks/${activeBreak.id}/end`);
      Alert.alert('Success', 'Break ended');
      setActiveBreak(null);
      fetchTodayBreak();
    } catch (error) {
      Alert.alert('Error', error.response?.data?.message || 'Failed to end break');
    } finally {
      setBreakLoading(false);
    }
  };

  const takePicture = async () => {
    if (!cameraRef.current) return;
    try {
      const photoData = await cameraRef.current.takePictureAsync({
        quality: 0.7,
        base64: false,
      });
      setPhoto(photoData);
      setMode('preview');
    } catch (e) {
      Alert.alert('Error', 'Failed to capture photo');
    }
  };

  const submitAttendance = async (type) => {
    if (!location) {
      Alert.alert('Error', 'Location not available. Please wait or try again.');
      return;
    }

    setIsLoading(true);
    try {
      const formData = new FormData();
      formData.append('lat', location.lat);
      formData.append('lng', location.lng);

      if (photo) {
        formData.append('selfie', {
          uri: photo.uri,
          name: 'selfie.jpg',
          type: 'image/jpeg',
        });
      }

      const endpoint = type === 'in' ? '/attendance/clock-in' : '/attendance/clock-out';
      const res = await api.post(endpoint, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      Alert.alert('Success', `${type === 'in' ? 'Clock In' : 'Clock Out'} recorded!`);
      setMode('done');
      setPhoto(null);
      fetchTodayStatus();
    } catch (error) {
      const msg = error.response?.data?.message || 'Failed to record attendance';
      Alert.alert('Error', msg);
    } finally {
      setIsLoading(false);
    }
  };

  const formatTime = (dateStr) => {
    if (!dateStr) return '--:--';
    const d = new Date(dateStr);
    return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  };

  if (mode === 'camera') {
    return (
      <View style={styles.cameraContainer}>
        <CameraView style={styles.camera} ref={cameraRef} facing="front" />
        <View style={styles.cameraOverlay} pointerEvents="box-none">
          <Text style={styles.cameraHint}>Position your face in the frame</Text>
          <TouchableOpacity style={styles.captureBtn} onPress={takePicture}>
            <View style={styles.captureInner} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.cancelBtn} onPress={() => setMode('idle')}>
            <Text style={styles.cancelText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  if (mode === 'preview' && photo) {
    return (
      <View style={styles.container}>
        <Image source={{ uri: photo.uri }} style={styles.previewImage} />
        <View style={styles.previewActions}>
          <TouchableOpacity style={styles.retakeBtn} onPress={() => setMode('camera')}>
            <Text style={styles.retakeText}>Retake</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.confirmBtn}
            onPress={() => submitAttendance(todayStatus ? 'out' : 'in')}
            disabled={isLoading}
          >
            {isLoading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.confirmText}>
                {todayStatus ? 'Confirm Clock Out' : 'Confirm Clock In'}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Mark Attendance</Text>

      {/* Location Status */}
      <View style={styles.infoCard}>
        <Text style={styles.infoLabel}>📍 Location</Text>
        {location ? (
          <Text style={styles.infoValue}>
            Lat: {location.lat.toFixed(4)}, Lng: {location.lng.toFixed(4)}
            {'\n'}Accuracy: {Math.round(location.accuracy)}m
          </Text>
        ) : (
          <ActivityIndicator size="small" color="#1a73e8" />
        )}
      </View>

      {/* Today's Status */}
      <View style={styles.infoCard}>
        <Text style={styles.infoLabel}>📋 Today's Record</Text>
        {todayStatus ? (
          <View>
            <Text style={styles.infoValue}>Clock In: {formatTime(todayStatus.clockIn)}</Text>
            {todayStatus.clockOut && (
              <Text style={styles.infoValue}>
                Clock Out: {formatTime(todayStatus.clockOut)}
              </Text>
            )}
            {!todayStatus.clockOut && (
              <Text style={styles.pendingText}>You are currently clocked in</Text>
            )}
          </View>
        ) : (
          <Text style={styles.infoValue}>No attendance recorded today</Text>
        )}
      </View>

      {/* Break Status */}
      {todayStatus && !todayStatus.clockOut && (
        <View style={[styles.infoCard, { backgroundColor: activeBreak ? '#fef7e0' : '#fff' }]}>
          <Text style={styles.infoLabel}>☕ Break</Text>
          {activeBreak ? (
            <View>
              <Text style={styles.infoValue}>
                Break started at: {formatTime(activeBreak.startTime)}
              </Text>
              <TouchableOpacity
                style={[styles.actionBtn, styles.clockOutBtn, { marginTop: 10 }]}
                onPress={endBreak}
                disabled={breakLoading}
              >
                {breakLoading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.actionBtnText}>End Break</Text>
                )}
              </TouchableOpacity>
            </View>
          ) : (
            <View>
              <Text style={styles.infoValue}>No active break</Text>
              <TouchableOpacity
                style={[styles.actionBtn, styles.clockInBtn, { marginTop: 10 }]}
                onPress={startBreak}
                disabled={breakLoading}
              >
                {breakLoading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.actionBtnText}>Start Break</Text>
                )}
              </TouchableOpacity>
            </View>
          )}
        </View>
      )}

      {/* Method Selection */}
      {(!todayStatus || !todayStatus.clockOut) && (
        <>
          <Text style={styles.methodLabel}>Choose attendance method:</Text>
          <View style={styles.methodRow}>
            <TouchableOpacity
              style={[styles.methodBtn, styles.methodBtnPrimary]}
              onPress={() => setMode('camera')}
              disabled={isLoading || !location}
            >
              <Text style={styles.methodBtnText}>📷 GPS + Selfie</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.methodBtn, styles.methodBtnSecondary]}
              onPress={() => navigation.navigate('QrScan')}
            >
              <Text style={styles.methodBtnTextSecondary}>📱 QR Scan</Text>
            </TouchableOpacity>
          </View>
          <TouchableOpacity
            style={[styles.methodBtn, styles.methodBtnTertiary]}
            onPress={() => navigation.navigate('FaceEnroll')}
          >
            <Text style={styles.methodBtnTextTertiary}>👤 Face Recognition</Text>
          </TouchableOpacity>
        </>
      )}

      {todayStatus?.clockOut && (
        <View style={styles.doneCard}>
          <Text style={styles.doneText}>✅ Attendance complete for today</Text>
          <Text style={styles.doneSubtext}>
            Total hours: {todayStatus.workHours?.toFixed(2)}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
    padding: 20,
    paddingTop: 50,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#202124',
    marginBottom: 20,
  },
  infoCard: {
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
  infoLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#5f6368',
    marginBottom: 6,
  },
  infoValue: {
    fontSize: 15,
    color: '#202124',
    lineHeight: 22,
  },
  pendingText: {
    fontSize: 14,
    color: '#34a853',
    marginTop: 4,
    fontWeight: '500',
  },
  actionBtn: {
    padding: 18,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 16,
  },
  clockInBtn: {
    backgroundColor: '#1a73e8',
  },
  clockOutBtn: {
    backgroundColor: '#ea4335',
  },
  actionBtnText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },
  doneCard: {
    backgroundColor: '#e6f4ea',
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
    marginTop: 20,
  },
  doneText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#34a853',
  },
  doneSubtext: {
    fontSize: 14,
    color: '#5f6368',
    marginTop: 4,
  },
  methodLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#5f6368',
    marginBottom: 10,
  },
  methodRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 10,
  },
  methodBtn: {
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  methodBtnPrimary: {
    flex: 1,
    backgroundColor: '#1a73e8',
  },
  methodBtnSecondary: {
    flex: 1,
    backgroundColor: '#e8f0fe',
    borderWidth: 1,
    borderColor: '#1a73e8',
  },
  methodBtnTertiary: {
    backgroundColor: '#fef7e0',
    borderWidth: 1,
    borderColor: '#f9ab00',
  },
  methodBtnText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  methodBtnTextSecondary: {
    color: '#1a73e8',
    fontSize: 14,
    fontWeight: '600',
  },
  methodBtnTextTertiary: {
    color: '#f9ab00',
    fontSize: 14,
    fontWeight: '600',
  },
  // Camera
  cameraContainer: {
    flex: 1,
    position: 'relative',
  },
  camera: {
    flex: 1,
  },
  cameraOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'transparent',
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingBottom: 40,
  },
  cameraHint: {
    color: '#fff',
    fontSize: 16,
    marginBottom: 30,
    backgroundColor: 'rgba(0,0,0,0.5)',
    padding: 10,
    borderRadius: 8,
  },
  captureBtn: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  captureInner: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#fff',
    borderWidth: 3,
    borderColor: '#1a73e8',
  },
  cancelBtn: {
    padding: 12,
  },
  cancelText: {
    color: '#fff',
    fontSize: 16,
  },
  // Preview
  previewImage: {
    flex: 1,
    resizeMode: 'cover',
    marginBottom: 20,
  },
  previewActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 30,
    gap: 12,
  },
  retakeBtn: {
    flex: 1,
    padding: 16,
    borderRadius: 10,
    backgroundColor: '#e8eaed',
    alignItems: 'center',
  },
  retakeText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#5f6368',
  },
  confirmBtn: {
    flex: 2,
    padding: 16,
    borderRadius: 10,
    backgroundColor: '#1a73e8',
    alignItems: 'center',
  },
  confirmText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
});
