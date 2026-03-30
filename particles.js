/**
 * TouchDesigner-style Particle Vortex
 * 3D spinning disc/torus with central axis beam, spiral arms, bloom glow
 * Projected to 2D canvas
 */

// ============================================
// Simplex Noise (compact)
// ============================================
const SimplexNoise = (() => {
    const F3 = 1/3, G3 = 1/6;
    const grad3 = [[1,1,0],[-1,1,0],[1,-1,0],[-1,-1,0],[1,0,1],[-1,0,1],[1,0,-1],[-1,0,-1],[0,1,1],[0,-1,1],[0,1,-1],[0,-1,-1]];
    const perm = new Uint8Array(512), permMod12 = new Uint8Array(512);
    const p = new Uint8Array(256);
    for (let i = 0; i < 256; i++) p[i] = i;
    for (let i = 255; i > 0; i--) { const j = Math.floor(Math.random()*(i+1)); [p[i],p[j]]=[p[j],p[i]]; }
    for (let i = 0; i < 512; i++) { perm[i] = p[i&255]; permMod12[i] = perm[i]%12; }
    const dot3 = (g,x,y,z) => g[0]*x+g[1]*y+g[2]*z;
    return {
        noise3D(xin,yin,zin) {
            const s=(xin+yin+zin)*F3;
            const i=Math.floor(xin+s),j=Math.floor(yin+s),k=Math.floor(zin+s);
            const t=(i+j+k)*G3;
            const x0=xin-(i-t),y0=yin-(j-t),z0=zin-(k-t);
            let i1,j1,k1,i2,j2,k2;
            if(x0>=y0){if(y0>=z0){i1=1;j1=0;k1=0;i2=1;j2=1;k2=0;}else if(x0>=z0){i1=1;j1=0;k1=0;i2=1;j2=0;k2=1;}else{i1=0;j1=0;k1=1;i2=1;j2=0;k2=1;}}
            else{if(y0<z0){i1=0;j1=0;k1=1;i2=0;j2=1;k2=1;}else if(x0<z0){i1=0;j1=1;k1=0;i2=0;j2=1;k2=1;}else{i1=0;j1=1;k1=0;i2=1;j2=1;k2=0;}}
            const x1=x0-i1+G3,y1=y0-j1+G3,z1=z0-k1+G3;
            const x2=x0-i2+2*G3,y2=y0-j2+2*G3,z2=z0-k2+2*G3;
            const x3=x0-1+3*G3,y3=y0-1+3*G3,z3=z0-1+3*G3;
            const ii=i&255,jj=j&255,kk=k&255;
            const gi0=permMod12[ii+perm[jj+perm[kk]]];
            const gi1=permMod12[ii+i1+perm[jj+j1+perm[kk+k1]]];
            const gi2=permMod12[ii+i2+perm[jj+j2+perm[kk+k2]]];
            const gi3=permMod12[ii+1+perm[jj+1+perm[kk+1]]];
            let t0=0.6-x0*x0-y0*y0-z0*z0; const n0=t0<0?0:(t0*=t0,t0*t0*dot3(grad3[gi0],x0,y0,z0));
            let t1=0.6-x1*x1-y1*y1-z1*z1; const n1=t1<0?0:(t1*=t1,t1*t1*dot3(grad3[gi1],x1,y1,z1));
            let t2=0.6-x2*x2-y2*y2-z2*z2; const n2=t2<0?0:(t2*=t2,t2*t2*dot3(grad3[gi2],x2,y2,z2));
            let t3=0.6-x3*x3-y3*y3-z3*z3; const n3=t3<0?0:(t3*=t3,t3*t3*dot3(grad3[gi3],x3,y3,z3));
            return 32*(n0+n1+n2+n3);
        }
    };
})();

// ============================================
// 3D Vortex Particle System
// ============================================
class ParticleSystem {
    constructor(canvasId) {
        this.canvas = document.getElementById(canvasId);
        this.ctx = this.canvas.getContext('2d');

        // Offscreen for bloom
        this.bloomCanvas = document.createElement('canvas');
        this.bloomCtx = this.bloomCanvas.getContext('2d');

        // Pre-rendered glow sprites (avoids creating gradients per frame)
        this.glowSprites = {};

        this.particles = [];
        this.axisParticles = [];
        this.mouse = { x: -9999, y: -9999, active: false };
        this.time = 0;
        this.dpr = Math.min(window.devicePixelRatio || 1, 2);

        this.config = {
            discParticles: 2500,
            axisParticleCount: 150,
            // Disc/torus shape
            discRadiusMin: 0.08,     // fraction of screen
            discRadiusMax: 0.48,     // fills most of screen
            discThickness: 0.02,     // vertical spread of disc
            // Spiral
            spiralArms: 3,
            spiralTightness: 0.8,
            // Rotation
            rotationSpeed: 0.0015,
            // Camera tilt (view angle of the disc)
            tiltX: 0.65,            // radians tilt toward viewer
            tiltZ: 0.3,             // slight z-axis tilt for the diagonal look
            // Turbulence
            turbScale: 0.005,
            turbStrength: 0.3,
            turbSpeed: 0.0006,
            // Center axis beam
            axisLength: 0.7,         // fraction of screen height
            axisSpread: 0.015,
            // Mouse
            mouseRadius: 150,
            mouseForce: 0.02,
            // Bloom
            bloomPasses: 1,
            bloomStrength: 0.45,
        };

        this.resize();
        this.init();
        this.bindEvents();
        this.animate();
    }

    resize() {
        this.width = window.innerWidth;
        this.height = window.innerHeight;
        this.canvas.width = this.width * this.dpr;
        this.canvas.height = this.height * this.dpr;
        this.canvas.style.width = this.width + 'px';
        this.canvas.style.height = this.height + 'px';
        this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

        this.bloomCanvas.width = Math.floor(this.width / 4);
        this.bloomCanvas.height = Math.floor(this.height / 4);

        this.cx = this.width / 2;
        this.cy = this.height / 2;
        this.scale = Math.min(this.width, this.height);

        // Cache trig for projection (tilt angles don't change)
        this.cosX = Math.cos(this.config.tiltX);
        this.sinX = Math.sin(this.config.tiltX);
        this.cosZ = Math.cos(this.config.tiltZ);
        this.sinZ = Math.sin(this.config.tiltZ);

        // Pre-render glow sprites at different sizes
        this.preRenderGlowSprites();
    }

    init() {
        this.particles = [];
        this.axisParticles = [];

        const { discParticles, discRadiusMin, discRadiusMax, spiralArms, spiralTightness,
                discThickness, axisParticleCount, axisLength, axisSpread } = this.config;

        // Create disc particles arranged in a spiral torus
        for (let i = 0; i < discParticles; i++) {
            // Radial distance from center (weighted toward outer rings for density)
            const rFrac = discRadiusMin + Math.pow(Math.random(), 0.6) * (discRadiusMax - discRadiusMin);
            const radius = rFrac * this.scale;

            // Angle with spiral offset
            const arm = Math.floor(Math.random() * spiralArms);
            const armOffset = (arm / spiralArms) * Math.PI * 2;
            const spiralAngle = rFrac * spiralTightness * Math.PI * 6; // spiral winding
            const scatter = (Math.random() - 0.5) * (0.5 + rFrac * 0.8); // more scatter at outer rings
            const theta = armOffset + spiralAngle + scatter;

            // 3D position on disc plane
            const x3d = Math.cos(theta) * radius;
            const z3d = Math.sin(theta) * radius;

            // Vertical offset (disc thickness, thinner at center, thicker at edges)
            const ySpread = discThickness * this.scale * (0.3 + rFrac * 0.7);
            const y3d = (Math.random() - 0.5) * ySpread * 2;

            // Brightness: brighter near center, dimmer at edges
            const brightness = 0.15 + (1 - rFrac / discRadiusMax) * 0.6 + Math.random() * 0.15;

            // Size: larger near center
            const size = (0.3 + (1 - rFrac / discRadiusMax) * 1.2 + Math.random() * 0.5);

            this.particles.push({
                x3d, y3d, z3d,
                radius,
                theta,
                rFrac,
                size,
                brightness,
                turbOffset: Math.random() * 1000,
                orbitSpeed: 0.3 + (1 - rFrac) * 0.7, // inner particles orbit faster
            });
        }

        // Create axis beam particles (vertical jet from center)
        for (let i = 0; i < axisParticleCount; i++) {
            const t = (Math.random() - 0.5) * 2; // -1 to 1 along axis
            const dist = Math.abs(t);
            const spread = axisSpread * this.scale * (0.2 + dist * 0.8);

            this.axisParticles.push({
                t,                                    // position along axis (-1 to 1)
                offsetX: (Math.random() - 0.5) * spread,
                offsetZ: (Math.random() - 0.5) * spread,
                speed: 0.002 + Math.random() * 0.005,
                brightness: 0.5 + (1 - dist) * 0.5,   // brightest at center
                size: 0.5 + (1 - dist) * 2.0,
                turbOffset: Math.random() * 1000,
            });
        }
    }

    preRenderGlowSprites() {
        // Create a few pre-rendered glow textures at different sizes
        const sizes = [6, 10, 16, 24];
        this.glowSprites = {};
        for (const s of sizes) {
            const c = document.createElement('canvas');
            c.width = s * 2;
            c.height = s * 2;
            const g = c.getContext('2d');
            const grd = g.createRadialGradient(s, s, s * 0.1, s, s, s);
            grd.addColorStop(0, 'rgba(255,255,255,0.35)');
            grd.addColorStop(0.3, 'rgba(230,240,255,0.1)');
            grd.addColorStop(1, 'rgba(220,230,255,0)');
            g.fillStyle = grd;
            g.fillRect(0, 0, s * 2, s * 2);
            this.glowSprites[s] = c;
        }
    }

    getGlowSprite(size) {
        // Pick the closest pre-rendered sprite
        if (size <= 8) return this.glowSprites[6];
        if (size <= 13) return this.glowSprites[10];
        if (size <= 20) return this.glowSprites[16];
        return this.glowSprites[24];
    }

    bindEvents() {
        window.addEventListener('resize', () => { this.resize(); this.init(); });
        window.addEventListener('mousemove', (e) => {
            this.mouse.x = e.clientX; this.mouse.y = e.clientY; this.mouse.active = true;
        });
        window.addEventListener('mouseleave', () => { this.mouse.active = false; });
        window.addEventListener('touchmove', (e) => {
            if (e.touches.length > 0) {
                this.mouse.x = e.touches[0].clientX;
                this.mouse.y = e.touches[0].clientY;
                this.mouse.active = true;
            }
        }, { passive: true });
        window.addEventListener('touchend', () => { this.mouse.active = false; });
    }

    project(x3d, y3d, z3d) {
        // Rotate around X axis (tilt) — using cached trig
        let y1 = y3d * this.cosX - z3d * this.sinX;
        let z1 = y3d * this.sinX + z3d * this.cosX;

        // Rotate around Z axis (diagonal tilt)
        let x2 = x3d * this.cosZ - y1 * this.sinZ;
        let y2 = x3d * this.sinZ + y1 * this.cosZ;

        // Simple perspective
        const scale = 1200 / (1200 + z1);

        return {
            x: this.cx + x2 * scale,
            y: this.cy + y2 * scale,
            scale,
            z: z1
        };
    }

    draw() {
        const { ctx, width, height, config } = this;

        // Clear
        ctx.clearRect(0, 0, width, height);
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, width, height);

        const time = this.time;

        // Collect all drawable points with their projected positions
        const drawList = [];

        // Disc particles
        for (const p of this.particles) {
            // Rotate orbit over time (inner faster)
            const currentTheta = p.theta + time * config.rotationSpeed * p.orbitSpeed * 1000;

            // Recalculate 3D position with current orbit angle
            const x3d = Math.cos(currentTheta) * p.radius;
            const z3d = Math.sin(currentTheta) * p.radius;

            // Add turbulence
            const turbX = SimplexNoise.noise3D(p.turbOffset, time * 2, 0) * config.turbStrength * p.rFrac * this.scale * 0.05;
            const turbY = SimplexNoise.noise3D(0, p.turbOffset, time * 2) * config.turbStrength * p.rFrac * this.scale * 0.05;
            const turbZ = SimplexNoise.noise3D(time * 2, 0, p.turbOffset) * config.turbStrength * p.rFrac * this.scale * 0.03;

            const proj = this.project(x3d + turbX, p.y3d + turbY, z3d + turbZ);

            drawList.push({
                x: proj.x,
                y: proj.y,
                z: proj.z,
                size: p.size * proj.scale,
                brightness: p.brightness,
                type: 'disc',
            });
        }

        // Axis beam particles
        const axisHalfLen = config.axisLength * this.scale * 0.5;
        for (const ap of this.axisParticles) {
            // Axis is along the Y-axis in 3D (vertical before tilt)
            const yPos = ap.t * axisHalfLen;

            // Animate along axis
            let animT = ap.t + time * ap.speed * 500;
            // Keep in range
            animT = ((animT + 1) % 2) - 1;

            const y3d = animT * axisHalfLen;

            // Turbulence on axis particles
            const turbX = SimplexNoise.noise3D(ap.turbOffset, time * 3, 0) * 3;
            const turbZ = SimplexNoise.noise3D(0, ap.turbOffset, time * 3) * 3;

            const proj = this.project(ap.offsetX + turbX, y3d, ap.offsetZ + turbZ);

            const dist = Math.abs(animT);
            const fade = 1 - dist; // fade at ends

            drawList.push({
                x: proj.x,
                y: proj.y,
                z: proj.z,
                size: ap.size * proj.scale * (0.5 + fade * 0.5),
                brightness: ap.brightness * fade,
                type: 'axis',
            });
        }

        // Draw particles directly (skip sorting — not critical for this effect)
        // Batch all small particles first, then overlay glow for larger ones
        for (const dp of drawList) {
            let alpha = dp.brightness;

            // Mouse interaction — slight brightness boost near cursor
            if (this.mouse.active) {
                const dx = dp.x - this.mouse.x;
                const dy = dp.y - this.mouse.y;
                const distSq = dx * dx + dy * dy;
                const rSq = config.mouseRadius * config.mouseRadius;
                if (distSq < rSq) {
                    alpha *= 1 + (1 - Math.sqrt(distSq / rSq)) * 0.8;
                }
            }

            if (alpha > 1) alpha = 1;
            if (alpha < 0.01) continue;

            const size = dp.size > 0.3 ? dp.size : 0.3;

            // Core point
            ctx.beginPath();
            ctx.arc(dp.x, dp.y, size, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(255,255,255,${alpha})`;
            ctx.fill();

            // Glow for brighter/larger particles — use pre-rendered sprite
            if (alpha > 0.25 && size > 0.8) {
                const glowMult = dp.type === 'axis' ? 5 : 3;
                const glowRadius = size * glowMult;
                const sprite = this.getGlowSprite(glowRadius);
                if (sprite) {
                    ctx.globalAlpha = alpha;
                    ctx.drawImage(sprite, dp.x - glowRadius, dp.y - glowRadius, glowRadius * 2, glowRadius * 2);
                    ctx.globalAlpha = 1;
                }
            }
        }

        // Draw bright center glow
        this.drawCenterGlow();

        // Bloom
        this.applyBloom();
    }

    drawCenterGlow() {
        const { ctx, cx, cy, scale } = this;
        // Intense glow at the vortex center
        const proj = this.project(0, 0, 0);
        const glowSize = scale * 0.08;

        const grd = ctx.createRadialGradient(proj.x, proj.y, 0, proj.x, proj.y, glowSize);
        grd.addColorStop(0, 'rgba(255,255,255,0.9)');
        grd.addColorStop(0.05, 'rgba(255,255,255,0.6)');
        grd.addColorStop(0.15, 'rgba(240,245,255,0.25)');
        grd.addColorStop(0.4, 'rgba(220,230,255,0.06)');
        grd.addColorStop(1, 'rgba(200,220,255,0)');

        ctx.beginPath();
        ctx.arc(proj.x, proj.y, glowSize, 0, Math.PI * 2);
        ctx.fillStyle = grd;
        ctx.fill();
    }

    applyBloom() {
        const { bloomCtx, bloomCanvas, ctx, canvas, width, height } = this;
        const bw = bloomCanvas.width, bh = bloomCanvas.height;

        bloomCtx.clearRect(0, 0, bw, bh);
        bloomCtx.drawImage(canvas, 0, 0, bw, bh);

        for (let pass = 0; pass < this.config.bloomPasses; pass++) {
            bloomCtx.filter = 'blur(10px)';
            bloomCtx.drawImage(bloomCanvas, 0, 0, bw, bh);
            bloomCtx.filter = 'none';
        }

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = this.config.bloomStrength;
        ctx.drawImage(bloomCanvas, 0, 0, width, height);
        ctx.restore();
    }

    animate() {
        this.time += this.config.turbSpeed;
        this.draw();
        requestAnimationFrame(() => this.animate());
    }
}

window.addEventListener('DOMContentLoaded', () => {
    window.particleSystem = new ParticleSystem('particle-canvas');
});
