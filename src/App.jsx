import React, { useState, useEffect, useRef } from 'react';
import { Activity, Signal, Zap, AlertTriangle, Trash2 } from 'lucide-react';
import { LoRaSimulator } from './utils/simulator';
import { DataProcessor } from './utils/dataProcessor';
import TelemetryMap from './components/Map';
import './index.css';

// Simple geocoding function using Nominatim
const getAddress = async (lat, lng) => {
  try {
    const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`);
    const data = await response.json();
    return data.display_name || "Unknown Location";
  } catch (err) {
    console.error("Geocoding failed", err);
    return "Address unavailable";
  }
};

function App() {
  const [dataFeed, setDataFeed] = useState(() => {
    const saved = localStorage.getItem('lora_feed');
    return saved ? JSON.parse(saved) : [];
  });

  const [simulator] = useState(() => {
    const lastPoint = dataFeed.length > 0 ? dataFeed.find(d => d.status === 'actual') : null;
    return new LoRaSimulator(
      parseFloat(import.meta.env.VITE_START_LAT) || 40.7128, 
      parseFloat(import.meta.env.VITE_START_LNG) || -74.0060, 
      () => {},
      lastPoint ? lastPoint.latitude : null,
      lastPoint ? lastPoint.longitude : null,
      lastPoint ? lastPoint.heading : 45
    );
  });

  const [processor] = useState(() => new DataProcessor());
  const MAX_FEED_LENGTH = 50;
  const timeoutRef = useRef(null);

  useEffect(() => {
    // Save to localStorage whenever dataFeed changes
    localStorage.setItem('lora_feed', JSON.stringify(dataFeed));
  }, [dataFeed]);

  useEffect(() => {
    simulator.onData = async (packet) => {
      resetWatchdog();
      
      // Process the basic data
      const processed = processor.process(packet);
      
      // Add address to actual packets (throttled conceptually within simulator frequency)
      if (processed.latitude && processed.status === 'actual') {
        processed.address = await getAddress(processed.latitude, processed.longitude);
      } else if (processed.status === 'predicted') {
        processed.address = "Calculating predicted address...";
      }

      addFeedItem(processed);
    };

    const interval = parseInt(import.meta.env.VITE_TRACKING_INTERVAL_MS) || 2000;
    simulator.start(interval);
    resetWatchdog(interval);

    return () => {
      simulator.stop();
      clearTimeout(timeoutRef.current);
    };
  }, [simulator, processor]);

  const resetWatchdog = (interval = 2000) => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    const watchdogTimeout = interval + 2500; // slightly more grace for async geocoding lag

    timeoutRef.current = setTimeout(() => {
      const predictedPoint = processor.handleMissingPacket();
      if (predictedPoint) {
        const result = {
          originalPacket: null,
          status: 'predicted',
          latitude: predictedPoint.latitude,
          longitude: predictedPoint.longitude,
          timestamp: predictedPoint.timestamp,
          device_id: predictedPoint.device_id,
          address: "Estimated path address"
        };
        addFeedItem(result);
        resetWatchdog(interval);
      }
    }, watchdogTimeout);
  };

  const addFeedItem = (item) => {
    setDataFeed(prev => {
      const nextFeed = [item, ...prev];
      if (nextFeed.length > MAX_FEED_LENGTH) return nextFeed.slice(0, MAX_FEED_LENGTH);
      return nextFeed;
    });
  };

  const clearTracking = () => {
    if (window.confirm("Are you sure you want to clear all tracking history?")) {
      localStorage.removeItem('lora_feed');
      window.location.reload(); 
    }
  };

  const stats = {
    total: dataFeed.length,
    actual: dataFeed.filter(d => d.status === 'actual').length,
    predicted: dataFeed.filter(d => d.status === 'predicted').length,
    lossRate: dataFeed.length > 0 
      ? ((dataFeed.filter(d => d.status === 'predicted').length / dataFeed.length) * 100).toFixed(1)
      : 0
  };

  return (
    <div className="dashboard">
      <div className="sidebar">
        <div className="header">
          <h1>Nexus LoRa</h1>
          <p>Continuous Predictive Tracker</p>
        </div>

        <div className="status-badge-live">
          <div className="dot-live"></div>
          Monitoring live feed...
        </div>

        <div className="stats-grid">
          <div className="stat-card">
            <div className="label">Live Data</div>
            <div className="value" style={{color: 'var(--accent-green)'}}>{stats.actual}</div>
          </div>
          <div className="stat-card">
            <div className="label">Predicted</div>
            <div className="value" style={{color: 'var(--accent-red)'}}>{stats.predicted}</div>
          </div>
          <div className="stat-card">
            <div className="label">Uptime</div>
            <div className="value" style={{color: 'var(--accent-blue)'}}>{stats.total > 0 ? "100%" : "0%"}</div>
          </div>
          <div className="stat-card">
            <div className="label">Failure Rate</div>
            <div className="value" style={{color: 'var(--accent-cyan)'}}>{stats.lossRate}%</div>
          </div>
        </div>

        <div className="controls-row">
          <button className="btn btn-danger" style={{display:'flex', alignItems:'center', justifyContent:'center', gap:'8px'}} onClick={clearTracking}>
            <Trash2 size={16} /> Reset History
          </button>
        </div>

        <div style={{ paddingBottom: '8px', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
          <h3 style={{ fontSize: '15px', color: 'var(--text-muted)' }}>Location Stream</h3>
        </div>

        <div className="data-feed">
          {dataFeed.length === 0 ? (
            <div style={{color: 'var(--text-muted)', fontSize: '13px', fontStyle: 'italic'}}>Warming up sensors...</div>
          ) : dataFeed.map((item, i) => (
            <div key={`${item.timestamp}-${i}`} className={`packet ${item.status}`}>
              <div className="packet-header">
                <span style={{fontFamily: 'monospace', color: '#cbd5e1'}}>{item.device_id || 'UNKNOWN'}</span>
                <span className={`badge ${item.status}`}>{item.status}</span>
              </div>
              
              <div style={{fontSize: '11px', color: 'var(--accent-cyan)', marginBottom: '4px'}}>
                 {item.address || "Fetching address..."}
              </div>

              <div style={{display: 'flex', justifyContent: 'space-between'}}>
                <span style={{color: 'var(--text-muted)'}}>Time:</span>
                <span>{new Date(item.timestamp).toLocaleTimeString()}</span>
              </div>
              
              {item.latitude ? (
                <div style={{display: 'flex', justifyContent: 'space-between'}}>
                  <span style={{color: 'var(--text-muted)'}}>GPS:</span>
                  <span style={{fontFamily: 'monospace'}}>{item.latitude.toFixed(5)}, {item.longitude.toFixed(5)}</span>
                </div>
              ) : (
                <div style={{display: 'flex', justifyContent: 'space-between', color: '#f87171'}}>
                  <span style={{color: 'var(--text-muted)'}}>GPS:</span>
                  <span>Packet Dropout</span>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="main-content">
         <TelemetryMap processedData={dataFeed} />
      </div>
    </div>
  );
}

export default App;
