import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';

export const useSocket = (rooms = []) => {
  const socketRef = useRef(null);
  const [connected, setConnected] = useState(false);
  const [lastSensorReading, setLastSensorReading] = useState(null);
  const [lastAlert, setLastAlert] = useState(null);
  const [lastComplaintUpdate, setLastComplaintUpdate] = useState(null);

  useEffect(() => {
    const token = localStorage.getItem('sc_token');
    socketRef.current = io(SOCKET_URL, {
      transports: ['websocket'],
      reconnection: true,
      reconnectionDelay: 3000,
    });

    const socket = socketRef.current;

    socket.on('connect', () => {
      setConnected(true);
      rooms.forEach(room => socket.emit('join_room', room));
    });

    socket.on('disconnect', () => setConnected(false));

    socket.on('sensor_reading', (data) => setLastSensorReading(data));
    socket.on('sensor_alert', ({ alert }) => setLastAlert(alert));
    socket.on('complaint_updated', (data) => setLastComplaintUpdate(data));
    socket.on('complaint_assigned', ({ complaint }) => setLastComplaintUpdate(complaint));

    return () => {
      socket.disconnect();
    };
  }, []);

  return { socket: socketRef.current, connected, lastSensorReading, lastAlert, lastComplaintUpdate };
};
