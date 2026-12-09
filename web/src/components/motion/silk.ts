/*
  "Silk": the WebGL background picked on 2026-12-09 (demo 01). One fragment shader on a canvas: Espresso with
  Persimmon light that slowly flows and bends toward the mouse, plus film grain. Used behind the landing hero and the
  dashboard's "What are we selling today?" block. Pixel ratio capped at 1.5; the caller starts/stops it with
  visibility; with reduced motion it draws one still frame. Returns null without WebGL (the Espresso fill stays).
*/

const FRAG = `precision highp float;uniform vec2 r;uniform float t;uniform vec2 m;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}
const vec3 ESP=vec3(.227,.161,.125);const vec3 ESP2=vec3(.15,.1,.08);const vec3 PER=vec3(.894,.392,.227);const vec3 PEACH=vec3(.945,.69,.56);
void main(){vec2 uv=gl_FragCoord.xy/r;vec2 p=uv*vec2(r.x/r.y,1.)*1.4;
 vec2 mm=(m-.5)*.6; float q=fbm(p+vec2(t*.04,-t*.03)+mm);
 float w=fbm(p*1.3+vec2(q*2.4)+vec2(-t*.05,t*.06)-mm);
 vec3 c=mix(ESP2,ESP,smoothstep(.2,.6,q));
 float band=smoothstep(.55,.78,w)*smoothstep(.98,.7,w);
 c=mix(c,PER,band*.75*smoothstep(.15,.85,uv.x));
 c=mix(c,PEACH,smoothstep(.72,.9,w)*.35*smoothstep(.3,1.,uv.x));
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
  const uR = gl.getUniformLocation(pr, "r"), uT = gl.getUniformLocation(pr, "t"), uM = gl.getUniformLocation(pr, "m");

  const dpr = Math.min(1.5, window.devicePixelRatio || 1);
  const size = () => {
    canvas.width = Math.max(1, canvas.clientWidth * dpr);
    canvas.height = Math.max(1, canvas.clientHeight * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  size();
  const ro = new ResizeObserver(size);
  ro.observe(canvas);
  let mx = 0.5, my = 0.5, sx = 0.5, sy = 0.5, running = false, dead = false;
  const onMove = (e: PointerEvent) => {
    mx = e.clientX / window.innerWidth;
    my = e.clientY / window.innerHeight;
  };
  window.addEventListener("pointermove", onMove, { passive: true });
  const t0 = performance.now();
  const draw = (now: number) => {
    sx += (mx - sx) * 0.04;
    sy += (my - sy) * 0.04;
    gl.uniform2f(uR, canvas.width, canvas.height);
    gl.uniform1f(uT, opts.reduce ? 6 : (now - t0) / 1000);
    gl.uniform2f(uM, sx, 1 - sy);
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
