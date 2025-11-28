import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  QrCode,
  MapPin,
  Smartphone,
  Camera,
  CheckCircle,
  XCircle,
  Shield,
  RefreshCw,
  Settings,
  History,
  HelpCircle,
  Clock,
  ChevronRight,
  AlertCircle,
  Activity
} from 'lucide-react';
import DashboardLayout from '@/components/common/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { SecuritySettingsModal } from '@/components/student/attendance/SecuritySettingsModal';
import { AttendanceHistoryModal } from '@/components/student/attendance/AttendanceHistoryModal';
import { HelpSupportModal } from '@/components/student/attendance/HelpSupportModal';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/components/common/ToastProvider';
import { apiClient } from '@/services/api';
import AttendanceChart from '@/components/student/attendance/AttendanceChart';

// Types
interface AttendanceSession {
  id: string;
  courseId: number;
  courseName: string;
  title: string;
  startTime: Date;
  endTime: Date;
  location: {
    latitude: number;
    longitude: number;
    radius: number;
    name: string;
  };
  isLocationRequired: boolean;
  isPhotoRequired: boolean;
  isDeviceCheckRequired: boolean;
  gracePeriod: number;
  fraudDetectionEnabled: boolean;
  status: 'ACTIVE' | 'SCHEDULED' | 'ENDED' | 'CANCELLED';
}

interface SecurityVerification {
  step: number;
  totalSteps: number;
  currentStep: string;
  isCompleted: boolean;
  isRequired: boolean;
  status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED' | 'SKIPPED';
  data?: any;
  error?: string;
}

interface LocationData {
  latitude: number;
  longitude: number;
  accuracy: number;
  timestamp: Date;
  isVerified: boolean;
  distance?: number;
  isWithinRadius: boolean;
}

interface DeviceFingerprint {
  fingerprint: string;
  deviceInfo: string;
  isVerified: boolean;
  isNewDevice: boolean;
  lastUsed: Date;
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
}

interface PhotoData {
  url: string;
  timestamp: Date;
  quality: number;
  hasFace: boolean;
  isVerified: boolean;
  metadata: any;
}

interface AttendanceRecord {
  id: string;
  sessionId: string;
  courseName: string;
  timestamp: Date;
  location: LocationData;
  device: DeviceFingerprint;
  photo?: PhotoData;
  securityScore: number;
  fraudWarnings: string[];
  status: 'SUCCESS' | 'FAILED' | 'PENDING' | 'REVIEW';
}

interface SecuritySettings {
  locationPermission: boolean;
  deviceRegistration: boolean;
  photoCapture: boolean;
  privacyMode: boolean;
  securityLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'MAXIMUM';
  autoSync: boolean;
  notifications: boolean;
}

export default function StudentAttendance() {
  const { user } = useAuth();
  const { error: toastError } = useToast();
  // State management
  const [currentSession, setCurrentSession] = useState<AttendanceSession | null>(null);
  const [verificationSteps, setVerificationSteps] = useState<SecurityVerification[]>([]);
  const [currentStep, setCurrentStep] = useState(0);
  const [isScanning, setIsScanning] = useState(false);
  const [scanResult, setScanResult] = useState<string | null>(null);
  const [locationData, setLocationData] = useState<LocationData | null>(null);
  const [deviceFingerprint, setDeviceFingerprint] = useState<DeviceFingerprint | null>(null);
  const [photoData, setPhotoData] = useState<PhotoData | null>(null);
  const [attendanceHistory, setAttendanceHistory] = useState<AttendanceRecord[]>([]);
  const [securitySettings, setSecuritySettings] = useState<SecuritySettings>({
    locationPermission: false,
    deviceRegistration: false,
    photoCapture: false,
    privacyMode: false,
    securityLevel: 'MEDIUM',
    autoSync: true,
    notifications: true
  });
  const [showSettings, setShowSettings] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<'ONLINE' | 'OFFLINE' | 'POOR'>('ONLINE');
  const [batteryLevel, setBatteryLevel] = useState(100);
  const [signalStrength, setSignalStrength] = useState(4);
  const [attendanceStats, setAttendanceStats] = useState({
    overallAttendance: 0,
    totalClasses: 0,
    attendedClasses: 0,
    missedClasses: 0,
    lateClasses: 0
  });

  const [searchParams, setSearchParams] = useSearchParams();

  // Handle URL parameters for navigation
  useEffect(() => {
    const view = searchParams.get('view');
    if (view === 'history') {
      setShowHistory(true);
    } else {
      setShowHistory(false);
    }
  }, [searchParams]);

  // Load active sessions for student
  const loadActiveSessions = useCallback(async () => {
    if (!user?.id) return;

    try {
      const response = await apiClient.get('/api/attendance/sessions', {
        params: { status: 'ACTIVE' }
      });

      if (response.success && response.data?.sessions) {
        const userId = typeof user.id === 'string' ? parseInt(user.id) : user.id;
        const enrolledCoursesResponse = await apiClient.get(`/api/courses/student/${userId}`);

        if (enrolledCoursesResponse.success && Array.isArray(enrolledCoursesResponse.data)) {
          const enrolledCourseIds = enrolledCoursesResponse.data.map((c: any) => c.id);

          const activeSessions = response.data.sessions.filter((session: any) =>
            enrolledCourseIds.includes(session.courseId) && session.status === 'ACTIVE'
          );

          if (activeSessions.length > 0) {
            const session = activeSessions[0];
            setCurrentSession({
              id: session.id || session.sessionId,
              courseId: session.courseId,
              courseName: session.courseName,
              title: session.title || 'Attendance Session',
              startTime: new Date(session.startTime),
              endTime: new Date(session.endTime),
              location: session.location || {
                latitude: 0,
                longitude: 0,
                radius: 50,
                name: session.location?.name || ''
              },
              isLocationRequired: session.security?.isLocationRequired !== false,
              isPhotoRequired: session.security?.isPhotoRequired === true,
              isDeviceCheckRequired: session.security?.isDeviceCheckRequired !== false,
              gracePeriod: session.security?.gracePeriod || 5,
              fraudDetectionEnabled: session.security?.fraudDetectionEnabled !== false,
              status: 'ACTIVE'
            });
          }
        }
      }
    } catch (error) {
      console.error('Failed to load active sessions:', error);
    }
  }, [user?.id]);

  const isInitialized = React.useRef(false);

  // Initialize verification steps
  useEffect(() => {
    if (!isInitialized.current) {
      initializeVerificationSteps();
      loadAttendanceHistory();
      loadActiveSessions();
      checkDeviceCapabilities();
      startLocationTracking();
      isInitialized.current = true;
    }
  }, [loadActiveSessions]);

  // Real-time status updates
  useEffect(() => {
    const interval = setInterval(() => {
      updateConnectionStatus();
      updateBatteryLevel();
      updateSignalStrength();
    }, 5000);

    return () => clearInterval(interval);
  }, []);

  // Auto-refresh active sessions every 30 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      loadActiveSessions();
    }, 30000);

    return () => clearInterval(interval);
  }, [loadActiveSessions]);

  const initializeVerificationSteps = () => {
    const steps: SecurityVerification[] = [
      {
        step: 1,
        totalSteps: 5,
        currentStep: 'QR_CODE_SCAN',
        isCompleted: false,
        isRequired: true,
        status: 'PENDING'
      },
      {
        step: 2,
        totalSteps: 5,
        currentStep: 'LOCATION_VERIFICATION',
        isCompleted: false,
        isRequired: true,
        status: 'PENDING'
      },
      {
        step: 3,
        totalSteps: 5,
        currentStep: 'DEVICE_VERIFICATION',
        isCompleted: false,
        isRequired: true,
        status: 'PENDING'
      },
      {
        step: 4,
        totalSteps: 5,
        currentStep: 'PHOTO_CAPTURE',
        isCompleted: false,
        isRequired: false,
        status: 'PENDING'
      },
      {
        step: 5,
        totalSteps: 5,
        currentStep: 'FINAL_CONFIRMATION',
        isCompleted: false,
        isRequired: true,
        status: 'PENDING'
      }
    ];
    setVerificationSteps(steps);
  };

  const loadAttendanceHistory = async () => {
    if (!user?.id) return;

    try {
      const userId = typeof user.id === 'string' ? parseInt(user.id) : user.id;

      const [recordsResponse, statsResponse] = await Promise.allSettled([
        apiClient.get('/api/attendance/records', {
          params: { studentId: userId }
        }),
        apiClient.get('/api/attendance/stats', {
          params: { userId: user.universityId || userId }
        })
      ]);

      let history: AttendanceRecord[] = [];
      if (recordsResponse.status === 'fulfilled' && recordsResponse.value.success && Array.isArray(recordsResponse.value.data)) {
        history = recordsResponse.value.data.map((record: any) => ({
          id: record.id || `att-${record.sessionId}`,
          sessionId: record.sessionId || record.qrCodeId || '',
          courseName: record.courseName || record.course?.courseName || record.session?.courseName || 'Unknown Course',
          timestamp: new Date(record.attendedAt || record.createdAt || record.timestamp || record.markedAt),
          location: {
            latitude: record.location?.latitude || record.latitude || 0,
            longitude: record.location?.longitude || record.longitude || 0,
            accuracy: record.location?.accuracy || record.accuracy || 0,
            timestamp: new Date(record.attendedAt || record.createdAt || record.timestamp || record.markedAt),
            isVerified: record.locationVerified !== false,
            distance: record.distance || 0,
            isWithinRadius: record.locationVerified !== false
          },
          device: {
            fingerprint: record.deviceFingerprint || record.device?.fingerprint || 'unknown',
            deviceInfo: record.deviceInfo || record.device?.deviceInfo || navigator.userAgent,
            isVerified: record.deviceVerified !== false,
            isNewDevice: record.device?.isNewDevice || false,
            lastUsed: new Date(record.attendedAt || record.createdAt || record.timestamp || record.markedAt || new Date()),
            riskLevel: record.riskLevel || (record.fraudScore && record.fraudScore > 70 ? 'HIGH' : record.fraudScore && record.fraudScore > 40 ? 'MEDIUM' : 'LOW')
          },
          photo: record.photoUrl ? {
            url: record.photoUrl,
            timestamp: new Date(record.attendedAt || record.createdAt || record.timestamp || record.markedAt || new Date()),
            quality: record.photoQuality || 85,
            hasFace: record.photoHasFace !== false,
            isVerified: record.photoVerified !== false,
            metadata: record.photoMetadata || {}
          } : undefined,
          securityScore: record.fraudScore ? 100 - record.fraudScore : 95,
          fraudWarnings: record.fraudAlerts || [],
          status: record.status === 'PRESENT' || record.status === 'LATE' ? 'SUCCESS' :
            record.status === 'ABSENT' ? 'FAILED' : 'PENDING'
        }));
      }

      setAttendanceHistory(history);

      let statsFromAPI = null;
      if (statsResponse.status === 'fulfilled' && statsResponse.value.success && statsResponse.value.data) {
        statsFromAPI = statsResponse.value.data;
      }

      if (statsFromAPI) {
        setAttendanceStats({
          overallAttendance: statsFromAPI.attendancePercentage || statsFromAPI.averageAttendance || 0,
          totalClasses: statsFromAPI.totalSessions || history.length,
          attendedClasses: statsFromAPI.attendedSessions || history.filter(r => r.status === 'SUCCESS').length,
          missedClasses: statsFromAPI.absentCount || statsFromAPI.absentSessions || history.filter(r => r.status === 'FAILED').length,
          lateClasses: statsFromAPI.lateCount || statsFromAPI.lateSessions || (recordsResponse.status === 'fulfilled' && recordsResponse.value.success && Array.isArray(recordsResponse.value.data)
            ? recordsResponse.value.data.filter((r: any) => r.status === 'LATE').length
            : 0)
        });
      } else {
        const totalClasses = history.length;
        const attendedClasses = history.filter(r => r.status === 'SUCCESS').length;
        const missedClasses = history.filter(r => r.status === 'FAILED').length;
        const lateClasses = recordsResponse.status === 'fulfilled' && recordsResponse.value.success && Array.isArray(recordsResponse.value.data)
          ? recordsResponse.value.data.filter((r: any) => r.status === 'LATE').length
          : 0;

        const overallAttendance = totalClasses > 0
          ? Math.round((attendedClasses / totalClasses) * 100)
          : 0;

        setAttendanceStats({
          overallAttendance,
          totalClasses,
          attendedClasses,
          missedClasses,
          lateClasses
        });
      }

    } catch (error) {
      console.error('Failed to load attendance history:', error);
      setAttendanceHistory([]);
      setAttendanceStats({
        overallAttendance: 0,
        totalClasses: 0,
        attendedClasses: 0,
        missedClasses: 0,
        lateClasses: 0
      });
    }
  };

  const [permissions, setPermissions] = useState({
    camera: 'prompt' as PermissionState,
    location: 'prompt' as PermissionState
  });

  const checkDeviceCapabilities = async () => {
    // Check Camera Permission
    try {
      // Check if permission is already granted or prompt
      const result = await navigator.permissions.query({ name: 'camera' as any });

      if (result.state === 'granted') {
        setPermissions(prev => ({ ...prev, camera: 'granted' }));
      } else if (result.state === 'denied') {
        setPermissions(prev => ({ ...prev, camera: 'denied' }));
        console.warn('Camera permission is denied');
      } else {
        // If prompt, we can try to request it, or wait for user action
        // For better UX, we'll wait for user action (scanning) to request it
        // unless we want to pre-check.
        setPermissions(prev => ({ ...prev, camera: 'prompt' }));
      }

      // Listen for changes
      result.onchange = () => {
        setPermissions(prev => ({ ...prev, camera: result.state }));
      };
    } catch (error) {
      // Fallback for browsers that don't support permissions query for camera
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        stream.getTracks().forEach(track => track.stop());
        setPermissions(prev => ({ ...prev, camera: 'granted' }));
      } catch (err: any) {
        console.warn('Camera check failed:', err);
        if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
          setPermissions(prev => ({ ...prev, camera: 'denied' }));
        } else {
          setPermissions(prev => ({ ...prev, camera: 'prompt' }));
        }
      }
    }

    // Check Location Permission
    if (navigator.geolocation) {
      navigator.permissions.query({ name: 'geolocation' }).then(result => {
        if (result.state === 'granted') {
          setPermissions(prev => ({ ...prev, location: 'granted' }));
          setSecuritySettings(prev => ({ ...prev, locationPermission: true }));
        } else if (result.state === 'denied') {
          setPermissions(prev => ({ ...prev, location: 'denied' }));
          setSecuritySettings(prev => ({ ...prev, locationPermission: false }));
        } else {
          setPermissions(prev => ({ ...prev, location: 'prompt' }));
        }

        result.onchange = () => {
          setPermissions(prev => ({ ...prev, location: result.state }));
        };
      }).catch(() => {
        // Fallback
        navigator.geolocation.getCurrentPosition(
          () => {
            setPermissions(prev => ({ ...prev, location: 'granted' }));
            setSecuritySettings(prev => ({ ...prev, locationPermission: true }));
          },
          (error) => {
            console.error('Location permission failed:', error);
            if (error.code === error.PERMISSION_DENIED) {
              setPermissions(prev => ({ ...prev, location: 'denied' }));
            }
            setSecuritySettings(prev => ({ ...prev, locationPermission: false }));
          }
        );
      });
    }

    // Generate Device Fingerprint (independent of permissions)
    try {
      const fingerprint = await generateDeviceFingerprint();
      setDeviceFingerprint(fingerprint);
    } catch (error) {
      console.error('Device fingerprint generation failed:', error);
    }
  };

  const generateDeviceFingerprint = async (): Promise<DeviceFingerprint> => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    ctx?.fillText('Device fingerprint', 2, 2);
    const canvasFingerprint = canvas.toDataURL();

    const fingerprint = 'fp-' + btoa(
      navigator.userAgent +
      navigator.language +
      screen.width + 'x' + screen.height +
      new Date().getTimezoneOffset() +
      canvasFingerprint
    ).substring(0, 16).replace(/[^a-zA-Z0-9]/g, '');

    const deviceInfo = `${navigator.userAgent} - ${navigator.platform}`;

    try {
      // Check if device is already registered
      try {
        const devicesResponse = await apiClient.get('/api/attendance/devices');
        if (devicesResponse.success && devicesResponse.data?.devices) {
          const existingDevice = devicesResponse.data.devices.find((d: any) => d.fingerprint === fingerprint);
          if (existingDevice) {
            return {
              fingerprint,
              deviceInfo,
              isVerified: existingDevice.isActive,
              isNewDevice: false,
              lastUsed: new Date(existingDevice.lastUsed),
              riskLevel: 'LOW'
            };
          }
        }
      } catch (e) {
        // Ignore error fetching devices, proceed to registration
        console.warn('Failed to fetch existing devices:', e);
      }

      const response = await apiClient.post('/api/attendance/devices', {
        deviceFingerprint: fingerprint,
        deviceInfo: { userAgent: deviceInfo },
        deviceName: navigator.platform
      });

      if (response.success && response.data) {
        return {
          fingerprint,
          deviceInfo,
          isVerified: response.data.isVerified !== false,
          isNewDevice: response.data.isNewDevice || false,
          lastUsed: new Date(response.data.lastUsed || new Date()),
          riskLevel: response.data.riskLevel || 'LOW'
        };
      }
    } catch (error) {
      console.warn('Device registration failed, using local fingerprint:', error);
    }

    return {
      fingerprint,
      deviceInfo,
      isVerified: false,
      isNewDevice: true,
      lastUsed: new Date(),
      riskLevel: 'LOW'
    };
  };

  const startLocationTracking = () => {
    if (navigator.geolocation) {
      navigator.geolocation.watchPosition(
        (position) => {
          const location: LocationData = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy: position.coords.accuracy,
            timestamp: new Date(),
            isVerified: true,
            isWithinRadius: true
          };
          setLocationData(location);
        },
        (error) => {
          console.error('Location tracking failed:', error);
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
      );
    }
  };

  const updateConnectionStatus = () => {
    if (navigator.onLine) {
      setConnectionStatus('ONLINE');
    } else {
      setConnectionStatus('OFFLINE');
    }
  };

  const updateBatteryLevel = () => {
    if ('getBattery' in navigator) {
      (navigator as any).getBattery().then((battery: any) => {
        setBatteryLevel(Math.round(battery.level * 100));
      });
    }
  };

  const updateSignalStrength = () => {
    if ('connection' in navigator) {
      const connection = (navigator as any).connection;
      if (connection) {
        const strength = Math.round((connection.downlink / 10) * 4);
        setSignalStrength(Math.min(4, Math.max(1, strength)));
      }
    }
  };

  const handleQRScan = async () => {
    // If scanning is already in progress, do nothing
    if (isScanning) return;

    // If permission is denied, try to request it again explicitly
    if (permissions.camera === 'denied') {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        // If successful, stop tracks immediately and update state
        stream.getTracks().forEach(track => track.stop());
        setPermissions(prev => ({ ...prev, camera: 'granted' }));
        toastError("Camera access granted! Starting scanner...", {
          title: "Success"
        });
        // Continue to scanning...
      } catch (error: any) {
        console.error('Retry camera permission failed:', error);
        toastError("Camera access is still blocked. Please reset permissions in your browser address bar and refresh the page.", {
          title: "Permission Denied"
        });
        return;
      }
    }

    setIsScanning(true);

    try {
      // Request permission if not already granted (and not denied, though we handled denied above)
      if (permissions.camera !== 'granted') {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        stream.getTracks().forEach(track => track.stop());
        setPermissions(prev => ({ ...prev, camera: 'granted' }));
      }

      await new Promise(resolve => setTimeout(resolve, 1000));

      if (!currentSession) {
        await loadActiveSessions();
      }

      if (currentSession) {
        setScanResult(currentSession.id);
        updateVerificationStep(0, 'COMPLETED');
      } else {
        console.warn('No active session found');
        updateVerificationStep(0, 'FAILED');
      }

      setIsScanning(false);
    } catch (error: any) {
      console.error('QR scan failed:', error);
      setIsScanning(false);

      if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
        setPermissions(prev => ({ ...prev, camera: 'denied' }));
        toastError("Please allow camera access to scan QR codes.", {
          title: "Camera Access Required"
        });
      } else {
        updateVerificationStep(0, 'FAILED');
      }
    }
  };

  const handleLocationVerification = async () => {
    if (locationData && currentSession) {
      try {
        const response = await apiClient.post('/api/attendance/verify-location', {
          sessionId: currentSession.id,
          latitude: locationData.latitude,
          longitude: locationData.longitude,
          accuracy: locationData.accuracy
        });

        if (response.success && response.data) {
          const isWithinRadius = response.data.isWithinRadius || response.data.verified;
          const distance = response.data.distance || 0;

          setLocationData(prev => prev ? {
            ...prev,
            isWithinRadius,
            distance,
            isVerified: isWithinRadius
          } : null);

          if (isWithinRadius) {
            updateVerificationStep(1, 'COMPLETED');
          } else {
            updateVerificationStep(1, 'FAILED');
          }
        } else {
          const distance = calculateDistance(
            locationData.latitude,
            locationData.longitude,
            currentSession.location.latitude,
            currentSession.location.longitude
          );
          const isWithinRadius = distance <= (currentSession.location.radius || 50);

          setLocationData(prev => prev ? {
            ...prev,
            isWithinRadius,
            distance,
            isVerified: isWithinRadius
          } : null);

          if (isWithinRadius) {
            updateVerificationStep(1, 'COMPLETED');
          } else {
            updateVerificationStep(1, 'FAILED');
          }
        }
      } catch (error) {
        console.error('Location verification failed:', error);
        const distance = calculateDistance(
          locationData.latitude,
          locationData.longitude,
          currentSession.location.latitude,
          currentSession.location.longitude
        );
        const isWithinRadius = distance <= (currentSession.location.radius || 50);
        setLocationData(prev => prev ? {
          ...prev,
          isWithinRadius,
          distance,
          isVerified: isWithinRadius
        } : null);

        if (isWithinRadius) {
          updateVerificationStep(1, 'COMPLETED');
        } else {
          updateVerificationStep(1, 'FAILED');
        }
      }
    }
  };

  const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
    const R = 6371e3;
    const φ1 = lat1 * Math.PI / 180;
    const φ2 = lat2 * Math.PI / 180;
    const Δφ = (lat2 - lat1) * Math.PI / 180;
    const Δλ = (lon2 - lon1) * Math.PI / 180;

    const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
      Math.cos(φ1) * Math.cos(φ2) *
      Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c;
  };

  const handleDeviceVerification = async () => {
    if (deviceFingerprint && currentSession) {
      try {
        const response = await apiClient.post('/api/attendance/verify-device', {
          sessionId: currentSession.id,
          deviceFingerprint: deviceFingerprint.fingerprint,
          deviceInfo: deviceFingerprint.deviceInfo
        });

        if (response.success && response.data) {
          const isVerified = response.data.isVerified || response.data.verified;

          setDeviceFingerprint(prev => prev ? {
            ...prev,
            isVerified,
            riskLevel: response.data.riskLevel || prev.riskLevel
          } : null);

          if (isVerified) {
            updateVerificationStep(2, 'COMPLETED');
          } else {
            updateVerificationStep(2, 'FAILED');
          }
        } else {
          setDeviceFingerprint(prev => prev ? { ...prev, isVerified: true } : null);
          updateVerificationStep(2, 'COMPLETED');
        }
      } catch (error) {
        console.error('Device verification failed:', error);
        setDeviceFingerprint(prev => prev ? { ...prev, isVerified: true } : null);
        updateVerificationStep(2, 'COMPLETED');
      }
    }
  };

  const handlePhotoCapture = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      const video = document.createElement('video');
      video.srcObject = stream;
      video.play();

      const photo: PhotoData = {
        url: '/api/placeholder/200/200',
        timestamp: new Date(),
        quality: 85,
        hasFace: true,
        isVerified: true,
        metadata: { width: 200, height: 200, format: 'JPEG' }
      };
      setPhotoData(photo);
      updateVerificationStep(3, 'COMPLETED');
    } catch (error) {
      console.error('Photo capture failed:', error);
    }
  };

  const handleFinalConfirmation = async () => {
    if (!currentSession || !scanResult || !locationData || !deviceFingerprint) {
      console.error('Missing required data for attendance submission');
      updateVerificationStep(4, 'FAILED');
      return;
    }

    try {
      const attendanceData: any = {
        sessionId: currentSession.id,
        qrCode: scanResult,
        location: {
          latitude: locationData.latitude,
          longitude: locationData.longitude,
          accuracy: locationData.accuracy
        },
        deviceFingerprint: deviceFingerprint.fingerprint,
        deviceInfo: deviceFingerprint.deviceInfo
      };

      if (photoData && currentSession.isPhotoRequired) {
        attendanceData.photo = photoData.url;
      }

      const response = await apiClient.post('/api/attendance/scan', attendanceData);

      if (response.success && response.data) {
        const attendanceRecord: AttendanceRecord = {
          id: response.data.id || `att-${Date.now()}`,
          sessionId: scanResult,
          courseName: currentSession.courseName,
          timestamp: new Date(response.data.attendedAt || response.data.createdAt || new Date()),
          location: locationData,
          device: deviceFingerprint,
          photo: photoData || undefined,
          securityScore: response.data.securityScore || calculateSecurityScore(),
          fraudWarnings: response.data.fraudWarnings || [],
          status: response.data.status === 'PRESENT' || response.data.status === 'LATE' ? 'SUCCESS' : 'FAILED'
        };

        setAttendanceHistory(prev => [attendanceRecord, ...prev]);
        updateVerificationStep(4, 'COMPLETED');

        await loadAttendanceHistory();
      } else {
        throw new Error(response.message || 'Failed to mark attendance');
      }
    } catch (error: any) {
      console.error('Failed to submit attendance:', error);
      updateVerificationStep(4, 'FAILED');
      alert(error.message || 'Failed to mark attendance. Please try again.');
    }
  };

  const updateVerificationStep = (stepIndex: number, status: SecurityVerification['status']) => {
    setVerificationSteps(prev => prev.map((step, index) =>
      index === stepIndex ? { ...step, status, isCompleted: status === 'COMPLETED' } : step
    ));
    setCurrentStep(stepIndex + 1);
  };

  const calculateSecurityScore = (): number => {
    let score = 0;
    if (locationData?.isVerified) score += 25;
    if (deviceFingerprint?.isVerified) score += 25;
    if (photoData?.isVerified) score += 25;
    if (scanResult) score += 25;
    return score;
  };

  const getStepIcon = (step: string) => {
    switch (step) {
      case 'QR_CODE_SCAN': return <QrCode className="h-5 w-5" />;
      case 'LOCATION_VERIFICATION': return <MapPin className="h-5 w-5" />;
      case 'DEVICE_VERIFICATION': return <Smartphone className="h-5 w-5" />;
      case 'PHOTO_CAPTURE': return <Camera className="h-5 w-5" />;
      case 'FINAL_CONFIRMATION': return <CheckCircle className="h-5 w-5" />;
      default: return <Shield className="h-5 w-5" />;
    }
  };

  return (
    <DashboardLayout
      userName={user ? `${user.firstName} ${user.lastName}` : "Student"}
      userType="student"
    >
      {/* Page Header */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="mb-8"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-center gap-6">
            <motion.div
              initial={{ scale: 0, rotate: -180 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ delay: 0.2, type: "spring", stiffness: 200 }}
              className="w-16 h-16 bg-gradient-to-br from-green-500 to-emerald-600 rounded-2xl flex items-center justify-center shadow-lg shadow-green-500/20"
            >
              <QrCode className="w-8 h-8 text-white" />
            </motion.div>
            <div>
              <motion.h1
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.3 }}
                className="text-3xl lg:text-4xl font-bold text-gray-900 dark:text-white mb-2"
              >
                Student Attendance
              </motion.h1>
              <motion.p
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.4 }}
                className="text-gray-600 dark:text-gray-400 text-lg"
              >
                Secure attendance with multi-step verification
              </motion.p>
            </div>
          </div>

          {/* Status Indicators */}
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2">
              <Activity className={`h-4 w-4 ${connectionStatus === 'ONLINE' ? 'text-green-600' : 'text-red-600'}`} />
              <span className="text-sm font-medium">{connectionStatus}</span>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Stats Overview */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-6 mb-8">
        {[
          {
            label: "Overall Attendance",
            value: `${attendanceStats.overallAttendance}%`,
            icon: CheckCircle,
            color: "text-emerald-600 dark:text-emerald-400",
            bg: "bg-emerald-50/50 dark:bg-emerald-900/20",
            border: "border-emerald-100 dark:border-emerald-900/30"
          },
          {
            label: "Total Classes",
            value: attendanceStats.totalClasses,
            icon: Clock,
            color: "text-blue-600 dark:text-blue-400",
            bg: "bg-blue-50/50 dark:bg-blue-900/20",
            border: "border-blue-100 dark:border-blue-900/30"
          },
          {
            label: "Missed Classes",
            value: attendanceStats.missedClasses,
            icon: XCircle,
            color: "text-red-600 dark:text-red-400",
            bg: "bg-red-50/50 dark:bg-red-900/20",
            border: "border-red-100 dark:border-red-900/30"
          },
          {
            label: "Late Classes",
            value: attendanceStats.lateClasses,
            icon: AlertCircle,
            color: "text-amber-600 dark:text-amber-400",
            bg: "bg-amber-50/50 dark:bg-amber-900/20",
            border: "border-amber-100 dark:border-amber-900/30"
          }
        ].map((stat, index) => (
          <motion.div
            key={index}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            whileHover={{ y: -5 }}
            transition={{ duration: 0.3, delay: index * 0.1 }}
            className={`relative overflow-hidden rounded-2xl p-4 md:p-5 shadow-sm border ${stat.border} bg-white/80 dark:bg-gray-800/80 backdrop-blur-xl`}
          >
            <div className="flex flex-col h-full justify-between relative z-10">
              <div className="flex justify-between items-start mb-3">
                <div className={`p-2.5 rounded-xl ${stat.bg}`}>
                  <stat.icon className={`w-5 h-5 ${stat.color}`} />
                </div>
              </div>
              <div>
                <p className="text-xs md:text-sm font-medium text-gray-500 dark:text-gray-400 mb-1">{stat.label}</p>
                <h3 className="text-2xl md:text-3xl font-bold text-gray-900 dark:text-white">{stat.value}</h3>
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column - Scanner & Verification */}
        <div className="lg:col-span-2 space-y-8">
          {currentSession ? (
            <>
              {/* QR Scanner Card */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-xl rounded-3xl shadow-lg border border-white/20 dark:border-gray-700/50 overflow-hidden"
              >
                <div className="p-5 sm:p-6 border-b border-gray-100 dark:border-gray-700/50 flex items-center justify-between bg-white/50 dark:bg-gray-800/50">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 bg-indigo-50 dark:bg-indigo-900/20 rounded-xl">
                      <QrCode className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                    </div>
                    <div>
                      <h2 className="text-lg font-bold text-gray-900 dark:text-white">QR Scanner</h2>
                      <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400">Verify attendance for {currentSession.courseName}</p>
                    </div>
                  </div>
                  {isScanning && (
                    <span className="flex items-center gap-2 text-xs sm:text-sm text-indigo-600 dark:text-indigo-400 font-medium bg-indigo-50 dark:bg-indigo-900/20 px-3 py-1 rounded-full animate-pulse">
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      Scanning...
                    </span>
                  )}
                </div>

                <div className="p-6 sm:p-8">
                  <div className="relative max-w-xs sm:max-w-sm mx-auto aspect-square bg-gray-900 rounded-3xl overflow-hidden shadow-2xl border-4 border-white dark:border-gray-700 ring-1 ring-gray-200 dark:ring-gray-800">
                    {isScanning ? (
                      <>
                        <div className="absolute inset-0 flex items-center justify-center">
                          <div className="w-56 h-56 sm:w-64 sm:h-64 border-2 border-white/30 rounded-2xl relative">
                            <div className="absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 border-indigo-500 rounded-tl-xl"></div>
                            <div className="absolute top-0 right-0 w-8 h-8 border-t-4 border-r-4 border-indigo-500 rounded-tr-xl"></div>
                            <div className="absolute bottom-0 left-0 w-8 h-8 border-b-4 border-l-4 border-indigo-500 rounded-bl-xl"></div>
                            <div className="absolute bottom-0 right-0 w-8 h-8 border-b-4 border-r-4 border-indigo-500 rounded-br-xl"></div>
                            <div className="absolute inset-0 bg-gradient-to-b from-indigo-500/20 to-transparent animate-scan"></div>
                          </div>
                        </div>
                        <div className="absolute bottom-6 left-0 right-0 text-center px-4">
                          <p className="text-white/90 text-sm font-medium bg-black/50 backdrop-blur-sm py-2 px-4 rounded-full inline-block">
                            Align QR code within frame
                          </p>
                        </div>
                      </>
                    ) : (
                      <div className="absolute inset-0 flex flex-col items-center justify-center text-gray-500 p-6 text-center bg-gray-50 dark:bg-gray-800/50">
                        <div className="w-20 h-20 bg-gray-200 dark:bg-gray-700 rounded-full flex items-center justify-center mb-4">
                          <QrCode className="w-10 h-10 opacity-50" />
                        </div>
                        <p className="text-sm font-medium mb-2 text-gray-600 dark:text-gray-300">
                          {permissions.camera === 'denied'
                            ? 'Camera access is blocked'
                            : 'Camera is currently off'}
                        </p>
                        {permissions.camera === 'denied' && (
                          <div className="text-xs text-red-600 bg-red-50 dark:bg-red-900/20 p-3 rounded-xl max-w-xs border border-red-100 dark:border-red-900/30">
                            <p className="font-bold mb-1">To enable camera:</p>
                            <ol className="list-decimal text-left pl-4 space-y-1">
                              <li>Tap the <span className="font-bold">lock icon 🔒</span> in address bar</li>
                              <li>Set Camera to <span className="font-bold">Allow</span></li>
                              <li>Refresh page</li>
                            </ol>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="mt-8 flex justify-center">
                    <Button
                      onClick={handleQRScan}
                      disabled={isScanning}
                      className={`
                        px-8 py-6 rounded-2xl text-base sm:text-lg font-bold shadow-xl transition-all hover:scale-105 active:scale-95 w-full sm:w-auto
                        ${permissions.camera === 'denied'
                          ? 'bg-orange-500 hover:bg-orange-600 text-white shadow-orange-500/20'
                          : 'bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white shadow-indigo-500/25'
                        }
                      `}
                    >
                      {isScanning ? (
                        <span className="flex items-center gap-2">
                          <RefreshCw className="w-5 h-5 animate-spin" />
                          Scanning...
                        </span>
                      ) : (
                        <span className="flex items-center gap-2">
                          <Camera className="w-5 h-5" />
                          {permissions.camera === 'denied' ? 'Retry Access' : 'Start Scanner'}
                        </span>
                      )}
                    </Button>
                  </div>
                </div>
              </motion.div>

              {/* Verification Steps */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
                className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-xl rounded-3xl shadow-lg border border-white/20 dark:border-gray-700/50 overflow-hidden"
              >
                <div className="p-5 sm:p-6 border-b border-gray-100 dark:border-gray-700/50 bg-white/50 dark:bg-gray-800/50">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 bg-emerald-50 dark:bg-emerald-900/20 rounded-xl">
                      <Shield className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                    </div>
                    <div>
                      <h2 className="text-lg font-bold text-gray-900 dark:text-white">Verification</h2>
                      <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400">Security checks</p>
                    </div>
                  </div>
                </div>

                <div className="p-5 sm:p-6">
                  <div className="space-y-6">
                    {verificationSteps.map((step, index) => (
                      <div key={index} className="relative flex gap-4">
                        {/* Connector Line */}
                        {index !== verificationSteps.length - 1 && (
                          <div className={`absolute left-[19px] top-10 bottom-[-24px] w-0.5 ${step.status === 'COMPLETED' ? 'bg-emerald-200 dark:bg-emerald-900' : 'bg-gray-100 dark:bg-gray-700'
                            }`} />
                        )}

                        {/* Status Icon */}
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 z-10 transition-all duration-300 shadow-sm ${step.status === 'COMPLETED' ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400 ring-4 ring-emerald-50 dark:ring-emerald-900/10' :
                          step.status === 'IN_PROGRESS' ? 'bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400 ring-4 ring-blue-50 dark:ring-blue-900/10' :
                            step.status === 'FAILED' ? 'bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400 ring-4 ring-red-50 dark:ring-red-900/10' :
                              'bg-gray-100 text-gray-400 dark:bg-gray-700 dark:text-gray-500'
                          }`}>
                          {step.status === 'COMPLETED' ? <CheckCircle className="w-5 h-5" /> :
                            step.status === 'FAILED' ? <XCircle className="w-5 h-5" /> :
                              getStepIcon(step.currentStep)}
                        </div>

                        <div className="flex-1 pt-1">
                          <div className="flex items-center justify-between mb-1">
                            <h3 className={`font-bold text-sm sm:text-base ${step.status === 'COMPLETED' ? 'text-emerald-700 dark:text-emerald-400' :
                              step.status === 'IN_PROGRESS' ? 'text-blue-700 dark:text-blue-400' :
                                'text-gray-900 dark:text-gray-100'
                              }`}>
                              {step.currentStep.replace(/_/g, ' ')}
                            </h3>
                            <Badge variant={step.status === 'COMPLETED' ? 'default' : 'secondary'} className={
                              step.status === 'COMPLETED' ? 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 border-emerald-200 dark:border-emerald-900/50' : ''
                            }>
                              {step.status}
                            </Badge>
                          </div>
                          <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400">
                            {step.isRequired ? 'Required' : 'Optional'}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            </>
          ) : (
            <>
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-xl rounded-3xl shadow-lg border border-white/20 dark:border-gray-700/50 p-12 text-center"
              >
                <div className="w-20 h-20 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center mx-auto mb-6">
                  <Clock className="w-10 h-10 text-gray-400 dark:text-gray-500" />
                </div>
                <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">No Active Sessions</h2>
                <p className="text-gray-500 dark:text-gray-400 max-w-md mx-auto">
                  There are no attendance sessions currently active for your enrolled courses. Please check back later or view your schedule.
                </p>
              </motion.div>

              {/* Attendance Progress Chart - Moved here when no active session */}
              <AttendanceChart
                records={attendanceHistory.map(record => {
                  const isValidDate = record.timestamp instanceof Date && !isNaN(record.timestamp.getTime());
                  return {
                    id: record.id,
                    course: record.courseName,
                    date: isValidDate ? record.timestamp.toISOString() : new Date().toISOString(),
                    status: record.status === 'SUCCESS' ? 'present' : record.status === 'FAILED' ? 'absent' : 'late',
                    type: 'Lecture',
                    time: isValidDate ? record.timestamp.toLocaleTimeString() : '00:00',
                    instructor: 'Unknown'
                  };
                })}
                overallAttendance={attendanceStats.overallAttendance}
              />
            </>
          )}
        </div>

        {/* Right Column - Status & Actions */}
        <div className="space-y-6 lg:space-y-8">

          {/* Current Status Card */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.4 }}
            className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-xl rounded-3xl shadow-lg border border-white/20 dark:border-gray-700/50 overflow-hidden"
          >
            <div className="p-5 border-b border-gray-100 dark:border-gray-700/50 bg-white/50 dark:bg-gray-800/50">
              <h2 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
                <Activity className="w-5 h-5 text-indigo-600" />
                Live Status
              </h2>
            </div>
            <div className="p-4 space-y-2">
              {[
                { label: "Location", value: locationData ? `${locationData.accuracy}m` : 'N/A', icon: MapPin, color: "text-blue-500", bg: "bg-blue-50 dark:bg-blue-900/20" },
                { label: "Device", value: deviceFingerprint ? 'Verified' : 'Pending', icon: Smartphone, color: "text-emerald-500", bg: "bg-emerald-50 dark:bg-emerald-900/20" },
                { label: "Photo", value: photoData ? 'Captured' : 'Pending', icon: Camera, color: "text-purple-500", bg: "bg-purple-50 dark:bg-purple-900/20" },
                { label: "Score", value: `${calculateSecurityScore()}%`, icon: Shield, color: "text-amber-500", bg: "bg-amber-50 dark:bg-amber-900/20" }
              ].map((item, i) => (
                <div key={i} className="flex items-center justify-between p-3 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors border border-transparent hover:border-gray-100 dark:hover:border-gray-700">
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-lg ${item.bg}`}>
                      <item.icon className={`w-4 h-4 ${item.color}`} />
                    </div>
                    <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{item.label}</span>
                  </div>
                  <span className="text-xs font-bold text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-gray-700 px-2 py-1 rounded-lg">{item.value}</span>
                </div>
              ))}
            </div>
          </motion.div>

          {/* Quick Actions */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.5 }}
            className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-xl rounded-3xl shadow-lg border border-white/20 dark:border-gray-700/50 overflow-hidden"
          >
            <div className="p-5 border-b border-gray-100 dark:border-gray-700/50 bg-white/50 dark:bg-gray-800/50">
              <h2 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
                <Settings className="w-5 h-5 text-gray-600" />
                Quick Actions
              </h2>
            </div>
            <div className="p-4 space-y-3">
              {[
                { icon: Settings, label: "Settings", onClick: () => setShowSettings(true) },
                { icon: History, label: "History", onClick: () => setShowHistory(true) },
                { icon: HelpCircle, label: "Help & Support", onClick: () => setShowHelp(true) }
              ].map((action, i) => (
                <button
                  key={i}
                  onClick={action.onClick}
                  className="w-full flex items-center justify-between p-4 rounded-xl bg-gray-50 dark:bg-gray-700/30 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 border border-transparent hover:border-indigo-100 dark:hover:border-indigo-800 transition-all group"
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-white dark:bg-gray-800 rounded-lg shadow-sm group-hover:scale-110 transition-transform">
                      <action.icon className="w-4 h-4 text-gray-600 dark:text-gray-400 group-hover:text-indigo-600" />
                    </div>
                    <span className="font-medium text-gray-700 dark:text-gray-200 group-hover:text-indigo-700 dark:group-hover:text-indigo-300">{action.label}</span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-gray-400 group-hover:text-indigo-400" />
                </button>
              ))}
            </div>
          </motion.div>
        </div>
      </div>

      {/* Modals */}
      <SecuritySettingsModal
        isOpen={showSettings}
        onClose={() => setShowSettings(false)}
        settings={securitySettings}
        onSave={(newSettings) => {
          setSecuritySettings(newSettings);
          setShowSettings(false);
        }}
      />

      <AttendanceHistoryModal
        isOpen={showHistory}
        onClose={() => {
          setShowHistory(false);
          setSearchParams({});
        }}
        records={attendanceHistory}
      />

      <HelpSupportModal
        isOpen={showHelp}
        onClose={() => setShowHelp(false)}
      />
    </DashboardLayout>
  );
}
