/*
  "Silk": the WebGL background picked on 2026-12-09 (demo 01). One fragment shader on a canvas: Espresso with soft
  Persimmon silk wisps that keep flowing (mostly on the right, so the headline on the left stays clear), plus film
  grain. Used behind the landing hero and the dashboard. Pixel count capped (see size()); the caller starts/stops it with
  visibility; with reduced motion it draws one still frame. Returns null without WebGL (the Espresso fill stays).

  2026-12-11 (user, from a screen recording of the original): keep exactly these wisps, but
  - they are there from the first second: the flow clock starts 30 s in (from 0, the wisps took 15-20 s to form);
  - they react to the cursor: wherever it moves, the silk is pushed gently away from it (it bends around the
    cursor); ~2 s after the cursor stops, the silk flows back. A darkened "hole" at the cursor was dropped (it showed
    as a brown spot), and the push was halved ("thoda kam door jaaye");
  - the darkest patches of the base were lifted (no brown/black blots);
  - three layers of wisps: the original one, a bigger slower one (upper right) and a smaller thinner one (lower right).
  Tried and rejected the same day: a glow spot ("circle"), a noise cloud, contour lines, sine ribbons, an aurora
  curtain, a trail of wisps along the cursor path (it drew boxes), and wisps over the whole width.
*/

const FRAG = `precision highp float;uniform vec2 r;uniform float t;uniform vec2 m;uniform float a;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}
const vec3 ESP=vec3(.2,.184,.133);const vec3 ESP2=vec3(.149,.133,.102);const vec3 PER=vec3(.788,.604,.431);const vec3 PEACH=vec3(.92,.82,.66);
void main(){vec2 uv=gl_FragCoord.xy/r;float asp=r.x/r.y;vec2 p=uv*vec2(asp,1.)*1.4;
 vec2 d=(uv-m)*vec2(asp,1.);float dl=length(d);const float R=.22;
 float f=a*exp(-dl*dl/(R*R));
 vec2 ps=p-d*1.4*f*.42;
 vec2 mm=(m-.5)*.15*a;
 float q=fbm(ps+vec2(t*.04,-t*.03)+mm);
 float w=fbm(ps*1.3+vec2(q*2.4)+vec2(-t*.05,t*.06)-mm);
 vec3 c=mix(ESP2,ESP,.4+.6*smoothstep(.2,.6,q));
 float band=smoothstep(.55,.78,w)*smoothstep(.98,.7,w);
 c=mix(c,PER,band*.75*smoothstep(.15,.85,uv.x));
 c=mix(c,PEACH,smoothstep(.72,.9,w)*.35*smoothstep(.3,1.,uv.x));
 float w2=fbm(ps*.8+vec2(q*1.8)+vec2(t*.035,-t*.045)+vec2(3.1,7.4));
 float b2=smoothstep(.56,.76,w2)*smoothstep(.95,.72,w2);
 c=mix(c,mix(PER,PEACH,.25),b2*.55*smoothstep(.3,.95,uv.x)*smoothstep(.05,.65,uv.y));
 float w3=fbm(ps*2.2+vec2(q*3.)+vec2(-t*.07,t*.05)+vec2(8.3,1.2));
 float b3=smoothstep(.6,.72,w3)*smoothstep(.86,.73,w3);
 c=mix(c,PER,b3*.5*smoothstep(.4,1.,uv.x)*smoothstep(.95,.3,uv.y));
 c*=.85+.3*smoothstep(0.,1.,uv.y);
 c+=(h(gl_FragCoord.xy+fract(t))-.5)*.05; gl_FragColor=vec4(c,1.);}`;

export type Silk = { start(): void; stop(): void; destroy(): void };

export function createSilk(canvas: HTMLCanvasElement, opts: { reduce: boolean }): Silk | null {
  const gl = canvas.getContext("webgl", { antialias: false, premultipliedAlpha: false });
  if (!gl) return null;
  const sh = (type: number, src: string) => {
    const x = gl.createShader(type)!;
    gl.shaderSource(x, src);
    gl.compileShader(x);
    return x;
  };
  const pr = gl.createProgram()!;
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}"));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
  gl.useProgram(pr);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, "p");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const uR = gl.getUniformLocation(pr, "r"), uT = gl.getUniformLocation(pr, "t");
  const uM = gl.getUniformLocation(pr, "m"), uA = gl.getUniformLocation(pr, "a");

  // Drawn at a capped pixel count and stretched by CSS: the silk is soft, so ~0.9 MP looks the same as full
  // resolution but costs a fraction of the GPU work (2026-12-11: at 1.5x on a Retina screen it drew ~4 MP every
  // frame, three silk layers deep, and made the dashboard and new-search screens feel slow).
  const MAX_PX = 900_000;
  const size = () => {
    const cw = Math.max(1, canvas.clientWidth), ch = Math.max(1, canvas.clientHeight);
    const scale = Math.min(1.5, window.devicePixelRatio || 1, Math.sqrt(MAX_PX / (cw * ch)));
    canvas.width = Math.max(1, Math.round(cw * scale));
    canvas.height = Math.max(1, Math.round(ch * scale));
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  size();
  const ro = new ResizeObserver(size);
  ro.observe(canvas);

  // cursor in canvas units, smoothed; "act" = how strongly the silk is pushed away (1 while moving, fades after)
  let mx = 0.7, my = 0.4, sx = mx, sy = my, act = 0, actS = 0, running = false, dead = false;
  const onMove = (e: PointerEvent) => {
    const b = canvas.getBoundingClientRect();
    if (!b.width || !b.height) return;
    mx = (e.clientX - b.left) / b.width;
    my = (e.clientY - b.top) / b.height;
    act = 1;
  };
  window.addEventListener("pointermove", onMove, { passive: true });
  const t0 = performance.now();
  const draw = (now: number) => {
    sx += (mx - sx) * 0.14;
    sy += (my - sy) * 0.14;
    act *= 0.985;
    actS += (act - actS) * 0.08;
    gl.uniform2f(uR, canvas.width, canvas.height);
    gl.uniform1f(uT, opts.reduce ? 36 : 30 + (now - t0) / 1000);
    gl.uniform2f(uM, sx, 1 - sy);
    gl.uniform1f(uA, opts.reduce ? 0 : actS);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const frame = (now: number) => {
    if (dead || !running) return;
    draw(now);
    requestAnimationFrame(frame);
  };
  return {
    start() {
      if (dead) return;
      if (opts.reduce) return draw(performance.now());
      if (!running) {
        running = true;
        requestAnimationFrame(frame);
      }
    },
    stop() {
      running = false;
    },
    destroy() {
      dead = true;
      running = false;
      ro.disconnect();
      window.removeEventListener("pointermove", onMove);
      // no loseContext(): React may mount the same canvas again (dev Strict Mode), and a lost context draws nothing
    },
  };
}
