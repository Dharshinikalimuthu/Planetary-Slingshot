// Level definitions for Planetary Slingshot

const LEVELS = [
  {
    id: 1,
    name: "The Inner System",
    timeLimit: 45,
    spawn: { x: 110, y: 470 },
    planets: [
      {
        x: 420,
        y: 310,
        radius: 42,
        mass: 160,
        gravityRadius: 190,
        color: "#3b82f6",
        glowColor: "rgba(59, 130, 246, 0.25)"
      },
      {
        x: 700,
        y: 220,
        radius: 30,
        mass: 95,
        gravityRadius: 140,
        color: "#8b5cf6",
        glowColor: "rgba(139, 92, 246, 0.25)"
      }
    ],
    beacons: [
      { x: 830, y: 140, radius: 16, collected: false }
    ],
    obstacles: [
      // Static asteroids, space debris, and meteor rocks blocking direct line-of-sight
      { x: 290, y: 390, radius: 18, kind: "asteroid" },
      { x: 325, y: 355, radius: 14, kind: "debris" },
      { x: 560, y: 160, radius: 20, kind: "meteor" },
      { x: 590, y: 195, radius: 15, kind: "asteroid" }
    ],
    hazards: [
      {
        type: "orbitingMoon",
        centerX: 420,
        centerY: 310,
        orbitRadius: 95,
        angle: 0,
        speed: 1.4,
        radius: 11,
        x: 515,
        y: 310
      }
    ]
  },
  {
    id: 2,
    name: "Binary Chaos",
    timeLimit: 60,
    spawn: { x: 100, y: 300 },
    planets: [
      {
        x: 360,
        y: 200,
        radius: 38,
        mass: 155,
        gravityRadius: 180,
        color: "#f59e0b",
        glowColor: "rgba(245, 158, 11, 0.25)"
      },
      {
        x: 600,
        y: 400,
        radius: 44,
        mass: 185,
        gravityRadius: 200,
        color: "#ec4899",
        glowColor: "rgba(236, 72, 153, 0.25)"
      }
    ],
    beacons: [
      { x: 480, y: 120, radius: 16, collected: false },
      { x: 840, y: 460, radius: 16, collected: false }
    ],
    obstacles: [
      // Static asteroid clusters, space debris, and meteor rocks
      { x: 240, y: 270, radius: 18, kind: "asteroid" },
      { x: 260, y: 310, radius: 14, kind: "debris" },
      { x: 480, y: 300, radius: 22, kind: "meteor" },
      { x: 740, y: 260, radius: 19, kind: "asteroid" },
      { x: 775, y: 290, radius: 14, kind: "debris" }
    ],
    hazards: [
      {
        type: "solarPulse",
        x: 360,
        y: 200,
        minRadius: 38,
        maxRadius: 135,
        currentRadius: 38,
        pulseSpeed: 55,
        cooldown: 1.5,
        cooldownTimer: 0,
        active: true
      },
      {
        type: "rogueAsteroid",
        x: 720,
        y: 120,
        vx: 0,
        vy: 110,
        minY: 100,
        maxY: 500,
        radius: 15
      }
    ]
  }
];
