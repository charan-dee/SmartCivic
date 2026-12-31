import { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Circle } from 'react-leaflet';
import L from 'leaflet';
import DashboardLayout from '../../layouts/DashboardLayout';
import { complaintService } from '../../services';
import { StatusBadge, PriorityBadge, categoryIcon } from '../../components/ui';
import 'leaflet/dist/leaflet.css';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

const priorityColors = { LOW: '#64748b', MEDIUM: '#3b82f6', HIGH: '#f59e0b', CRITICAL: '#ef4444' };

const makeIcon = (priority) => L.divIcon({
  className: '',
  html: `<div style="width:16px;height:16px;background:${priorityColors[priority] || '#3b82f6'};border-radius:50%;border:2px solid white;box-shadow:0 2px 6px rgba(0,0,0,0.4)"></div>`,
  iconSize: [16, 16], iconAnchor: [8, 8],
});

const CENTER = [12.9716, 77.5946];

export default function CitizenMap() {
  const [complaints, setComplaints] = useState([]);
  const [userLocation, setUserLocation] = useState(CENTER);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    navigator.geolocation?.getCurrentPosition(
      pos => setUserLocation([pos.coords.latitude, pos.coords.longitude]),
      () => {}
    );
    const load = async () => {
      try {
        const { data } = await complaintService.getNearby({ lat: CENTER[0], lng: CENTER[1], radius: 10 });
        setComplaints(data.complaints);
      } catch (e) { console.error(e); }
      finally { setLoading(false); }
    };
    load();
  }, []);

  return (
    <DashboardLayout title="City Map">
      <div className="page-header">
        <h1>🗺️ Nearby Active Issues</h1>
        <p className="text-muted">{complaints.length} active issue(s) nearby</p>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <MapContainer center={userLocation} zoom={13} style={{ height: 550, width: '100%' }}>
          <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution="&copy; OpenStreetMap" />
          <Circle center={userLocation} radius={5000} color="#3b82f6" fillOpacity={0.05} weight={1} />
          {complaints.map(c => (
            <Marker key={c._id} position={[c.latitude, c.longitude]} icon={makeIcon(c.priority)}>
              <Popup>
                <div style={{ minWidth: 180 }}>
                  <strong style={{ color: '#3b82f6' }}>{c.complaintId}</strong>
                  <p style={{ margin: '4px 0', fontWeight: 600 }}>{categoryIcon(c.category)} {c.category}</p>
                  <p style={{ margin: '2px 0', fontSize: '0.85rem', color: '#ccc' }}>{c.title}</p>
                  <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                    <StatusBadge status={c.status} />
                    <PriorityBadge priority={c.priority} />
                  </div>
                  <p style={{ marginTop: 4, fontSize: '0.75rem', color: '#888' }}>📍 {c.zone}</p>
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>

      <div style={{ marginTop: 16, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        {Object.entries(priorityColors).map(([p, color]) => (
          <div key={p} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.8rem' }}>
            <div style={{ width: 12, height: 12, borderRadius: '50%', background: color }} />
            {p}
          </div>
        ))}
      </div>
    </DashboardLayout>
  );
}
