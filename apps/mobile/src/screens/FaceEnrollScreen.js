import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import api from '../api/client';

export default function FaceEnrollScreen({ navigation }) {
  const [permission, requestPermission] = useCameraPermissions();
  const [mode, setMode] = useState('camera'); // camera, preview
  const [photo, setPhoto] = useState(null);
  const [loading, setLoading] = useState(false);
  const [enrolled, setEnrolled] = useState(false);
  const cameraRef = useRef(null);

  useEffect(() => {
    requestPermission();
    checkEnrollment();
  }, []);

  const checkEnrollment = async () => {
    try {
      const res = await api.get('/face/my');
      if (res.data.data) setEnrolled(true);
    } catch (e) {
      // Not enrolled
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

  const handleEnroll = async () => {
    if (!photo) return;
    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('selfie', {
        uri: photo.uri,
        name: 'face.jpg',
        type: 'image/jpeg',
      });

      await api.post('/face/enroll', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      Alert.alert('Success', 'Face enrolled successfully! You can now use face recognition for attendance.');
      setEnrolled(true);
      setMode('camera');
      setPhoto(null);
    } catch (error) {
      Alert.alert('Error', error.response?.data?.message || 'Enrollment failed');
    } finally {
      setLoading(false);
    }
  };

  if (!permission?.granted) {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>Camera Permission Required</Text>
        <TouchableOpacity style={styles.btn} onPress={requestPermission}>
          <Text style={styles.btnText}>Grant Permission</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (mode === 'preview' && photo) {
    return (
      <View style={styles.container}>
        <Text style={styles.headerTitle}>Confirm Face Enrollment</Text>
        <View style={styles.previewContainer}>
          <View style={styles.faceOutline} />
        </View>
        <View style={styles.previewActions}>
          <TouchableOpacity style={styles.secondaryBtn} onPress={() => setMode('camera')}>
            <Text style={styles.secondaryBtnText}>Retake</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.primaryBtn} onPress={handleEnroll} disabled={loading}>
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryBtnText}>Enroll Face</Text>}
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.headerTitle}>
        {enrolled ? 'Re-enroll Face' : 'Enroll Your Face'}
      </Text>
      <Text style={styles.subtitle}>
        Position your face within the frame and tap capture
      </Text>

      <View style={styles.cameraFrame}>
        <CameraView style={styles.camera} ref={cameraRef} facing="front" />
        <View style={styles.cameraOverlay} pointerEvents="box-none">
          <View style={styles.faceOutline} />
          <Text style={styles.cameraHint}>Keep your face centered</Text>
          <TouchableOpacity style={styles.captureBtn} onPress={takePicture}>
            <View style={styles.captureInner} />
          </TouchableOpacity>
        </View>
      </View>

      {enrolled && (
        <View style={styles.enrolledBadge}>
          <Text style={styles.enrolledText}>✅ Face already enrolled</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
    paddingTop: 50,
  },
  headerTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 20,
    paddingHorizontal: 20,
  },
  cameraFrame: {
    flex: 1,
    marginHorizontal: 20,
    borderRadius: 20,
    overflow: 'hidden',
    position: 'relative',
  },
  camera: {
    flex: 1,
  },
  cameraOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  faceOutline: {
    width: 200,
    height: 250,
    borderRadius: 100,
    borderWidth: 3,
    borderColor: '#1a73e8',
    position: 'absolute',
  },
  cameraHint: {
    color: '#fff',
    fontSize: 14,
    marginBottom: 30,
    backgroundColor: 'rgba(0,0,0,0.5)',
    padding: 8,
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
  enrolledBadge: {
    backgroundColor: 'rgba(52,168,83,0.2)',
    margin: 20,
    padding: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  enrolledText: {
    color: '#34a853',
    fontSize: 14,
    fontWeight: '600',
  },
  previewContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  previewActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 30,
    gap: 12,
  },
  secondaryBtn: {
    flex: 1,
    padding: 16,
    borderRadius: 10,
    backgroundColor: '#e8eaed',
    alignItems: 'center',
  },
  secondaryBtnText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#5f6368',
  },
  primaryBtn: {
    flex: 2,
    padding: 16,
    borderRadius: 10,
    backgroundColor: '#1a73e8',
    alignItems: 'center',
  },
  primaryBtnText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  title: {
    color: '#fff',
    fontSize: 20,
    textAlign: 'center',
    marginTop: 100,
  },
  btn: {
    backgroundColor: '#1a73e8',
    margin: 20,
    padding: 16,
    borderRadius: 10,
    alignItems: 'center',
  },
  btnText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
