import React, { useEffect, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import { LocateFixed } from 'lucide-react';

const createCustomIcon = (status) => {
  const isActual = status === 'actual';
  return L.divIcon({
    className: 'custom-marker',
    html: `
      <div class="marker-ripple ${isActual ? 'actual' : 'predicted'}"></div>
      <div class="marker-pulse ${isActual ? 'actual' : 'predicted'}"></div>
    `,
    iconSize: [20, 20],
    iconAnchor: [10, 10],
    popupAnchor: [0, -12]
  });
};

function MapUpdater({ center }) {
  const map = useMap();
  useEffect(() => {
    if (center && center.lat && center.lng) {
      map.setView([center.lat, center.lng]);
    }
  }, [center, map]);
  return null;
}

export default function TelemetryMap({ processedData }) {
  const validData = processedData.filter(d => d.latitude !== null && d.longitude !== null);
  
  const lastPoint = validData.length > 0 ? validData[validData.length - 1] : null;
  const initialCenter = [40.7128, -74.0060]; // NY Default
  const center = lastPoint ? { lat: lastPoint.latitude, lng: lastPoint.longitude } : null;

  // Split paths into continuous segments to color them based on actual/predicted
  // We can just use a single line with alternating segment colors, but Polyline
  // doesn't support multiline coloring out of the box nicely.
  // Instead, we can draw a polyline connecting all valid points with a solid cyan line.
  const pathPositions = validData.map(d => [d.latitude, d.longitude]);

  return (
    <div className="map-container">
      <MapContainer 
        center={center ? [center.lat, center.lng] : initialCenter} 
        zoom={16} 
        style={{ height: '100%', width: '100%' }}
        zoomControl={false}
      >
        <TileLayer
          className="map-tiles"
          url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
          attribution='&copy; <a href="https://carto.com/">CARTO</a>'
        />
        
        {center && <MapUpdater center={center} />}

        <Polyline 
          positions={pathPositions} 
          pathOptions={{ color: '#06b6d4', weight: 3, opacity: 0.6, dashArray: '5, 10' }} 
        />

        {validData.map((d, index) => (
          <Marker 
            key={`${d.timestamp}-${index}`} 
            position={[d.latitude, d.longitude]}
            icon={createCustomIcon(d.status)}
          >
            <Popup>
              <div className="popup-details">
                <div style={{fontSize:'10px', color:'var(--text-muted)', marginBottom:'2px'}}> {d.address || "Resolving..."} </div>
                <div><strong>Device:</strong> {d.device_id || 'Unknown'}</div>
                <div><strong>Status:</strong> {d.status.toUpperCase()}</div>
                <div><strong>Time:</strong> {new Date(d.timestamp).toLocaleTimeString()}</div>
                <div style={{fontSize: '11px', color: '#94a3b8', marginTop: '4px'}}>
                  {d.latitude.toFixed(5)}, {d.longitude.toFixed(5)}
                </div>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
      
      {/* Overlay UI on Map */}
      <div style={{ position: 'absolute', top: 24, left: 24, zIndex: 1000, background: 'rgba(30, 41, 59, 0.8)', padding: '12px 16px', borderRadius: '8px', backdropFilter: 'blur(8px)', border: '1px solid rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', gap: '8px' }}>
        <LocateFixed size={18} color="#06b6d4" />
        <span style={{ fontSize: '14px', fontWeight: 500 }}>Live Tracking Enabled</span>
      </div>
    </div>
  );
}
