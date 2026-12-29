// Physics utilities for Planetary Slingshot

const Physics = {
  G: 1800, // Gravitational constant tuned for canvas scale
  SOFTENING: 25, // Prevents extreme acceleration at very close range

  /**
   * Computes gravitational acceleration vector on a body at (x, y) from all planets.
   */
  computeGravity(x, y, planets) {
    let ax = 0;
    let ay = 0;

    for (const planet of planets) {
      const dx = planet.x - x;
      const dy = planet.y - y;
      const distSq = dx * dx + dy * dy;
      const dist = Math.sqrt(distSq);

      // Apply gravitational acceleration when inside the planet's gravity field
      if (dist > 1 && dist <= planet.gravityRadius) {
        const forceMag = (this.G * planet.mass) / (distSq + this.SOFTENING * this.SOFTENING);
        ax += (dx / dist) * forceMag;
        ay += (dy / dist) * forceMag;
      }
    }

    return { ax, ay };
  },

  /**
   * Circle-to-circle collision check.
   */
  circlesCollide(a, b) {
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    const rSum = a.radius + b.radius;
    return dx * dx + dy * dy <= rSum * rSum;
  },

  /**
   * Distance between two points.
   */
  distance(x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    return Math.sqrt(dx * dx + dy * dy);
  },

  /**
   * Predicts trajectory points for aiming preview.
   */
  predictTrajectory(startX, startY, startVx, startVy, planets, steps = 45, dt = 0.04) {
    const points = [];
    let x = startX;
    let y = startY;
    let vx = startVx;
    let vy = startVy;

    for (let i = 0; i < steps; i++) {
      const { ax, ay } = this.computeGravity(x, y, planets);
      vx += ax * dt;
      vy += ay * dt;
      x += vx * dt;
      y += vy * dt;

      points.push({ x, y });

      // Stop preview if it hits a planet
      let hitPlanet = false;
      for (const p of planets) {
        if (this.distance(x, y, p.x, p.y) <= p.radius) {
          hitPlanet = true;
          break;
        }
      }
      if (hitPlanet) break;
    }

    return points;
  }
};
