import * as T from "three";
import { createKit, type Kit } from "./models";

/** A központ összes 3D-s képének közös fénye, talaja és mélységélessége. */
export type World = ReturnType<typeof createWorld>;

const vertexShader = "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}";
const focusFn = `float co(float x){float s=x-f;return s<0.?clamp(-s-.9,0.,2.6)/2.6*a*1.7:clamp(s-1.2,0.,4.5)/4.5*a;}`;
/** 1. szín és távolság egy képbe; a peremeken a közelebbi távolság számít, így nem szóródik szét */
const gather = `varying vec2 v;uniform sampler2D t,d;uniform vec2 r;uniform float n,z;
float D(float x,float y){return texture2D(d,v+vec2(x,y)/r).x;}
void main(){float q=min(D(0.,0.),min(min(D(1.,0.),D(-1.,0.)),min(D(0.,1.),D(0.,-1.))))*2.-1.;
gl_FragColor=vec4(texture2D(t,v).rgb,2.*n*z/(z+n-q*(z-n)));}`;
/** 2. életlenítés a távolság szerint */
const blurring = `varying vec2 v;uniform sampler2D t;uniform vec2 r;uniform float f,a;${focusFn}
void main(){vec4 c=texture2D(t,v);float k=co(c.a),M=a*1.7,w=1.;vec3 s=c.rgb;
float jt=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.283;
for(int i=1;i<TAPS;i++){float R=sqrt(float(i)/float(TAPS)),h=float(i)*2.39996+jt;
vec4 e=texture2D(t,v+vec2(cos(h),sin(h))*R*M/r);float q=co(e.a);
s+=mix(s/w,e.rgb,smoothstep(R*M-1.5,R*M+1.5,e.a>c.a?min(q,k):q));w+=1.;}
gl_FragColor=vec4(s/w,k);}`;
/** 3. simítás az életlen részeken, fényerő, széli elsötétítés */
const finish = `varying vec2 v;uniform sampler2D t;uniform vec2 r;uniform float m;
void main(){vec4 c=texture2D(t,v);vec3 s=c.rgb;float w=1.;
for(int x=-1;x<2;x++)for(int y=-1;y<2;y++){if(x==0&&y==0)continue;
vec4 e=texture2D(t,v+vec2(float(x),float(y))*(1.1+min(c.a*.07,1.7))/r);float g=smoothstep(.4,2.5,min(e.a,c.a));s+=e.rgb*g;w+=g;}
s/=w;s=mix(s,vec3(.00696),m*smoothstep(.48,.65,v.x));vec3 e=max(s-.55,0.);s=min(s,.55)+.45*(1.-exp(-e/.45));gl_FragColor=vec4(s,1.);
#include <colorspace_fragment>
}`;

/** A képkészítés képterei egy adott méretben. */
export type Shot = {
  w: number;
  h: number;
  scene: T.WebGLRenderTarget;
  packed: T.WebGLRenderTarget;
  soft: T.WebGLRenderTarget;
};

export function createWorld(
  canvas: HTMLCanvasElement,
  o: { shadow: number; taps: number; bg?: string },
) {
  const R = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  R.shadowMap.enabled = true;
  R.shadowMap.type = T.PCFSoftShadowMap;
  R.toneMapping = T.NoToneMapping;
  R.autoClear = false;
  const BG = new T.Color(o.bg ?? "#141414");
  const S = new T.Scene();
  S.background = BG;
  S.fog = new T.Fog(BG, 12, 25);
  const C = new T.PerspectiveCamera(24, 1, 1.2, 60);
  const kit: Kit = createKit();

  {
    const e = new T.Scene();
    const box = (x: number, y: number, z: number, w: number, h: number, i: number) => {
      const m = new T.Mesh(
        new T.PlaneGeometry(w, h),
        new T.MeshBasicMaterial({ color: new T.Color(i, i, i), side: T.DoubleSide }),
      );
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      e.add(m);
    };
    e.background = new T.Color(0.05, 0.05, 0.05);
    box(-6, 6, 4, 7, 5, 5);
    box(7, 3, 3, 2, 7, 3);
    box(0, 8, -5, 9, 3, 3);
    const pm = new T.PMREMGenerator(R);
    S.environment = pm.fromScene(e, 0.03).texture;
    pm.dispose();
  }
  const key = new T.SpotLight(0xfff4e6, 900, 60, 0.62, 0.9, 2);
  key.castShadow = true;
  key.shadow.mapSize.set(o.shadow, o.shadow);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.03;
  key.shadow.radius = 7;
  key.shadow.camera.near = 6;
  const rim = new T.DirectionalLight(0xffffff, 0.5);
  rim.position.set(6, 6, -10);
  S.add(key, key.target, rim);

  const matte = (c: string, r: number, env = 0.55) =>
    new T.MeshStandardMaterial({ color: c, roughness: r, envMapIntensity: env });
  const floor = new T.Mesh(new T.PlaneGeometry(220, 90), matte("#1c1c1c", 0.95, 0));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  S.add(floor);
  const base = matte("#222222", 0.55);
  const baseGeo = new T.CylinderGeometry(1.12, 1.12, 0.26, 96);
  const line = matte("#6b6b6b", 0.8);
  const spark = new T.MeshBasicMaterial({ color: "#ffffff" });
  const sparkGeo = new T.SphereGeometry(0.035, 16, 12);

  const pass = (fragmentShader: string) =>
    new T.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      blending: T.NoBlending,
      defines: { TAPS: o.taps },
      uniforms: {
        t: { value: null },
        d: { value: null },
        r: { value: new T.Vector2() },
        f: { value: 10 },
        a: { value: 0 },
        n: { value: C.near },
        z: { value: C.far },
        m: { value: 0 },
      },
      vertexShader,
      fragmentShader,
    });
  const passes = [pass(gather), pass(blurring), pass(finish)] as const;
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), passes[0]);
  quad.frustumCulled = false;
  const qs = new T.Scene();
  qs.add(quad);
  const qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const paint = (
    m: T.ShaderMaterial,
    s: Shot,
    from: T.WebGLRenderTarget,
    to: T.WebGLRenderTarget | null,
    values: Record<string, unknown>,
  ) => {
    m.uniforms["t"]!.value = from.texture;
    m.uniforms["d"]!.value = from.depthTexture;
    (m.uniforms["r"]!.value as T.Vector2).set(s.w, s.h);
    for (const k in values) m.uniforms[k]!.value = values[k];
    quad.material = m;
    R.setRenderTarget(to);
    R.render(qs, qc);
  };

  const target = (w: number, h: number): Shot => {
    const flat = (filter: T.MagnificationTextureFilter) =>
      new T.WebGLRenderTarget(w, h, {
        type: T.HalfFloatType,
        depthBuffer: false,
        minFilter: filter as T.MinificationTextureFilter,
        magFilter: filter,
      });
    return {
      w,
      h,
      scene: new T.WebGLRenderTarget(w, h, {
        type: T.HalfFloatType,
        samples: 4,
        depthTexture: new T.DepthTexture(w, h, T.UnsignedIntType),
      }),
      packed: flat(T.NearestFilter),
      soft: flat(T.LinearFilter),
    };
  };
  const free = (s: Shot | null) => {
    s?.scene.depthTexture?.dispose();
    s?.scene.dispose();
    s?.packed.dispose();
    s?.soft.dispose();
  };
  /** Kép készítése: az éles sík távolsága `focus`, az életlenség mértéke `amount` képpont. */
  const render = (
    s: Shot,
    focus: number,
    amount: number,
    fade = 0,
    view?: [number, number, number, number],
  ) => {
    R.setRenderTarget(s.scene);
    R.render(S, C);
    paint(passes[0], s, s.scene, s.packed, {});
    paint(passes[1], s, s.packed, s.soft, { f: focus, a: amount });
    R.setRenderTarget(null);
    if (view) R.setViewport(...view);
    paint(passes[2], s, s.soft, null, { m: fade });
  };
  /** Talapzat a rajta álló tárggyal. */
  const podium = (object: T.Object3D) => {
    const g = new T.Group();
    const p = new T.Mesh(baseGeo, base);
    p.position.y = 0.13;
    p.castShadow = p.receiveShadow = true;
    object.position.y = 0.26;
    g.add(p, object);
    return g;
  };
  const dispose = () => {
    S.traverse((x) => {
      if (x instanceof T.Mesh) (x.geometry as T.BufferGeometry).dispose();
    });
    S.environment?.dispose();
    R.dispose();
    R.forceContextLoss();
  };
  return {
    R,
    S,
    C,
    kit,
    key,
    line,
    spark,
    sparkGeo,
    baseGeo,
    target,
    free,
    render,
    podium,
    dispose,
  };
}

/** Méri a képkockák idejét, és szól, ha a gépnek sok a munka. */
export function pacer(slow: number, onSlow: () => void) {
  let frames = 0;
  let spent = 0;
  return (ms: number) => {
    if (ms > 400) return;
    spent += ms;
    if (++frames < 30) return;
    const avg = spent / frames;
    frames = spent = 0;
    if (avg > slow) onSlow();
  };
}
