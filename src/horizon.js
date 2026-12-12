import * as T from 'three'
import cloudRelief from '../assets/clouds.png'

// The same directional colour field drives the sky, water and rim lights.
// x = high sun, y = afterglow, z = moonlight. Values crossfade on a scene change.
const helpers = `
uniform float clockTime;
uniform vec3 lighting;
uniform float charge;
vec3 palette(vec3 morning,vec3 evening,vec3 night){
  return morning*lighting.x+evening*lighting.y+night*lighting.z;
}
float hash(vec2 p) {
  vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float noise2(vec2 uv) {
  vec2 i=floor(uv), f=fract(uv);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
vec2 sunPosition(){
  return vec2(-.024,.032+lighting.x*.093+lighting.z*.042);
}
vec3 lightColor(){
  return palette(vec3(1.,.98,.83),vec3(1.,.79,.32),vec3(.44,.9,1.));
}
`

// The cloud texture stores the light reaching actual relief baked in Cycles,
// leaving all the atmospheric tint, silver lining and parallax dynamic.
const skyFS =
  helpers +
  `
uniform sampler2D clouds;
varying vec3 v;
float stars(vec2 p,float density) {
  vec2 st=p*density;
  vec2 c=floor(st);float n=hash(c);
  vec2 d=fract(st)-vec2(hash(c+.13),hash(c+3.1))*.7-.15;
  float sparkle=.74+.26*sin(clockTime*2.7+56.*n);
  return step(.81,n)*sparkle*(1.-smoothstep(.0,.115,length(d)))*n;
}
void main() {
  vec3 dir=normalize(v);
  vec2 pos=vec2(atan(dir.x,-dir.z),asin(dir.y));
  float y=max(pos.y,0.);
  vec2 ray=pos-sunPosition();
  float sun=length(ray);
  float angle=atan(ray.y,ray.x);
  float t=clockTime;
  vec3 rim=palette(vec3(.91,.995,.98),vec3(1.,.85,.58),vec3(.27,.58,.82));
  vec3 mid=palette(vec3(.20,.75,1.),vec3(1.,.443,.38),vec3(.137,.196,.48));
  vec3 high=palette(vec3(.015,.38,.84),vec3(.20,.21,.64),vec3(.026,.036,.16));
  vec3 sky=mix(rim,mid,smoothstep(-.02,.16,y));
  sky=mix(sky,high,smoothstep(.076,.302,y));
  sky+=lightColor()*.23*exp(-sun*4.4);
  float altitudeNoise=noise2(pos*vec2(5.,29.)+vec2(t*.026,.37));
  float streaks=noise2(pos*vec2(6.5,163.)+vec2(t*.062,2.4));
  float silk=smoothstep(.68,.87,altitudeNoise*.58+streaks*.42);
  sky+=silk*vec3(.17,.135,.11);
  float moving=pos.x+t*.015;
  float ribbon=.101+.042*sin(moving*7.)+.009*cos(t*.23+moving*21.);
  float aurora=smoothstep(ribbon-.022,ribbon+.012,y)*exp(-max(0.,y-ribbon)*11.);
  vec3 auroraColor=mix(vec3(.03,.91,.74),vec3(.59,.16,.89),.5+.5*sin(moving*8.+1.8));
  sky+=aurora*auroraColor*(.26+.26*noise2(vec2(moving*107.-t*.56,t*.085)))*lighting.z;
  sky+=(stars(pos,59.)*.85+stars(pos*1.23,118.)*.51)*lighting.z;
  float streak=abs(ray.y)*29.;
  sky+=exp(-streak-sun*2.65)*lightColor()*.35;
  float radius=dot(vec3(.025,.037,.036),lighting);
  float disk=1.-smoothstep(radius-.0008,radius+.0008,sun);
  vec3 glow=palette(vec3(.93,.95,.89),vec3(1.,.57,.14),vec3(.29,.64,1.));
  sky+=glow*(.42*exp(-sun*13.)+.23*exp(-sun*6.));
  sky=mix(sky,mix(vec3(1.,1.,.9),vec3(.92,1.,1.),lighting.z),disk);
  float wisps=noise2(vec2(pos.x*8.+t*.028,pos.y*21.));
  vec2 uv=vec2(.5+pos.x/2.39+sin(t*.022)*.026,.021+y*1.67);
  uv+=vec2(.0021,.008)*(wisps-.5);
  vec4 bank=texture2D(clouds,uv);
  float light=bank.r;
  vec3 shade=palette(vec3(.408,.688,.94),vec3(.355,.235,.532),vec3(.081,.109,.32));
  vec3 peach=palette(vec3(.871,.98,1.),vec3(1.,.542,.35),vec3(.26,.256,.61));
  vec3 silver=palette(vec3(1.,1.,.971),vec3(1.,.91,.598),vec3(.385,.778,.949));
  float haze=exp(-y*10.)*.75;
  float backlight=exp(-sun*3.25);
  vec3 c=mix(shade,peach,smoothstep(.17,.74,light+.16*backlight+wisps*.025));
  c=mix(c,silver,smoothstep(.67,.935,light+backlight*.05));
  c=mix(c,rim,haze*.74);
  c+=glow*backlight*.22;
  float edge=clamp(bank.a-texture2D(clouds,uv+vec2(-sign(pos.x)*.0014,.0025)).a,0.,1.);
  c+=glow*edge*.5;
  sky=mix(sky,c,bank.a*(1.-.53*exp(-sun*16.)));
  float rays=noise2(vec2(angle*25.+t*.04,.12))*.51+noise2(vec2(angle*7.-t*.014,7.23))*.49;
  sky+=glow*(.44*pow(rays,3.)+.09)*smoothstep(.018,.1,sun)*exp(-1.9*sun);
  sky=mix(sky,sky*vec3(.76,.82,1.)+vec3(.08,.017,.089),charge);
  gl_FragColor=vec4(clamp(sky,0.,1.),1.);
}
`
const seaFS =
  helpers +
  `
varying vec3 worldPos;
void main(){
  vec2 p=worldPos.xz;
  float t=clockTime;
  vec3 ray=worldPos-cameraPosition;
  float d=length(ray);
  float a=noise2(p*vec2(.68,1.41)+vec2(.22,-.45)*t);
  float b=noise2(p*vec2(.43,1.81)+vec2(-.22,.68)*t+vec2(a*.33,a*.23));
  float c=noise2(p*vec2(.192,.55)+vec2(-.05,.34)*t);
  float f=noise2(p*vec2(.84,3.8)+vec2(.14*t,.1-t*.29));
  float shore=length(p)+.5*(a+b);
  float depth=smoothstep(12.,56.,d+3.*c);
  vec3 shallows=palette(vec3(.035,.87,.80),vec3(.04,.607,.685),vec3(.033,.394,.57));
  vec3 cobalt=palette(vec3(.042,.384,.815),vec3(.136,.17,.48),vec3(.044,.075,.29));
  vec3 horizon=palette(vec3(.25,.735,.96),vec3(.835,.357,.411),vec3(.19,.328,.6));
  vec3 color=mix(shallows,cobalt,depth);
  float crest=a*.34+b*.33+f*.23+c*.10;
  color+=(.27*c-.14)*vec3(.24,.81,1.);
  color+=smoothstep(.58,.615,crest)*vec3(.023,.16,.16);
  color+=smoothstep(.683,.70,crest)*vec3(.09,.144,.158);
  float edge=1.-smoothstep(10.,10.4,shore);
  float ripple=abs(sin(shore*2.82-t*1.7+a*2.));
  edge+=smoothstep(.942,.99,ripple)*(1.-smoothstep(10.,13.,shore));
  vec3 foam=palette(vec3(.88,1.,1.),vec3(.88,.9,.95),vec3(.28,.92,1.));
  color=mix(color,foam,clamp(edge,0.,1.)*.89);
  float distanceToSun=abs(atan(ray.x,-ray.z)-sunPosition().x);
  float lightPath=distanceToSun/(.121+.23*exp(-d*.085));
  float slope=1.-smoothstep(0.,.75,lightPath);
  float spark=smoothstep(.74,.8,a*b+f*.12);
  float sheen=smoothstep(.34,.48,crest+.16*c-.57*lightPath);
  vec3 gold=lightColor();
  color=mix(color,horizon,.54*smoothstep(32.,103.,d));
  color+=gold*spark*.68;
  color=mix(color,gold,.57*sheen+.16*slope);
  color+=pow(sheen,4.)*vec3(.5,.4,.24)*smoothstep(.47,.52,a*f+b*.5);
  color+=gold*.25*exp(-distanceToSun*14.);
  color+=lighting.z*vec3(.04,.16,.28)*smoothstep(.44,.75,b*f);
  color+=vec3(.045,.018,.14)*charge;
  gl_FragColor=vec4(clamp(color,0.,1.),1.);
}
`
export function createHorizon(scene, uniforms) {
  const cloudMap = new T.TextureLoader().load(cloudRelief)
  cloudMap.wrapS = T.RepeatWrapping
  const sky = new T.Mesh(
    new T.SphereGeometry(160, 48, 20),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { ...uniforms, clouds: { value: cloudMap } },
      vertexShader: `varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: skyFS,
    })
  )
  const sea = new T.Mesh(
    new T.PlaneGeometry(340, 340, 175, 175),
    new T.ShaderMaterial({
      uniforms,
      vertexShader: `varying vec3 worldPos;uniform float clockTime;
    void main(){
      worldPos=(modelMatrix*vec4(position,1.)).xyz;
      worldPos.y+=.087*sin(worldPos.z*1.54+clockTime*1.5+sin(worldPos.x*.72))+.06*cos(.91*worldPos.x+clockTime);
      gl_Position=projectionMatrix*viewMatrix*vec4(worldPos,1.);
    }`,
      fragmentShader: seaFS,
    })
  )
  sea.rotation.x = -Math.PI / 2
  sea.position.y = -1.24
  sky.renderOrder = -5
  scene.add(sky, sea)
  return (camera) => sky.position.copy(camera.position)
}
