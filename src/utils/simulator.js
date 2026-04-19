export class LoRaSimulator {
  constructor(startLat, startLng, onData, currentLat = null, currentLng = null, currentHeading = 45) {
    this.lat = currentLat !== null ? currentLat : startLat;
    this.lng = currentLng !== null ? currentLng : startLng;
    this.onData = onData;
    this.deviceId = import.meta.env.VITE_LORA_DEVICE_ID || "LORA-DEV-8X7";
    this.heading = currentHeading; // internal representation
    this.speed = 0.0001; // lat/lng degrees per update
    this.intervalId = null;
    this.isRunning = false;
  }

  start(intervalMs = 2000) {
    if (this.isRunning) return;
    this.isRunning = true;
    this.intervalId = setInterval(() => {
      this.generateNextPoint();
    }, intervalMs);
  }

  stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.isRunning = false;
  }

  generateNextPoint() {
    // Gradual curve movement
    this.heading += (Math.random() - 0.5) * 15;
    const rad = this.heading * (Math.PI / 180);
    
    this.lat += this.speed * Math.cos(rad);
    this.lng += this.speed * Math.sin(rad);

    const packet = {
      device_id: this.deviceId,
      latitude: this.lat,
      longitude: this.lng,
      timestamp: Date.now(),
      heading: this.heading // include heading in packets for state sync
    };

    // Simulate different failure modes
    const rand = Math.random();
    let emittedPacket = { ...packet };

    if (rand < 0.1) {
      // 10% chance: Missing coordinate fields (simulate partial JSON/malformed sensor reading)
      emittedPacket.latitude = null;
      emittedPacket.longitude = null;
    } else if (rand < 0.2) {
      // 10% chance: Entirely missing data (no packet emitted this interval)
      return; 
    } else if (rand < 0.25) {
      // 5% chance: Missing timestamp (bad clock on node)
      emittedPacket.timestamp = null;
    }

    this.onData(emittedPacket);
  }
}
