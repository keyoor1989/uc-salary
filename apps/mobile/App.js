import React, { useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useAuthStore } from './src/store/authStore';
import LoginScreen from './src/screens/LoginScreen';
import RegisterScreen from './src/screens/RegisterScreen';
import DashboardScreen from './src/screens/DashboardScreen';
import AttendanceScreen from './src/screens/AttendanceScreen';
import MyAttendanceScreen from './src/screens/MyAttendanceScreen';
import TeamScreen from './src/screens/TeamScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import LeaveScreen from './src/screens/LeaveScreen';
import PayrollScreen from './src/screens/PayrollScreen';
import QrScanScreen from './src/screens/QrScanScreen';
import FaceEnrollScreen from './src/screens/FaceEnrollScreen';
import HolidayListScreen from './src/screens/HolidayListScreen';
import NotesScreen from './src/screens/NotesScreen';
import EmployeeProfileScreen from './src/screens/EmployeeProfileScreen';

const Stack = createNativeStackNavigator();

function AuthStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="Register" component={RegisterScreen} />
    </Stack.Navigator>
  );
}

function AppStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Dashboard" component={DashboardScreen} />
      <Stack.Screen name="Attendance" component={AttendanceScreen} />
      <Stack.Screen name="MyAttendance" component={MyAttendanceScreen} />
      <Stack.Screen name="Team" component={TeamScreen} />
      <Stack.Screen name="Profile" component={ProfileScreen} />
      <Stack.Screen name="Leaves" component={LeaveScreen} />
      <Stack.Screen name="Payroll" component={PayrollScreen} />
      <Stack.Screen name="QrScan" component={QrScanScreen} />
      <Stack.Screen name="FaceEnroll" component={FaceEnrollScreen} />
      <Stack.Screen name="HolidayList" component={HolidayListScreen} />
      <Stack.Screen name="Notes" component={NotesScreen} />
      <Stack.Screen name="EmployeeProfile" component={EmployeeProfileScreen} />
    </Stack.Navigator>
  );
}

export default function App() {
  const { user, isCheckingAuth, init } = useAuthStore();

  useEffect(() => {
    init();
  }, []);

  if (isCheckingAuth) {
    return null; // Could add a splash screen here
  }

  return (
    <SafeAreaProvider>
      <NavigationContainer>
        <StatusBar style="auto" />
        {user ? <AppStack /> : <AuthStack />}
      </NavigationContainer>
    </SafeAreaProvider>
  );
}
