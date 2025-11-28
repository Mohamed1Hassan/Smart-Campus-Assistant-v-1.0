import { useState, useEffect, useCallback } from 'react';
import { attendanceService, AttendanceSession, CreateSessionData, UpdateSessionData, SessionStats, PaginationParams } from '../services/attendance.service';

interface UseAttendanceSessionsReturn {
  // Data
  sessions: AttendanceSession[];
  selectedSession: AttendanceSession | null;
  stats: SessionStats | null;

  // Loading states
  isLoading: boolean;
  isCreating: boolean;
  isUpdating: boolean;
  isDeleting: boolean;
  isStarting: boolean;
  isStopping: boolean;
  isPausing: boolean;
  isGeneratingQR: boolean;

  // Error states
  error: string | null;
  createError: string | null;
  updateError: string | null;
  deleteError: string | null;
  startError: string | null;
  stopError: string | null;
  pauseError: string | null;
  qrError: string | null;

  // Actions
  createSession: (sessionData: CreateSessionData) => Promise<boolean>;
  updateSession: (sessionId: string, updates: UpdateSessionData) => Promise<boolean>;
  deleteSession: (sessionId: string) => Promise<boolean>;
  startSession: (sessionId: string) => Promise<boolean>;
  stopSession: (sessionId: string) => Promise<boolean>;
  pauseSession: (sessionId: string) => Promise<boolean>;
  generateQRCode: (sessionId: string) => Promise<string | null>;
  loadSessions: (params?: PaginationParams) => Promise<void>;
  loadSessionById: (sessionId: string) => Promise<void>;
  loadStats: (professorId?: string) => Promise<void>;
  getSessionRecords: (sessionId: string, params?: PaginationParams) => Promise<any>;
  setSelectedSession: (session: AttendanceSession | null) => void;
  clearErrors: () => void;
}

export const useAttendanceSessions = (): UseAttendanceSessionsReturn => {
  // Data state
  const [sessions, setSessions] = useState<AttendanceSession[]>([]);
  const [selectedSession, setSelectedSession] = useState<AttendanceSession | null>(null);
  const [stats, setStats] = useState<SessionStats | null>(null);

  // Loading states
  const [isLoading, setIsLoading] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [isStopping, setIsStopping] = useState(false);
  const [isPausing, setIsPausing] = useState(false);
  const [isGeneratingQR, setIsGeneratingQR] = useState(false);

  // Error states
  const [error, setError] = useState<string | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);
  const [updateError, setUpdateError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [startError, setStartError] = useState<string | null>(null);
  const [stopError, setStopError] = useState<string | null>(null);
  const [pauseError, setPauseError] = useState<string | null>(null);
  const [qrError, setQrError] = useState<string | null>(null);

  // Clear all errors
  const clearErrors = useCallback(() => {
    setError(null);
    setCreateError(null);
    setUpdateError(null);
    setDeleteError(null);
    setStartError(null);
    setStopError(null);
    setPauseError(null);
    setQrError(null);
  }, []);

  // Load sessions
  const loadSessions = useCallback(async (params?: PaginationParams) => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await attendanceService.getSessions(params);

      if (response.success && response.data) {
        setSessions(response.data.sessions);
      } else {
        setError(response.error || 'Failed to load sessions');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load sessions');
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Load session by ID
  const loadSessionById = useCallback(async (sessionId: string) => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await attendanceService.getSessionById(sessionId);

      if (response.success && response.data) {
        setSelectedSession(response.data);
      } else {
        setError(response.error || 'Failed to load session');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load session');
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Load statistics
  const loadStats = useCallback(async (professorId?: string) => {
    try {
      const response = await attendanceService.getSessionStats(professorId);

      if (response.success && response.data) {
        setStats(response.data);
      }
    } catch (err) {
      console.error('Failed to load stats:', err);
    }
  }, []);

  // Create session
  const createSession = useCallback(async (sessionData: CreateSessionData): Promise<boolean> => {
    setIsCreating(true);
    setCreateError(null);

    try {
      const response = await attendanceService.createSession(sessionData);

      if (response.success && response.data) {
        setSessions(prev => [response.data!, ...prev]);
        return true;
      } else {
        setCreateError(response.error || 'Failed to create session');
        return false;
      }
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Failed to create session');
      return false;
    } finally {
      setIsCreating(false);
    }
  }, []);

  // Update session
  const updateSession = useCallback(async (sessionId: string, updates: UpdateSessionData): Promise<boolean> => {
    setIsUpdating(true);
    setUpdateError(null);

    try {
      const response = await attendanceService.updateSession(sessionId, updates);

      if (response.success && response.data) {
        setSessions(prev => prev.map(session =>
          session.id === sessionId ? response.data! : session
        ));

        if (selectedSession?.id === sessionId) {
          setSelectedSession(response.data!);
        }
        return true;
      } else {
        setUpdateError(response.error || 'Failed to update session');
        return false;
      }
    } catch (err) {
      setUpdateError(err instanceof Error ? err.message : 'Failed to update session');
      return false;
    } finally {
      setIsUpdating(false);
    }
  }, [selectedSession]);

  // Delete session
  const deleteSession = useCallback(async (sessionId: string): Promise<boolean> => {
    setIsDeleting(true);
    setDeleteError(null);

    try {
      const response = await attendanceService.deleteSession(sessionId);

      if (response.success) {
        setSessions(prev => prev.filter(session => session.id !== sessionId));

        if (selectedSession?.id === sessionId) {
          setSelectedSession(null);
        }
        return true;
      } else {
        setDeleteError(response.error || 'Failed to delete session');
        return false;
      }
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Failed to delete session');
      return false;
    } finally {
      setIsDeleting(false);
    }
  }, [selectedSession]);

  // Start session
  const startSession = useCallback(async (sessionId: string): Promise<boolean> => {
    setIsStarting(true);
    setStartError(null);

    try {
      const response = await attendanceService.startSession(sessionId);

      if (response.success && response.data) {
        setSessions(prev => prev.map(session =>
          session.id === sessionId ? response.data! : session
        ));

        if (selectedSession?.id === sessionId) {
          setSelectedSession(response.data!);
        }
        return true;
      } else {
        setStartError(response.error || 'Failed to start session');
        return false;
      }
    } catch (err) {
      setStartError(err instanceof Error ? err.message : 'Failed to start session');
      return false;
    } finally {
      setIsStarting(false);
    }
  }, [selectedSession]);

  // Stop session
  const stopSession = useCallback(async (sessionId: string): Promise<boolean> => {
    setIsStopping(true);
    setStopError(null);

    try {
      if (import.meta.env?.DEV) {
        console.log('[useAttendanceSessions] Stopping session with sessionId (UUID):', sessionId);
      }

      const response = await attendanceService.stopSession(sessionId);

      if (import.meta.env?.DEV) {
        console.log('[useAttendanceSessions] Stop session response:', {
          success: response.success,
          hasData: !!response.data,
          error: response.error,
          message: response.message
        });
      }

      if (response.success) {
        // Reload sessions to get updated data from API
        await loadSessions();
        return true;
      } else {
        const errorMessage = response.error || response.message || 'Failed to stop session';
        setStopError(errorMessage);
        if (import.meta.env?.DEV) {
          console.error('[useAttendanceSessions] Failed to stop session:', errorMessage);
        }
        return false;
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to stop session';
      setStopError(errorMessage);
      if (import.meta.env?.DEV) {
        console.error('[useAttendanceSessions] Error stopping session:', err);
      }
      return false;
    } finally {
      setIsStopping(false);
    }
  }, [loadSessions]);

  // Pause session
  const pauseSession = useCallback(async (sessionId: string): Promise<boolean> => {
    setIsPausing(true);
    setPauseError(null);

    try {
      if (import.meta.env?.DEV) {
        console.log('[useAttendanceSessions] Pausing session with sessionId (UUID):', sessionId);
      }

      const response = await attendanceService.pauseSession(sessionId);

      if (import.meta.env?.DEV) {
        console.log('[useAttendanceSessions] Pause session response:', {
          success: response.success,
          hasData: !!response.data,
          error: response.error,
          message: response.message
        });
      }

      if (response.success) {
        // Reload sessions to get updated data from API
        await loadSessions();
        return true;
      } else {
        const errorMessage = response.error || response.message || 'Failed to pause session';
        setPauseError(errorMessage);
        if (import.meta.env?.DEV) {
          console.error('[useAttendanceSessions] Failed to pause session:', errorMessage);
        }
        return false;
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to pause session';
      setPauseError(errorMessage);
      if (import.meta.env?.DEV) {
        console.error('[useAttendanceSessions] Error pausing session:', err);
      }
      return false;
    } finally {
      setIsPausing(false);
    }
  }, [loadSessions]);

  // Generate QR code
  const generateQRCode = useCallback(async (sessionId: string): Promise<string | null> => {
    setIsGeneratingQR(true);
    setQrError(null);

    try {
      const response = await attendanceService.generateQRCode(sessionId);

      if (response.success && response.data) {
        return response.data.qrCode;
      } else {
        setQrError(response.error || 'Failed to generate QR code');
        return null;
      }
    } catch (err) {
      setQrError(err instanceof Error ? err.message : 'Failed to generate QR code');
      return null;
    } finally {
      setIsGeneratingQR(false);
    }
  }, []);

  // Real-time event listeners
  useEffect(() => {
    const handleSessionCreated = (session: AttendanceSession) => {
      setSessions(prev => [session, ...prev]);
    };

    const handleSessionUpdated = (sessionId: string, session: AttendanceSession) => {
      setSessions(prev => prev.map(s => s.id === sessionId ? session : s));

      if (selectedSession?.id === sessionId) {
        setSelectedSession(session);
      }
    };

    const handleSessionDeleted = (sessionId: string) => {
      setSessions(prev => prev.filter(s => s.id !== sessionId));

      if (selectedSession?.id === sessionId) {
        setSelectedSession(null);
      }
    };

    const handleSessionStarted = (sessionId: string, session: AttendanceSession) => {
      setSessions(prev => prev.map(s => s.id === sessionId ? session : s));

      if (selectedSession?.id === sessionId) {
        setSelectedSession(session);
      }
    };

    const handleSessionEnded = (sessionId: string, session: AttendanceSession) => {
      setSessions(prev => prev.map(s => s.id === sessionId ? session : s));

      if (selectedSession?.id === sessionId) {
        setSelectedSession(session);
      }
    };

    const handleSessionPaused = (sessionId: string, session: AttendanceSession) => {
      setSessions(prev => prev.map(s => s.id === sessionId ? session : s));

      if (selectedSession?.id === sessionId) {
        setSelectedSession(session);
      }
    };

    const handleQRCodeGenerated = (sessionId: string, qrCode: string) => {
      setSessions(prev => prev.map(s =>
        s.id === sessionId ? { ...s, qrCode } : s
      ));

      if (selectedSession?.id === sessionId) {
        setSelectedSession(prev => prev ? { ...prev, qrCode } : null);
      }
    };

    // Register event listeners
    attendanceService.onSessionCreated(handleSessionCreated);
    attendanceService.onSessionUpdated(handleSessionUpdated);
    attendanceService.onSessionDeleted(handleSessionDeleted);
    attendanceService.onSessionStarted(handleSessionStarted);
    attendanceService.onSessionEnded(handleSessionEnded);
    attendanceService.onSessionPaused(handleSessionPaused);
    attendanceService.onQRCodeGenerated(handleQRCodeGenerated);

    // Cleanup
    return () => {
      attendanceService.removeAllListeners();
    };
  }, [selectedSession]);

  const getSessionRecords = useCallback(async (sessionId: string, params?: PaginationParams) => {
    setIsLoading(true);
    setError(null);
    
    try {
      const response = await attendanceService.getSessionRecords(sessionId, params);
      
      if (response.success && response.data) {
        return response.data;
      } else {
        setError(response.error || 'Failed to load session records');
        return null;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load session records');
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  return {
    // Data
    sessions,
    selectedSession,
    stats,

    // Loading states
    isLoading,
    isCreating,
    isUpdating,
    isDeleting,
    isStarting,
    isStopping,
    isPausing,
    isGeneratingQR,

    // Error states
    error,
    createError,
    updateError,
    deleteError,
    startError,
    stopError,
    pauseError,
    qrError,

    // Actions
    createSession,
    updateSession,
    deleteSession,
    startSession,
    stopSession,
    pauseSession,
    generateQRCode,
    loadSessions,
    loadSessionById,
    loadStats,
    getSessionRecords,
    setSelectedSession,
    clearErrors,
  };
};
