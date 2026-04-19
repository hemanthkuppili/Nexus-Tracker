export class DataProcessor {
  constructor() {
    this.history = []; // Buffer of recent valid points
    this.MAX_HISTORY = 5;
  }

  process(packet) {
    const isValid = this.validatePacket(packet);
    
    let result = {
      originalPacket: packet,
      status: isValid ? 'actual' : 'invalid',
      latitude: isValid ? packet.latitude : null,
      longitude: isValid ? packet.longitude : null,
      timestamp: packet && packet.timestamp ? packet.timestamp : Date.now(),
      device_id: packet && packet.device_id ? packet.device_id : "UNKNOWN",
      address: packet && packet.address ? packet.address : null,
      heading: packet && packet.heading ? packet.heading : null
    };

    if (isValid) {
      this.addToHistory(result);
    } else {
      const predicted = this.predict();
      if (predicted) {
        result.status = 'predicted';
        result.latitude = predicted.latitude;
        result.longitude = predicted.longitude;
        // Optionally update history with prediction to keep trace going
        this.addToHistory(result);
      }
    }

    return result;
  }

  addToHistory(point) {
    this.history.push({
      latitude: point.latitude,
      longitude: point.longitude,
      timestamp: point.timestamp
    });
    if (this.history.length > this.MAX_HISTORY) {
      this.history.shift();
    }
  }

  validatePacket(packet) {
    if (!packet) return false;
    if (typeof packet.latitude !== 'number' || typeof packet.longitude !== 'number') return false;
    if (!packet.timestamp || isNaN(new Date(packet.timestamp).getTime())) return false;
    return true;
  }

  predict() {
    if (this.history.length < 2) return null;

    const currentLen = this.history.length;
    const t2 = this.history[currentLen - 1]; // latest
    const t1 = this.history[currentLen - 2]; // second latest

    const dt = t2.timestamp - t1.timestamp;
    if (dt <= 0) return null; 

    const dLat = t2.latitude - t1.latitude;
    const dLng = t2.longitude - t1.longitude;

    const latSpeed = dLat / dt;
    const lngSpeed = dLng / dt;

    // Estimate based on current time
    const timeSinceLastPoint = Date.now() - t2.timestamp;
    const timeDelta = Math.max(1000, timeSinceLastPoint);

    return {
      latitude: t2.latitude + (latSpeed * timeDelta),
      longitude: t2.longitude + (lngSpeed * timeDelta)
    };
  }

  // A method to forcefully predict when we simply timed out without a packet
  handleMissingPacket() {
    const predicted = this.predict();
    if (predicted) {
      const point = {
        status: 'predicted',
        latitude: predicted.latitude,
        longitude: predicted.longitude,
        timestamp: Date.now(),
        device_id: import.meta.env.VITE_LORA_DEVICE_ID || "LORA-DEV-8X7"
      };
      this.addToHistory(point);
      return point;
    }
    return null;
  }
}
